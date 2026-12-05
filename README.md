# Brans Farm

[Visit the live Brans Farm website](https://brans-farm.jasonleonard46.workers.dev/)

Brans Farm’s one-page catalogue for hydroponic vegetables from Lumajang, Jawa Timur. Visitors can browse Sawi Pakcoy, Selada Keriting, and Baby Romaine, ask about stock and prices via WhatsApp, and find hydroponic supplies and social links.

The site uses React, TypeScript, Vite, and Oxlint.

## Run locally

Use Node.js 24 and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm run lint` to check the code and `npm run build` to create the production site in `dist/`. Run `npm run preview` after building to preview that output locally.

## Update the website

| To change | Edit |
| --- | --- |
| Vegetable names, descriptions, or image paths | [`src/data/products.ts`](src/data/products.ts) |
| Hydroponic supply links | [`src/data/supplies.ts`](src/data/supplies.ts) |
| Location, WhatsApp number, or social links | [`src/data/contact.ts`](src/data/contact.ts) |
| Page sections and styles | [`src/App.tsx`](src/App.tsx) and [`src/index.css`](src/index.css) |

Put new product images in `public/images/` and refer to them as `/images/filename.webp` in the product data. After catalogue or contact changes, preview the page at phone width and check the relevant order and contact links.

## Deploy to Cloudflare

[`wrangler.jsonc`](wrangler.jsonc) configures the `brans-farm` Worker to serve the Vite build from `dist/`. Build and deploy from the repository root:

```sh
npm run build
npx wrangler login
npx wrangler deploy
```

If Cloudflare builds from GitHub, set the production branch to `main`, the build command to `npm run build`, and the deploy command to `npx wrangler deploy`. Changes to the catalogue or contact information go live with a deployment.

## License

The original source code uses the [MIT License](LICENSE). The Brans Farm brand, website copy, and photos are outside that license. Third-party marks and assets follow their respective terms.

## Enable the admin dashboard

The live `/admin` uses Cloudflare Access email sign-in. `npm run dev` shows a local UI preview with publishing disabled.

1. Create a Standard R2 bucket named `brans-farm-media` and a D1 database named `brans-farm`.
2. Add the following top-level properties to `wrangler.jsonc`, using the actual D1 database ID.

   ```jsonc
   "d1_databases": [
     { "binding": "DB", "database_name": "brans-farm", "database_id": "<D1 database ID>" }
   ],
   "r2_buckets": [
     { "binding": "MEDIA", "bucket_name": "brans-farm-media" }
   ]
   ```

3. In Cloudflare Zero Trust, create **one** self-hosted Access application with path entries for `/admin`, `/admin/*`, and `/api/admin/*` on the Brans Farm hostname. Allow only the owner and approved admins by email. Use email one-time PIN or an existing identity provider. Keep the catalogue at `/` public. Use the application's same audience for both protected routes.
4. Set `ACCESS_ISSUER` to the Access team URL (for example, `https://your-team.cloudflareaccess.com`, without a trailing slash) and `ACCESS_AUD` to the application audience. Set both through Wrangler or the Worker dashboard.
5. Run `npx wrangler d1 migrations apply DB --remote`, then build and deploy. Check in a private browsing window that the homepage loads and the admin requests require sign-in.

If your Access account cannot add paths on the `workers.dev` hostname, configure the public Worker on a custom domain and use that hostname for the Access application. The Worker denies admin access until it can validate the Access token.

The editor updates existing products and supply links and the public contact details. The initial catalogue comes from the bundled data. Publishing writes the full catalogue to D1, and replacement product images are served through the Worker from the private R2 bucket. Images can be JPG, PNG or WebP, up to 2 MB each.
