import { ExternalLink, ShieldAlert, X } from 'lucide-react';

export interface OfficialRedirectInfo {
  travel_id: string;
  provider_id: string;
  provider_name: string;
  booking_partner_label: string;
  deep_link_supported: boolean;
  official_url: string;
  notice: string;
  referral_id: string;
}

interface OfficialRedirectModalProps {
  info: OfficialRedirectInfo | null;
  onClose: () => void;
}

export function OfficialRedirectModal({
  info,
  onClose,
}: OfficialRedirectModalProps) {
  if (!info) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-redirect-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2
              id="official-redirect-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              External Official Booking Redirect
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {info.booking_partner_label} · Referral Logged ({info.referral_id})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close external redirect dialog"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="space-y-1">
              <div className="font-semibold">Leaving TravelGo</div>
              <p>{info.notice}</p>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="font-semibold text-slate-700">
            Destination URL ({info.deep_link_supported ? 'Search Prefilled' : 'Official Homepage'}):
          </div>
          <div className="mt-1 break-all font-mono text-[11px] text-blue-700">
            {info.official_url}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Stay on TravelGo
          </button>
          <a
            href={info.official_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Continue to {info.provider_name}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
