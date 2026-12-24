import { parsePrice } from '../shared/format';

/**
 * Collapses whitespace and trims text safely.
 */
export function cleanText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u00A0\s]+/g, ' ').trim();
}

/**
 * Queries a list of CSS selectors in priority order and returns the first
 * non-empty cleaned text value found.
 */
export function queryFirstText(selectors = [], root = document) {
  for (const selector of selectors) {
    try {
      const el = root.querySelector(selector);
      const text = cleanText(el?.textContent);
      if (text) return text;
    } catch {
      // Ignore malformed selector entries gracefully.
    }
  }
  return '';
}

/**
 * Queries a list of CSS selectors and extracts the first valid positive price.
 */
export function queryFirstPrice(selectors = [], root = document) {
  for (const selector of selectors) {
    try {
      const elements = root.querySelectorAll(selector);
      for (const el of elements) {
        const raw = el.getAttribute?.('content') || el.textContent;
        const parsed = parsePrice(raw);
        if (parsed !== null) return parsed;
      }
    } catch {
      // Ignore invalid selectors.
    }
  }
  return null;
}

/**
 * Extracts the first usable image URL from a list of selectors.
 * Supports `src`, `data-old-hires`, `data-src`, and `content` (meta tags).
 */
export function queryFirstImage(selectors = [], root = document) {
  for (const selector of selectors) {
    try {
      const el = root.querySelector(selector);
      if (!el) continue;
      const candidate =
        el.getAttribute('data-old-hires') ||
        el.getAttribute('content') ||
        el.getAttribute('src') ||
        el.getAttribute('data-src');
      const normalized = normalizeUrl(candidate);
      if (normalized) return normalized;
    } catch {
      // Ignore invalid selectors.
    }
  }
  return '';
}

/**
 * Reads a `<meta>` tag value by `property` or `name`.
 */
export function getMetaContent(names = []) {
  for (const key of names) {
    const el = document.querySelector(`meta[property="${key}"], meta[name="${key}"]`);
    const content = cleanText(el?.getAttribute('content'));
    if (content) return content;
  }
  return '';
}

/**
 * Normalizes a potentially relative URL into an absolute http/https URL.
 */
export function normalizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:')) return '';
  try {
    const resolved = new URL(trimmed, window.location.href);
    return resolved.protocol === 'http:' || resolved.protocol === 'https:' ? resolved.href : '';
  } catch {
    return '';
  }
}

/**
 * Normalizes arbitrary availability text into `'in_stock'`, `'out_of_stock'`, or `'unknown'`.
 */
export function parseAvailability(raw) {
  const text = cleanText(raw).toLowerCase();
  if (!text) return 'unknown';

  if (
    text.includes('out of stock') ||
    text.includes('outofstock') ||
    text.includes('sold out') ||
    text.includes('unavailable') ||
    text.includes('discontinued')
  ) {
    return 'out_of_stock';
  }

  if (
    text.includes('in stock') ||
    text.includes('instock') ||
    text.includes('available') ||
    text.includes('add to cart') ||
    text.includes('buy now')
  ) {
    return 'in_stock';
  }

  return 'unknown';
}

/**
 * Scans key/value specification tables (e.g., Amazon/Flipkart/Croma product detail tables)
 * to recover model numbers or brand values when not present in dedicated selectors.
 */
export function findSpecValue(keys = []) {
  if (keys.length === 0) return '';
  const lowerKeys = keys.map((k) => k.toLowerCase());
  const rows = document.querySelectorAll('table tr, li, dl div');

  for (const row of rows) {
    const cells = row.querySelectorAll('th, td, dt, dd, span');
    if (cells.length < 2) continue;

    const label = cleanText(cells[0].textContent).toLowerCase().replace(/:$/, '');
    if (!label || label.length > 40) continue;

    if (lowerKeys.some((target) => label === target || label.includes(target))) {
      const value = cleanText(cells[1].textContent).replace(/[\u200E\u200F]/g, '');
      if (value && value.length <= 60) {
        return value;
      }
    }
  }

  return '';
}

/**
 * Removes common boilerplate prefixes like "Brand:" or "Visit the Samsung Store".
 */
export function cleanBrandName(raw) {
  let brand = cleanText(raw);
  if (!brand) return '';
  brand = brand
    .replace(/^visit the\s+/i, '')
    .replace(/\s+store$/i, '')
    .replace(/^brand:\s*/i, '')
    .trim();
  return brand;
}
