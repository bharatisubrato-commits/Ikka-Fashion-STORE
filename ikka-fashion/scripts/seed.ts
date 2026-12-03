import { INITIAL_COUPONS, INITIAL_PRODUCTS, INITIAL_REVIEWS, SAMPLE_TRACKABLE_ORDERS } from '../src/data/catalog.ts';

async function verifyCatalogSeed() {
  console.log(`Ikka Fashion Seed Check:`);
  console.log(`- Products: ${INITIAL_PRODUCTS.length} items ready (INR pricing, 5% & 12% GST)`);
  console.log(`- Coupons: ${INITIAL_COUPONS.map((c) => c.code).join(', ')}`);
  console.log(`- Reviews: ${INITIAL_REVIEWS.length} verified reviews`);
  console.log(`- Sample trackable order: ${SAMPLE_TRACKABLE_ORDERS[0].orderNumber}`);
}

void verifyCatalogSeed();
