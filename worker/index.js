import { createRemoteJWKSet, jwtVerify } from 'jose'
import { initialCatalogue } from '../src/data/catalogue'

const maxPhotoSize = 2 * 1024 * 1024
const privateHeaders = { 'Cache-Control': 'no-store' }
let keySource

function json(body, status = 200) {
  return Response.json(body, { status, headers: privateHeaders })
}

async function isAdmin(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  const issuer = env.ACCESS_ISSUER
  if (!token || !issuer || !env.ACCESS_AUD) return false

  try {
    if (keySource?.issuer !== issuer) {
      keySource = { issuer, keys: createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer)) }
    }
    const { payload } = await jwtVerify(token, keySource.keys, {
      issuer,
      audience: env.ACCESS_AUD,
      algorithms: ['RS256'],
    })
    return typeof payload.email === 'string' && payload.email.length > 0
  } catch {
    return false
  }
}

async function readCatalogue(env) {
  const row = await env.DB.prepare('SELECT content, revision FROM catalogue WHERE id = 1').first()
  return row ? { catalogue: JSON.parse(row.content), revision: row.revision }
    : { catalogue: initialCatalogue, revision: 0 }
}

function validText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max
}

function validLink(value, host) {
  if (!validText(value, 2048)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && (!host || url.hostname === host)
  } catch {
    return false
  }
}

function validate(catalogue, previous) {
  const { products, supplies, contact } = catalogue ?? {}
  return Array.isArray(products) && products.length === previous.products.length
    && products.every((p, i) => validText(p?.name, 100) && validText(p.description, 500)
      && p.image === previous.products[i].image)
    && Array.isArray(supplies) && supplies.length === previous.supplies.length
    && supplies.every((s) => validText(s?.name, 100) && validLink(s.url))
    && validText(contact?.location, 300)
    && validLink(contact.whatsapp, 'wa.me') && validLink(contact.instagram, 'www.instagram.com')
    && validLink(contact.tiktok, 'tiktok.com')
}

async function photoType(file) {
  if (!(file instanceof File) || file.size > maxPhotoSize) return null
  const data = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (data[0] === 255 && data[1] === 216 && data[2] === 255) return ['jpg', 'image/jpeg']
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => byte === data[i])) return ['png', 'image/png']
  const magic = new TextDecoder().decode(data)
  if (magic.startsWith('RIFF') && magic.endsWith('WEBP')) return ['webp', 'image/webp']
  return null
}

async function save(request, env) {
  if (!env.MEDIA || !env.DB) return json({ error: 'Penyimpanan belum dikonfigurasi.' }, 503)
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Permintaan ditolak.' }, 403)
  const length = Number(request.headers.get('Content-Length'))
  if (!length || length > initialCatalogue.products.length * maxPhotoSize + 65536) {
    return json({ error: 'Ukuran unggahan terlalu besar.' }, 413)
  }

  let form
  let catalogue
  try {
    form = await request.formData()
    catalogue = JSON.parse(form.get('catalogue'))
  } catch {
    return json({ error: 'Data tidak valid.' }, 400)
  }

  const current = await readCatalogue(env)
  if (form.get('revision') !== String(current.revision)) {
    return json({ error: 'Data sudah berubah. Muat ulang halaman sebelum menyimpan.' }, 409)
  }
  if (!validate(catalogue, current.catalogue)) return json({ error: 'Periksa kembali nama, deskripsi, dan tautan.' }, 400)

  const photos = []
  for (const [index, product] of catalogue.products.entries()) {
    const file = form.get(`photo-${index}`)
    if (file === null) continue
    const type = await photoType(file)
    if (!type) return json({ error: 'Gunakan gambar JPG, PNG, atau WebP hingga 2 MB.' }, 400)
    const [extension, contentType] = type
    const key = `${crypto.randomUUID()}.${extension}`
    product.image = `/media/${key}`
    photos.push({ key, file, contentType })
  }

  const uploaded = []
  let changes
  try {
    for (const { key, file, contentType } of photos) {
      await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType } })
      uploaded.push(key)
    }
    const result = await env.DB.prepare(`
      INSERT INTO catalogue (id, content, revision) VALUES (1, ?, 1)
      ON CONFLICT(id) DO UPDATE SET content = excluded.content, revision = catalogue.revision + 1
      WHERE catalogue.revision = ?
    `).bind(JSON.stringify(catalogue), current.revision).run()
    changes = result.meta.changes
  } catch (error) {
    // A database timeout can leave the commit outcome unknown. Keep uploaded objects in that case.
    console.error('Catalogue save failed', error)
    return json({ error: 'Status penyimpanan belum pasti. Muat ulang sebelum mencoba lagi.' }, 503)
  }
  if (!changes) {
    await Promise.allSettled(uploaded.map((key) => env.MEDIA.delete(key)))
    return json({ error: 'Data sudah berubah. Muat ulang halaman sebelum menyimpan.' }, 409)
  }
  return json({ catalogue, revision: current.revision + 1 })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const { pathname } = url
    const method = request.method

    if (pathname === '/api/catalogue' && method === 'GET') {
      return json(env.DB ? (await readCatalogue(env)).catalogue : initialCatalogue)
    }
    if (pathname === '/admin' || pathname === '/admin/' || pathname === '/api/admin/catalogue') {
      if (!(await isAdmin(request, env))) return new Response('Akses admin diperlukan.', { status: 403, headers: privateHeaders })
      if (pathname === '/api/admin/catalogue') {
        if (method === 'PUT') return save(request, env)
        if (method === 'GET' && env.DB) return json(await readCatalogue(env))
        return json({ error: 'Penyimpanan belum tersedia.' }, method === 'GET' ? 503 : 405)
      }
      if (method !== 'GET' && method !== 'HEAD') return new Response(null, { status: 405 })
      const response = await env.ASSETS.fetch(new Request(new URL('/', url), request))
      const headers = new Headers(response.headers)
      headers.set('Cache-Control', 'no-store')
      return new Response(response.body, { status: response.status, headers })
    }
    if (pathname.startsWith('/media/') && (method === 'GET' || method === 'HEAD')) {
      const key = pathname.slice('/media/'.length)
      if (!/^[a-f\d-]{36}\.(?:jpg|png|webp)$/.test(key)) return new Response(null, { status: 404 })
      const object = method === 'HEAD' ? await env.MEDIA?.head(key) : await env.MEDIA?.get(key)
      if (!object) return new Response(null, { status: 404 })
      const headers = new Headers({ 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' })
      object.writeHttpMetadata(headers)
      return new Response('body' in object ? object.body : null, { headers })
    }
    return env.ASSETS.fetch(request)
  },
}
