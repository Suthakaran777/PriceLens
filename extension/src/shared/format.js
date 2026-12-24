import { KNOWN_STORES } from './constants.js';

/**
 * Formats a numeric amount in Indian Rupees (e.g., 49999 -> "₹49,999").
 */
export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Extracts a positive numeric price from strings like "₹49,999", "Rs. 1,09,900.00",
 * or plain numeric values. Returns `null` when no valid price can be parsed.
 */
export function parsePrice(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : null;
  }
  if (typeof raw !== 'string') return null;

  const cleaned = raw.replace(/[\u00A0\s]+/g, ' ').trim();
  if (!cleaned) return null;

  // Match the first currency-like number (supports Indian and international comma grouping).
  const match = cleaned.match(/(\d[\d,]*(?:\.\d{1,2})?)/);
  if (!match) return null;

  const numeric = Number.parseFloat(match[1].replace(/,/g, ''));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

/**
 * Calculates final payable price using the formula:
 *   Final Price = Listed Price + Delivery Charge - Discount - Coupon Discount
 * Flags the result as an estimate when delivery or coupon information is unknown (`null`).
 */
export function calculateFinalPrice(listedPrice, discount, deliveryCharge, couponDiscount) {
  const safeDelivery = deliveryCharge ?? 0;
  const safeCoupon = couponDiscount ?? 0;
  const finalPrice = Math.max(0, listedPrice + safeDelivery - discount - safeCoupon);
  const isEstimate = deliveryCharge === null || couponDiscount === null;
  return { finalPrice, isEstimate };
}

/**
 * Finds the best (lowest final price) offer and computes savings vs. a reference price.
 */
export function findBestOffer(offers, referencePrice) {
  if (!offers || offers.length === 0) {
    return { bestOffer: null, savings: 0 };
  }

  const bestOffer = offers.reduce((lowest, candidate) =>
    candidate.finalPrice < lowest.finalPrice ? candidate : lowest,
  );

  const baseline = referencePrice ?? Math.max(...offers.map((o) => o.finalPrice));
  const savings = Math.max(0, baseline - bestOffer.finalPrice);
  return { bestOffer, savings };
}

/**
 * Extracts a readable store object for ANY http/https website URL.
 * - Returns the rich preset entry for known stores (Amazon, Flipkart, Croma, Reliance Digital, etc.).
 * - Otherwise synthesizes a dynamic store object from the domain name so PriceLens can
 *   handle any shopping website across the web.
 */
export function resolveStoreFromUrl(rawUrl) {
  if (!rawUrl) {
    return { store: null, isWebPage: false };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { store: null, isWebPage: false };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { store: null, isWebPage: false };
  }

  const hostname = parsed.hostname.toLowerCase();

  const known = KNOWN_STORES.find((store) =>
    store.hostPatterns.some((pattern) => hostname === pattern || hostname.endsWith(`.${pattern}`)),
  );

  if (known) {
    return { store: known, hostname, isWebPage: true };
  }

  // Dynamic fallback descriptor for any other e-commerce site
  const cleanHost = hostname.replace(/^www\./, '');
  const labelPart = cleanHost.split('.')[0] ?? cleanHost;
  const displayName = labelPart
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return {
    hostname,
    isWebPage: true,
    store: {
      id: `web_${cleanHost.replace(/[^a-z0-9]/g, '_')}`,
      name: displayName || cleanHost,
      shortName: (displayName || 'WEB').slice(0, 3).toUpperCase(),
      hostPatterns: [cleanHost],
      accentColor: '#6366f1',
      badgeBg: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
      isKnownStore: false,
    },
  };
}

/**
 * Builds a canonical URL string ignoring hash fragments and tracking query params,
 * so minor URL mutations (e.g. Amazon ref/tag params) don't hide a detected product.
 */
export function canonicalizeProductUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    const keepParams = new URLSearchParams();
    for (const key of ['pid', 'id', 'sku', 'variant', 'product_id']) {
      const value = parsed.searchParams.get(key);
      if (value) keepParams.set(key, value);
    }
    const query = keepParams.toString();
    const cleanPath = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.origin}${cleanPath}${query ? `?${query}` : ''}`;
  } catch {
    return rawUrl;
  }
}

/**
 * Formats an ISO timestamp into a concise relative label ("5m ago", "3h ago").
 */
export function formatRelativeTime(isoDate) {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
