import type { PriceBreakdown, PricingCategory } from '../types';

export function categoryBadgeClasses(category: PricingCategory): string {
  switch (category) {
    case 'BUDGET':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'STANDARD':
      return 'border-blue-200 bg-blue-50 text-blue-800';
    case 'PREMIUM':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'LUXURY':
      return 'border-purple-200 bg-purple-50 text-purple-800';
  }
}

interface PriceBreakdownCardProps {
  breakdown: PriceBreakdown;
  unitSummary?: string;
}

export function PriceBreakdownCard({
  breakdown,
  unitSummary,
}: PriceBreakdownCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-semibold text-slate-900">
          Fare Breakdown {unitSummary ? `(${unitSummary})` : ''}
        </span>
        <span
          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${categoryBadgeClasses(
            breakdown.pricing_category
          )}`}
        >
          {breakdown.pricing_category}
        </span>
      </div>

      <div className="space-y-1 text-slate-600">
        <div className="flex justify-between">
          <span>Base Fare</span>
          <span className="tabular-nums font-medium text-slate-800">
            &#8377;{breakdown.base_fare.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Taxes &amp; GST</span>
          <span className="tabular-nums font-medium text-slate-800">
            &#8377;{breakdown.taxes.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Provider Charges</span>
          <span className="tabular-nums font-medium text-slate-800">
            &#8377;{breakdown.provider_charges.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Platform &amp; Convenience Fee</span>
          <span className="tabular-nums font-medium text-slate-800">
            &#8377;{breakdown.additional_fees.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex items-baseline justify-between border-t border-slate-200 pt-2">
        <span className="font-semibold text-slate-900">
          Final Payable Amount
        </span>
        <span className="tabular-nums text-base font-bold text-slate-900">
          &#8377;{breakdown.final_amount.toLocaleString('en-IN')}
        </span>
      </div>

      {breakdown.is_sample_pricing && (
        <div className="mt-1 text-[11px] text-slate-500">
          Sample academic pricing calculated and locked by TravelGo backend.
        </div>
      )}
    </div>
  );
}
