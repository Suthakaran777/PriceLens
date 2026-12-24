import { parsePrice } from '../shared/format';
import {
  cleanBrandName,
  cleanText,
  getMetaContent,
  normalizeUrl,
  parseAvailability,
} from './domUtils';

/**
 * Recursively flattens JSON-LD payloads (handles single object, array, `@graph`,
 * and `ProductGroup.hasVariant`).
 */
function collectJsonLdNodes(node, bucket) {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdNodes(item, bucket);
    return;
  }
  if (typeof node !== 'object') return;

  bucket.push(node);
  if (Array.isArray(node['@graph'])) {
    collectJsonLdNodes(node['@graph'], bucket);
  }
  if (Array.isArray(node.hasVariant)) {
    collectJsonLdNodes(node.hasVariant, bucket);
  }
}

function isProductType(node) {
  const typeValue = node?.['@type'];
  const matches = (t) => {
    if (typeof t !== 'string') return false;
    const lower = t.toLowerCase();
    return lower === 'product' || lower === 'productgroup';
  };

  if (typeof typeValue === 'string') return matches(typeValue);
  if (Array.isArray(typeValue)) return typeValue.some(matches);
  return false;
}

function extractOfferFromJsonLd(offers) {
  if (!offers) return { price: null, currency: 'INR', availability: 'unknown' };

  const list = Array.isArray(offers) ? offers : [offers];
  for (const offer of list) {
    if (!offer || typeof offer !== 'object') continue;
    const price = parsePrice(offer.price ?? offer.lowPrice ?? offer.highPrice);
    if (price !== null) {
      return {
        price,
        currency: cleanText(offer.priceCurrency) || 'INR',
        availability: parseAvailability(offer.availability),
      };
    }
  }

  return { price: null, currency: 'INR', availability: 'unknown' };
}

function extractImageFromJsonLd(image) {
  if (!image) return '';
  if (typeof image === 'string') return normalizeUrl(image);
  if (Array.isArray(image)) {
    for (const item of image) {
      const resolved = extractImageFromJsonLd(item);
      if (resolved) return resolved;
    }
    return '';
  }
  if (typeof image === 'object') {
    return normalizeUrl(image.url || image.contentUrl);
  }
  return '';
}

function extractFromJsonLd() {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  const nodes = [];

  for (const script of scripts) {
    const raw = script.textContent?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      collectJsonLdNodes(parsed, nodes);
    } catch {
      // Ignore malformed JSON-LD blocks on third-party websites.
    }
  }

  // Prefer nodes that actually carry an offer price (e.g., variant Product inside ProductGroup).
  const productNodes = nodes.filter(isProductType);
  if (productNodes.length === 0) return null;

  const productNode =
    productNodes.find((n) => extractOfferFromJsonLd(n.offers).price !== null) ?? productNodes[0];

  const offer = extractOfferFromJsonLd(productNode.offers);
  const rawBrand =
    typeof productNode.brand === 'string' ? productNode.brand : productNode.brand?.name;

  return {
    title: cleanText(productNode.name),
    brand: cleanBrandName(rawBrand),
    modelNumber: cleanText(
      productNode.model || productNode.mpn || productNode.sku || productNode.gtin13 || '',
    ),
    listedPrice: offer.price,
    currency: offer.currency,
    imageUrl: extractImageFromJsonLd(productNode.image),
    availability: offer.availability,
    source: 'json_ld',
    sourceLabel: 'JSON-LD metadata',
  };
}

function extractFromMicrodata() {
  const scope = document.querySelector('[itemtype*="schema.org/Product" i]');
  if (!scope) return null;

  const nameEl = scope.querySelector('[itemprop="name"]');
  const priceEl = scope.querySelector('[itemprop="price"]');
  const brandEl = scope.querySelector('[itemprop="brand"]');
  const skuEl = scope.querySelector('[itemprop="model"], [itemprop="mpn"], [itemprop="sku"]');
  const imgEl = scope.querySelector('[itemprop="image"]');
  const availEl = scope.querySelector('[itemprop="availability"]');

  const title = cleanText(nameEl?.getAttribute('content') || nameEl?.textContent);
  if (!title) return null;

  return {
    title,
    brand: cleanBrandName(brandEl?.getAttribute('content') || brandEl?.textContent),
    modelNumber: cleanText(skuEl?.getAttribute('content') || skuEl?.textContent),
    listedPrice: parsePrice(priceEl?.getAttribute('content') || priceEl?.textContent),
    currency: 'INR',
    imageUrl: normalizeUrl(imgEl?.getAttribute('content') || imgEl?.getAttribute('src')),
    availability: parseAvailability(availEl?.getAttribute('href') || availEl?.getAttribute('content') || availEl?.textContent),
    source: 'microdata',
    sourceLabel: 'Schema microdata',
  };
}

function extractFromOpenGraph() {
  const ogType = getMetaContent(['og:type']).toLowerCase();
  const priceRaw = getMetaContent([
    'product:price:amount',
    'og:price:amount',
    'twitter:data1',
  ]);
  const price = parsePrice(priceRaw);
  const isProductMeta =
    ogType.includes('product') ||
    Boolean(getMetaContent(['product:price:amount', 'og:price:amount']));

  if (!isProductMeta) return null;

  return {
    title: getMetaContent(['og:title', 'twitter:title']) || cleanText(document.title),
    brand: cleanBrandName(getMetaContent(['product:brand', 'og:brand'])),
    modelNumber: getMetaContent(['product:retailer_item_id', 'product:sku']),
    listedPrice: price,
    currency: getMetaContent(['product:price:currency', 'og:price:currency']) || 'INR',
    imageUrl: normalizeUrl(getMetaContent(['og:image', 'twitter:image'])),
    availability: parseAvailability(getMetaContent(['product:availability', 'og:availability'])),
    source: 'open_graph',
    sourceLabel: 'OpenGraph metadata',
  };
}

/**
 * Universal fallback extractor that works on ANY e-commerce website exposing
 * `schema.org/Product` / `ProductGroup` JSON-LD, Microdata, or OpenGraph product metadata.
 *
 * Returns `null` on non-product pages (search results, blogs, YouTube, etc.).
 */
export function extractGenericMetadata() {
  const jsonLd = extractFromJsonLd();
  const microdata = extractFromMicrodata();
  const openGraph = extractFromOpenGraph();

  const candidates = [jsonLd, microdata, openGraph].filter(Boolean);
  if (candidates.length === 0) return null;

  const pick = (getter, fallback = '') => {
    for (const c of candidates) {
      const value = getter(c);
      if (value !== undefined && value !== null && value !== '' && value !== 'unknown') {
        return value;
      }
    }
    return fallback;
  };

  const title = pick((c) => c.title);
  if (!title) return null;

  return {
    title,
    brand: pick((c) => c.brand),
    modelNumber: pick((c) => c.modelNumber),
    listedPrice: pick((c) => c.listedPrice, null),
    currency: pick((c) => c.currency, 'INR'),
    imageUrl: pick((c) => c.imageUrl),
    availability: pick((c) => c.availability, 'unknown'),
    source: candidates[0].source,
    sourceLabel: candidates[0].sourceLabel,
  };
}
