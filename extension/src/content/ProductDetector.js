import { MESSAGE_TYPES } from '../shared/constants';
import { canonicalizeProductUrl } from '../shared/format';
import { sendExtensionMessage } from '../shared/messaging';
import { extractProductFromPage } from './siteExtractor';

/**
 * Orchestrates automatic product detection on any web page:
 * - Runs immediately at `document_idle`.
 * - Retries briefly for dynamically loaded prices (client-rendered SPAs).
 * - Watches DOM mutations (debounced) and URL changes (SPA navigation).
 * - Sends `PRODUCT_DETECTED` to the background service worker FIRST so UI errors
 *   in the floating widget can never break scanning.
 */
export class ProductDetector {
  #lastSignature = '';
  #lastUrl = window.location.href;
  #observer = null;
  #debounceTimer = null;
  #urlPollTimer = null;
  #retryTimers = [];
  #onProductDetected;
  #onProductCleared;

  constructor({ onProductDetected = null, onProductCleared = null } = {}) {
    this.#onProductDetected = onProductDetected;
    this.#onProductCleared = onProductCleared;
  }

  start() {
    this.detectAndReport(false);
    this.#scheduleDynamicRetries();
    this.#watchDomChanges();
    this.#watchUrlChanges();
    this.#listenForManualRescan();
  }

  stop() {
    this.#observer?.disconnect();
    this.#observer = null;
    clearTimeout(this.#debounceTimer);
    clearInterval(this.#urlPollTimer);
    for (const timer of this.#retryTimers) {
      clearTimeout(timer);
    }
    this.#retryTimers = [];
    try {
      this.#onProductCleared?.();
    } catch {
      // Ignore UI teardown errors.
    }
  }

  detectAndReport(force = false) {
    const product = extractProductFromPage();

    if (!product) {
      if (force || this.#lastSignature !== 'none') {
        this.#lastSignature = 'none';
        void sendExtensionMessage({ type: MESSAGE_TYPES.CLEAR_TAB_DETECTION });
        try {
          this.#onProductCleared?.();
        } catch {
          // Never let widget errors abort scan logic.
        }
      }
      return null;
    }

    const signature = [
      canonicalizeProductUrl(product.productUrl),
      product.title,
      product.listedPrice ?? 'null',
      product.modelNumber ?? '',
      product.availability ?? '',
    ].join('|');

    if (!force && signature === this.#lastSignature) {
      return product;
    }

    this.#lastSignature = signature;

    // Report to background worker FIRST (guaranteed even if floating widget throws).
    void sendExtensionMessage({
      type: MESSAGE_TYPES.PRODUCT_DETECTED,
      payload: { product },
    });

    try {
      this.#onProductDetected?.(product);
    } catch {
      // Widget errors must never break product scanning.
    }

    return product;
  }

  #scheduleDynamicRetries() {
    for (const timer of this.#retryTimers) {
      clearTimeout(timer);
    }
    this.#retryTimers = [600, 1600, 3200].map((delay) =>
      window.setTimeout(() => {
        this.detectAndReport(false);
      }, delay),
    );
  }

  #watchDomChanges() {
    if (!document.body || this.#observer) return;

    this.#observer = new MutationObserver(() => {
      clearTimeout(this.#debounceTimer);
      this.#debounceTimer = window.setTimeout(() => {
        this.detectAndReport(false);
      }, 900);
    });

    this.#observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  #watchUrlChanges() {
    const handlePossibleRouteChange = () => {
      if (window.location.href === this.#lastUrl) return;
      this.#lastUrl = window.location.href;
      this.#lastSignature = '';
      this.#scheduleDynamicRetries();
      this.detectAndReport(false);
    };

    window.addEventListener('popstate', handlePossibleRouteChange);
    this.#urlPollTimer = window.setInterval(handlePossibleRouteChange, 1200);
  }

  #listenForManualRescan() {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;

    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === MESSAGE_TYPES.RESCAN_PAGE) {
        const product = this.detectAndReport(true);
        sendResponse({ ok: true, data: product });
        return true;
      }
      return false;
    });
  }
}
