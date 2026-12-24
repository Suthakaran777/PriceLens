import { KNOWN_STORES, MESSAGE_TYPES, PHASE_LABEL } from '../shared/constants';
import {
  fetchPriceHistoryFromBackend,
  matchProductWithBackend,
  syncWatchlistAdd,
  syncWatchlistDelete,
} from '../shared/api';
import { canonicalizeProductUrl, resolveStoreFromUrl } from '../shared/format';
import { StorageService } from '../shared/storage';

const CACHE_SCHEMA_VERSION = 4;

/**
 * Coordinates extension lifecycle events, active-tab scanning (with automatic
 * `chrome.scripting.executeScript` fallback), storage persistence, badge updates,
 * and live Spring Boot backend comparison calls.
 * Contains ZERO hardcoded or demo product/offer data.
 */
export class PriceLensServiceWorker {
  #storage;

  constructor(storage = new StorageService()) {
    this.#storage = storage;
  }

  registerListeners() {
    chrome.runtime.onInstalled.addListener((details) => {
      void this.#handleInstalled(details);
    });

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.#handleMessage(message, sender)
        .then(sendResponse)
        .catch((error) => {
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : 'Unexpected service worker error.',
          });
        });

      return true;
    });

    chrome.tabs.onRemoved.addListener((tabId) => {
      void this.#storage.setDetectedForTab(tabId, null);
      void this.#storage.setComparisonForTab(tabId, null);
    });
  }

  async #handleInstalled(details) {
    if (details.reason === 'install') {
      await this.#storage.setTheme('light');
      await this.#storage.setRecentProducts([]);
      await this.#storage.clearAllDetected();
    }
  }

  async #setTabBadge(tabId, detected) {
    if (tabId == null || !chrome.action?.setBadgeText) return;
    try {
      if (detected) {
        await chrome.action.setBadgeText({ tabId, text: '1' });
        await chrome.action.setBadgeBackgroundColor({ tabId, color: '#059669' });
      } else {
        await chrome.action.setBadgeText({ tabId, text: '' });
      }
    } catch {
      // Tab may already be closed.
    }
  }

  async #sendRescanToTab(tabId) {
    try {
      return await chrome.tabs.sendMessage(tabId, { type: MESSAGE_TYPES.RESCAN_PAGE });
    } catch {
      // Tab was likely opened before extension reload or content script hadn't injected yet.
      if (!chrome.scripting?.executeScript) {
        throw new Error('Cannot scan this tab. Try refreshing the page.');
      }

      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js'],
      });

      // Wait briefly for listener registration, then request the scan result.
      await new Promise((resolve) => setTimeout(resolve, 150));
      return await chrome.tabs.sendMessage(tabId, { type: MESSAGE_TYPES.RESCAN_PAGE });
    }
  }

  async #fetchComparisonForTab(tabId, product, { forceRefresh = false } = {}) {
    if (!product?.title) {
      return { ok: false, error: 'No detected product on this tab.' };
    }

    if (!forceRefresh && tabId != null) {
      const cached = await this.#storage.getComparisonForTab(tabId);
      if (
        cached &&
        cached.cacheVersion === CACHE_SCHEMA_VERSION &&
        cached.productUrl === canonicalizeProductUrl(product.productUrl) &&
        Array.isArray(cached.offers)
      ) {
        return { ok: true, data: cached };
      }
    }

    const result = await matchProductWithBackend(product, { forceRefresh });
    if (!result.ok) {
      return result;
    }

    const storedComparison = {
      ...result.data,
      cacheVersion: CACHE_SCHEMA_VERSION,
      productUrl: canonicalizeProductUrl(product.productUrl),
    };

    if (tabId != null) {
      await this.#storage.setComparisonForTab(tabId, storedComparison);
    }

    if (storedComparison.bestOffer?.finalPrice > 0) {
      await this.#storage.updateWatchlistBestPrice(
        product.productUrl,
        storedComparison.bestOffer.finalPrice,
        storedComparison.productId,
      );
    }

    return { ok: true, data: storedComparison };
  }

  async #handleMessage(message, sender) {
    switch (message?.type) {
      case MESSAGE_TYPES.GET_POPUP_STATE: {
        const state = await this.#buildPopupState();
        return { ok: true, data: state };
      }

      case MESSAGE_TYPES.SET_THEME: {
        const theme = message.payload?.theme === 'dark' ? 'dark' : 'light';
        await this.#storage.setTheme(theme);
        return { ok: true, data: { theme } };
      }

      case MESSAGE_TYPES.PRODUCT_DETECTED: {
        const tabId = sender?.tab?.id;
        const product = message.payload?.product;
        if (!product?.title || tabId == null) {
          return { ok: false, error: 'Missing product payload or sender tab.' };
        }

        await this.#storage.setDetectedForTab(tabId, product);
        await this.#storage.upsertRecentProduct(product);
        await this.#setTabBadge(tabId, true);
        return { ok: true, data: product };
      }

      case MESSAGE_TYPES.CLEAR_TAB_DETECTION: {
        const tabId = sender?.tab?.id;
        if (tabId != null) {
          await this.#storage.setDetectedForTab(tabId, null);
          await this.#storage.setComparisonForTab(tabId, null);
          await this.#setTabBadge(tabId, false);
        }
        return { ok: true, data: null };
      }

      case MESSAGE_TYPES.RESCAN_ACTIVE_TAB: {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        let scanError = null;
        let scanNotice = null;

        if (!tab?.id || !tab?.url || !/^https?:/i.test(tab.url)) {
          scanError = 'Open an http/https shopping product page to scan.';
        } else {
          try {
            const scanResult = await this.#sendRescanToTab(tab.id);
            if (scanResult?.ok && scanResult.data) {
              await this.#storage.setDetectedForTab(tab.id, scanResult.data);
              await this.#storage.upsertRecentProduct(scanResult.data);
              await this.#storage.setComparisonForTab(tab.id, null);
              await this.#setTabBadge(tab.id, true);
              scanNotice = `Detected via ${scanResult.data.detectionSource}.`;
            } else {
              await this.#storage.setDetectedForTab(tab.id, null);
              await this.#storage.setComparisonForTab(tab.id, null);
              await this.#setTabBadge(tab.id, false);
              scanError =
                'No product found on this page. Open a specific product detail page (not a search/category page).';
            }
          } catch (err) {
            scanError =
              err instanceof Error
                ? err.message
                : 'Could not inject scanner into this tab. Refresh the page and retry.';
          }
        }

        const state = await this.#buildPopupState();
        return {
          ok: true,
          data: {
            ...state,
            scanError,
            scanNotice,
          },
        };
      }

      case MESSAGE_TYPES.GET_WIDGET_STATE: {
        const tabId = sender?.tab?.id;
        const product = message.payload?.product;
        const [theme, widgetCollapsed] = await Promise.all([
          this.#storage.getTheme(),
          this.#storage.getWidgetCollapsed(),
        ]);

        if (!product?.title) {
          return {
            ok: true,
            data: {
              theme,
              widgetCollapsed,
              offers: [],
              bestOffer: null,
              potentialSavings: 0,
              liveSearchConfigured: false,
              dataSourceSummary: '',
              backendError: null,
            },
          };
        }

        const comparison = await this.#fetchComparisonForTab(tabId, product, {
          forceRefresh: Boolean(message.payload?.forceRefresh),
        });

        if (!comparison.ok) {
          return {
            ok: true,
            data: {
              theme,
              widgetCollapsed,
              offers: [],
              bestOffer: null,
              potentialSavings: 0,
              liveSearchConfigured: false,
              dataSourceSummary: '',
              backendError: comparison.error,
            },
          };
        }

        return {
          ok: true,
          data: {
            theme,
            widgetCollapsed,
            offers: comparison.data.offers,
            bestOffer: comparison.data.bestOffer,
            potentialSavings: comparison.data.potentialSavings,
            liveSearchConfigured: comparison.data.liveSearchConfigured,
            dataSourceSummary: comparison.data.dataSourceSummary,
            backendError: null,
          },
        };
      }

      case MESSAGE_TYPES.SET_WIDGET_COLLAPSED: {
        const collapsed = Boolean(message.payload?.collapsed);
        await this.#storage.setWidgetCollapsed(collapsed);
        return { ok: true, data: { widgetCollapsed: collapsed } };
      }

      case MESSAGE_TYPES.COMPARE_PRICES: {
        const activeTab = await this.#getActiveTabSummary();
        const product =
          message.payload?.product ??
          (await this.#storage.getDetectedForTab(activeTab.tabId));

        if (!product?.title) {
          return { ok: false, error: 'No scanned product found. Click Rescan on a product page first.' };
        }

        const comparison = await this.#fetchComparisonForTab(activeTab.tabId, product, {
          forceRefresh: Boolean(message.payload?.forceRefresh),
        });
        if (!comparison.ok) {
          return comparison;
        }

        const state = await this.#buildPopupState();
        return { ok: true, data: state };
      }

      case MESSAGE_TYPES.CLEAR_RECENT_PRODUCTS: {
        await this.#storage.clearRecentProducts();
        return { ok: true, data: [] };
      }

      case MESSAGE_TYPES.GET_PRICE_HISTORY: {
        const productId = message.payload?.productId;
        return await fetchPriceHistoryFromBackend(productId);
      }

      case MESSAGE_TYPES.GET_WATCHLIST: {
        const watchlist = await this.#storage.getWatchlist();
        return { ok: true, data: watchlist };
      }

      case MESSAGE_TYPES.SAVE_WATCHLIST_ITEM: {
        const payload = message.payload;
        if (!payload?.product?.title || !payload?.product?.productUrl) {
          return { ok: false, error: 'Missing product details to save.' };
        }

        const { product, targetPrice, productId, currentBestPrice } = payload;
        const parsedTarget =
          targetPrice !== null && targetPrice !== undefined && Number(targetPrice) > 0
            ? Number(targetPrice)
            : null;

        // Local persistence first (always works offline via chrome.storage.local).
        const item = {
          id: product.id || product.productUrl,
          productId: productId ?? null,
          backendId: null,
          title: product.title,
          brand: product.brand || '',
          storeName: product.storeName || '',
          imageUrl: product.imageUrl || null,
          productUrl: product.productUrl,
          currentBestPrice:
            typeof currentBestPrice === 'number' && currentBestPrice > 0
              ? currentBestPrice
              : typeof product.listedPrice === 'number' && product.listedPrice > 0
                ? product.listedPrice
                : null,
          targetPrice: parsedTarget,
          savedAt: new Date().toISOString(),
        };

        // Best-effort sync to Spring Boot backend if productId exists.
        if (productId) {
          const synced = await syncWatchlistAdd({
            productId,
            targetPrice: parsedTarget,
            productUrl: product.productUrl,
          });
          if (synced?.id != null) {
            item.backendId = synced.id;
          }
        }

        const watchlist = await this.#storage.upsertWatchlistItem(item);
        return { ok: true, data: watchlist };
      }

      case MESSAGE_TYPES.DELETE_WATCHLIST_ITEM: {
        const idOrUrl = message.payload?.id ?? message.payload?.productUrl;
        if (!idOrUrl) {
          return { ok: false, error: 'Missing watchlist item id.' };
        }
        const { items, removed } = await this.#storage.removeWatchlistItem(idOrUrl);
        if (removed?.backendId != null) {
          void syncWatchlistDelete(removed.backendId);
        }
        return { ok: true, data: items };
      }

      default: {
        return { ok: false, error: 'Unsupported message type.' };
      }
    }
  }

  async #getActiveTabSummary() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const resolved = resolveStoreFromUrl(tab?.url);

    return {
      tabId: tab?.id,
      url: tab?.url,
      hostname: resolved.hostname,
      title: tab?.title,
      store: resolved.store,
      isWebPage: resolved.isWebPage,
      isKnownStore: Boolean(resolved.store?.isKnownStore),
    };
  }

  async #buildPopupState() {
    const [theme, activeTab, storedRecents, watchlist] = await Promise.all([
      this.#storage.getTheme(),
      this.#getActiveTabSummary(),
      this.#storage.getRecentProducts(),
      this.#storage.getWatchlist(),
    ]);

    const tabProduct = await this.#storage.getDetectedForTab(activeTab.tabId);
    const activeCanonical = canonicalizeProductUrl(activeTab.url);
    const productMatchesTab =
      !tabProduct ||
      !activeCanonical ||
      canonicalizeProductUrl(tabProduct.productUrl) === activeCanonical;

    const detectedProduct = productMatchesTab ? tabProduct : null;
    const rawComparison =
      detectedProduct && activeTab.tabId != null
        ? await this.#storage.getComparisonForTab(activeTab.tabId)
        : null;
    const comparison =
      rawComparison &&
      rawComparison.productUrl === canonicalizeProductUrl(detectedProduct?.productUrl)
        ? rawComparison
        : null;

    const manifest = chrome.runtime.getManifest();

    return {
      theme,
      activeTab,
      detectedProduct,
      productId: comparison?.productId ?? null,
      offers: comparison?.offers ?? [],
      bestOffer: comparison?.bestOffer ?? null,
      potentialSavings: comparison?.potentialSavings ?? 0,
      liveSearchConfigured: comparison?.liveSearchConfigured ?? null,
      dataSourceSummary: comparison?.dataSourceSummary ?? '',
      recentProducts: storedRecents,
      watchlist,
      extensionVersion: manifest.version,
      phaseLabel: PHASE_LABEL,
      supportedStoreCountLabel: `${KNOWN_STORES.length} presets + any web store`,
    };
  }
}

const worker = new PriceLensServiceWorker();
worker.registerListeners();
