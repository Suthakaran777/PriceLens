import { createRoot } from 'react-dom/client';
import { MESSAGE_TYPES, STORAGE_KEYS } from '../../shared/constants';
import { sendExtensionMessage } from '../../shared/messaging';
import { FloatingWidget } from './FloatingWidget';
import { WIDGET_STYLES } from './widgetStyles';

const HOST_ELEMENT_ID = 'pricelens-floating-widget-host';

/**
 * Mounts and manages the isolated Shadow DOM host for the floating PriceLens widget.
 * Fetches real comparison offers from the Spring Boot backend via the service worker.
 */
export class FloatingWidgetHost {
  #hostElement = null;
  #shadowRoot = null;
  #reactRoot = null;
  #product = null;
  #offers = [];
  #liveSearchConfigured = false;
  #dataSourceSummary = '';
  #isLoading = false;
  #error = null;
  #theme = 'light';
  #collapsed = false;
  #dismissedForUrl = null;
  #storageListenerBound = false;

  show(product) {
    if (!product?.title) {
      this.hide();
      return;
    }

    if (this.#dismissedForUrl === product.productUrl) {
      return;
    }

    const isNewProduct =
      !this.#product ||
      this.#product.productUrl !== product.productUrl ||
      this.#product.storeId !== product.storeId;

    this.#product = product;
    this.#ensureMounted();
    this.#bindStorageSync();

    if (isNewProduct) {
      void this.#fetchWidgetState(false);
    } else {
      this.#render();
    }
  }

  hide() {
    this.#product = null;
    if (this.#reactRoot) {
      this.#reactRoot.unmount();
      this.#reactRoot = null;
    }
    if (this.#hostElement) {
      this.#hostElement.remove();
      this.#hostElement = null;
      this.#shadowRoot = null;
    }
  }

  #ensureMounted() {
    if (this.#hostElement && document.contains(this.#hostElement)) {
      return;
    }

    const host = document.createElement('div');
    host.id = HOST_ELEMENT_ID;
    const shadow = host.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = WIDGET_STYLES;
    shadow.appendChild(styleEl);

    const mountPoint = document.createElement('div');
    shadow.appendChild(mountPoint);

    (document.body || document.documentElement).appendChild(host);

    this.#hostElement = host;
    this.#shadowRoot = shadow;
    this.#reactRoot = createRoot(mountPoint);
  }

  #bindStorageSync() {
    if (this.#storageListenerBound) return;
    if (typeof chrome === 'undefined' || !chrome.storage?.onChanged) return;

    this.#storageListenerBound = true;
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;

      let shouldRender = false;
      if (changes[STORAGE_KEYS.THEME]) {
        this.#theme = changes[STORAGE_KEYS.THEME].newValue === 'dark' ? 'dark' : 'light';
        shouldRender = true;
      }
      if (changes[STORAGE_KEYS.WIDGET_COLLAPSED]) {
        this.#collapsed = Boolean(changes[STORAGE_KEYS.WIDGET_COLLAPSED].newValue);
        shouldRender = true;
      }
      if (shouldRender && this.#product) {
        this.#render();
      }
    });
  }

  async #fetchWidgetState(forceRefresh = false) {
    if (!this.#product) return;
    this.#isLoading = true;
    this.#error = null;
    this.#render();

    const response = await sendExtensionMessage({
      type: MESSAGE_TYPES.GET_WIDGET_STATE,
      payload: {
        product: this.#product,
        forceRefresh,
      },
    });

    if (!this.#product) return;

    if (response.ok && response.data) {
      this.#theme = response.data.theme === 'dark' ? 'dark' : 'light';
      this.#collapsed = Boolean(response.data.widgetCollapsed);
      this.#offers = response.data.offers ?? [];
      this.#liveSearchConfigured = Boolean(response.data.liveSearchConfigured);
      this.#dataSourceSummary = response.data.dataSourceSummary || '';
      this.#error = response.data.backendError || null;
    } else {
      this.#error = response.error || 'Could not load comparison offers.';
    }

    this.#isLoading = false;
    this.#render();
  }

  async #handleToggleCollapsed() {
    const next = !this.#collapsed;
    this.#collapsed = next;
    this.#render();
    await sendExtensionMessage({
      type: MESSAGE_TYPES.SET_WIDGET_COLLAPSED,
      payload: { collapsed: next },
    });
  }

  #handleDismiss() {
    this.#dismissedForUrl = this.#product?.productUrl ?? null;
    this.hide();
  }

  #render() {
    if (!this.#reactRoot || !this.#product || !this.#shadowRoot) return;

    this.#reactRoot.render(
      <FloatingWidget
        product={this.#product}
        offers={this.#offers}
        liveSearchConfigured={this.#liveSearchConfigured}
        dataSourceSummary={this.#dataSourceSummary}
        isLoading={this.#isLoading}
        error={this.#error}
        theme={this.#theme}
        collapsed={this.#collapsed}
        onToggleCollapsed={() => void this.#handleToggleCollapsed()}
        onRetry={() => void this.#fetchWidgetState(true)}
        onDismiss={() => this.#handleDismiss()}
      />,
    );
  }
}
