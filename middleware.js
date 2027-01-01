// Jelszavas védelem az egész oldalra (Vercel Edge Middleware, függőség nélkül).
// A jelszó a Vercel projekt SITE_PASSWORD környezeti változója — a repóban NINCS benne.
// Jelszó nélkül csak az app ikonjai, a manifest és a sw.js érhető el (nincs bennük adat).
// Sikeres belépés után 1 évig érvényes süti, tehát eszközönként egyszer kell beírni.
export const config = { matcher: '/((?!favicon.ico|sw\\.js$|manifest\\.webmanifest$|icon-[a-z0-9]+\\.png$).*)' };

const COOKIE = 'paper_auth';
const YEAR = 60 * 60 * 24 * 365;

async function token(pw) {
  const data = new TextEncoder().encode('paper-site-v1:' + pw);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function page(error) {
  const html = `<!doctype html><html lang="hu"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Belépés</title><style>
:root{--bg:#ECEEF2;--surface:#fff;--ink:#14161B;--soft:#ECEEF2;--neg:#C92A38;--ac:#2438C9;color-scheme:light dark}
@media(prefers-color-scheme:dark){:root{--bg:#111318;--surface:#1B1E26;--ink:#F2F4F8;--soft:#2A2F3A;--neg:#FF7580;--ac:#93A1FF}}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
form{width:min(380px,calc(100vw - 28px));box-sizing:border-box;display:grid;gap:12px;background:var(--surface);border-radius:28px;padding:32px}
h1{font-size:32px;letter-spacing:-.035em;margin:0 0 6px;font-weight:700}label{font-weight:600}
input,button{font:inherit;height:48px;padding:0 16px;border-radius:12px;border:0;background:var(--soft);color:inherit;min-width:0}
input:focus-visible,button:focus-visible{outline:3px solid var(--ac);outline-offset:3px}
button{background:var(--ink);color:var(--surface);font-weight:600;cursor:pointer}
p{margin:0;color:var(--neg);min-height:1.5em}
</style></head><body><form method="post" action="/__login">
<h1>Belépés</h1>
<label for="pw">Jelszó</label>
<input id="pw" name="password" type="password" autocomplete="current-password" autofocus required>
<button type="submit">Belépés</button>
<p role="alert">${error ? 'Hibás jelszó.' : ''}</p>
</form></body></html>`;
  return new Response(html, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export default async function middleware(request) {
  const pw = process.env.SITE_PASSWORD;
  // Amíg a SITE_PASSWORD nincs beállítva, az oldal védelem nélkül megy tovább (nem áll le); a fejléc jelzi.
  if (!pw) return new Response(null, { headers: { 'x-middleware-next': '1', 'x-site-protection': 'off' } });
  const good = await token(pw);
  const url = new URL(request.url);

  if (url.pathname === '/__login' && request.method === 'POST') {
    const form = await request.formData();
    const given = await token(String(form.get('password') || ''));
    if (!same(given, good)) return page(true);
    return new Response(null, {
      status: 303,
      headers: {
        location: '/',
        'set-cookie': `${COOKIE}=${good}; Path=/; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  }

  const m = (request.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([a-f0-9]{64})'));
  if (m && same(m[1], good)) return new Response(null, { headers: { 'x-middleware-next': '1' } });
  return page(false);
}
