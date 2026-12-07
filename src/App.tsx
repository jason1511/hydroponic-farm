import { useEffect, useState } from 'react'
import { initialCatalogue, type Catalogue } from './data/catalogue'

const copyrightYear = new Date().getFullYear()

export default function App() {
  const [{ products, supplies, contact, contactLinks = [] }, setCatalogue] = useState(initialCatalogue)

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/catalogue', { signal: controller.signal })
      .then(async (response) => {
        if (response.ok && response.headers.get('Content-Type')?.includes('application/json')) {
          setCatalogue(await response.json() as Catalogue)
        }
      })
      .catch(() => {
        // The bundled catalogue is available if the API cannot be reached.
      })
    return () => controller.abort()
  }, [])

  const socialLinks = [
    { label: 'WhatsApp', icon: '/icons/whatsapp.svg', url: contact.whatsapp },
    { label: 'Instagram', icon: '/icons/instagram.svg', url: contact.instagram },
    { label: 'TikTok', icon: '/icons/tiktok.svg', url: contact.tiktok },
  ].filter(({ url }) => url)
  const hasContact = Boolean(contact.location || socialLinks.length || contactLinks.length)

  return (
    <>
      <header className="site-header">
        <nav className="page-width header-content" aria-label="Navigasi utama">
          <div className="nav-links nav-links-start">
            <a href="#beranda">Beranda</a>
            {products.length > 0 && <a href="#produk">Produk</a>}
          </div>
          <a className="brand" href="#beranda">
            <img src="/logo.jpg" alt="" width={52} height={52} />
            Brans Farm
          </a>
          <div className="nav-links nav-links-end">
            <a href="#tentang">Tentang Kebun</a>
            {hasContact && <a href="#kontak">Kontak</a>}
          </div>
        </nav>
      </header>

      <main id="beranda">
        <section className="farm-intro" aria-labelledby="intro-heading">
          <div className="page-width intro-copy">
            <h1 id="intro-heading">Sayuran hidroponik <span>dari Lumajang.</span></h1>
            <p>Panen segar dari kebun Brans Farm.</p>
            <div className="intro-actions">
              {contact.whatsapp && <a className="button" href={contact.whatsapp}>
                <img className="social-icon" src="/icons/whatsapp.svg" alt="" width={20} height={20} />
                Pesan via WhatsApp
              </a>}
              {products.length > 0 && <a className="text-link" href="#produk">Lihat Produk <span aria-hidden="true">↓</span></a>}
            </div>
          </div>
        </section>

        {products.length > 0 && <section className="page-width products" id="produk" aria-labelledby="products-heading">
          <h2 id="products-heading">Produk Kami</h2>
          <div className="product-grid">
            {products.map(({ name, description, image }, index) => {
              const message = `Halo Brans Farm, saya ingin tanya stok dan harga ${name}.`

              return (
                <article className={image ? "product-card product-card-with-photo" : "product-card"} key={index}>
                  {image && <img className="product-photo" src={image} alt="" width={640} height={480} loading="lazy" />}
                  <div className="product-copy">
                    <h3>{name}</h3>
                    <p>{description}</p>
                    {contact.whatsapp && <a className="text-link" href={`${contact.whatsapp}?text=${encodeURIComponent(message)}`}>
                      <img className="social-icon" src="/icons/whatsapp.svg" alt="" width={18} height={18} />
                      Tanya Stok &amp; Harga <span aria-hidden="true">↗</span>
                    </a>}
                  </div>
                </article>
              )
            })}
          </div>
        </section>}

        <section className="farm-story" id="tentang" aria-labelledby="about-heading">
          <div className="page-width farm-story-content">
            <div>
              <h2 id="about-heading">Tentang Kebun</h2>
              <p>Brans Farm membudidayakan sawi dan selada secara hidroponik{contact.location && ` di ${contact.location}`}.</p>
            </div>
            <img
              src="/images/kebun-hidroponik.webp"
              alt="Deretan sayuran yang tumbuh di instalasi hidroponik"
              width={540}
              height={720}
              loading="lazy"
            />
          </div>
        </section>

        {supplies.length > 0 && <div className="farm-details">
          <div className="page-width">
            <section aria-labelledby="supplies-heading">
              <h2 id="supplies-heading">Perlengkapan Hidroponik</h2>
              <ul className="supply-links">
                {supplies.map(({ name, url }, index) => (
                  <li key={index}>
                    <a className="text-link" href={url}>{name} <span aria-hidden="true">↗</span></a>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>}
      </main>

      <footer className="farm-contact" id="kontak">
        <div className="page-width footer-content">
          {hasContact && <div>
            <h2>Kontak Brans Farm</h2>
            {contact.location && <p>{contact.location}</p>}
          </div>}
          {(socialLinks.length > 0 || contactLinks.length > 0) && <ul className="social-links">
            {socialLinks.map(({ label, icon, url }) => (
              <li key={label}>
                <a className="social-button" href={url}>
                  <img className="social-icon" src={icon} alt="" width={20} height={20} />
                  {label}
                </a>
              </li>
            ))}
            {contactLinks.map(({ name, url }, index) => (
              <li key={index}><a className="social-button" href={url}>{name}</a></li>
            ))}
          </ul>}
          <small style={{ flexBasis: '100%' }}>© {copyrightYear} Brans Farm</small>
        </div>
      </footer>
    </>
  )
}
