import { ExternalLink, Recycle, ShieldCheck } from 'lucide-react';
import { formatDataSourceLabel } from '../../shared/api';
import { formatINR, formatRelativeTime } from '../../shared/format';

function OfferRow({ offer, isBest, isSecondHand }) {
  const deliveryLabel =
    offer.deliveryCharge === null
      ? 'Delivery?'
      : offer.deliveryCharge === 0
        ? 'Free delivery'
        : `+${formatINR(offer.deliveryCharge)} del.`;
  const couponLabel =
    offer.couponDiscount === null
      ? 'Coupon?'
      : offer.couponDiscount > 0
        ? `-${formatINR(offer.couponDiscount)} coupon`
        : null;

  return (
    <li
      className={`rounded-lg border px-3 py-2 text-xs transition ${
        isBest && !isSecondHand
          ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30'
          : isSecondHand
            ? 'border-amber-200/80 bg-amber-50/40 dark:border-amber-800/50 dark:bg-amber-950/20'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
              {offer.storeName}
            </span>
            {isBest && !isSecondHand && (
              <span className="rounded bg-emerald-600 px-1 py-0.5 text-[9px] font-bold uppercase text-white">
                Best
              </span>
            )}
            {isSecondHand && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-800 dark:text-amber-300">
                Used / Refurb
              </span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-0.5">
              <ShieldCheck className="h-3 w-3 text-indigo-500" />
              {offer.matchConfidence}%
            </span>
            <span>•</span>
            <span>{formatDataSourceLabel(offer.dataSource)}</span>
            {offer.isEstimate && (
              <span className="text-amber-600 dark:text-amber-400">• Est.</span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="text-right">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              {formatINR(offer.finalPrice)}
              {offer.isEstimate ? '*' : ''}
            </div>
            {offer.listedPrice !== offer.finalPrice && (
              <div className="text-[10px] text-slate-400 line-through">
                {formatINR(offer.listedPrice)}
              </div>
            )}
          </div>
          <a
            href={offer.productUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${offer.storeName}`}
            className="text-slate-400 transition hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[10px] text-slate-500 dark:text-slate-400">
        <span>Listed {formatINR(offer.listedPrice)}</span>
        {offer.discount > 0 && <span>• -{formatINR(offer.discount)} off</span>}
        <span>• {deliveryLabel}</span>
        {couponLabel && <span>• {couponLabel}</span>}
        {offer.lastCheckedAt && <span>• {formatRelativeTime(offer.lastCheckedAt)}</span>}
      </div>

      {offer.matchedTitle && offer.matchConfidence < 95 && offer.dataSource !== 'BROWSER_OBSERVATION' && (
        <p
          title={offer.matchedTitle}
          className="mt-1 truncate text-[10px] italic text-slate-400 dark:text-slate-500"
        >
          Listing: {offer.matchedTitle}
        </p>
      )}
    </li>
  );
}

export function OffersPreviewList({ offers, bestOfferId }) {
  if (!offers || offers.length === 0) return null;

  const newOffers = offers
    .filter((o) => o.conditionType !== 'SECOND_HAND')
    .sort((a, b) => a.finalPrice - b.finalPrice);
  const secondHandOffers = offers
    .filter((o) => o.conditionType === 'SECOND_HAND')
    .sort((a, b) => a.finalPrice - b.finalPrice);

  return (
    <div className="space-y-3.5">
      {newOffers.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              New Store Offers ({newOffers.length})
            </h3>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">* = estimate</span>
          </div>

          <ul className="space-y-1.5">
            {newOffers.map((offer) => (
              <OfferRow
                key={offer.id}
                offer={offer}
                isBest={offer.id === bestOfferId}
                isSecondHand={false}
              />
            ))}
          </ul>
        </section>
      )}

      {secondHandOffers.length > 0 && (
        <section className="space-y-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
              <Recycle className="h-3.5 w-3.5" />
              Second-Hand & Refurbished Options ({secondHandOffers.length})
            </h3>
          </div>

          <ul className="space-y-1.5">
            {secondHandOffers.map((offer) => (
              <OfferRow
                key={offer.id}
                offer={offer}
                isBest={false}
                isSecondHand={true}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
