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

## Enable the admin login

Deploy the Worker, then set a unique, randomly generated admin password of 20–256 characters:

```sh
npx wrangler secret put ADMIN_PASSWORD
```

Enter the password at the prompt. Open `/admin` and sign in. The dashboard shows the bundled catalogue until D1 is connected. Changing the password invalidates existing session cookies. `npm run dev` keeps the local editor preview available.

## Connect the D1 database

1. Run `npx wrangler d1 create brans-farm` and copy the database UUID.
2. Add this top-level property to `wrangler.jsonc`, replacing the placeholder:

   ```jsonc
   "d1_databases": [
     { "binding": "DB", "database_name": "brans-farm", "database_id": "<D1 database ID>" }
   ]
   ```

3. Run `npx wrangler d1 migrations apply DB --remote`, then build and deploy.
4. Sign in, edit a field, and publish. The first publication saves the existing catalogue plus your edits in D1.

For photo replacement, create a private Standard R2 bucket named `brans-farm-media`, add the following top-level configuration, and deploy again:

```jsonc
"r2_buckets": [
  { "binding": "MEDIA", "bucket_name": "brans-farm-media" }
]
```

The editor accepts JPG, PNG, and WebP images up to 2 MB each. Catalogue text and link edits can be published once D1 is connected.

In the admin editor, add or remove products, supply links, and additional contact links before publishing. Clear an address or built-in social link to hide it from the public page. An empty catalogue or supply list hides its section.
