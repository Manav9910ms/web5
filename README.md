# MyShop

A lightweight shop-tools app built with Next.js. The homepage contains only the two requested tools: Barcode Scanner and Add Product.

## Features
- Scan a barcode with the device camera, or enter the code manually.
- Look up registered products by exact barcode.
- Password-protected product registration.
- Duplicate barcode protection.
- Private Vercel Blob storage. Blob access and admin verification happen only on the server.
- Responsive layout for phones and desktop.

## Deploy on Vercel
1. Import `Manav9910ms/web5` into Vercel.
2. Add a Vercel Blob store from the Vercel project Storage tab and connect it to this project. Vercel should add `BLOB_READ_WRITE_TOKEN` automatically.
3. In Project Settings → Environment Variables, add:
   - `ADMIN_PASSWORD`: a strong password used only for product registration.
   - `SESSION_SECRET`: a random secret of at least 32 characters. Generate one with `openssl rand -base64 48`.
4. Redeploy after adding or changing environment variables.

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```
Fill `.env.local` with the three values above. Do not commit real secrets.

## Product fields
Barcode ID, product name, price, quantity, and optional category.

## Storage note
The first version stores the catalogue as one private JSON object at `myshop/products.json` in Vercel Blob. This is suitable for a small shop with one admin entering products at a time. Blob is object storage, not a transactional database: simultaneous product registrations can overwrite one another. If multiple staff need to add products concurrently or the catalogue grows substantially, move the catalogue to a database such as Vercel Postgres/Neon.

## Security
- `BLOB_READ_WRITE_TOKEN`, `ADMIN_PASSWORD`, and `SESSION_SECRET` are server-only.
- Admin sessions use an HTTP-only, SameSite=Strict, signed cookie with an eight-hour expiry.
- Product lookup returns only the exact requested barcode, not the full catalogue.
