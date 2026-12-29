// Shows what players wrote in Settings → Comment (server/utils/comments.js), newest first.
// Run in this folder, on a computer signed in to the game's Cloudflare account with wrangler:
//   node read-comments.js [how many, 30 if left out] [--local for wrangler dev's own]
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2), many = Math.max(1, parseInt(args.find(a => /^\d+$/.test(a)) || '30', 10));
const here = import.meta.dirname, home = process.env.LOCALAPPDATA || '';
const wrangler = [path.join(home, 'Programs/wrangler/node_modules/wrangler/bin/wrangler.js'), path.join(here, 'node_modules/wrangler/bin/wrangler.js')].find(existsSync);
if (!wrangler) { console.error('wrangler was not found'); process.exit(1); }

let out;
try {
  out = execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'semuncraft-comments', args.includes('--local') ? '--local' : '--remote', '--json',
    '--command', 'SELECT at, words, name, account, version FROM comments ORDER BY at DESC LIMIT ' + many], { cwd: here, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
} catch (e) {
  if (!/no such table/.test(String(e.stdout) + e.stderr)) { console.error(String(e.stdout) + e.stderr); process.exit(1); }
  out = '[{"results":[]}]';   // nobody has written yet
}
const list = JSON.parse(out.slice(out.indexOf('[')))[0].results;
if (!list.length) console.log('No comments yet.');
for (const c of list) console.log(new Date(c.at).toLocaleString() + '  ' + c.name + (c.account ? '' : ' (guest)') + '  [' + c.version + ']\n  ' + c.words.replace(/\n/g, '\n  ') + '\n');
