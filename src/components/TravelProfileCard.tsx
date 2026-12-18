import { useState } from 'react';
import { ArrowRight, ExternalLink, Star } from 'lucide-react';
import { api } from '../lib/api';
import { classifyPriceCategory } from '../lib/travelLogic';
import { CardVisual } from './CardVisual';
import { OfficialRedirectModal, type OfficialRedirectInfo } from './OfficialRedirectModal';
import { categoryBadgeClasses } from './PriceBreakdownCard';
import type { InventoryItem } from '../types';

interface TravelProfileCardProps {
  item: InventoryItem;
  actionLabel: string;
  onAction: (item: InventoryItem) => void;
  priceUnitLabel: string;
  availabilityLabel: string;
  leftTime: string;
  leftPlace: string;
  centerLabel: string;
  rightTime: string;
  rightPlace: string;
  metaCategory: string;
  metaCode: string;
  subtitle: string;
  displayPrice: number;
  journeyDate?: string;
}

export function TravelProfileCard({
  item,
  actionLabel,
  onAction,
  priceUnitLabel,
  availabilityLabel,
  leftTime,
  leftPlace,
  centerLabel,
  rightTime,
  rightPlace,
  metaCategory,
  metaCode,
  subtitle,
  displayPrice,
  journeyDate,
}: TravelProfileCardProps) {
  const [redirectInfo, setRedirectInfo] = useState<OfficialRedirectInfo | null>(
    null
  );
  const [loadingOfficial, setLoadingOfficial] = useState(false);

  const rating = item.rating ?? 4.7;
  const reviews = item.review_count ?? 240;
  const amenities = item.amenities ?? [];
  const priceTier =
    item.pricing_category ?? classifyPriceCategory(item.category, item.price);

  const handleOfficialRedirect = async () => {
    setLoadingOfficial(true);
    try {
      const info = await api.getOfficialBookingLink(item.inventory_id, {
        source: item.source,
        destination: item.destination,
        date: journeyDate ?? item.travel_date,
      });
      setRedirectInfo(info);
    } finally {
      setLoadingOfficial(false);
    }
  };

  return (
    <>
      <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <CardVisual
          inventoryId={item.inventory_id}
          category={item.category}
          imageUrl={item.image_url}
          title={item.provider_name}
        />

        <div className="flex flex-1 flex-col p-5">
          {/* Top Metadata Line */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-1.5">
              <span>{metaCategory}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span className="tabular-nums">{rating.toFixed(1)}</span>
                <span className="tabular-nums text-slate-500">({reviews})</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-500">{metaCode}</span>
            </div>
            <span
              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${categoryBadgeClasses(
                priceTier
              )}`}
            >
              {priceTier}
            </span>
          </div>

          {/* Title & Subtitle */}
          <h2 className="font-display mt-2 text-lg font-bold leading-snug text-slate-900">
            {item.provider_name}
          </h2>
          <p className="mt-0.5 truncate text-sm text-slate-500">
            {item.vehicle_model
              ? `${subtitle} · ${item.vehicle_model}`
              : subtitle}
          </p>

          {/* Schedule / Stay Timeline Box */}
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-3">
            <div>
              <div className="tabular-nums text-base font-bold text-slate-900">
                {leftTime}
              </div>
              <div className="truncate text-xs text-slate-500" title={leftPlace}>
                {leftPlace}
              </div>
            </div>

            <div className="flex flex-col items-center px-2 text-slate-400">
              <span className="tabular-nums text-[11px] font-medium text-slate-500">
                {centerLabel}
              </span>
              <ArrowRight className="mt-0.5 h-3.5 w-3.5" />
            </div>

            <div className="text-right">
              <div className="tabular-nums text-base font-bold text-slate-900">
                {rightTime}
              </div>
              <div className="truncate text-xs text-slate-500" title={rightPlace}>
                {rightPlace}
              </div>
            </div>
          </div>

          {/* Amenities */}
          {amenities.length > 0 && (
            <p className="mt-3 truncate text-xs text-slate-500">
              {amenities.slice(0, 4).join(' · ')}
            </p>
          )}

          {/* Footer Price + Action */}
          <div className="mt-auto pt-4">
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <div>
                <div className="flex items-baseline gap-1">
                  <span className="tabular-nums text-xl font-bold text-slate-900">
                    &#8377;{displayPrice.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs text-slate-500">
                    / {priceUnitLabel}
                  </span>
                </div>
                <div className="tabular-nums text-xs text-slate-500">
                  {availabilityLabel}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onAction(item)}
                className="shrink-0 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                {actionLabel}
              </button>
            </div>

            <button
              type="button"
              onClick={handleOfficialRedirect}
              disabled={loadingOfficial}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60"
            >
              <span>
                {loadingOfficial ? 'Checking Partner...' : 'Book on Official Website'}
              </span>
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </div>
      </article>

      <OfficialRedirectModal
        info={redirectInfo}
        onClose={() => setRedirectInfo(null)}
      />
    </>
  );
}
