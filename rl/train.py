"""Curriculum and self-play training for SemunCraft.

Training moves through three stages, promoted once the agent wins often enough:
  easy    White against the Easy AI (the old built-in one, js/ai.js as E.botTurn)
  hard    White against the Hard AI (a random strategy each game), still with some Easy games
  league  self-play in the single-player turn order, plus some games against the scripted AI
          (rl/scripted.js: it Scrys, gives orders, builds the whole unit tree) and the built-in AIs:
          the agent plays either color, Black more often (--black-share, since the game's AI plays
          Black), against its current network, recent snapshots or a hall of fame of older ones

There is no stage against the scripted AI on purpose: a fresh network cannot beat it at all, and the
first version-2 run spent 37 of its 60 minutes there without a win and came out stalling as Black
("nothing wins, so don't lose"). It stays a small share of the league and the yardstick in evaluations.

Black's delayed orders are left out at first (--black-orders later, the default). In the classic turn
order they come due at the start of White's turn, so a Black piece that arrives by order is shot at
before Black's volley, while White's arrives and fires first: orders are a trap for Black, and the second
version-2 run, where they were allowed from the start, learned to stall as Black instead of playing. They
are switched on for both sides once Black wins enough self-play games (--black-orders-winrate) or after
--black-orders-max-updates of the league, so the network then learns where they are safe.

--draw-penalty and --turn-penalty (both 0 by default, worker.js) push back against turtling: winning
+1, losing -1 and a draw worth exactly 0 leaves a network that has built a dominant, safe position no
reason to risk attacking to finish the game rather than just sitting on the lead until maxTurns — a draw
costs it nothing. --draw-penalty makes a draw cost something, scaled up further by any material lead the
agent still had when the turn cap was reached (so a draw that was always going to be level isn't punished
as hard as one it should have won). --turn-penalty is a small constant cost on every one of the agent's
own decisions, so winning in fewer moves is worth a little more than winning slowly. Neither changes
info["outcome"] (still 0/1/-1) or the win-rate stats and stage promotions built from it — only the reward
PPO trains on.

Every game is played with normal sight (aiSight in js/engine.js): each side attacks only what it can
see, though it reads where the enemy stands. The network sees and acts in the latest rl/encoding.js
version (--encoding); a checkpoint keeps playing the version it was trained on.

Output goes to --out (default: a new folder under %LOCALAPPDATA%/semuncraft-rl/runs,
outside Google Drive): log.csv (training), eval.csv (evaluation games), snapshots/ and
latest.pt. Stop at any time and continue with --resume.

    python rl/train.py --minutes 60
    python rl/train.py --resume <run>/latest.pt --out <new run> --minutes 480 --lr-end 5e-5 \\
        --entropy-end 0.002 --league-easy 0.05 --league-hard 0.15 --pool 20 --hall-every 1000
"""
import argparse
import collections
import csv
import datetime
import json
import os
import sys
import time

import numpy as np
import torch

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ppo import (ENCODINGS, LATEST_ENCODING, SLOT_BIAS, PolicyValueNet, Rollout, Runner, autocast, encoding_of,  # noqa: E402
                 ppo_update, upgrade_state)
from semuncraft_env import SemunCraftVecEnv  # noqa: E402

# share of training games against each kind of opponent, per stage (main() adds the league mix)
MIX = {
    "easy": {"easy": 1.0},
    "hard": {"easy": 0.25, "hard": 0.75},
}
NEXT_STAGE = {"easy": "hard", "hard": "league"}
LOG_FIELDS = ["minutes", "update", "steps", "steps_per_s", "stage", "black_orders", "shaping", "resource_bonus", "merge_bonus",
              "bishop_bonus", "rook_bonus", "strip_bonus", "elixir_unit_bonus", "research_bonus", "lr",
              "entropy_coef", "games",
              "win_easy", "win_hard", "win_scripted", "win_self_w", "win_self_b", "draws", "moves_per_game", "entropy",
              "value_loss", "approx_kl", "clip_frac"]
EVAL_FIELDS = ["minutes", "update", "steps", "stage", "suite", "group", "games", "win", "loss", "draw"]
EVAL_SEED = 12345  # every evaluation replays the same maps


def rate(outcomes, value=1):
    outcomes = list(outcomes)
    return sum(1 for o in outcomes if o == value) / len(outcomes) if outcomes else float("nan")


def game_kind(info):
    """'easy', 'hard', 'scripted', 'self_w' or 'self_b' for a finished game."""
    scenario = info["scenario"]
    if scenario["opponent"] == "bot":
        return scenario["difficulty"]
    if scenario["opponent"] == "scripted":
        return "scripted"
    return "self_" + info["agent"]


def parse_unit_weights(text):
    """--elixir-unit-weights: "paladin=1,mage=4" -> {"paladin": 1.0, "mage": 4.0}."""
    out = {}
    for part in text.split(","):
        name, _, value = part.partition("=")
        name = name.strip()
        if name not in ("paladin", "mage", "guardian", "siege") or not value:
            raise argparse.ArgumentTypeError("expected unit=weight for paladin, mage, guardian or siege, got %r" % part)
        out[name] = float(value)
        if out[name] < 0:
            raise argparse.ArgumentTypeError("a weight can't be negative: %r" % part)
    return out


def env_config(kind, args, shaping, black=None, resource=0.0, merge=0.0, bishop=0.0, strip=0.0, elixir_unit=0.0, rook=0.0, research=0.0):
    """Env config for a kind of opponent; `black` is the agent's share of Black games where the opponent
    allows either color (default --black-share; evaluations pass 0.5), `resource`, `merge`, `bishop`, `rook`,
    `strip`, `elixir_unit` and `research` the current weights of the --*-bonus options. Whether Black may give orders is
    args.orders_for_black, which the trainer switches on."""
    black = args.black_share if black is None else black
    config = {"mode": "classic", "maxTurns": args.max_turns, "shaping": shaping, "gamma": args.gamma, "aiSight": True,
              "blackOrders": args.orders_for_black, "drawPenalty": args.draw_penalty, "turnPenalty": args.turn_penalty,
              "resourceBonus": resource, "mergeBonus": merge, "bishopBonus": bishop, "rookBonus": rook, "stripBonus": strip,
              "elixirUnitBonus": elixir_unit, "elixirUnitWeights": args.elixir_unit_weights,
              "researchBonus": research}
    if kind == "self":
        config.update(opponent="external", agentColor="random", agentBlack=black)
    elif kind == "scripted":
        config.update(opponent="scripted", agentColor="random", agentBlack=black)
    else:
        config.update(opponent="bot", difficulty=kind)
    return config


def split(num_envs, mix):
    """The kind of opponent for each env index, in proportion to mix."""
    kinds, total = [], 0.0
    for kind, share in mix.items():
        total += share
        kinds += [kind] * (round(total * num_envs) - len(kinds))
    return kinds


def make_net(args, layout, device):
    net = PolicyValueNet(layout["channels"], args.width, args.blocks, layout["slots"], layout["on_board"],
                         SLOT_BIAS.get(args.encoding)).to(device)
    return net.to(memory_format=torch.channels_last) if args.channels_last and device.type == "cuda" else net


def sample_actions(net, obs, masks, device, amp=False, temperature=1.0):
    """Actions from the policy over the legal ones: sampled, or the most likely one when temperature is 0."""
    with torch.no_grad():
        with autocast(device, amp):
            logits, _ = net(torch.as_tensor(obs, device=device))
        logits = logits.float().masked_fill(~torch.as_tensor(masks, device=device), -1e9)
        if temperature <= 0:
            return logits.argmax(1).cpu().numpy()
        return torch.distributions.Categorical(logits=logits / temperature).sample().cpu().numpy()


def opponent_fn(networks, fallback, device, amp):
    """Opponent callback for SemunCraftVecEnv: env i's opponent plays networks[i], or fallback when that is None."""
    def opponent(obs, masks, ids):
        actions = np.zeros(len(ids), np.int64)
        groups = {}
        for j, i in enumerate(ids):
            net = networks[i] or fallback
            groups.setdefault(id(net), (net, []))[1].append(j)
        for net, js in groups.values():
            actions[js] = sample_actions(net, obs[js], masks[js], device, amp)
        return actions
    return opponent


class League:
    """Self-play opponents: recent snapshots of the network and a hall of fame of older ones. Only a few
    are in play at a time (refresh() picks them), so each step runs a handful of opponent networks."""

    def __init__(self, args, layout, device):
        self.args, self.layout, self.device = args, layout, device
        self.recent, self.hall = [], []  # (path, network), oldest first
        self.active_recent, self.active_hall = [], []

    def load(self, path):
        net = make_net(self.args, self.layout, self.device)
        state = torch.load(path, map_location=self.device, weights_only=True)
        # a snapshot from before --to-encoding grows into this run's encoding (upgrade_state in rl/ppo.py)
        if encoding_of(state) != self.args.encoding:
            state = upgrade_state(state, self.args.encoding)
        net.load_state_dict(state)
        return net.eval()

    def add_recent(self, path):
        self.recent.append((path, self.load(path)))
        del self.recent[:-self.args.pool]

    def add_hall(self, path):
        self.hall.append((path, self.load(path)))

    def refresh(self, rng):
        """Chooses the snapshots that new self-play games use until the next refresh."""
        if self.recent:
            chosen = rng.choice(len(self.recent), size=min(self.args.active_opponents, len(self.recent)), replace=False)
            self.active_recent = [self.recent[i][1] for i in chosen]
        self.active_hall = [self.hall[rng.integers(len(self.hall))][1]] if self.hall else []

    def pick(self, rng):
        """An opponent network for a new game, or None for the current one."""
        r = rng.random()
        if not self.active_recent or r < self.args.latest_prob:
            return None
        if self.active_hall and r < self.args.latest_prob + self.args.hall_prob:
            return self.active_hall[0]
        return self.active_recent[rng.integers(len(self.active_recent))]


class CsvLog:
    def __init__(self, path, fields):
        new = not os.path.exists(path)
        self.file = open(path, "a", newline="")
        self.writer = csv.DictWriter(self.file, fieldnames=fields, extrasaction="ignore")
        if new:
            self.writer.writeheader()

    def write(self, row):
        self.writer.writerow({k: round(v, 6) if isinstance(v, float) else v for k, v in row.items()})
        self.file.flush()


def play_evaluation(net, args, device, config, opponent_net=None, temperature=1.0):
    """One game in each of --eval-games envs, from fixed seeds; returns the finished games' infos."""
    n = args.eval_games
    opponent = opponent_fn([opponent_net] * n, net, device, args.amp)
    with SemunCraftVecEnv(n, config, num_workers=args.eval_workers, seed=EVAL_SEED, opponent=opponent) as env:
        obs, masks = env.reset(), env.action_masks()
        results = [None] * n
        while any(r is None for r in results):
            obs, _, dones, infos = env.step(sample_actions(net, obs, masks, device, args.amp, temperature))
            masks = env.action_masks()
            for i in np.flatnonzero(dones):
                if results[i] is None:
                    results[i] = infos[i]
    return results


class Trainer:
    def __init__(self, args, device, checkpoint=None):
        self.args, self.device = args, device
        c = checkpoint or {}
        self.update, self.steps, self.games = c.get("update", 0), c.get("steps", 0), c.get("games", 0)
        self.stage, self.stage_start = c.get("stage", "easy"), c.get("stage_start", 0)
        if self.stage not in MIX and self.stage != "league":   # a checkpoint from a stage that no longer exists
            print("note: checkpoint stage %r is gone; continuing in the league" % self.stage, flush=True)
            self.stage, self.stage_start = "league", self.update
        self.shaping = c.get("shaping", args.shaping)
        # --resource-bonus starts at full weight with each run (a resumed one too) and fades from there
        self.resource_bonus, self.resource_start = args.resource_bonus, c.get("update", 0)
        self.merge_bonus = args.merge_bonus   # (the same: full weight at the start of each run, then fading)
        self.bishop_bonus = args.bishop_bonus   # (fading with the merge bonus, over --merge-anneal)
        self.rook_bonus = args.rook_bonus       # (the same)
        self.strip_bonus, self.elixir_unit_bonus = args.strip_bonus, args.elixir_unit_bonus   # (and these too)
        self.research_bonus = args.research_bonus
        # may Black give orders yet? A checkpoint remembers; one from before this existed (its run let Black
        # give orders from the start) is treated like a new run
        args.orders_for_black = c.get("orders_for_black", args.black_orders == "always")
        self.orders_start = c.get("orders_start", 0)
        self.entropy_coef = args.entropy
        torch.manual_seed(args.seed + self.update)
        self.rng = np.random.default_rng(args.seed + self.update)
        self.kinds = split(args.envs, MIX[self.stage])
        self.env = SemunCraftVecEnv(args.envs, [env_config(k, args, self.shaping, resource=self.resource_bonus,
                                                           merge=self.merge_bonus, bishop=self.bishop_bonus, rook=self.rook_bonus,
                                                           strip=self.strip_bonus, elixir_unit=self.elixir_unit_bonus,
                                                           research=self.research_bonus)
                                                for k in self.kinds],
                                    num_workers=args.workers, seed=args.seed + self.update, encoding=args.encoding)
        self.layout = {"channels": self.env.channels, "slots": self.env.slots, "on_board": self.env.on_board}
        if self.layout != ENCODINGS[args.encoding]:
            raise SystemExit("rl/encoding.js version %d is %s, rl/ppo.py expects %s"
                             % (args.encoding, self.layout, ENCODINGS[args.encoding]))
        self.net = make_net(args, self.layout, device)
        self.opt = torch.optim.Adam(self.net.parameters(), lr=args.lr, eps=1e-5)
        self.league = League(args, self.layout, device)
        self.anchor = None     # (path, network) saved when the league stage began
        self.previous = None   # network at the previous evaluation
        self.run_start = None  # network when this run started
        if checkpoint:
            self.net.load_state_dict(c["net"])
            if c.get("opt"):   # (none after --to-encoding: the network's shape changed, Adam starts over)
                self.opt.load_state_dict(c["opt"])
            for path in c.get("league", []):
                if os.path.exists(path):
                    self.league.add_recent(path)
            for path in c.get("hall", []):
                if os.path.exists(path):
                    self.league.add_hall(path)
            for path in args.hall_nets:
                if path not in [p for p, _ in self.league.hall]:
                    self.league.add_hall(path)
            if c.get("anchor") and os.path.exists(c["anchor"]):
                self.anchor = (c["anchor"], self.league.load(c["anchor"]))
        self.opponents = [None] * args.envs  # per env: the network its current self-play game is against
        self.env.opponent = opponent_fn(self.opponents, self.net, device, args.amp)
        self.env.on_new_game = self.new_game
        self.recent = collections.defaultdict(lambda: collections.deque(maxlen=args.window))
        self.lengths = collections.deque(maxlen=500)
        self.log = CsvLog(os.path.join(args.out, "log.csv"), LOG_FIELDS)
        self.eval_log = CsvLog(os.path.join(args.out, "eval.csv"), EVAL_FIELDS)

    def new_game(self, i):
        self.opponents[i] = self.league.pick(self.rng) if self.kinds[i] == "self" else None

    def game_end(self, i, info):
        self.games += 1
        self.recent[game_kind(info)].append(info["outcome"])
        self.lengths.append(info["episode"]["l"])

    def advance_orders(self):
        """Lets Black give orders once it has learned to play without them (see the module docstring)."""
        args = self.args
        if args.orders_for_black or self.stage != "league" or args.black_orders == "never":
            return
        if self.orders_start == 0:
            self.orders_start = self.update
        elapsed, results = self.update - self.orders_start, self.recent["self_b"]
        ready = len(results) >= args.window and rate(results) >= args.black_orders_winrate
        if not (ready and elapsed >= args.black_orders_min_updates) and elapsed < args.black_orders_max_updates:
            return
        args.orders_for_black = True
        self.env.configure({"blackOrders": True})
        print("update %d: Black may give orders now (%s; self-play as Black %s over %d games)"
              % (self.update, "wins enough" if ready else "update limit",
                 "%.2f" % rate(results) if results else "-", len(results)), flush=True)

    def run(self):
        args = self.args
        with open(os.path.join(args.out, "args_%06d.json" % self.update), "w") as f:
            json.dump(vars(args), f, indent=2)
        start_path = os.path.join(args.out, "snapshots", "run_start_%06d.pt" % self.update)
        torch.save(self.net.state_dict(), start_path)
        self.run_start = self.league.load(start_path)
        print("run folder %s\ndevice %s | %d envs on %d workers | %s parameters | stage %s from update %d | amp %s"
              % (args.out, self.device, args.envs, args.workers, format(sum(p.numel() for p in self.net.parameters()), ","),
                 self.stage, self.update, args.amp), flush=True)
        self.league.refresh(self.rng)
        rollout, runner = Rollout(args.steps, self.env, self.device), Runner(self.env, self.device, amp=args.amp)
        start, eval_seconds, start_steps = time.time(), 0.0, self.steps
        try:
            while time.time() - start < args.minutes * 60:
                self.update += 1
                self.schedule(start)
                if self.update % args.refresh_opponents == 0:
                    self.league.refresh(self.rng)
                runner.collect(self.net, rollout, self.game_end)
                self.steps += args.envs * args.steps
                stats = ppo_update(self.net, self.opt, rollout, gamma=args.gamma, lam=args.lam, clip=args.clip,
                                   epochs=args.epochs, minibatch=args.minibatch, entropy_coef=self.entropy_coef,
                                   amp=args.amp)
                self.advance_stage()
                self.advance_orders()
                self.schedule_shaping()
                self.schedule_resource_bonus()
                self.schedule_merge_bonus()
                if self.update % args.snapshot_every == 0:
                    self.snapshot()
                if self.update % args.log_every == 0:
                    speed = (self.steps - start_steps) / max(1e-9, time.time() - start - eval_seconds)
                    self.write_log(stats, speed, start)
                if self.update % args.eval_every == 0:
                    t = time.time()
                    self.evaluate(start)
                    eval_seconds += time.time() - t
        finally:
            self.save(os.path.join(args.out, "latest.pt"))
            torch.save(self.net.state_dict(), os.path.join(args.out, "final.pt"))
            self.env.close()
        print("stopped at update %d: %.2fM steps, %d games, stage %s. Run folder: %s"
              % (self.update, self.steps / 1e6, self.games, self.stage, args.out), flush=True)

    def schedule(self, start):
        """Learning rate and entropy bonus move linearly to their end values over --minutes."""
        args = self.args
        progress = min(1.0, (time.time() - start) / (args.minutes * 60))
        for group in self.opt.param_groups:
            group["lr"] = args.lr + (args.lr_end - args.lr) * progress
        self.entropy_coef = args.entropy + (args.entropy_end - args.entropy) * progress

    def advance_stage(self):
        args, stage = self.args, self.stage
        if stage not in NEXT_STAGE:
            return
        elapsed = self.update - self.stage_start
        results = self.recent[stage]
        threshold = {"easy": args.promote_easy, "hard": args.promote_hard}[stage]
        won = len(results) >= args.window and rate(results) >= threshold and elapsed >= args.min_stage_updates
        if not won and elapsed < args.max_stage_updates:
            return
        self.stage, self.stage_start = NEXT_STAGE[stage], self.update
        self.kinds[:] = split(args.envs, MIX[self.stage])
        for kind in sorted(set(self.kinds)):
            self.env.configure(env_config(kind, args, self.shaping, resource=self.resource_bonus, merge=self.merge_bonus,
                                          bishop=self.bishop_bonus, rook=self.rook_bonus, strip=self.strip_bonus,
                                          elixir_unit=self.elixir_unit_bonus, research=self.research_bonus),
                               [i for i, k in enumerate(self.kinds) if k == kind])
        if self.stage == "league":
            path = os.path.join(args.out, "snapshots", "league_start.pt")
            torch.save(self.net.state_dict(), path)
            self.anchor = (path, self.league.load(path))
        print("update %d: promoted to %s (%s win rate %.2f over the last %d games%s)"
              % (self.update, self.stage, stage, rate(results), len(results), "" if won else "; stage time limit"),
              flush=True)

    def schedule_shaping(self):
        args, target = self.args, self.args.shaping
        if self.stage == "league":
            target *= max(0.0, 1.0 - (self.update - self.stage_start) / max(1, args.shaping_anneal))
        if abs(target - self.shaping) >= 0.01 or (target == 0.0 and self.shaping != 0.0):
            self.shaping = round(target, 4)
            self.env.configure({"shaping": self.shaping})

    def schedule_resource_bonus(self):
        """--resource-bonus fades linearly to 0 over --resource-anneal updates from this run's start."""
        args = self.args
        if not args.resource_bonus:
            return
        target = args.resource_bonus * max(0.0, 1.0 - (self.update - self.resource_start) / max(1, args.resource_anneal))
        if abs(target - self.resource_bonus) >= 0.02 * args.resource_bonus or (target == 0.0 and self.resource_bonus != 0.0):
            self.resource_bonus = round(target, 6)
            self.env.configure({"resourceBonus": self.resource_bonus})

    def schedule_merge_bonus(self):
        """--merge-bonus, --bishop-bonus, --rook-bonus, --strip-bonus, --elixir-unit-bonus and --research-bonus fade linearly to 0 over
        --merge-anneal updates from this run's start."""
        args = self.args
        knobs = (("merge_bonus", "mergeBonus", args.merge_bonus), ("bishop_bonus", "bishopBonus", args.bishop_bonus),
                 ("rook_bonus", "rookBonus", args.rook_bonus),
                 ("strip_bonus", "stripBonus", args.strip_bonus), ("elixir_unit_bonus", "elixirUnitBonus", args.elixir_unit_bonus),
                 ("research_bonus", "researchBonus", args.research_bonus))
        if not any(full for _, _, full in knobs):
            return
        left = max(0.0, 1.0 - (self.update - self.resource_start) / max(1, args.merge_anneal))
        for name, key, full in knobs:
            now, target = getattr(self, name), full * left
            if full and (abs(target - now) >= 0.02 * full or (target == 0.0 and now != 0.0)):
                setattr(self, name, round(target, 6))
                self.env.configure({key: getattr(self, name)})

    def snapshot(self):
        path = os.path.join(self.args.out, "snapshots", "update_%06d.pt" % self.update)
        torch.save(self.net.state_dict(), path)
        self.league.add_recent(path)
        if self.args.hall_every and self.update % self.args.hall_every == 0:
            self.league.add_hall(path)
        self.save(os.path.join(self.args.out, "latest.pt"))

    def save(self, path):
        state = {"net": self.net.state_dict(), "opt": self.opt.state_dict(), "update": self.update,
                 "steps": self.steps, "games": self.games, "stage": self.stage, "stage_start": self.stage_start,
                 "shaping": self.shaping, "league": [p for p, _ in self.league.recent],
                 "hall": [p for p, _ in self.league.hall],
                 "anchor": self.anchor[0] if self.anchor else None, "encoding": self.args.encoding,
                 "orders_for_black": self.args.orders_for_black, "orders_start": self.orders_start,
                 "args": vars(self.args)}
        torch.save(state, path + ".tmp")
        os.replace(path + ".tmp", path)

    def write_log(self, stats, speed, start):
        r = self.recent
        row = {"minutes": (time.time() - start) / 60, "update": self.update, "steps": self.steps,
               "steps_per_s": round(speed), "stage": self.stage, "black_orders": int(self.args.orders_for_black),
               "shaping": self.shaping, "resource_bonus": self.resource_bonus, "merge_bonus": self.merge_bonus,
               "bishop_bonus": self.bishop_bonus, "rook_bonus": self.rook_bonus, "strip_bonus": self.strip_bonus,
               "elixir_unit_bonus": self.elixir_unit_bonus, "research_bonus": self.research_bonus,
               "lr": self.opt.param_groups[0]["lr"], "entropy_coef": self.entropy_coef, "games": self.games,
               "win_easy": rate(r["easy"]), "win_hard": rate(r["hard"]), "win_scripted": rate(r["scripted"]),
               "win_self_w": rate(r["self_w"]), "win_self_b": rate(r["self_b"]),
               "draws": rate([o for d in r.values() for o in d], 0),
               "moves_per_game": float(np.mean(self.lengths)) if self.lengths else float("nan")}
        row.update({k: stats[k] for k in ("entropy", "value_loss", "approx_kl", "clip_frac")})
        self.log.write(row)
        show = lambda x: "  - " if x != x else "%.2f" % x
        print("upd %5d | %6.2fM steps | %5d/s | %-8s | lr %.1e | win easy %s hard %s scripted %s self W %s B %s"
              " | draws %s | moves %5.1f | entropy %.2f kl %.3f%s"
              % (self.update, self.steps / 1e6, speed, self.stage, row["lr"], show(row["win_easy"]),
                 show(row["win_hard"]), show(row["win_scripted"]), show(row["win_self_w"]), show(row["win_self_b"]),
                 show(row["draws"]),
                 row["moves_per_game"], stats["entropy"], stats["approx_kl"],
                 (" | resource bonus %.4f" % self.resource_bonus if self.args.resource_bonus else "")
                 + (" | merge bonus %.4f" % self.merge_bonus if self.args.merge_bonus else "")
                 + (" | bishop bonus %.4f" % self.bishop_bonus if self.args.bishop_bonus else "")
                 + (" | rook bonus %.4f" % self.rook_bonus if self.args.rook_bonus else "")
                 + (" | strip bonus %.4f" % self.strip_bonus if self.args.strip_bonus else "")
                 + (" | elixir-unit bonus %.4f" % self.elixir_unit_bonus if self.args.elixir_unit_bonus else "")
                 + (" | research bonus %.4f" % self.research_bonus if self.args.research_bonus else "")), flush=True)

    def evaluate(self, start):
        args = self.args
        by_color = lambda info: "as White" if info["agent"] == "w" else "as Black"
        # the scripted AI plays a different strategy each game (rl/scripted.js PROFILES): split by both
        by_color_and_strategy = lambda info: [by_color(info), info["scenario"]["strategy"]]
        suites = [("easy", env_config("easy", args, 0.0), None, 1.0, lambda info: None),
                  ("hard", env_config("hard", args, 0.0), None, 1.0, lambda info: info["scenario"]["strategy"]),
                  ("scripted", env_config("scripted", args, 0.0, black=0.5), None, 1.0, by_color_and_strategy)]
        if self.stage == "league":
            self_play = env_config("self", args, 0.0, black=0.5)
            if self.anchor:
                suites.append(("vs league start", self_play, self.anchor[1], 1.0, by_color))
            suites.append(("vs run start", self_play, self.run_start, 1.0, by_color))
            suites.append(("vs run start, greedy", self_play, self.run_start, 0.0, by_color))
            if self.previous is not None:
                suites.append(("vs previous eval", self_play, self.previous, 1.0, by_color))
        parts = []
        for name, config, opponent, temperature, group in suites:
            results = play_evaluation(self.net, args, self.device, config, opponent, temperature)
            groups = collections.defaultdict(list)
            for info in results:
                groups["all"].append(info["outcome"])
                keys = group(info)
                for key in ([keys] if isinstance(keys, str) else keys or []):
                    if key is not None:
                        groups[key].append(info["outcome"])
            for key, outcomes in groups.items():
                self.eval_log.write({"minutes": (time.time() - start) / 60, "update": self.update, "steps": self.steps,
                                     "stage": self.stage, "suite": name, "group": key, "games": len(outcomes),
                                     "win": rate(outcomes, 1), "loss": rate(outcomes, -1), "draw": rate(outcomes, 0)})
            detail = ", ".join("%s %.2f" % (k, rate(v)) for k, v in sorted(groups.items()) if k != "all")
            parts.append("%s %.2f%s" % (name, rate(groups["all"]), " (%s)" % detail if detail else ""))
        print("eval @ update %d, win rates: %s" % (self.update, " | ".join(parts)), flush=True)
        if self.stage == "league":
            self.previous = make_net(args, self.layout, self.device)
            self.previous.load_state_dict(self.net.state_dict())
            self.previous.eval()


def parse_args():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--minutes", type=float, default=60, help="wall-clock time for this run")
    p.add_argument("--out", help="run folder (default: a new folder under %%LOCALAPPDATA%%/semuncraft-rl/runs)")
    p.add_argument("--resume", help="checkpoint to continue from, e.g. <run folder>/latest.pt")
    p.add_argument("--envs", type=int, default=192)
    p.add_argument("--workers", type=int, default=min(28, os.cpu_count() or 1),
                   help="Node worker processes; each step waits for the slowest, so spread the slow scripted games")
    p.add_argument("--steps", type=int, default=64, help="steps per env between updates")
    p.add_argument("--epochs", type=int, default=4)
    p.add_argument("--minibatch", type=int, default=2048)
    p.add_argument("--lr", type=float, default=2.5e-4)
    p.add_argument("--lr-end", type=float, help="learning rate at the end of --minutes (default: constant)")
    p.add_argument("--gamma", type=float, default=0.99)
    p.add_argument("--lam", type=float, default=0.95)
    p.add_argument("--clip", type=float, default=0.2)
    p.add_argument("--entropy", type=float, default=0.01)
    p.add_argument("--entropy-end", type=float, help="entropy bonus at the end of --minutes (default: constant)")
    p.add_argument("--width", type=int, default=96)
    p.add_argument("--blocks", type=int, default=6)
    p.add_argument("--amp", action=argparse.BooleanOptionalAction, default=True, help="bfloat16 mixed precision on CUDA")
    p.add_argument("--channels-last", action=argparse.BooleanOptionalAction, default=True)
    p.add_argument("--max-turns", type=int, default=300)
    p.add_argument("--shaping", type=float, default=0.5, help="shaping weight; fades to 0 during the league stage")
    p.add_argument("--draw-penalty", type=float, default=0.0,
                   help="extra cost of a draw, scaled up by any material lead still held at the turn cap (worker.js) - "
                        "against turtling on a winning position instead of finishing it")
    p.add_argument("--turn-penalty", type=float, default=0.0,
                   help="small constant cost of each of the agent's own decisions (worker.js) - winning sooner is "
                        "worth a little more than winning slowly")
    p.add_argument("--shaping-anneal", type=int, default=400, help="league updates over which shaping fades out")
    p.add_argument("--resource-bonus", type=float, default=0.0,
                   help="reward each agent turn per mine or spring it holds beyond the opponent's (worker.js "
                        "resourceBonus), a nudge toward holding the economy; fades to 0 over --resource-anneal "
                        "updates counted from this run's start, a resumed run's too. 0 = off")
    p.add_argument("--resource-anneal", type=int, default=2000, help="updates over which --resource-bonus fades out")
    p.add_argument("--merge-bonus", type=float, default=0.0,
                   help="reward for each of the agent's merges, times what it makes (worker.js mergeBonus: a Knight or Rook 1, "
                        "a Bishop 2, the top tier 3; unsieging takes a Siege's back), a nudge toward merging at all; "
                        "fades to 0 over --merge-anneal updates from this run's start. 0 = off")
    p.add_argument("--merge-anneal", type=int, default=2000, help="updates over which --merge-bonus and --bishop-bonus fade out")
    p.add_argument("--bishop-bonus", type=float, default=0.0,
                   help="what a merge that makes a Bishop pays instead of --merge-bonus's tier (worker.js bishopBonus): "
                        "the bishop is the piece that strips helmets; fades with --merge-bonus. 0 = off")
    p.add_argument("--rook-bonus", type=float, default=0.0,
                   help="what a merge that makes a Rook pays instead of --merge-bonus's tier (worker.js rookBonus): a Mage, "
                        "a Guardian and a Siege all start from a Rook; fades with --merge-bonus. 0 = off")
    p.add_argument("--strip-bonus", type=float, default=0.0,
                   help="reward for each helmet the agent strips with a bishop (worker.js stripBonus); fades with --merge-bonus. 0 = off")
    p.add_argument("--research-bonus", type=float, default=0.0,
                   help="paid for each upgrade the agent starts to research, fading with --merge-anneal (worker.js researchBonus)")
    p.add_argument("--elixir-unit-bonus", type=float, default=0.0,
                   help="reward for each merge that makes a unit costing Elixir, times its weight (worker.js elixirUnitBonus; "
                        "--elixir-unit-weights, by default its Elixir: a Paladin 3, a Mage 2, a Guardian or Siege 1); fades "
                        "with --merge-bonus. 0 = off")
    p.add_argument("--elixir-unit-weights", type=parse_unit_weights, default=None,
                   help="what each unit counts for in --elixir-unit-bonus, e.g. paladin=1,siege=2,guardian=3,mage=4 (worker.js "
                        "elixirUnitWeights; a unit left out counts 0). Default: its Elixir")
    p.add_argument("--window", type=int, default=400, help="recent games per opponent kind for promotion and logs")
    p.add_argument("--promote-easy", type=float, default=0.9, help="win rate against Easy needed to move on")
    p.add_argument("--promote-hard", type=float, default=0.75, help="win rate against Hard needed to move on")
    p.add_argument("--min-stage-updates", type=int, default=30)
    p.add_argument("--max-stage-updates", type=int, default=400, help="move on anyway after this many updates")
    p.add_argument("--league-easy", type=float, default=0.05, help="share of league games against the Easy AI")
    p.add_argument("--league-hard", type=float, default=0.15, help="share of league games against the Hard AI")
    p.add_argument("--league-scripted", type=float, default=0.1,
                   help="share of league games against the scripted AI (the rest is self-play); its games simulate 4x slower")
    p.add_argument("--black-orders", choices=["later", "always", "never"], default="later",
                   help="Black's delayed orders (classic order): left out until Black plays well without them (later), "
                        "allowed from the start (always), or never")
    p.add_argument("--black-orders-winrate", type=float, default=0.35,
                   help="self-play win rate as Black (over --window games) that lets Black give orders")
    p.add_argument("--black-orders-min-updates", type=int, default=300, help="league updates before that can happen")
    p.add_argument("--black-orders-max-updates", type=int, default=3000, help="league updates after which they are allowed anyway")
    p.add_argument("--black-share", type=float, default=0.67,
                   help="how often the agent plays Black where the opponent allows either color (self-play, the scripted AI)")
    p.add_argument("--snapshot-every", type=int, default=50)
    p.add_argument("--pool", type=int, default=10, help="recent snapshots kept as self-play opponents")
    p.add_argument("--latest-prob", type=float, default=0.5, help="share of self-play games against the current network")
    p.add_argument("--hall-every", type=int, default=0, help="snapshots at multiples of this update join a permanent hall of fame (0 = off)")
    p.add_argument("--hall-nets", nargs="*", default=[],
                   help="networks (.pt) that join the hall of fame at the start, so a run also meets other runs' styles")
    p.add_argument("--hall-prob", type=float, default=0.2, help="share of self-play games against the hall of fame")
    p.add_argument("--active-opponents", type=int, default=4, help="recent snapshots in play at a time")
    p.add_argument("--refresh-opponents", type=int, default=10, help="updates between picking new snapshots to play")
    p.add_argument("--eval-every", type=int, default=200)
    p.add_argument("--eval-games", type=int, default=100)
    p.add_argument("--eval-workers", type=int, default=8)
    p.add_argument("--log-every", type=int, default=10)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--encoding", type=int, default=LATEST_ENCODING, choices=sorted(ENCODINGS),
                   help="rl/encoding.js version for a new run (a resumed run keeps its own)")
    p.add_argument("--to-encoding", type=int, choices=sorted(ENCODINGS),
                   help="with --resume: grow the checkpoint's network into this newer encoding first (upgrade_state "
                        "in rl/ppo.py: the new channels and slots start at nought, the optimizer starts over, and the "
                        "league's older snapshots are grown the same way as they load)")
    p.add_argument("--new-bias", type=float,
                   help="with --to-encoding: the bias its new action slots start at (default: an old slot's average). A trained "
                        "network's own choices score far higher, so new actions are hardly ever tried unless this is raised")
    return p.parse_args()


def main():
    args = parse_args()
    args.lr_end = args.lr if args.lr_end is None else args.lr_end
    args.entropy_end = args.entropy if args.entropy_end is None else args.entropy_end
    if not 0 <= args.black_share <= 1:
        raise SystemExit("--black-share must be between 0 and 1")
    others = args.league_easy + args.league_hard + args.league_scripted
    if others > 1:
        raise SystemExit("--league-easy, --league-hard and --league-scripted add up to more than 1")
    MIX["league"] = {"easy": args.league_easy, "hard": args.league_hard, "scripted": args.league_scripted,
                     "self": 1.0 - others}
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    torch.backends.cudnn.benchmark = True
    checkpoint = torch.load(args.resume, map_location=device, weights_only=True) if args.resume else None
    if checkpoint:
        # the network's shape is fixed by the checkpoint, and so is the encoding it sees and acts in (the
        # runs before encoding 2 saved none)
        args.width, args.blocks = checkpoint["args"]["width"], checkpoint["args"]["blocks"]
        args.encoding = checkpoint.get("encoding", 1)
        if args.to_encoding and args.to_encoding != args.encoding:
            checkpoint["net"] = upgrade_state(checkpoint["net"], args.to_encoding, args.new_bias)
            checkpoint["opt"] = None
            print("grew the network from encoding %d into %d" % (args.encoding, args.to_encoding), flush=True)
            args.encoding = checkpoint["encoding"] = args.to_encoding
        if args.encoding != LATEST_ENCODING:
            print("note: this checkpoint plays encoding %d; the latest is %d, and only a new run trains on it"
                  % (args.encoding, LATEST_ENCODING), flush=True)
        args.out = args.out or os.path.dirname(os.path.abspath(args.resume))
    if not args.out:
        root = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
        args.out = os.path.join(root, "semuncraft-rl", "runs", datetime.datetime.now().strftime("%Y-%m-%d_%H%M%S"))
    os.makedirs(os.path.join(args.out, "snapshots"), exist_ok=True)
    Trainer(args, device, checkpoint).run()


if __name__ == "__main__":
    main()
