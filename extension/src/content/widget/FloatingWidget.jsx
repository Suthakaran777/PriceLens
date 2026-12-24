import { useMemo, useState } from 'react';
import { ChevronDown, ExternalLink, Minimize2, RefreshCw, Search, X } from 'lucide-react';
import { formatDataSourceLabel } from '../../shared/api';
import { findBestOffer, formatINR, formatRelativeTime } from '../../shared/format';

/**
 * Non-intrusive floating PriceLens assistant rendered inside a Shadow DOM.
 * Shows NEW offers first, followed by SECOND_HAND / refurbished options under
 * a dedicated heading. Displays ONLY real scanned data and live backend offers.
 */
export function FloatingWidget({
  product,
  offers,
  liveSearchConfigured,
  dataSourceSummary,
  isLoading,
  error,
  theme,
  collapsed,
  onToggleCollapsed,
  onRetry,
  onDismiss,
}) {
  const [showAllOffers, setShowAllOffers] = useState(false);

  const newOffers = useMemo(
    () =>
      [...(offers ?? [])]
        .filter((o) => o.conditionType !== 'SECOND_HAND')
        .sort((a, b) => a.finalPrice - b.finalPrice),
    [offers],
  );

  const secondHandOffers = useMemo(
    () =>
      [...(offers ?? [])]
        .filter((o) => o.conditionType === 'SECOND_HAND')
        .sort((a, b) => a.finalPrice - b.finalPrice),
    [offers],
  );

  const { bestOffer, savings } = useMemo(() => {
    const pool = newOffers.length > 0 ? newOffers : secondHandOffers;
    return findBestOffer(pool, product?.listedPrice ?? undefined);
  }, [newOffers, secondHandOffers, product?.listedPrice]);

  const totalCount = newOffers.length + secondHandOffers.length;
  const visibleNew = showAllOffers ? newOffers : newOffers.slice(0, 3);
  const visibleUsed = showAllOffers ? secondHandOffers : secondHandOffers.slice(0, 2);
  const hasCurrentPrice = typeof product?.listedPrice === 'number' && product.listedPrice > 0;

  if (collapsed) {
    return (
      <div className="pl-root" data-theme={theme}>
        <button
          type="button"
          className="pl-pill"
          onClick={onToggleCollapsed}
          aria-label="Expand PriceLens widget"
        >
          <span className="pl-pill-dot">
            <Search size={13} strokeWidth={2.5} />
          </span>
          <span>PriceLens</span>
          {bestOffer && savings > 0 && !isLoading && !error && (
            <span className="pl-pill-save">Save {formatINR(savings)}</span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="pl-root" data-theme={theme}>
      <aside className="pl-card" aria-label="PriceLens price comparison widget">
        <header className="pl-header">
          <div className="pl-brand">
            <div className="pl-logo">
              <Search size={14} strokeWidth={2.5} />
            </div>
            <div>
              <h2 className="pl-title">PriceLens</h2>
              <p className="pl-subtitle">
                {product?.storeName ? `On ${product.storeName}` : 'Smart price assistant'}
              </p>
            </div>
          </div>

          <div className="pl-header-actions">
            <button
              type="button"
              className="pl-icon-btn"
              onClick={onRetry}
              disabled={isLoading}
              title="Refresh live offers"
              aria-label="Refresh live offers"
            >
              <RefreshCw size={13} />
            </button>
            <button
              type="button"
              className="pl-icon-btn"
              onClick={onToggleCollapsed}
              title="Collapse widget"
              aria-label="Collapse PriceLens widget"
            >
              <Minimize2 size={14} />
            </button>
            <button
              type="button"
              className="pl-icon-btn"
              onClick={onDismiss}
              title="Hide on this page"
              aria-label="Close PriceLens widget"
            >
              <X size={15} />
            </button>
          </div>
        </header>

        <div className="pl-body">
          <div className="pl-product">
            <p className="pl-product-name">{product.title}</p>
            <div className="pl-product-meta">
              <span>{product.storeName}</span>
              <span className="pl-current-price">
                {hasCurrentPrice ? formatINR(product.listedPrice) : 'Price unavailable'}
              </span>
            </div>
          </div>

          {isLoading && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }} aria-label="Loading offers">
              <div className="pl-skeleton" style={{ width: '52%' }} />
              <div className="pl-skeleton pl-skeleton-lg" />
              <div className="pl-skeleton pl-skeleton-lg" />
            </div>
          )}

          {!isLoading && error && (
            <div className="pl-error" role="alert">
              <span>{error}</span>
              <button type="button" className="pl-btn-ghost" onClick={onRetry}>
                Retry
              </button>
            </div>
          )}

          {!isLoading && !error && totalCount === 0 && (
            <div className="pl-note" style={{ padding: '8px 4px' }}>
              {liveSearchConfigured
                ? 'No matching offers returned yet for this product.'
                : 'Saved this scanned price. Configure SERPAPI_API_KEY in the backend to search all stores live.'}
            </div>
          )}

          {!isLoading && !error && totalCount > 0 && (
            <>
              {newOffers.length > 0 && (
                <>
                  <div className="pl-section-head">
                    <span className="pl-section-label">
                      New store offers ({newOffers.length})
                    </span>
                    <span className="pl-note" style={{ fontSize: '9px' }}>
                      * = estimate
                    </span>
                  </div>

                  <ul className="pl-offers">
                    {visibleNew.map((offer) => {
                      const isBest = bestOffer && offer.id === bestOffer.id;
                      return (
                        <li key={offer.id}>
                          <a
                            className={`pl-offer ${isBest ? 'pl-offer-best' : ''}`}
                            href={offer.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            title={offer.matchedTitle || offer.storeName}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="pl-offer-store">
                                <span>{offer.storeName}</span>
                                {isBest && <span className="pl-best-tag">Best</span>}
                              </div>
                              <div className="pl-offer-sub">
                                {offer.matchConfidence}% match • {formatDataSourceLabel(offer.dataSource)}
                                {offer.lastCheckedAt ? ` • ${formatRelativeTime(offer.lastCheckedAt)}` : ''}
                              </div>
                              {offer.matchedTitle && offer.matchConfidence < 95 && offer.dataSource !== 'BROWSER_OBSERVATION' && (
                                <div
                                  className="pl-offer-sub"
                                  style={{
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    fontStyle: 'italic',
                                  }}
                                >
                                  {offer.matchedTitle}
                                </div>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span className="pl-offer-price">
                                {formatINR(offer.finalPrice)}
                                {offer.isEstimate ? '*' : ''}
                              </span>
                              <ExternalLink size={12} opacity={0.55} />
                            </div>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

              {secondHandOffers.length > 0 && (
                <>
                  <div className="pl-section-head" style={{ marginTop: '4px' }}>
                    <span className="pl-section-label" style={{ color: 'var(--pl-warn-text)' }}>
                      Second-hand & Refurbished ({secondHandOffers.length})
                    </span>
                  </div>

                  <ul className="pl-offers">
                    {visibleUsed.map((offer) => (
                      <li key={offer.id}>
                        <a
                          className="pl-offer"
                          style={{ borderColor: 'var(--pl-warn-bg)' }}
                          href={offer.productUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <div>
                            <div className="pl-offer-store">
                              <span>{offer.storeName}</span>
                              <span className="pl-demo-badge">Used</span>
                            </div>
                            <div className="pl-offer-sub">
                              {offer.matchConfidence}% match • {formatDataSourceLabel(offer.dataSource)}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span className="pl-offer-price">
                              {formatINR(offer.finalPrice)}
                              {offer.isEstimate ? '*' : ''}
                            </span>
                            <ExternalLink size={12} opacity={0.55} />
                          </div>
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {bestOffer && (
                <div className="pl-best-banner">
                  <div>
                    <div className="pl-best-label">
                      {bestOffer.conditionType === 'SECOND_HAND' ? 'Best used deal' : 'Best new deal'}
                    </div>
                    <div className="pl-best-store">
                      {bestOffer.storeName} • {formatINR(bestOffer.finalPrice)}
                      {bestOffer.isEstimate ? '*' : ''}
                    </div>
                  </div>
                  {savings > 0 && (
                    <span className="pl-save-pill">Save {formatINR(savings)}</span>
                  )}
                </div>
              )}

              {(newOffers.length > 3 || secondHandOffers.length > 2) && (
                <button
                  type="button"
                  className="pl-btn-primary"
                  onClick={() => setShowAllOffers((prev) => !prev)}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                    }}
                  >
                    {showAllOffers
                      ? 'Show fewer offers'
                      : `View all offers (${totalCount})`}
                    <ChevronDown
                      size={14}
                      style={{
                        transform: showAllOffers ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.15s ease',
                      }}
                    />
                  </span>
                </button>
              )}

              {dataSourceSummary && <p className="pl-note">{dataSourceSummary}</p>}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
