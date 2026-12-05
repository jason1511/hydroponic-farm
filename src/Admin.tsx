import { useState } from 'react'
import { products } from './data/products'
import { supplies } from './data/supplies'
import { contact } from './data/contact'
import './admin.css'

const contactLabels = {
  location: 'Lokasi kebun',
  whatsapp: 'Tautan WhatsApp',
  instagram: 'Tautan Instagram',
  tiktok: 'Tautan TikTok',
} satisfies Record<keyof typeof contact, string>

const sections = ['Produk', 'Perlengkapan', 'Kontak'] as const

export default function Admin() {
  const [section, setSection] = useState<(typeof sections)[number]>('Produk')

  return (
    <main className="admin page-width">
      <header className="admin-header">
        <div>
          <h1>Kelola Brans Farm</h1>
          <p>Pratinjau lokal. Perubahan di formulir belum bisa disimpan atau dipublikasikan.</p>
        </div>
        <a className="text-link" href="/">Lihat situs</a>
      </header>

      <nav className="admin-nav" aria-label="Bagian admin">
        {sections.map((label) => (
          <button key={label} type="button" aria-pressed={section === label} onClick={() => setSection(label)}>
            {label}
          </button>
        ))}
      </nav>

      <section className="admin-section" hidden={section !== 'Produk'} aria-label="Produk">
        {products.map((product) => (
          <fieldset key={product.name}>
            <legend>{product.name}</legend>
            <label>Nama produk <input defaultValue={product.name} /></label>
            <label>Deskripsi <textarea rows={3} defaultValue={product.description} /></label>
            <label>Lokasi gambar <input defaultValue={product.image} /></label>
          </fieldset>
        ))}
      </section>

      <section className="admin-section" hidden={section !== 'Perlengkapan'} aria-label="Perlengkapan">
        {supplies.map((supply) => (
          <fieldset key={supply.url}>
            <legend>{supply.name}</legend>
            <label>Nama perlengkapan <input defaultValue={supply.name} /></label>
            <label>Tautan <input type="url" defaultValue={supply.url} /></label>
          </fieldset>
        ))}
      </section>

      <section className="admin-section" hidden={section !== 'Kontak'} aria-label="Kontak">
        <fieldset>
          <legend>Informasi kontak</legend>
          {(Object.keys(contactLabels) as (keyof typeof contact)[]).map((key) => (
            <label key={key}>
              {contactLabels[key]}
              <input type={key === 'location' ? 'text' : 'url'} defaultValue={contact[key]} />
            </label>
          ))}
        </fieldset>
      </section>
    </main>
  )
}
