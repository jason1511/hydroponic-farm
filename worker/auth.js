import { SignJWT, jwtVerify } from 'jose'

const cookie = '__Host-brans_admin'
const lifetime = 4 * 60 * 60
const encoder = new TextEncoder()
const cookieFlags = 'Path=/; HttpOnly; Secure; SameSite=Strict'
const headers = { 'Cache-Control': 'no-store' }

function sessionKey(password) {
  return crypto.subtle.digest('SHA-256', encoder.encode('brans-farm/admin-session:' + password))
}

export async function isAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) return false
  const token = request.headers.get('Cookie')?.split(';').map((entry) => entry.trim())
    .find((entry) => entry.startsWith(cookie + '='))?.slice(cookie.length + 1)
  if (!token) return false

  try {
    await jwtVerify(token, new Uint8Array(await sessionKey(env.ADMIN_PASSWORD)), {
      algorithms: ['HS256'],
      issuer: 'brans-farm',
      audience: 'admin',
      requiredClaims: ['exp'],
    })
    return true
  } catch {
    return false
  }
}

export function loginPage(message = '', status = 200) {
  return new Response(`<!doctype html>
<html lang="id">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Masuk | Brans Farm</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 1rem; min-height: 100vh; display: grid; place-items: center; background: #f4f8f5; color: #075438; font: 1rem system-ui, sans-serif; }
  main { width: min(100%, 25rem); background: white; border: 1px solid #d7e1d8; border-radius: 1rem; padding: 1.5rem; }
  h1 { margin: .5rem 0 1rem; }
  input, button { display: block; width: 100%; min-height: 44px; margin: .5rem 0 1rem; padding: .5rem .75rem; font: inherit; border: 1px solid #075438; border-radius: .4rem; }
  button { background: #075438; color: white; font-weight: 700; }
  a { color: inherit; }
</style>
<main>
  <img src="/logo.jpg" width="52" height="52" alt="">
  <h1>Masuk Admin</h1>
  <form method="post" action="/admin/login">
    <label for="password">Kata sandi</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required maxlength="256">
    <button>Masuk</button>
  </form>
  ${message ? `<p role="alert">${message}</p>` : ''}
  <a href="/">Kembali ke Brans Farm</a>
</main>
</html>`, { status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" } })
}

function redirect(setCookie) {
  return new Response(null, {
    status: 303,
    headers: { ...headers, Location: '/admin', 'Set-Cookie': setCookie },
  })
}

export async function handleAuth(request, env, isLogin) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } })
  if (request.headers.get('Origin') !== new URL(request.url).origin) return new Response(null, { status: 403, headers })
  if (!isLogin) return redirect(`${cookie}=; ${cookieFlags}; Max-Age=0`)
  if (!env.ADMIN_PASSWORD || !env.ADMIN_LOGIN_LIMIT) {
    console.error('Admin login configuration incomplete', {
      passwordConfigured: Boolean(env.ADMIN_PASSWORD),
      rateLimiterConfigured: Boolean(env.ADMIN_LOGIN_LIMIT),
    })
    return loginPage('Login admin belum dikonfigurasi.', 503)
  }

  const ip = request.headers.get('CF-Connecting-IP') ?? 'local'
  if (!(await env.ADMIN_LOGIN_LIMIT.limit({ key: ip })).success) {
    return loginPage('Terlalu banyak percobaan. Coba lagi dalam satu menit.', 429)
  }

  const length = Number(request.headers.get('Content-Length'))
  if (!length || length > 4096 || !request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) {
    return loginPage('Permintaan login tidak valid.', 400)
  }
  const password = new URLSearchParams(await request.text()).get('password') ?? ''
  if (password.length > 256) return loginPage('Kata sandi salah.', 401)

  const key = await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
  const expected = await crypto.subtle.sign('HMAC', key, encoder.encode(env.ADMIN_PASSWORD))
  if (!(await crypto.subtle.verify('HMAC', key, expected, encoder.encode(password)))) {
    return loginPage('Kata sandi salah.', 401)
  }
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('brans-farm')
    .setAudience('admin')
    .setExpirationTime(Math.floor(Date.now() / 1000) + lifetime)
    .sign(new Uint8Array(await sessionKey(env.ADMIN_PASSWORD)))
  return redirect(`${cookie}=${token}; ${cookieFlags}; Max-Age=${lifetime}`)
}
