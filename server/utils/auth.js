// ── SIGN-IN: CHECKING A PLAYER'S FIREBASE TOKEN ─────────────────────────────
// A player signed in with Google (js/account.js, through Firebase Authentication) proves it with
// a Firebase ID token: a JWT signed by Google, valid for an hour, whose 'sub' is the player's
// account ID. The server checks it the way Firebase's documentation lays out (verify ID tokens
// with a third-party JWT library): RS256, signed by one of Google's published keys, issued for
// this Firebase project and still current. Nothing else of the token is kept.
//
// Where a token arrives: an HTTP request's 'Authorization: Bearer <token>' (the /me endpoints), or a
// WebSocket's protocol list, as 'auth.<token>' beside 'semuncraft' (a browser can't set headers on a
// WebSocket, and this keeps the token out of the address).
//
// Local testing (tests/match-server.test.js against `wrangler dev`): server/.dev.vars sets the
// project to 'semuncraft-test' and AUTH_TEST_JWKS to a test key the tests sign with. That key is
// honoured only for that project, so a deployed server, whose project is the real one, never takes it.

const GOOGLE_KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
export const TEST_PROJECT = 'semuncraft-test';
const SKEW = 60;   // seconds of clock difference allowed

let googleKeys = null, googleKeysUntil = 0;

// Google's current signing keys, kept for as long as Google's own cache header says
async function signingKeys(env) {
  if (env.FIREBASE_PROJECT_ID === TEST_PROJECT && env.AUTH_TEST_JWKS) return JSON.parse(env.AUTH_TEST_JWKS).keys;
  if (googleKeys && Date.now() < googleKeysUntil) return googleKeys;
  const res = await fetch(GOOGLE_KEYS);
  if (!res.ok) throw new Error('signing keys unavailable');
  const maxAge = Number((/max-age=(\d+)/.exec(res.headers.get('cache-control') || '') || [])[1] || 3600);
  googleKeys = (await res.json()).keys;
  googleKeysUntil = Date.now() + maxAge * 1000;
  return googleKeys;
}

function base64urlBytes(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}
function base64urlJson(s) {
  return JSON.parse(new TextDecoder().decode(base64urlBytes(s)));
}

// the token's claims if it is a current Firebase ID token for this project, else null
export async function verifyIdToken(token, env) {
  try {
    const project = env.FIREBASE_PROJECT_ID;
    const parts = String(token || '').split('.');
    if (!project || parts.length !== 3) return null;
    const header = base64urlJson(parts[0]), claims = base64urlJson(parts[1]);
    if (header.alg !== 'RS256' || !header.kid) return null;
    const jwk = (await signingKeys(env)).find(k => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const signed = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, base64urlBytes(parts[2]),
      new TextEncoder().encode(parts[0] + '.' + parts[1]));
    const now = Math.floor(Date.now() / 1000);
    const current = typeof claims.exp === 'number' && claims.exp > now - SKEW
      && typeof claims.iat === 'number' && claims.iat <= now + SKEW
      && (claims.auth_time === undefined || claims.auth_time <= now + SKEW);
    const ours = claims.aud === project && claims.iss === 'https://securetoken.google.com/' + project;
    const who = typeof claims.sub === 'string' && claims.sub.length > 0 && claims.sub.length <= 128;
    return signed && current && ours && who ? claims : null;
  } catch (e) {
    return null;
  }
}

// the token of an HTTP request (Authorization: Bearer) and of a WebSocket (its 'auth.' protocol)
export function bearerToken(request) {
  return (/^Bearer\s+(\S+)$/i.exec(request.headers.get('Authorization') || '') || [])[1] || '';
}
export function offeredProtocols(request) {
  return (request.headers.get('Sec-WebSocket-Protocol') || '').split(',').map(s => s.trim()).filter(Boolean);
}
export function protocolToken(request) {
  const p = offeredProtocols(request).find(s => s.startsWith('auth.'));
  return p ? p.slice(5) : '';
}
