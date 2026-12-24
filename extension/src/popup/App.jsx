import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, LineChart, RefreshCw, Scale, Search } from 'lucide-react';
import { KNOWN_STORES, MESSAGE_TYPES, PHASE_LABEL } from '../shared/constants';
import { findBestOffer } from '../shared/format';
import { sendExtensionMessage } from '../shared/messaging';
import { StorageService } from '../shared/storage';
import { BestDealBanner } from './components/BestDealBanner';
import { DetectedProductCard } from './components/DetectedProductCard';
import { EmptyStoreState } from './components/EmptyStoreState';
import { Header } from './components/Header';
import { OffersPreviewList } from './components/OffersPreviewList';
import { PriceHistoryPanel } from './components/PriceHistoryPanel';
import { RecentProductsList } from './components/RecentProductsList';
import { WatchlistPanel } from './components/WatchlistPanel';

const fallbackStorage = new StorageService();

function PopupSkeleton() {
  return (
    <div className="space-y-3 p-4" aria-label="Loading PriceLens">
      <div className="pl-skeleton h-28 rounded-xl" />
      <div className="pl-skeleton h-20 rounded-xl" />
      <div className="pl-skeleton h-16 rounded-xl" />
    </div>
  );
}

export function App() {
  const [state, setState] = useState(null);
  const [activeTabView, setActiveTabView] = useState('compare'); // 'compare' | 'history' | 'watchlist'
  const [isLoading, setIsLoading] = useState(true);
  const [isRescanning, setIsRescanning] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [history, setHistory] = useState(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const applyThemeClass = useCallback((theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, []);

  const loadState = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const response = await sendExtensionMessage({ type: MESSAGE_TYPES.GET_POPUP_STATE });
    if (response.ok && response.data) {
      setState(response.data);
      applyThemeClass(response.data.theme);
      setIsLoading(false);
      return;
    }

    const [theme, recents, watchlist] = await Promise.all([
      fallbackStorage.getTheme(),
      fallbackStorage.getRecentProducts(),
      fallbackStorage.getWatchlist(),
    ]);
    applyThemeClass(theme);
    setState({
      theme,
      activeTab: {
        store: null,
        isWebPage: false,
        isKnownStore: false,
      },
      detectedProduct: null,
      productId: null,
      offers: [],
      dataSourceSummary: '',
      recentProducts: recents,
      watchlist,
      extensionVersion: '0.6.0',
      phaseLabel: PHASE_LABEL,
      supportedStoreCountLabel: `${KNOWN_STORES.length} presets + any web store`,
    });
    setIsLoading(false);
  }, [applyThemeClass]);

  const loadPriceHistory = useCallback(async (productId) => {
    if (!productId) {
      setHistory(null);
      setHistoryError(null);
      return;
    }
    setIsHistoryLoading(true);
    setHistoryError(null);
    const response = await sendExtensionMessage({
      type: MESSAGE_TYPES.GET_PRICE_HISTORY,
      payload: { productId },
    });
    if (response.ok && response.data) {
      setHistory(response.data);
    } else {
      setHistoryError(response.error ?? 'Could not load price history.');
    }
    setIsHistoryLoading(false);
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  useEffect(() => {
    if (activeTabView === 'history' && state?.productId) {
      void loadPriceHistory(state.productId);
    }
  }, [activeTabView, state?.productId, loadPriceHistory]);

  const handleToggleTheme = async () => {
    if (!state) return;
    const nextTheme = state.theme === 'light' ? 'dark' : 'light';
    setState({ ...state, theme: nextTheme });
    applyThemeClass(nextTheme);

    const response = await sendExtensionMessage({
      type: MESSAGE_TYPES.SET_THEME,
      payload: { theme: nextTheme },
    });
    if (!response.ok) {
      await fallbackStorage.setTheme(nextTheme);
    }
  };

  const handleRescan = async () => {
    setIsRescanning(true);
    setError(null);
    setNotice(null);

    const response = await sendExtensionMessage({ type: MESSAGE_TYPES.RESCAN_ACTIVE_TAB });
    if (response.ok && response.data) {
      setState(response.data);
      setHistory(null);
      applyThemeClass(response.data.theme);
      if (response.data.scanError) {
        setError(response.data.scanError);
      } else if (response.data.scanNotice) {
        setNotice(response.data.scanNotice);
      }
    } else {
      const msg = response.error ?? 'Could not scan the active tab.';
      setError(
        msg.includes('Unsupported message type')
          ? 'Old background worker is still cached in Chrome. Open chrome://extensions → click Refresh (↻) on PriceLens, then refresh this tab (F5).'
          : msg,
      );
    }

    setIsRescanning(false);
  };

  const handleComparePrices = async (forceRefresh = false) => {
    if (!state?.detectedProduct) return;
    setIsComparing(true);
    setError(null);
    setNotice(null);

    const response = await sendExtensionMessage({
      type: MESSAGE_TYPES.COMPARE_PRICES,
      payload: {
        product: state.detectedProduct,
        forceRefresh,
      },
    });

    if (response.ok && response.data) {
      setState(response.data);
      if ((response.data.offers ?? []).length === 0) {
        setNotice(
          response.data.liveSearchConfigured
            ? 'No matching offers found from live search yet.'
            : 'Saved this scanned price to MySQL. Set SERPAPI_API_KEY in backend to search all stores.',
        );
      }
    } else {
      setError(response.error ?? 'Failed to compare prices via backend API.');
    }

    setIsComparing(false);
  };

  const handleClearRecents = async () => {
    const response = await sendExtensionMessage({ type: MESSAGE_TYPES.CLEAR_RECENT_PRODUCTS });
    if (!response.ok) {
      await fallbackStorage.clearRecentProducts();
    }
    setState((prev) => (prev ? { ...prev, recentProducts: [] } : prev));
  };

  const { bestOffer, savings } = useMemo(() => {
    const allOffers = state?.offers ?? [];
    const newOffers = allOffers.filter((o) => o.conditionType !== 'SECOND_HAND');
    const pool = newOffers.length > 0 ? newOffers : allOffers;
    return findBestOffer(pool, state?.detectedProduct?.listedPrice ?? undefined);
  }, [state?.offers, state?.detectedProduct?.listedPrice]);

  const savedEntry = useMemo(() => {
    const url = state?.detectedProduct?.productUrl;
    if (!url) return null;
    return (state?.watchlist ?? []).find((item) => item.productUrl === url) ?? null;
  }, [state?.watchlist, state?.detectedProduct?.productUrl]);

  const handleSaveWatchlist = async (targetPrice) => {
    if (!state?.detectedProduct) return;
    setNotice(null);
    const response = await sendExtensionMessage({
      type: MESSAGE_TYPES.SAVE_WATCHLIST_ITEM,
      payload: {
        product: state.detectedProduct,
        productId: state.productId,
        currentBestPrice: bestOffer?.finalPrice ?? state.detectedProduct.listedPrice ?? null,
        targetPrice,
      },
    });
    if (response.ok && Array.isArray(response.data)) {
      setState((prev) => (prev ? { ...prev, watchlist: response.data } : prev));
      setNotice('Saved to Watchlist.');
    }
  };

  const handleDeleteWatchlist = async (itemOrUrl) => {
    const id = typeof itemOrUrl === 'string' ? itemOrUrl : itemOrUrl?.id ?? itemOrUrl?.productUrl;
    const response = await sendExtensionMessage({
      type: MESSAGE_TYPES.DELETE_WATCHLIST_ITEM,
      payload: { id },
    });
    if (response.ok && Array.isArray(response.data)) {
      setState((prev) => (prev ? { ...prev, watchlist: response.data } : prev));
    }
  };

  const watchlistCount = (state?.watchlist ?? []).length;

  return (
    <div className="min-h-[480px] bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header
        theme={state?.theme ?? 'light'}
        activeTab={state?.activeTab ?? null}
        phaseLabel={state?.phaseLabel ?? PHASE_LABEL}
        version={state?.extensionVersion ?? '0.6.0'}
        onToggleTheme={() => void handleToggleTheme()}
      />

      {/* Navigation Tabs */}
      <nav
        aria-label="PriceLens sections"
        className="grid grid-cols-3 border-b border-slate-200/80 bg-white px-2 dark:border-slate-800 dark:bg-slate-900"
      >
        {[
          { id: 'compare', label: 'Compare', icon: Scale },
          { id: 'history', label: 'History', icon: LineChart },
          {
            id: 'watchlist',
            label: watchlistCount > 0 ? `Watchlist (${watchlistCount})` : 'Watchlist',
            icon: Bookmark,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTabView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTabView(tab.id)}
              className={`inline-flex items-center justify-center gap-1 border-b-2 py-2.5 text-[11px] font-semibold transition ${
                isActive
                  ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {isLoading ? (
        <PopupSkeleton />
      ) : (
        <main className="space-y-3.5 p-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          {notice && !error && (
            <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/70 px-3 py-2 text-[11px] text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/30 dark:text-indigo-200">
              {notice}
            </div>
          )}

          {activeTabView === 'compare' && (
            <>
              {state?.detectedProduct ? (
                <>
                  <DetectedProductCard
                    product={state.detectedProduct}
                    isSaved={Boolean(savedEntry)}
                    savedTargetPrice={savedEntry?.targetPrice ?? null}
                    onSaveWatchlist={(target) => void handleSaveWatchlist(target)}
                    onRemoveWatchlist={() =>
                      savedEntry && void handleDeleteWatchlist(savedEntry)
                    }
                  />

                  {bestOffer && (
                    <BestDealBanner
                      bestOffer={bestOffer}
                      savings={savings}
                      dataSourceSummary={state.dataSourceSummary}
                    />
                  )}

                  <OffersPreviewList offers={state.offers} bestOfferId={bestOffer?.id} />

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isRescanning}
                      onClick={() => void handleRescan()}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isRescanning ? 'animate-spin' : ''}`} />
                      {isRescanning ? 'Scanning...' : 'Rescan'}
                    </button>

                    <button
                      type="button"
                      disabled={isComparing}
                      onClick={() => void handleComparePrices(state.offers.length > 0)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
                    >
                      <Search className="h-3.5 w-3.5" />
                      {isComparing
                        ? 'Comparing...'
                        : state.offers.length > 0
                          ? 'Refresh Prices'
                          : 'Compare Prices'}
                    </button>
                  </div>
                </>
              ) : (
                <EmptyStoreState
                  activeTab={state?.activeTab ?? null}
                  storeCountLabel={state?.supportedStoreCountLabel ?? 'Any web store'}
                  isRescanning={isRescanning}
                  onRescan={() => void handleRescan()}
                />
              )}

              <RecentProductsList
                items={state?.recentProducts ?? []}
                onClear={() => void handleClearRecents()}
              />
            </>
          )}

          {activeTabView === 'history' && (
            <PriceHistoryPanel
              productId={state?.productId ?? null}
              history={history}
              isLoading={isHistoryLoading}
              error={historyError}
              onRefresh={() => void loadPriceHistory(state?.productId)}
              onCompareFirst={() => setActiveTabView('compare')}
            />
          )}

          {activeTabView === 'watchlist' && (
            <WatchlistPanel
              items={state?.watchlist ?? []}
              onDelete={(item) => void handleDeleteWatchlist(item)}
            />
          )}

          <footer className="border-t border-slate-200/80 pt-2.5 text-center text-[10px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
            PriceLens v{state?.extensionVersion ?? '0.6.0'} • Real scanned data only
          </footer>
        </main>
      )}
    </div>
  );
}
