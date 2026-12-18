import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { GoogleMapRoutePanel } from '../components/GoogleMapRoutePanel';
import type { BookingRecord, PaymentTransaction, UserProfile } from '../types';

interface DashboardPageProps {
  user: UserProfile;
  onNavigate: (path: string) => void;
  onLogout: () => Promise<void>;
}

export function DashboardPage({
  user,
  onNavigate,
  onLogout,
}: DashboardPageProps) {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.listBookings(), api.listPayments()])
      .then(([bRes, pRes]) => {
        if (active) {
          setBookings(bRes.bookings);
          setPayments(pRes.payments);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const confirmedCount = bookings.filter(
    (b) => b.status === 'CONFIRMED'
  ).length;
  const cancelledCount = bookings.filter(
    (b) => b.status === 'CANCELLED'
  ).length;
  const activeSpend = bookings
    .filter((b) => b.status === 'CONFIRMED')
    .reduce((sum, b) => sum + b.amount, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900">
            Welcome, {user.name}
          </h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-slate-500">
            <span>{user.email}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-xs">{user.user_id}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/profile')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Edit Profile
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Bookings
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
            {bookings.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Confirmed Trips
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-emerald-700">
            {confirmedCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Cancelled Trips
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-slate-600">
            {cancelledCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Active Spend
          </div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
            INR {activeSpend.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Quick Booking Shortcuts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Book Bus Tickets',
            sub: 'Interactive seat map & tiers',
            path: '/buses',
          },
          {
            title: 'Book Train Tickets',
            sub: 'Multi-class demo fares',
            path: '/trains',
          },
          {
            title: 'Book Flight Tickets',
            sub: 'Economy & Business',
            path: '/flights',
          },
          {
            title: 'Book Hotel Rooms',
            sub: 'Filter by stars & price',
            path: '/hotels',
          },
        ].map((card) => (
          <button
            key={card.path}
            type="button"
            onClick={() => onNavigate(card.path)}
            className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40"
          >
            <div className="font-semibold text-slate-900">{card.title}</div>
            <div className="mt-1 text-xs font-medium text-blue-700">
              {card.sub}
            </div>
          </button>
        ))}
      </div>

      {/* Google Maps Interactive Route Overview inside Dashboard */}
      {!loading && (
        <GoogleMapRoutePanel
          initialOrigin={bookings[0]?.source ?? 'Bengaluru'}
          initialDestination={bookings[0]?.destination ?? 'Hyderabad'}
          initialWaypoints={bookings.length > 0 ? [] : ['Anantapur', 'Kurnool']}
          title="Dashboard Route Overview & Google Maps Explorer"
          subtitle="Inspect route distance, travel time, waypoints, or your live location before departure."
        />
      )}

      {/* Recent Bookings Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Recent Bookings
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/my-bookings')}
            className="text-sm font-semibold text-blue-700 hover:underline"
          >
            View all bookings
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Loading your reservations...</p>
        ) : bookings.length === 0 ? (
          <p className="text-sm text-slate-600">
            No bookings yet. Select any category above to plan your trip.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4">Booking ID</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Route / Property</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Summary</th>
                </tr>
              </thead>
              <tbody>
                {bookings.slice(0, 5).map((b) => (
                  <tr
                    key={b.booking_id}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="font-mono py-3 pr-4 text-xs font-medium text-slate-900">
                      {b.booking_id}
                    </td>
                    <td className="py-3 pr-4 capitalize text-slate-700">
                      {b.booking_type}
                    </td>
                    <td className="py-3 pr-4 text-slate-900">
                      {b.source} &rarr; {b.destination}
                    </td>
                    <td className="tabular-nums py-3 pr-4 text-slate-600">
                      {b.journey_date}
                    </td>
                    <td className="tabular-nums py-3 pr-4 font-semibold text-slate-900">
                      INR {b.amount.toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`py-3 pr-4 font-semibold ${
                        b.status === 'CONFIRMED'
                          ? 'text-emerald-700'
                          : b.status === 'PENDING'
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }`}
                    >
                      {b.status}
                    </td>
                    <td className="py-3">
                      {b.status === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => onNavigate(`/payment/${b.booking_id}`)}
                          className="font-semibold text-amber-700 hover:underline"
                        >
                          Pay Now
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate(`/booking/${b.booking_id}`)}
                          className="font-semibold text-blue-700 hover:underline"
                        >
                          Details
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Transaction History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-display mb-4 text-xl font-bold text-slate-900">
          Payment Transaction History
        </h2>
        {payments.length === 0 ? (
          <p className="text-sm text-slate-600">
            No payment transactions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4">Payment ID</th>
                  <th className="py-2.5 pr-4">Booking</th>
                  <th className="py-2.5 pr-4">Gateway</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Action</th>
                </tr>
              </thead>
              <tbody>
                {payments.slice(0, 6).map((p) => (
                  <tr
                    key={p.payment_id}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="font-mono py-3 pr-4 text-xs font-medium text-slate-900">
                      {p.payment_id}
                    </td>
                    <td className="font-mono py-3 pr-4 text-xs text-slate-600">
                      {p.booking_id}
                    </td>
                    <td className="py-3 pr-4 text-slate-800">{p.gateway}</td>
                    <td className="tabular-nums py-3 pr-4 font-semibold text-slate-900">
                      &#8377;{p.amount.toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`py-3 pr-4 font-semibold ${
                        p.status === 'SUCCESS'
                          ? 'text-emerald-700'
                          : p.status === 'REFUNDED'
                          ? 'text-blue-700'
                          : p.status === 'FAILED'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {p.status}
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            p.status === 'PENDING'
                              ? `/payment/${p.booking_id}`
                              : `/booking/${p.booking_id}`
                          )
                        }
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        {p.status === 'PENDING' ? 'Complete Payment' : 'Receipt'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
