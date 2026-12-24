import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateFinalPrice,
  canonicalizeProductUrl,
  findBestOffer,
  formatINR,
  parsePrice,
  resolveStoreFromUrl,
} from '../src/shared/format.js';

test('parsePrice extracts Indian and decimal currency amounts', () => {
  assert.equal(parsePrice('₹49,999'), 49999);
  assert.equal(parsePrice('Rs. 1,30,900.00'), 130900);
  assert.equal(parsePrice('INR 27,999.50'), 27999.5);
  assert.equal(parsePrice(29999), 29999);
  assert.equal(parsePrice(''), null);
  assert.equal(parsePrice('Out of stock'), null);
  assert.equal(parsePrice(0), null);
});

test('formatINR formats amounts with Indian digit grouping', () => {
  assert.equal(formatINR(49999), '₹49,999');
  assert.equal(formatINR(130900), '₹1,30,900');
});

test('calculateFinalPrice applies formula and flags unknown delivery/coupon as estimates', () => {
  const exact = calculateFinalPrice(50000, 2000, 0, 1000);
  assert.deepEqual(exact, { finalPrice: 47000, isEstimate: false });

  const missingDelivery = calculateFinalPrice(50000, 2000, null, 500);
  assert.deepEqual(missingDelivery, { finalPrice: 47500, isEstimate: true });

  const missingCoupon = calculateFinalPrice(50000, 0, 100, null);
  assert.deepEqual(missingCoupon, { finalPrice: 50100, isEstimate: true });

  const clamped = calculateFinalPrice(1000, 2000, 0, 0);
  assert.deepEqual(clamped, { finalPrice: 0, isEstimate: false });
});

test('findBestOffer selects lowest finalPrice and computes savings', () => {
  const offers = [
    { id: '1', storeName: 'Store A', finalPrice: 31000 },
    { id: '2', storeName: 'Store B', finalPrice: 28500 },
    { id: '3', storeName: 'Store C', finalPrice: 29999 },
  ];
  const { bestOffer, savings } = findBestOffer(offers, 29999);
  assert.equal(bestOffer.id, '2');
  assert.equal(savings, 1499);
});

test('resolveStoreFromUrl recognizes known presets and any arbitrary web store', () => {
  const amazon = resolveStoreFromUrl('https://www.amazon.in/dp/B0EXAMPLE1');
  assert.equal(amazon.isWebPage, true);
  assert.equal(amazon.store.id, 'amazon_in');
  assert.equal(amazon.store.isKnownStore, true);

  const flipkart = resolveStoreFromUrl('https://www.flipkart.com/apple-iphone/p/itm123');
  assert.equal(flipkart.store.id, 'flipkart');

  const custom = resolveStoreFromUrl('https://www.my-local-electronics.in/products/tv-55');
  assert.equal(custom.isWebPage, true);
  assert.equal(custom.store.isKnownStore, false);
  assert.equal(custom.store.name, 'My Local Electronics');

  const chromeTab = resolveStoreFromUrl('chrome://extensions');
  assert.equal(chromeTab.isWebPage, false);
  assert.equal(chromeTab.store, null);
});

test('canonicalizeProductUrl strips tracking params while preserving product id params', () => {
  const a = canonicalizeProductUrl(
    'https://www.flipkart.com/nothing-phone/p/itm123?pid=MOB123&lid=LST456&otracker=search',
  );
  const b = canonicalizeProductUrl(
    'https://www.flipkart.com/nothing-phone/p/itm123?pid=MOB123#reviews',
  );
  assert.equal(a, b);
});
