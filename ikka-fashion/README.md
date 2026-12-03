# Ikka Fashion — Durgapur Women's Fashion & Botanical Beauty

Full-stack women's ethnic fashion and clean beauty storefront built for India (Durgapur, West Bengal 713217) with INR pricing, transparent GST breakdown, Razorpay test-mode & Cash on Delivery checkout, Firebase Firestore persistence & security rules, and an Express API server.

## Quick Start

1. Copy `.env.example` to `.env` and fill in optional integration keys (Razorpay test keys, SMTP credentials, or `ADMIN_PASSCODE`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server (Express API + Vite on port 3000):
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Features Included
- **Storefront & Catalog**: 10 curated fashion and beauty products in INR with MRP, discount percentage, stock status, shade swatches, and size selectors.
- **Cart & Checkout**: Persistent `localStorage` cart & wishlist, server-side pricing/coupon/GST calculation (`IKKA10`, `DURGAPUR15`, `FESTIVE500`), Razorpay test-mode payment + HMAC signature verification, and Cash on Delivery (COD).
- **Authentication & Account**: Scrypt-hashed email/password login with `HttpOnly` JWT cookies, Google Sign-In via Firebase Auth, saved Indian addresses, and order history.
- **Order Tracking**: 5-stage live tracking timeline (`Placed` -> `Confirmed` -> `Packed` -> `Shipped` -> `Delivered`). Try sample order `IKKA-2026-1042`.
- **Admin Dashboard (`/admin`)**: Protected by store owner Google account or first-run admin passcode; manage sales stats, catalog SKUs, stock, order statuses, AWB tracking numbers, and coupons.
- **SEO**: Per-page titles/descriptions, OpenGraph tags, `Product`, `LocalBusiness`, and `FAQPage` JSON-LD, plus dynamic `/sitemap.xml` and `/robots.txt`.
