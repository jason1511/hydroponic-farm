import { useEffect, useState, type FormEvent } from 'react'
import { initialCatalogue, type Catalogue } from './data/catalogue'
import './admin.css'

const contactLabels = {
  location: 'Alamat kebun',
  whatsapp: 'Tautan WhatsApp',
  instagram: 'Tautan Instagram',
  tiktok: 'Tautan TikTok',
} satisfies Record<keyof Catalogue['contact'], string>

const contactKeys = Object.keys(contactLabels) as (keyof Catalogue['contact'])[]
const sections = ['Produk', 'Perlengkapan', 'Kontak'] as const
const endpoint = '/api/admin/catalogue'

type Snapshot = { catalogue: Catalogue; revision: number; canPublish: boolean; canUpload: boolean }

async function loadSnapshot(response: Response): Promise<Snapshot> {
  if (response.redirected || !response.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('Sesi berakhir atau layanan admin belum tersedia. Muat ulang halaman.')
  }
  const data = await response.json()
  if (!response.ok) throw new Error(data.error ?? 'Data tidak dapat dimuat.')
  return data as Snapshot
}

export default function Admin() {
  const [section, setSection] = useState<(typeof sections)[number]>('Produk')
  const [snapshot, setSnapshot] = useState<Snapshot | null>(
    import.meta.env.DEV ? { catalogue: initialCatalogue, revision: 0, canPublish: false, canUpload: false } : null,
  )
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (import.meta.env.DEV) return
    const controller = new AbortController()
    void fetch(endpoint, { signal: controller.signal })
      .then(loadSnapshot)
      .then(setSnapshot)
      .catch((error: Error) => {
        if (!controller.signal.aborted) setStatus(error.message)
      })
    return () => controller.abort()
  }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!snapshot?.canPublish || saving) return
    const fields = new FormData(event.currentTarget)
    const form = new FormData()
    const catalogue = {
      products: snapshot.catalogue.products.map((product, index) => {
        const photo = fields.get(`photo-${index}`)
        if (photo instanceof File && photo.size) form.set(`photo-${index}`, photo)
        return {
          ...product,
          name: String(fields.get(`product-name-${index}`)).trim(),
          description: String(fields.get(`product-description-${index}`)).trim(),
        }
      }),
      supplies: snapshot.catalogue.supplies.map((_, index) => ({
        name: String(fields.get(`supply-name-${index}`)).trim(),
        url: String(fields.get(`supply-url-${index}`)).trim(),
      })),
      contact: { ...snapshot.catalogue.contact },
    }
    for (const key of contactKeys) catalogue.contact[key] = String(fields.get(key)).trim()
    form.set('catalogue', JSON.stringify(catalogue))
    form.set('revision', String(snapshot.revision))
    setSaving(true)
    setStatus('')
    try {
      setSnapshot(await loadSnapshot(await fetch(endpoint, { method: 'PUT', body: form })))
      setStatus('Perubahan telah dipublikasikan.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Perubahan tidak dapat disimpan.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="admin page-width">
      <header className="admin-header">
        <div>
          <h1>Kelola Brans Farm</h1>
          {import.meta.env.DEV && <p>Pratinjau lokal. Perubahan belum bisa dipublikasikan.</p>}
        </div>
        <div className="admin-actions">
          <a className="text-link" href="/">Lihat situs</a>
          {!import.meta.env.DEV && <form method="post" action="/admin/logout"><button type="submit" className="text-link admin-logout">Keluar</button></form>}
        </div>
      </header>

      {snapshot && (
        <>
          <nav className="admin-nav" aria-label="Bagian admin">
            {sections.map((label) => (
              <button key={label} type="button" aria-pressed={section === label} onClick={() => setSection(label)}>
                {label}
              </button>
            ))}
          </nav>

          {!import.meta.env.DEV && !snapshot.canPublish && <p>Mode pratinjau. Hubungkan D1 untuk menyimpan perubahan.</p>}
          <form key={snapshot.revision} onSubmit={save} noValidate>
            <fieldset className="admin-fields" disabled={saving}>
              <section className="admin-section" hidden={section !== 'Produk'} aria-label="Produk">
                {snapshot.catalogue.products.map((product, index) => (
                  <fieldset key={index}>
                    <legend>{product.name}</legend>
                    <img className="admin-photo" src={product.image} alt="" width={128} height={96} />
                    <label>Nama produk <input name={`product-name-${index}`} maxLength={100} defaultValue={product.name} /></label>
                    <label>Deskripsi <textarea name={`product-description-${index}`} rows={3} maxLength={500} defaultValue={product.description} /></label>
                    <label>Ganti foto (JPG, PNG, atau WebP hingga 2 MB)
                      <input disabled={!snapshot.canPublish || !snapshot.canUpload} type="file" name={`photo-${index}`} accept="image/jpeg,image/png,image/webp" />
                    </label>
                  </fieldset>
                ))}
              </section>

              <section className="admin-section" hidden={section !== 'Perlengkapan'} aria-label="Perlengkapan">
                {snapshot.catalogue.supplies.map((supply, index) => (
                  <fieldset key={index}>
                    <legend>{supply.name}</legend>
                    <label>Nama perlengkapan <input name={`supply-name-${index}`} maxLength={100} defaultValue={supply.name} /></label>
                    <label>Tautan <input name={`supply-url-${index}`} type="url" maxLength={2048} defaultValue={supply.url} /></label>
                  </fieldset>
                ))}
              </section>

              <section className="admin-section" hidden={section !== 'Kontak'} aria-label="Kontak">
                <fieldset>
                  <legend>Informasi kontak</legend>
                  {contactKeys.map((key) => (
                    <label key={key}>
                      {contactLabels[key]}
                      <input name={key} type={key === 'location' ? 'text' : 'url'} defaultValue={snapshot.catalogue.contact[key]} />
                    </label>
                  ))}
                </fieldset>
              </section>
            </fieldset>
            <button className="button admin-save" disabled={saving || !snapshot.canPublish} type="submit">
              {saving ? 'Menyimpan…' : 'Simpan dan Publikasikan'}
            </button>
          </form>
        </>
      )}
      <p role="status">{status || (!snapshot ? 'Memuat data…' : '')}</p>
    </main>
  )
}
