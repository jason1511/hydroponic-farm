import { products } from './data/products'
import { supplies } from './data/supplies'
import { contact } from './data/contact'

const orderUrl = contact.whatsapp

export default function App() {
  return (
    <main>
      <section className="farm-intro">
        <img src="/logo.jpg" alt="Brans Farm" width={96} height={96} />
        <h1>Sayuran hidroponik dari Lumajang</h1>
        <a href={orderUrl}>Pesan via WhatsApp</a>
      </section>

      <section className="products" aria-labelledby="products-heading">
        <h2 id="products-heading">Produk Kami</h2>

        <div className="product-grid">
          {products.map(({ name, description }) => {
            const message = `Halo Brans Farm, saya ingin tanya stok dan harga ${name}.`

            return (
              <article className="product-card" key={name}>
                {name === 'Sawi Pakcoy' && (
  <img
    className="product-photo"
    src="/images/sawi-pakcoy.jpg"
    alt="Sawi pakcoy dengan daun hijau dan batang putih"
  />
)}
                <h3>{name}</h3>
                <p>{description}</p>
                <a href={`${orderUrl}?text=${encodeURIComponent(message)}`}>
                  Tanya Stok & Harga
                </a>
              </article>
            )
          })}
        </div>
      </section>
      <section className="products" aria-labelledby="supplies-heading">
  <h2 id="supplies-heading">Perlengkapan Hidroponik</h2>
  <ul className="product-grid supply-links">
    {supplies.map(({ name, url }) => (
      <li className="product-card" key={url}>
        <a href={url}>{name}</a>
      </li>
    ))}
  </ul>
</section>
      <footer className="farm-contact">
  <h2>Kontak Brans Farm</h2>
  <p>{contact.location}</p>
  <ul>
    <li><a href={contact.whatsapp}>WhatsApp</a></li>
    <li><a href={contact.instagram}>Instagram</a></li>
  </ul>
</footer>
    </main>
  )
}