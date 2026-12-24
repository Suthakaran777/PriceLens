import { STORAGE_KEYS } from './constants';

/**
 * Wrapper around `chrome.storage.local` providing clean async getters/setters.
 * Falls back gracefully to `globalThis.localStorage` when previewing the popup
 * in a normal browser tab (`npm run dev`).
 */
export class StorageService {
  #hasChromeStorage() {
    return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
  }

  async #getValue(key, fallback) {
    if (this.#hasChromeStorage()) {
      const result = await chrome.storage.local.get(key);
      return result[key] ?? fallback;
    }

    try {
      const raw = globalThis.localStorage?.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  async #setValue(key, value) {
    if (this.#hasChromeStorage()) {
      await chrome.storage.local.set({ [key]: value });
      return;
    }

    try {
      globalThis.localStorage?.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in dev preview mode.
    }
  }

  async getTheme() {
    return this.#getValue(STORAGE_KEYS.THEME, 'light');
  }

  async setTheme(theme) {
    await this.#setValue(STORAGE_KEYS.THEME, theme);
  }

  async getWidgetCollapsed() {
    return this.#getValue(STORAGE_KEYS.WIDGET_COLLAPSED, false);
  }

  async setWidgetCollapsed(collapsed) {
    await this.#setValue(STORAGE_KEYS.WIDGET_COLLAPSED, Boolean(collapsed));
  }

  async getRecentProducts() {
    return this.#getValue(STORAGE_KEYS.RECENT_PRODUCTS, []);
  }

  async setRecentProducts(items) {
    await this.#setValue(STORAGE_KEYS.RECENT_PRODUCTS, items.slice(0, 15));
  }

  /**
   * Adds or updates a real scanned product in Recently Viewed, deduplicated by URL.
   */
  async upsertRecentProduct(product) {
    if (!product?.productUrl || !product?.title) return [];
    const existing = await this.getRecentProducts();
    const entry = {
      id: product.id,
      title: product.title,
      storeId: product.storeId,
      storeName: product.storeName,
      listedPrice: typeof product.listedPrice === 'number' ? product.listedPrice : null,
      productUrl: product.productUrl,
      viewedAt: product.detectedAt ?? new Date().toISOString(),
    };
    const next = [entry, ...existing.filter((item) => item.productUrl !== entry.productUrl)].slice(
      0,
      15,
    );
    await this.setRecentProducts(next);
    return next;
  }

  async clearRecentProducts() {
    await this.#setValue(STORAGE_KEYS.RECENT_PRODUCTS, []);
  }

  async getDetectedForTab(tabId) {
    if (tabId == null) return null;
    const map = await this.#getValue(STORAGE_KEYS.DETECTED_BY_TAB, {});
    return map[String(tabId)] ?? null;
  }

  async setDetectedForTab(tabId, product) {
    if (tabId == null) return;
    const map = await this.#getValue(STORAGE_KEYS.DETECTED_BY_TAB, {});
    if (product) {
      map[String(tabId)] = product;
    } else {
      delete map[String(tabId)];
    }
    await this.#setValue(STORAGE_KEYS.DETECTED_BY_TAB, map);
  }

  async getComparisonForTab(tabId) {
    if (tabId == null) return null;
    const map = await this.#getValue(STORAGE_KEYS.COMPARISON_BY_TAB, {});
    return map[String(tabId)] ?? null;
  }

  async setComparisonForTab(tabId, comparison) {
    if (tabId == null) return;
    const map = await this.#getValue(STORAGE_KEYS.COMPARISON_BY_TAB, {});
    if (comparison) {
      map[String(tabId)] = comparison;
    } else {
      delete map[String(tabId)];
    }
    await this.#setValue(STORAGE_KEYS.COMPARISON_BY_TAB, map);
  }

  async clearAllDetected() {
    await this.#setValue(STORAGE_KEYS.DETECTED_BY_TAB, {});
    await this.#setValue(STORAGE_KEYS.COMPARISON_BY_TAB, {});
  }

  async getWatchlist() {
    return this.#getValue(STORAGE_KEYS.WATCHLIST, []);
  }

  async setWatchlist(items) {
    await this.#setValue(STORAGE_KEYS.WATCHLIST, Array.isArray(items) ? items : []);
  }

  async upsertWatchlistItem(item) {
    const existing = await this.getWatchlist();
    const key = item.productUrl || item.id;
    const filtered = existing.filter((entry) => (entry.productUrl || entry.id) !== key);
    const next = [item, ...filtered].slice(0, 50);
    await this.setWatchlist(next);
    return next;
  }

  async updateWatchlistBestPrice(productUrl, currentBestPrice, productId = null) {
    if (!productUrl || typeof currentBestPrice !== 'number' || currentBestPrice <= 0) {
      return;
    }
    const existing = await this.getWatchlist();
    let changed = false;
    const next = existing.map((entry) => {
      if (entry.productUrl === productUrl) {
        changed = true;
        return {
          ...entry,
          currentBestPrice,
          productId: productId ?? entry.productId ?? null,
          lastCheckedAt: new Date().toISOString(),
        };
      }
      return entry;
    });
    if (changed) {
      await this.setWatchlist(next);
    }
  }

  async removeWatchlistItem(idOrUrl) {
    const existing = await this.getWatchlist();
    const removed = existing.find((entry) => entry.id === idOrUrl || entry.productUrl === idOrUrl) ?? null;
    const next = existing.filter((entry) => entry.id !== idOrUrl && entry.productUrl !== idOrUrl);
    await this.setWatchlist(next);
    return { items: next, removed };
  }
}
