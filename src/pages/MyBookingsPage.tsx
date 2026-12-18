import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { BookingCategory, BookingRecord } from '../types';

interface MyBookingsPageProps {
  onNavigate: (path: string) => void;
}

export function MyBookingsPage({ onNavigate }: MyBookingsPageProps) {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | BookingCategory>('all');

  useEffect(() => {
    api
      .listBookings()
      .then((res) => setBookings(res.bookings))
      .finally(() => setLoading(false));
  }, []);

  const visible =
    filter === 'all'
      ? bookings
      : bookings.filter((b) => b.booking_type === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold text-slate-900">
          My Booking History
        </h1>
        <div className="flex flex-wrap gap-2">
          {(['all', 'bus', 'train', 'flight', 'hotel'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold capitalize transition-colors ${
                filter === cat
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat === 'all' ? 'All' : `${cat}s`}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading booking history...
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <p className="text-sm text-slate-600">
            No bookings found in this category.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Explore Travel Options
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((b) => (
            <div
              key={b.booking_id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-800">
                    {b.booking_id}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{b.booking_type}</span>
                  <span aria-hidden="true">·</span>
                  <strong
                    className={
                      b.status === 'CONFIRMED'
                        ? 'text-emerald-700'
                        : b.status === 'PENDING'
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }
                  >
                    {b.status}
                  </strong>
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {b.travel_details.provider_name}
                </h2>
                <div className="text-sm text-slate-600">
                  {b.source} &rarr; {b.destination} · Date:{' '}
                  <span className="tabular-nums">{b.journey_date}</span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <span className="tabular-nums text-lg font-bold text-slate-900">
                  INR {b.amount.toLocaleString('en-IN')}
                </span>
                {b.status === 'PENDING' ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(`/payment/${b.booking_id}`)}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Complete Payment
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate(`/booking/${b.booking_id}`)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View Summary
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
