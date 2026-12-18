import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Info, X } from 'lucide-react';
import { api } from '../lib/api';
import {
  calculatePriceBreakdown,
  filterTransport,
  sortInventoryItems,
  type SortOrder,
} from '../lib/travelLogic';
import { DemoPaymentBox } from '../components/DemoPaymentBox';
import { PriceBreakdownCard } from '../components/PriceBreakdownCard';
import { PriceFilterToolbar } from '../components/PriceFilterToolbar';
import { TravelProfileCard } from '../components/TravelProfileCard';
import type {
  InventoryItem,
  PaymentMethod,
  PricingCategory,
  UserProfile,
} from '../types';

interface TrainsPageProps {
  user: UserProfile | null;
  initialQuery: URLSearchParams;
  onNavigate: (path: string) => void;
}

export function TrainsPage({
  user,
  initialQuery,
  onNavigate,
}: TrainsPageProps) {
  const [trains, setTrains] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState(initialQuery.get('source') ?? '');
  const [destination, setDestination] = useState(
    initialQuery.get('destination') ?? ''
  );
  const [journeyDate, setJourneyDate] = useState(
    initialQuery.get('date') ?? '2026-12-22'
  );
  const [pricingCategory, setPricingCategory] = useState<PricingCategory | ''>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recommended');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [activeTrainId, setActiveTrainId] = useState<string | null>(null);
  const [travelClass, setTravelClass] = useState('CC');
  const [quantity, setQuantity] = useState(1);
  const [passengerName, setPassengerName] = useState(user?.name ?? '');
  const [passengerPhone, setPassengerPhone] = useState(user?.phone ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Paytm');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setPassengerName((prev) => prev || user.name);
      setPassengerPhone((prev) => prev || user.phone);
    }
  }, [user]);

  useEffect(() => {
    api
      .listInventory('train')
      .then((res) => setTrains(res.items))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveTrainId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = useMemo(() => {
    const matched = filterTransport(trains, 'train', source, destination, '', {
      pricingCategory,
      minPrice: minPrice ? Number(minPrice) : 0,
      maxPrice: maxPrice ? Number(maxPrice) : 100000,
    });
    return sortInventoryItems(matched, sortOrder);
  }, [trains, source, destination, pricingCategory, minPrice, maxPrice, sortOrder]);

  const activeTrain =
    trains.find((t) => t.inventory_id === activeTrainId) ?? null;

  const openModal = (train: InventoryItem) => {
    setActiveTrainId(train.inventory_id);
    const firstClass = Object.keys(train.classes ?? {})[0] ?? 'CC';
    setTravelClass(firstClass);
    setQuantity(1);
    setError('');
  };

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTrain) return;
    if (!user) {
      onNavigate('/login');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.createBooking({
        inventory_id: activeTrain.inventory_id,
        booking_type: 'train',
        journey_date: journeyDate,
        quantity,
        travel_class: travelClass,
        passenger_name: passengerName,
        passenger_phone: passengerPhone,
        payment_method: paymentMethod,
        idempotency_key: `train-${activeTrain.inventory_id}-${Date.now()}`,
      });
      onNavigate(res.checkout_url || `/payment/${res.booking.booking_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900">
          Train Search &amp; Class Selection
        </h1>
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <span>
            <strong>Demo Train Availability Notice:</strong> Train routes,
            seat counts, and fares shown below are sample academic data and are
            distinct from live Indian Railways (IRCTC) inventory.
          </span>
        </div>
      </div>

      {/* Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label
              htmlFor="train-src"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              From Station
            </label>
            <input
              id="train-src"
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. Bengaluru, Pune"
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="train-dst"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              To Station
            </label>
            <input
              id="train-dst"
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Hyderabad, Mumbai"
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="train-date"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Departure Date
            </label>
            <input
              id="train-date"
              type="date"
              value={journeyDate}
              onChange={(e) => setJourneyDate(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setSource('');
                setDestination('');
                setPricingCategory('');
                setSortOrder('recommended');
                setMinPrice('');
                setMaxPrice('');
              }}
              className="h-11 w-full rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Reset Search
            </button>
          </div>
        </div>

        <PriceFilterToolbar
          travelType="train"
          pricingCategory={pricingCategory}
          onPricingCategoryChange={setPricingCategory}
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
          minPrice={minPrice}
          maxPrice={maxPrice}
          onMinPriceChange={setMinPrice}
          onMaxPriceChange={setMaxPrice}
        />

        <div className="mt-3 text-xs text-slate-500">
          Showing <strong className="text-slate-800">{filtered.length}</strong>{' '}
          train {filtered.length === 1 ? 'option' : 'options'}
        </div>
      </div>

      {/* 3-Column Profile Card Grid */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading demo train schedules...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
          No demo trains matched your station filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((train) => (
            <TravelProfileCard
              key={train.inventory_id}
              item={train}
              metaCategory={Object.keys(train.classes ?? {}).join(' / ')}
              metaCode={`#${train.train_number ?? train.code}`}
              subtitle={train.operator_subtitle ?? 'Demo Rail Express'}
              leftTime={train.departure_time ?? '07:00'}
              leftPlace={train.source}
              centerLabel={train.duration ?? '6h'}
              rightTime={train.arrival_time ?? '15:00'}
              rightPlace={train.destination}
              displayPrice={train.price}
              priceUnitLabel="ticket"
              availabilityLabel={`${train.available_seats} seats left (Demo)`}
              journeyDate={journeyDate}
              actionLabel="Select Class"
              onAction={openModal}
            />
          ))}
        </div>
      )}

      {/* Train Class & Checkout Modal */}
      {activeTrain && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="train-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="train-modal-title"
                  className="font-display text-xl font-bold text-slate-900"
                >
                  {activeTrain.provider_name}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Train #{activeTrain.train_number} · {activeTrain.source} &rarr;{' '}
                  {activeTrain.destination}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTrainId(null)}
                aria-label="Close train booking"
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeTrain.vehicle_model && (
              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">
                  Rail Vehicle Profile: {activeTrain.vehicle_model}
                </div>
                {activeTrain.vehicle_specs && (
                  <div className="mt-0.5 text-slate-600">
                    {activeTrain.vehicle_specs}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleBook} className="mt-5 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="train-cls"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Coach Class
                  </label>
                  <select
                    id="train-cls"
                    value={travelClass}
                    onChange={(e) => setTravelClass(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    {Object.entries(activeTrain.classes ?? {}).map(
                      ([cls, fare]) => (
                        <option key={cls} value={cls}>
                          {cls} — &#8377;{fare}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="train-qty"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Passengers
                  </label>
                  <input
                    id="train-qty"
                    type="number"
                    min={1}
                    max={6}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(
                        Math.max(1, Math.min(6, Number(e.target.value) || 1))
                      )
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="train-pax-name"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Passenger Name
                </label>
                <input
                  id="train-pax-name"
                  type="text"
                  required
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                  placeholder="Full Name"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="train-pax-phone"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Contact Phone
                </label>
                <input
                  id="train-pax-phone"
                  type="tel"
                  required
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                  placeholder="+91 9876543210"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>

              <DemoPaymentBox
                value={paymentMethod}
                onChange={setPaymentMethod}
                idPrefix="train-modal"
              />

              <PriceBreakdownCard
                breakdown={calculatePriceBreakdown({
                  category: 'train',
                  unitPrice:
                    activeTrain.classes?.[travelClass] ?? activeTrain.price,
                  quantity,
                })}
                unitSummary={`${quantity} × ${travelClass}`}
              />

              <div className="flex items-center justify-end">
                {user ? (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 w-full rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {submitting ? 'Preparing Checkout...' : 'Proceed to Payment'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="h-11 w-full rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Sign In to Book
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
