export const PHASE_LABEL = 'Phase 6 · History & Watchlist';

export const API_BASE_URL = 'http://localhost:8081/api';

export const STORAGE_KEYS = Object.freeze({
  THEME: 'pricelens_theme',
  RECENT_PRODUCTS: 'pricelens_recent_products',
  DETECTED_BY_TAB: 'pricelens_detected_by_tab',
  COMPARISON_BY_TAB: 'pricelens_comparison_by_tab',
  WIDGET_COLLAPSED: 'pricelens_widget_collapsed',
  WATCHLIST: 'pricelens_watchlist',
});

/**
 * First-class store registry with tailored styling and selectors.
 * PriceLens is NOT limited to these stores — any other website is dynamically
 * resolved by hostname and supported via generic metadata extraction
 * (JSON-LD / ProductGroup / OpenGraph / Microdata) and backend live search.
 */
export const KNOWN_STORES = [
  {
    id: 'amazon_in',
    name: 'Amazon India',
    shortName: 'AMZ',
    hostPatterns: ['amazon.in', 'www.amazon.in', 'amzn.in'],
    accentColor: '#d97706',
    badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    isKnownStore: true,
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    shortName: 'FLK',
    hostPatterns: ['flipkart.com', 'www.flipkart.com'],
    accentColor: '#2563eb',
    badgeBg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
    isKnownStore: true,
  },
  {
    id: 'croma',
    name: 'Croma',
    shortName: 'CRM',
    hostPatterns: ['croma.com', 'www.croma.com'],
    accentColor: '#059669',
    badgeBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    isKnownStore: true,
  },
  {
    id: 'reliance_digital',
    name: 'Reliance Digital',
    shortName: 'RLD',
    hostPatterns: ['reliancedigital.in', 'www.reliancedigital.in'],
    accentColor: '#dc2626',
    badgeBg: 'bg-red-500/15 text-red-700 dark:text-red-300',
    isKnownStore: true,
  },
  {
    id: 'vijay_sales',
    name: 'Vijay Sales',
    shortName: 'VJS',
    hostPatterns: ['vijaysales.com', 'www.vijaysales.com'],
    accentColor: '#ea580c',
    badgeBg: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
    isKnownStore: true,
  },
  {
    id: 'tatacliq',
    name: 'Tata CLiQ',
    shortName: 'TCL',
    hostPatterns: ['tatacliq.com', 'www.tatacliq.com'],
    accentColor: '#9333ea',
    badgeBg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
    isKnownStore: true,
  },
];

/**
 * Message type constants shared between Content Script, Popup, and Background Service Worker.
 */
export const MESSAGE_TYPES = Object.freeze({
  GET_POPUP_STATE: 'GET_POPUP_STATE',
  SET_THEME: 'SET_THEME',
  COMPARE_PRICES: 'COMPARE_PRICES',
  CLEAR_RECENT_PRODUCTS: 'CLEAR_RECENT_PRODUCTS',
  PRODUCT_DETECTED: 'PRODUCT_DETECTED',
  CLEAR_TAB_DETECTION: 'CLEAR_TAB_DETECTION',
  RESCAN_ACTIVE_TAB: 'RESCAN_ACTIVE_TAB',
  RESCAN_PAGE: 'RESCAN_PAGE',
  GET_WIDGET_STATE: 'GET_WIDGET_STATE',
  SET_WIDGET_COLLAPSED: 'SET_WIDGET_COLLAPSED',
  GET_PRICE_HISTORY: 'GET_PRICE_HISTORY',
  GET_WATCHLIST: 'GET_WATCHLIST',
  SAVE_WATCHLIST_ITEM: 'SAVE_WATCHLIST_ITEM',
  DELETE_WATCHLIST_ITEM: 'DELETE_WATCHLIST_ITEM',
});
