import { useEffect, useState } from 'react';
import { CreditCard, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { GoogleMapRoutePanel } from '../components/GoogleMapRoutePanel';
import { PriceBreakdownCard } from '../components/PriceBreakdownCard';
import type {
  BookingRecord,
  MapRouteResult,
  NotificationRecord,
  PaymentTransaction,
} from '../types';

interface BookingDetailsPageProps {
  bookingId: string;
  onNavigate: (path: string) => void;
}

export function BookingDetailsPage({
  bookingId,
  onNavigate,
}: BookingDetailsPageProps) {
  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [journeyRoute, setJourneyRoute] = useState<MapRouteResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [refundNotice, setRefundNotice] = useState('');

  const loadBooking = () => {
    setLoading(true);
    Promise.all([
      api.getBooking(bookingId),
      api.getJourneyMap(bookingId).catch(() => null),
    ])
      .then(([res, mapRes]) => {
        setBooking(res.booking);
        setNotifications(res.notifications);
        setPayments(res.payments ?? []);
        if (mapRes?.route) {
          setJourneyRoute(mapRes.route);
        }
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : 'Unable to load booking.'
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBooking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await api.cancelBooking(bookingId);
      setConfirmCancel(false);
      loadBooking();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setCancelling(false);
    }
  };

  const handleRefund = async (paymentId: string) => {
    setRefundingId(paymentId);
    setError('');
    setRefundNotice('');
    try {
      const res = await api.refundPayment(paymentId);
      setRefundNotice(
        `Refund ${res.payment.refund_id ?? ''} processed successfully. Seats/rooms released.`
      );
      loadBooking();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refund failed.');
    } finally {
      setRefundingId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Loading booking details...
      </div>
    );
  }

  if (error && !booking) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-red-200 bg-red-50 p-8 text-sm text-red-800">
        {error || 'Booking not found.'}
      </div>
    );
  }

  if (!booking) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Booking Summary ·{' '}
            <span className="font-mono text-xl">{booking.booking_id}</span>
          </h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
            <span className="capitalize">{booking.booking_type} Booking</span>
            <span aria-hidden="true">·</span>
            <strong
              className={
                booking.status === 'CONFIRMED'
                  ? 'text-emerald-700'
                  : booking.status === 'PENDING'
                  ? 'text-amber-700'
                  : 'text-red-700'
              }
            >
              {booking.status}
            </strong>
            {booking.payment_status && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-xs font-semibold text-slate-500">
                  Payment: {booking.payment_status}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {booking.status === 'PENDING' && (
            <button
              type="button"
              onClick={() => onNavigate(`/payment/${booking.booking_id}`)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <CreditCard className="h-4 w-4" />
              Complete Payment
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/my-bookings')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            All Bookings
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {refundNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {refundNotice}
        </div>
      )}

      {booking.status === 'PENDING' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div>
            <strong>Payment Pending:</strong> This booking will only be confirmed
            after successful payment verification.
          </div>
          <button
            type="button"
            onClick={() => onNavigate(`/payment/${booking.booking_id}`)}
            className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
          >
            Go to Payment Checkout
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-2 text-sm">
            <h2 className="font-display text-base font-bold text-slate-900">
              Travel / Stay Details
            </h2>
            <p>
              <strong className="text-slate-700">Provider:</strong>{' '}
              {booking.travel_details.provider_name}
            </p>
            <p>
              <strong className="text-slate-700">Route / City:</strong>{' '}
              {booking.source} &rarr; {booking.destination}
            </p>
            <p>
              <strong className="text-slate-700">Date:</strong>{' '}
              <span className="tabular-nums">{booking.journey_date}</span>
            </p>
            {booking.selected_seats.length > 0 && (
              <p>
                <strong className="text-slate-700">Selected Seats:</strong>{' '}
                {booking.selected_seats.join(', ')}
              </p>
            )}
            {booking.travel_details.travel_class && (
              <p>
                <strong className="text-slate-700">Train Class:</strong>{' '}
                {booking.travel_details.travel_class} (Train #
                {booking.travel_details.train_number})
              </p>
            )}
            {booking.travel_details.cabin_class && (
              <p>
                <strong className="text-slate-700">Cabin Class:</strong>{' '}
                {booking.travel_details.cabin_class} (Flight{' '}
                {booking.travel_details.flight_number})
              </p>
            )}
            {booking.travel_details.room_type && (
              <p>
                <strong className="text-slate-700">Room:</strong>{' '}
                {booking.travel_details.room_type} (
                {booking.travel_details.nights} nights)
              </p>
            )}
          </div>

          <div className="space-y-3 text-sm">
            <h2 className="font-display text-base font-bold text-slate-900">
              Passenger &amp; Payment
            </h2>
            <p>
              <strong className="text-slate-700">Primary Name:</strong>{' '}
              {booking.passenger_details.name}
            </p>
            <p>
              <strong className="text-slate-700">Phone:</strong>{' '}
              {booking.passenger_details.phone}
            </p>
            <p>
              <strong className="text-slate-700">Gateway:</strong>{' '}
              {booking.passenger_details.payment_method}
            </p>
            {booking.price_breakdown ? (
              <PriceBreakdownCard breakdown={booking.price_breakdown} />
            ) : (
              <p>
                <strong className="text-slate-700">Total Amount:</strong>{' '}
                <strong className="tabular-nums">
                  INR {booking.amount.toLocaleString('en-IN')}
                </strong>
              </p>
            )}
          </div>
        </div>

        {booking.status === 'CONFIRMED' && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            {!confirmCancel ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-slate-600">
                  Cancelling releases reserved seats immediately and records a
                  cancellation notification.
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                >
                  Cancel Booking
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 p-4">
                <span className="text-sm font-medium text-red-900">
                  Confirm cancellation for booking {booking.booking_id}?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
                  >
                    Keep Booking
                  </button>
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={handleCancel}
                    className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {cancelling ? 'Cancelling...' : 'Yes, Cancel Booking'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Payment Transaction History & Refund Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-display mb-4 text-lg font-bold text-slate-900">
          Payment Transaction History
        </h2>
        {payments.length === 0 ? (
          <p className="text-sm text-slate-500">
            No online payment transactions recorded for this booking yet.
          </p>
        ) : (
          <div className="space-y-3">
            {payments.map((tx) => (
              <div
                key={tx.payment_id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">
                      {tx.payment_id}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-800">
                      {tx.gateway}
                    </span>
                    <span className="text-slate-400">·</span>
                    <strong
                      className={
                        tx.status === 'SUCCESS'
                          ? 'text-emerald-700'
                          : tx.status === 'REFUNDED'
                          ? 'text-blue-700'
                          : tx.status === 'FAILED'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }
                    >
                      {tx.status}
                    </strong>
                    {tx.verified_via && (
                      <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {tx.verified_via}
                      </span>
                    )}
                  </div>
                  <div className="text-slate-600">
                    Order:{' '}
                    <span className="font-mono">{tx.gateway_order_id}</span> ·
                    Amount:{' '}
                    <strong className="tabular-nums text-slate-900">
                      &#8377;{tx.amount.toLocaleString('en-IN')}
                    </strong>
                    {tx.refund_id && (
                      <>
                        {' '}
                        · Refund ID:{' '}
                        <span className="font-mono font-semibold text-blue-700">
                          {tx.refund_id}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {tx.status === 'SUCCESS' &&
                  tx.gateway !== 'Cash on Arrival' && (
                    <button
                      type="button"
                      disabled={refundingId === tx.payment_id}
                      onClick={() => handleRefund(tx.payment_id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {refundingId === tx.payment_id
                        ? 'Processing Refund...'
                        : 'Request Refund'}
                    </button>
                  )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Journey Google Map Widget */}
      {journeyRoute && (
        <GoogleMapRoutePanel
          presetRoute={journeyRoute}
          title={`Journey Map: ${booking.source} → ${booking.destination}`}
          subtitle="Live distance, route waypoints, and direct Google Maps turn-by-turn navigation."
          compactControls
        />
      )}

      {/* Notification Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-display mb-4 text-lg font-bold text-slate-900">
          Notification Log (Amazon SNS Format)
        </h2>
        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">
            No notification logs recorded for this booking.
          </p>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.notification_id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <strong className="text-slate-900">
                    {n.notification_type}
                  </strong>
                  <span aria-hidden="true">·</span>
                  <span>Status: {n.status}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{n.created_at}</span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
                  {n.message}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
