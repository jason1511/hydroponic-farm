import { handleAuth, isAdmin, loginPage } from './auth.js'
import { initialCatalogue } from '../src/data/catalogue'

const maxPhotoSize = 2 * 1024 * 1024
const privateHeaders = { 'Cache-Control': 'no-store' }

function json(body, status = 200) {
  return Response.json(body, { status, headers: privateHeaders })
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

function validLinks(links) {
  return Array.isArray(links) && links.every((link) => validText(link?.name, 100) && validLink(link.url))
}

function validate(catalogue, previous) {
  const { products, supplies, contact, contactLinks } = catalogue ?? {}
  const existingPhotos = new Set(previous.products.map(({ image }) => image))
  return Array.isArray(products)
    && products.every((p) => validText(p?.name, 100) && validText(p.description, 500)
      && (p.image === '' || existingPhotos.has(p.image)))
    && validLinks(supplies)
    && (contactLinks === undefined || validLinks(contactLinks))
    && (contact?.location === '' || validText(contact?.location, 300))
    && (contact.whatsapp === '' || validLink(contact.whatsapp, 'wa.me'))
    && (contact.instagram === '' || validLink(contact.instagram, 'www.instagram.com'))
    && (contact.tiktok === '' || validLink(contact.tiktok, 'tiktok.com'))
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
  if (!env.DB) return json({ error: 'Penyimpanan belum dikonfigurasi.' }, 503)
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Permintaan ditolak.' }, 403)
  const length = Number(request.headers.get('Content-Length'))
  if (!length || length > 16 * 1024 * 1024) {
    return json({ error: 'Ukuran unggahan terlalu besar.' }, 413)
  }

  let form
  let catalogue
  try {
    form = await request.formData()
    const content = form.get('catalogue')
    if (typeof content !== 'string' || new TextEncoder().encode(content).length > 512 * 1024) {
      return json({ error: 'Data katalog terlalu besar.' }, 413)
    }
    catalogue = JSON.parse(content)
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
    if (!env.MEDIA) return json({ error: 'Penyimpanan foto belum dikonfigurasi.' }, 503)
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
  return json({ catalogue, revision: current.revision + 1, canPublish: true, canUpload: Boolean(env.MEDIA) })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const { pathname } = url
    const method = request.method

    if (pathname === '/api/catalogue' && method === 'GET') {
      return json(env.DB ? (await readCatalogue(env)).catalogue : initialCatalogue)
    }
    if (pathname === '/admin/login' || pathname === '/admin/logout') {
      return handleAuth(request, env, pathname === '/admin/login')
    }
    if (pathname === '/admin' || pathname === '/admin/' || pathname === '/api/admin/catalogue') {
      const authenticated = await isAdmin(request, env)
      if (pathname === '/api/admin/catalogue') {
        if (!authenticated) return json({ error: 'Sesi berakhir. Masuk kembali.' }, 401)
        if (method === 'PUT') return save(request, env)
        if (method === 'GET') {
          const snapshot = env.DB ? await readCatalogue(env) : { catalogue: initialCatalogue, revision: 0 }
          return json({ ...snapshot, canPublish: Boolean(env.DB), canUpload: Boolean(env.MEDIA) })
        }
        return json({ error: 'Metode tidak didukung.' }, 405)
      }
      if (method !== 'GET' && method !== 'HEAD') return new Response(null, { status: 405 })
      if (!authenticated) return loginPage()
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
