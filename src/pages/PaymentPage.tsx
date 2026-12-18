import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { ALL_PAYMENT_METHODS } from '../lib/travelLogic';
import { PriceBreakdownCard } from '../components/PriceBreakdownCard';
import type {
  BookingRecord,
  PaymentMethod,
  PaymentTransaction,
} from '../types';

interface PaymentPageProps {
  bookingId: string;
  onNavigate: (path: string) => void;
}

const GATEWAY_INFO: Record<
  PaymentMethod,
  { tagline: string; badge: string; icon: 'wallet' | 'phone' | 'card' | 'bank' }
> = {
  Paytm: {
    tagline: 'Paytm Wallet, UPI & Postpaid Sandbox Gateway',
    badge: 'Paytm PG',
    icon: 'wallet',
  },
  PhonePe: {
    tagline: 'PhonePe Intent & Instant UPI Sandbox',
    badge: 'PhonePe PG',
    icon: 'phone',
  },
  UPI: {
    tagline: 'BHIM / GPay / Any UPI App Verification',
    badge: 'UPI 2.0',
    icon: 'phone',
  },
  'Debit Card': {
    tagline: 'Hosted Sandbox Card Flow (No PAN/CVV stored)',
    badge: 'Visa / RuPay',
    icon: 'card',
  },
  'Credit Card': {
    tagline: 'Hosted Sandbox Credit Gateway with HMAC Integrity',
    badge: 'Mastercard / Amex',
    icon: 'card',
  },
  'Net Banking': {
    tagline: 'All Major Indian Banks Sandbox Portal',
    badge: 'NEFT / Bank',
    icon: 'bank',
  },
  'Cash on Arrival': {
    tagline: 'Settle at Hotel Front Desk',
    badge: 'Hotel Only',
    icon: 'wallet',
  },
};

export function PaymentPage({ bookingId, onNavigate }: PaymentPageProps) {
  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [payment, setPayment] = useState<PaymentTransaction | null>(null);
  const [selectedGateway, setSelectedGateway] = useState<PaymentMethod>('Paytm');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const loadCheckout = async () => {
    setLoading(true);
    try {
      const res = await api.getBooking(bookingId);
      setBooking(res.booking);
      const latest = res.payments[0] ?? null;
      if (latest) {
        setPayment(latest);
        setSelectedGateway(latest.gateway);
      } else {
        const created = await api.createPayment({
          booking_id: bookingId,
          gateway: res.booking.passenger_details.payment_method || 'Paytm',
        });
        setPayment(created.payment);
        setSelectedGateway(created.payment.gateway);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load payment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCheckout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  const handleSelectGateway = async (gateway: PaymentMethod) => {
    setSelectedGateway(gateway);
    if (!booking || payment?.status === 'SUCCESS') return;
    setError('');
    try {
      const res = await api.createPayment({
        booking_id: booking.booking_id,
        gateway,
      });
      if (res.payment) setPayment(res.payment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not switch gateway.');
    }
  };

  const handleVerifyOutcome = async (
    outcome: 'SUCCESS' | 'FAILED' | 'PENDING'
  ) => {
    if (!payment) return;
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      const res = await api.verifyPayment({
        payment_id: payment.payment_id,
        signature: payment.signature,
        outcome,
        failure_reason:
          outcome === 'FAILED'
            ? `Payment cancelled/declined during ${payment.gateway} sandbox checkout.`
            : undefined,
      });
      setPayment(res.payment);
      if (res.booking) setBooking(res.booking);

      if (outcome === 'SUCCESS') {
        onNavigate(`/booking/${bookingId}`);
      } else if (outcome === 'PENDING') {
        setStatusMessage(
          'Payment marked PENDING awaiting confirmation. Your booking remains unconfirmed until verified SUCCESS.'
        );
      } else {
        setStatusMessage(
          'Payment marked FAILED. Held seats/rooms have been released automatically.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Payment verification failed.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleWebhookVerify = async () => {
    if (!payment) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.simulateGatewayWebhook(payment.payment_id, 'SUCCESS');
      setPayment(res.payment);
      if (res.booking) setBooking(res.booking);
      onNavigate(`/booking/${bookingId}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Webhook simulation failed.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Initializing secure sandbox payment session...
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-8 text-sm text-red-800">
        {error || 'Booking session not found.'}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigate(`/booking/${booking.booking_id}`)}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Booking Summary
          </button>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Secure Payment Selection &amp; Sandbox Checkout
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Booking <span className="font-mono font-semibold">{booking.booking_id}</span> ·{' '}
            {booking.travel_details.provider_name} ({booking.source} &rarr;{' '}
            {booking.destination})
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-right">
          <div className="text-[11px] font-semibold uppercase text-slate-500">
            Order Status
          </div>
          <div
            className={`text-sm font-bold ${
              payment?.status === 'SUCCESS'
                ? 'text-emerald-700'
                : payment?.status === 'FAILED'
                ? 'text-red-700'
                : 'text-amber-700'
            }`}
          >
            {payment?.status ?? 'PENDING'}
          </div>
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

      {statusMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_0.95fr]">
        {/* Left: Gateway Selector & Sandbox Checkout */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              1. Choose Payment Gateway
            </h2>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              <Lock className="h-3 w-3" />
              HTTPS Sandbox Mode
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ALL_PAYMENT_METHODS.map((method) => {
              const info = GATEWAY_INFO[method];
              const active = selectedGateway === method;
              return (
                <button
                  key={method}
                  type="button"
                  disabled={payment?.status === 'SUCCESS' || payment?.status === 'FAILED'}
                  onClick={() => handleSelectGateway(method)}
                  className={`flex flex-col rounded-xl border p-3.5 text-left transition-all ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-bold text-slate-900">
                      {info.icon === 'wallet' && (
                        <Wallet className="h-4 w-4 text-blue-600" />
                      )}
                      {info.icon === 'phone' && (
                        <Smartphone className="h-4 w-4 text-blue-600" />
                      )}
                      {(info.icon === 'card' || info.icon === 'bank') && (
                        <CreditCard className="h-4 w-4 text-blue-600" />
                      )}
                      {method}
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {info.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{info.tagline}</p>
                </button>
              );
            })}
          </div>

          {payment && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="font-semibold text-slate-900">
                Transaction Metadata
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-slate-600">
                <div>
                  Payment ID:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {payment.payment_id}
                  </span>
                </div>
                <div>
                  Gateway Order:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {payment.gateway_order_id}
                  </span>
                </div>
                <div>
                  Selected Gateway:{' '}
                  <strong className="text-slate-900">{payment.gateway}</strong>
                </div>
                <div>
                  Backend Verified Total:{' '}
                  <strong className="tabular-nums text-slate-900">
                    &#8377;{payment.amount.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* Security Notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs text-blue-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
            <span>
              Security Protection Active: Card numbers, CVVs, and UPI PINs are
              never collected or stored. Amounts are computed exclusively on the
              backend with HMAC signature verification.
            </span>
          </div>

          {/* Checkout Actions */}
          {payment?.status === 'SUCCESS' ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Payment Verified &amp; Booking Confirmed
              </div>
              <button
                type="button"
                onClick={() => onNavigate(`/booking/${booking.booking_id}`)}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                View Ticket
              </button>
            </div>
          ) : payment?.status === 'FAILED' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
              <div className="text-xs text-red-900">
                <strong>Payment Failed / Cancelled:</strong> Held inventory was
                released. Start a new search to try again.
              </div>
              <button
                type="button"
                onClick={() => onNavigate(`/${booking.booking_type}s`)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Back to Search
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleVerifyOutcome('SUCCESS')}
                className="h-11 w-full rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {busy
                  ? 'Verifying Payment...'
                  : `Authorize & Pay ₹${(
                      payment?.amount ?? booking.amount
                    ).toLocaleString('en-IN')} via ${selectedGateway}`}
              </button>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleWebhookVerify}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-[11px] font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                >
                  Verify via {selectedGateway === 'PhonePe' ? 'PhonePe' : 'Paytm'} Webhook
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleVerifyOutcome('PENDING')}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                >
                  Simulate Pending
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleVerifyOutcome('FAILED')}
                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60"
                >
                  Cancel / Fail Payment
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Server-computed Price Breakdown */}
        <div className="space-y-4">
          {booking.price_breakdown && (
            <PriceBreakdownCard
              breakdown={booking.price_breakdown}
              unitSummary={`${booking.quantity} ${
                booking.booking_type === 'hotel' ? 'room(s)' : 'ticket(s)'
              }`}
            />
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-xs">
            <div className="font-semibold text-slate-900">
              Booking Confirmation Policy
            </div>
            <ul className="mt-2 list-disc space-y-1.5 pl-4">
              <li>
                Online reservations stay <strong>PENDING</strong> until server-side
                payment verification or authenticated gateway webhook confirms{' '}
                <strong>SUCCESS</strong>.
              </li>
              <li>
                Cancelled or failed transactions immediately release held seats
                and rooms back to inventory.
              </li>
              <li>
                Verified successful online payments are eligible for one-click
                refunds from your Booking Summary.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
