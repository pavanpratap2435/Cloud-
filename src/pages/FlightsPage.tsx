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

interface FlightsPageProps {
  user: UserProfile | null;
  initialQuery: URLSearchParams;
  onNavigate: (path: string) => void;
}

export function FlightsPage({
  user,
  initialQuery,
  onNavigate,
}: FlightsPageProps) {
  const [flights, setFlights] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState(initialQuery.get('source') ?? '');
  const [destination, setDestination] = useState(
    initialQuery.get('destination') ?? ''
  );
  const [departureDate, setDepartureDate] = useState(
    initialQuery.get('date') ?? '2026-12-22'
  );
  const [returnDate, setReturnDate] = useState('');
  const [pricingCategory, setPricingCategory] = useState<PricingCategory | ''>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recommended');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [activeFlightId, setActiveFlightId] = useState<string | null>(null);
  const [cabinClass, setCabinClass] = useState<'Economy' | 'Business'>(
    'Economy'
  );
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
      .listInventory('flight')
      .then((res) => setFlights(res.items))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveFlightId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = useMemo(() => {
    const matched = filterTransport(flights, 'flight', source, destination, '', {
      pricingCategory,
      minPrice: minPrice ? Number(minPrice) : 0,
      maxPrice: maxPrice ? Number(maxPrice) : 100000,
    });
    return sortInventoryItems(matched, sortOrder);
  }, [flights, source, destination, pricingCategory, minPrice, maxPrice, sortOrder]);

  const activeFlight =
    flights.find((f) => f.inventory_id === activeFlightId) ?? null;

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeFlight) return;
    if (!user) {
      onNavigate('/login');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.createBooking({
        inventory_id: activeFlight.inventory_id,
        booking_type: 'flight',
        journey_date: departureDate,
        return_date: returnDate,
        quantity,
        cabin_class: cabinClass,
        passenger_name: passengerName,
        passenger_phone: passengerPhone,
        payment_method: paymentMethod,
        idempotency_key: `flight-${activeFlight.inventory_id}-${Date.now()}`,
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
          Flight Search &amp; Cabin Selection
        </h1>
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <span>
            <strong>Demo Flight Inventory Notice:</strong> Airlines, flight
            numbers, and fares displayed here are simulated sample listings and
            are separate from live airline GDS systems.
          </span>
        </div>
      </div>

      {/* Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <div>
            <label
              htmlFor="flt-src"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              From Airport
            </label>
            <input
              id="flt-src"
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. Bengaluru, Mumbai"
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="flt-dst"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              To Airport
            </label>
            <input
              id="flt-dst"
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Delhi, Goa"
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="flt-date"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Departure Date
            </label>
            <input
              id="flt-date"
              type="date"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="flt-ret"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Return Date (Optional)
            </label>
            <input
              id="flt-ret"
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setSource('');
                setDestination('');
                setReturnDate('');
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
          travelType="flight"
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
          flight {filtered.length === 1 ? 'option' : 'options'}
        </div>
      </div>

      {/* 3-Column Profile Card Grid */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading demo flight schedules...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
          No demo flights matched your route criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((flight) => (
            <TravelProfileCard
              key={flight.inventory_id}
              item={flight}
              metaCategory={`${flight.stops ?? 'Non-stop'} · Economy / Business`}
              metaCode={flight.flight_number ?? flight.code ?? flight.inventory_id}
              subtitle={flight.operator_subtitle ?? 'Demo Airline Partner'}
              leftTime={flight.departure_time ?? '08:15'}
              leftPlace={flight.source}
              centerLabel={flight.duration ?? '2h'}
              rightTime={flight.arrival_time ?? '11:05'}
              rightPlace={flight.destination}
              displayPrice={flight.price}
              priceUnitLabel="seat"
              availabilityLabel={`${flight.available_seats} seats left (Demo)`}
              journeyDate={departureDate}
              actionLabel="Select Cabin"
              onAction={(item) => {
                setActiveFlightId(item.inventory_id);
                setCabinClass('Economy');
                setQuantity(1);
                setError('');
              }}
            />
          ))}
        </div>
      )}

      {/* Flight Cabin & Checkout Modal */}
      {activeFlight && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="flight-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="flight-modal-title"
                  className="font-display text-xl font-bold text-slate-900"
                >
                  {activeFlight.provider_name}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {activeFlight.flight_number} · {activeFlight.source} &rarr;{' '}
                  {activeFlight.destination}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveFlightId(null)}
                aria-label="Close flight booking"
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeFlight.vehicle_model && (
              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">
                  Aircraft Profile: {activeFlight.vehicle_model}
                </div>
                {activeFlight.vehicle_specs && (
                  <div className="mt-0.5 text-slate-600">
                    {activeFlight.vehicle_specs}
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
                    htmlFor="flt-cabin"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Cabin Class
                  </label>
                  <select
                    id="flt-cabin"
                    value={cabinClass}
                    onChange={(e) =>
                      setCabinClass(e.target.value as 'Economy' | 'Business')
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="Economy">
                      Economy — &#8377;{activeFlight.cabin_prices?.Economy}
                    </option>
                    <option value="Business">
                      Business — &#8377;{activeFlight.cabin_prices?.Business}
                    </option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="flt-qty"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Passengers
                  </label>
                  <input
                    id="flt-qty"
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
                  htmlFor="flt-pax-name"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Passenger Name
                </label>
                <input
                  id="flt-pax-name"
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
                  htmlFor="flt-pax-phone"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Contact Phone
                </label>
                <input
                  id="flt-pax-phone"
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
                idPrefix="flight-modal"
              />

              <PriceBreakdownCard
                breakdown={calculatePriceBreakdown({
                  category: 'flight',
                  unitPrice:
                    activeFlight.cabin_prices?.[cabinClass] ?? activeFlight.price,
                  quantity,
                })}
                unitSummary={`${quantity} × ${cabinClass}`}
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
