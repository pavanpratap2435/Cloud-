import { PRICING_THRESHOLDS, type SortOrder } from '../lib/travelLogic';
import type { BookingCategory, PricingCategory } from '../types';

interface PriceFilterToolbarProps {
  travelType: BookingCategory;
  pricingCategory: PricingCategory | '';
  onPricingCategoryChange: (cat: PricingCategory | '') => void;
  sortOrder: SortOrder;
  onSortOrderChange: (order: SortOrder) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
}

const CATEGORIES: Array<{ label: string; value: PricingCategory | '' }> = [
  { label: 'All Tiers', value: '' },
  { label: 'Budget', value: 'BUDGET' },
  { label: 'Standard', value: 'STANDARD' },
  { label: 'Premium', value: 'PREMIUM' },
  { label: 'Luxury', value: 'LUXURY' },
];

export function PriceFilterToolbar({
  travelType,
  pricingCategory,
  onPricingCategoryChange,
  sortOrder,
  onSortOrderChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
}: PriceFilterToolbarProps) {
  const thresh = PRICING_THRESHOLDS[travelType];

  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">
            Price Category:
          </span>
          {CATEGORIES.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => onPricingCategoryChange(c.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                pricingCategory === c.value
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor={`${travelType}-min-price`}
              className="text-xs font-semibold text-slate-600"
            >
              Min &#8377;
            </label>
            <input
              id={`${travelType}-min-price`}
              type="number"
              min={0}
              placeholder="0"
              value={minPrice}
              onChange={(e) => onMinPriceChange(e.target.value)}
              className="h-9 w-24 rounded-lg border border-slate-200 px-2.5 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label
              htmlFor={`${travelType}-max-price`}
              className="text-xs font-semibold text-slate-600"
            >
              Max &#8377;
            </label>
            <input
              id={`${travelType}-max-price`}
              type="number"
              min={0}
              placeholder="Any"
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(e.target.value)}
              className="h-9 w-24 rounded-lg border border-slate-200 px-2.5 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label
              htmlFor={`${travelType}-sort`}
              className="text-xs font-semibold text-slate-600"
            >
              Sort:
            </label>
            <select
              id={`${travelType}-sort`}
              value={sortOrder}
              onChange={(e) => onSortOrderChange(e.target.value as SortOrder)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="recommended">Recommended</option>
              <option value="price_asc">Lowest Price First</option>
              <option value="price_desc">Highest Price First</option>
              <option value="rating_desc">Top Rated First</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mt-2.5 text-[11px] text-slate-500">
        {travelType.toUpperCase()} tier thresholds (sample pricing): Budget
        &le; &#8377;{thresh.budgetMax.toLocaleString('en-IN')} &middot; Standard
        &le; &#8377;{thresh.standardMax.toLocaleString('en-IN')} &middot; Premium
        &le; &#8377;{thresh.premiumMax.toLocaleString('en-IN')} &middot; Luxury
        &gt; &#8377;{thresh.premiumMax.toLocaleString('en-IN')}
      </div>
    </div>
  );
}
