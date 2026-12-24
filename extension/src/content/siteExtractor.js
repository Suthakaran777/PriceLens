import { parsePrice, resolveStoreFromUrl } from '../shared/format';
import {
  cleanBrandName,
  cleanText,
  findSpecValue,
  parseAvailability,
  queryFirstImage,
  queryFirstPrice,
  queryFirstText,
} from './domUtils';
import { extractGenericMetadata } from './genericExtractor';
import { SITE_SELECTOR_CONFIGS } from './selectors';

function cleanModelNumber(raw) {
  const trimmed = cleanText(raw);
  if (!trimmed) return '';
  // Ignore marketplace internal IDs (e.g., Flipkart PIDs like MOBHQENATV85KYCZ, Amazon ASINs like B0...).
  if (/^(?:[A-Z]{3}[A-Z0-9]{13}|B0[A-Z0-9]{8})$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

function buildProductId(storeId, url, modelNumber) {
  const seed = `${storeId}:${modelNumber || url}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return `pl-${storeId}-${hash.toString(36)}`;
}

function inferBrandFromTitle(title) {
  const firstWord = cleanText(title).split(' ')[0] ?? '';
  return firstWord.length >= 2 && firstWord.length <= 20 ? firstWord : 'Unknown';
}

/**
 * Fallback for known store product pages when obfuscated CSS classes change:
 * scans visible price-like elements containing the ₹ symbol (excluding strikethrough MRPs).
 */
function findVisibleRupeePriceFallback() {
  const candidates = document.querySelectorAll('span, div');
  for (let i = 0; i < Math.min(candidates.length, 450); i++) {
    const el = candidates[i];
    if (el.children.length > 0) continue;
    const text = cleanText(el.textContent);
    if (!/^₹\s*[\d,]{2,12}(?:\.\d{1,2})?$/.test(text)) continue;

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    if (style.textDecorationLine?.includes('line-through')) continue;

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || rect.top > 900) continue;

    const parsed = parsePrice(text);
    if (parsed !== null && parsed >= 50) {
      return parsed;
    }
  }
  return null;
}

/**
 * Extracts a normalized real product object from the current web page.
 * Never fabricates or returns placeholder/demo data.
 */
export function extractProductFromPage() {
  const productUrl = window.location.href;
  const { store, isWebPage } = resolveStoreFromUrl(productUrl);
  if (!isWebPage || !store) return null;

  const config = SITE_SELECTOR_CONFIGS[store.id];
  const metadata = extractGenericMetadata();

  if (config) {
    const looksLikeProductUrl = config.isProductPage(productUrl);
    if (!looksLikeProductUrl && !metadata) {
      return null;
    }

    const domTitle = queryFirstText(config.title);
    const domBrand =
      cleanBrandName(queryFirstText(config.brand)) ||
      cleanBrandName(findSpecValue(config.tableBrandKeys));
    const domModel =
      queryFirstText(config.modelNumber) || findSpecValue(config.tableModelKeys);
    const domPrice = queryFirstPrice(config.price);
    const domImage = queryFirstImage(config.image);
    const domAvailability = parseAvailability(queryFirstText(config.availability));

    const title = domTitle || metadata?.title || cleanText(document.title.split('|')[0]);
    if (!title) return null;

    const fallbackRupeePrice =
      domPrice === null && metadata?.listedPrice == null && looksLikeProductUrl
        ? findVisibleRupeePriceFallback()
        : null;

    const modelNumber = cleanModelNumber(domModel) || cleanModelNumber(metadata?.modelNumber);
    const listedPrice = domPrice ?? metadata?.listedPrice ?? fallbackRupeePrice ?? null;
    const brand = domBrand || metadata?.brand || inferBrandFromTitle(title);

    const usedMetadata = Boolean(
      metadata && (!domTitle || !domBrand || !domModel || domPrice === null || !domImage),
    );

    const sourceParts = [config.sourceLabel];
    if (usedMetadata) sourceParts.push(metadata.sourceLabel);
    if (fallbackRupeePrice !== null) sourceParts.push('visible ₹ fallback');

    return {
      id: buildProductId(store.id, productUrl, modelNumber),
      title,
      brand,
      modelNumber: modelNumber || undefined,
      listedPrice,
      currency: metadata?.currency || 'INR',
      imageUrl: domImage || metadata?.imageUrl || undefined,
      productUrl,
      storeId: store.id,
      storeName: store.name,
      availability:
        domAvailability !== 'unknown'
          ? domAvailability
          : metadata?.availability ?? 'unknown',
      detectionSource: sourceParts.join(' + '),
      detectedAt: new Date().toISOString(),
    };
  }

  // Non-preset store: accept any site exposing valid Product JSON-LD, Microdata, or OpenGraph.
  if (!metadata) return null;

  const cleanModel = cleanModelNumber(metadata.modelNumber);
  return {
    id: buildProductId(store.id, productUrl, cleanModel),
    title: metadata.title,
    brand: metadata.brand || inferBrandFromTitle(metadata.title),
    modelNumber: cleanModel || undefined,
    listedPrice: metadata.listedPrice,
    currency: metadata.currency || 'INR',
    imageUrl: metadata.imageUrl || undefined,
    productUrl,
    storeId: store.id,
    storeName: store.name,
    availability: metadata.availability,
    detectionSource: metadata.sourceLabel,
    detectedAt: new Date().toISOString(),
  };
}
