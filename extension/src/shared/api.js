import { API_BASE_URL } from './constants';

const REQUEST_TIMEOUT_MS = 12000;

/**
 * Calls the local PriceLens Spring Boot API (`POST /api/products/match`).
 * Returns real matched offers from MySQL + live SerpAPI Google Shopping (when configured).
 * Never returns hardcoded or fake fallback offers.
 */
export async function matchProductWithBackend(product, { forceRefresh = false } = {}) {
  if (!product?.title) {
    return { ok: false, error: 'No scanned product available to compare.' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const payload = {
    title: product.title,
    brand: product.brand || null,
    modelNumber: product.modelNumber || null,
    listedPrice:
      typeof product.listedPrice === 'number' && product.listedPrice > 0
        ? product.listedPrice
        : null,
    productUrl: product.productUrl || null,
    storeName: product.storeName || null,
    imageUrl: product.imageUrl || null,
    availability: product.availability || 'unknown',
    forceRefresh: Boolean(forceRefresh),
  };

  try {
    const response = await fetch(`${API_BASE_URL}/products/match`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      let message = `Backend returned HTTP ${response.status}.`;
      try {
        const errBody = await response.json();
        if (errBody?.message) message = errBody.message;
      } catch {
        // Keep generic HTTP error message.
      }
      return { ok: false, error: message };
    }

    const data = await response.json();
    return { ok: true, data: normalizeMatchResponse(data, payload.listedPrice) };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return {
        ok: false,
        error: 'Backend request timed out. Check if PriceLensApplication is running on port 8081.',
      };
    }
    return {
      ok: false,
      error: 'Cannot reach backend at http://localhost:8081. Start PriceLensApplication in IntelliJ IDEA.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

function normalizeOffer(offer) {
  return {
    id: offer.id,
    storeName: offer.storeName,
    storeDomain: offer.storeDomain,
    listedPrice: Number(offer.listedPrice ?? 0),
    discount: Number(offer.discount ?? 0),
    deliveryCharge:
      offer.deliveryCharge === null || offer.deliveryCharge === undefined
        ? null
        : Number(offer.deliveryCharge),
    couponDiscount:
      offer.couponDiscount === null || offer.couponDiscount === undefined
        ? null
        : Number(offer.couponDiscount),
    finalPrice: Number(offer.finalPrice ?? offer.listedPrice ?? 0),
    isEstimate: Boolean(offer.estimate),
    matchConfidence: Number(offer.matchConfidence ?? 0),
    productUrl: offer.productUrl,
    availability: offer.availability || 'UNKNOWN',
    conditionType: offer.conditionType === 'SECOND_HAND' ? 'SECOND_HAND' : 'NEW',
    dataSource: offer.dataSource || 'UNKNOWN',
    matchedTitle: offer.matchedTitle || '',
    lastCheckedAt: offer.lastCheckedAt,
  };
}

function isOfferPricePlausible(offer, referencePrice) {
  if (offer.finalPrice <= 0) return false;
  if (offer.dataSource === 'BROWSER_OBSERVATION') return true;
  if (typeof referencePrice !== 'number' || referencePrice <= 0) return true;

  const isSecondHand = offer.conditionType === 'SECOND_HAND';
  const minRatio = isSecondHand ? 0.25 : 0.45;
  const maxRatio = isSecondHand ? 1.2 : 2.2;
  return (
    offer.finalPrice >= referencePrice * minRatio &&
    offer.finalPrice <= referencePrice * maxRatio
  );
}

function deduplicateOffersByStore(offers) {
  // Keep at most one offer per (storeName + conditionType), preferring the live browser scan.
  const bestByKey = new Map();
  for (const offer of offers) {
    const key = `${(offer.storeName || '').toLowerCase().trim()}::${offer.conditionType}`;
    const existing = bestByKey.get(key);
    if (!existing) {
      bestByKey.set(key, offer);
      continue;
    }
    const currentIsScan = offer.dataSource === 'BROWSER_OBSERVATION';
    const existingIsScan = existing.dataSource === 'BROWSER_OBSERVATION';
    if (currentIsScan && !existingIsScan) {
      bestByKey.set(key, offer);
    } else if (!existingIsScan && offer.finalPrice < existing.finalPrice) {
      bestByKey.set(key, offer);
    }
  }
  return Array.from(bestByKey.values());
}

function normalizeMatchResponse(data, referencePrice = null) {
  const rawOffers = Array.isArray(data?.offers)
    ? data.offers
        .map(normalizeOffer)
        .filter(
          (offer) =>
            typeof offer.productUrl === 'string' &&
            offer.productUrl.toLowerCase().startsWith('https://') &&
            isOfferPricePlausible(offer, referencePrice),
        )
    : [];

  const offers = deduplicateOffersByStore(rawOffers).sort((a, b) => {
    const condDiff =
      (a.conditionType === 'SECOND_HAND' ? 1 : 0) -
      (b.conditionType === 'SECOND_HAND' ? 1 : 0);
    return condDiff !== 0 ? condDiff : a.finalPrice - b.finalPrice;
  });

  const newOffers = offers.filter((o) => o.conditionType !== 'SECOND_HAND');
  const bestOffer = newOffers[0] ?? offers[0] ?? null;

  return {
    productId: data?.productId ?? null,
    title: data?.title ?? '',
    brand: data?.brand ?? '',
    modelNumber: data?.modelNumber ?? null,
    imageUrl: data?.imageUrl ?? null,
    offers,
    bestOffer,
    potentialSavings: Number(data?.potentialSavings ?? 0),
    liveSearchConfigured: Boolean(data?.liveSearchConfigured),
    dataSourceSummary: data?.dataSourceSummary || '',
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Formats backend `dataSource` codes into concise UI labels.
 */
export function formatDataSourceLabel(dataSource) {
  if (dataSource === 'SERPAPI_GOOGLE_SHOPPING') return 'Google Shopping';
  if (dataSource === 'SERPAPI_SEARCH_LINK') return 'Google snapshot · Verify';
  if (dataSource === 'BROWSER_OBSERVATION') return 'Scanned by you';
  return dataSource || 'Verified';
}

/**
 * Fetches real recorded price history snapshots from Spring Boot (`GET /api/products/{id}/price-history`).
 */
export async function fetchPriceHistoryFromBackend(productId) {
  if (!productId) {
    return { ok: false, error: 'Compare prices first to load recorded price history.' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${API_BASE_URL}/products/${productId}/price-history`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, error: `Could not load price history (HTTP ${response.status}).` };
    }

    const data = await response.json();
    const points = Array.isArray(data?.points)
      ? data.points.map((p) => ({
          id: p.id,
          storeName: p.storeName,
          listedPrice: Number(p.listedPrice ?? 0),
          finalPrice: Number(p.finalPrice ?? 0),
          recordedAt: p.recordedAt,
        }))
      : [];

    return {
      ok: true,
      data: {
        productId: data.productId,
        productTitle: data.productTitle,
        currentPrice: data.currentPrice == null ? null : Number(data.currentPrice),
        lowestPrice: data.lowestPrice == null ? null : Number(data.lowestPrice),
        highestPrice: data.highestPrice == null ? null : Number(data.highestPrice),
        previousPrice: data.previousPrice == null ? null : Number(data.previousPrice),
        trend: data.trend || 'UNCHANGED',
        points,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Cannot reach backend at http://localhost:8081 to fetch price history.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Best-effort sync of a watchlist item to the Spring Boot backend (`POST /api/watchlist`).
 * Local `chrome.storage.local` remains the primary store so Watchlist works offline too.
 */
export async function syncWatchlistAdd({ productId, targetPrice, productUrl }) {
  if (!productId) return null;
  try {
    const response = await fetch(`${API_BASE_URL}/watchlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        productId,
        targetPrice: targetPrice && targetPrice > 0 ? targetPrice : null,
        productUrl: productUrl || null,
      }),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Best-effort delete sync to the Spring Boot backend (`DELETE /api/watchlist/{id}`).
 */
export async function syncWatchlistDelete(backendId) {
  if (!backendId) return;
  try {
    await fetch(`${API_BASE_URL}/watchlist/${backendId}`, { method: 'DELETE' });
  } catch {
    // Offline delete still succeeds locally.
  }
}
