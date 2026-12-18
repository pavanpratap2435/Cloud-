import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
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

interface BusesPageProps {
  user: UserProfile | null;
  initialQuery: URLSearchParams;
  onNavigate: (path: string) => void;
}

export function BusesPage({ user, initialQuery, onNavigate }: BusesPageProps) {
  const [buses, setBuses] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState(initialQuery.get('source') ?? '');
  const [destination, setDestination] = useState(
    initialQuery.get('destination') ?? ''
  );
  const [journeyDate, setJourneyDate] = useState(
    initialQuery.get('date') ?? '2026-12-22'
  );
  const [coachType, setCoachType] = useState('');
  const [pricingCategory, setPricingCategory] = useState<PricingCategory | ''>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recommended');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const [activeBusId, setActiveBusId] = useState<string | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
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

  const loadBuses = () => {
    setLoading(true);
    api
      .listInventory('bus')
      .then((res) => setBuses(res.items))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBuses();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveBusId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = useMemo(() => {
    const matched = filterTransport(buses, 'bus', source, destination, coachType, {
      pricingCategory,
      minPrice: minPrice ? Number(minPrice) : 0,
      maxPrice: maxPrice ? Number(maxPrice) : 100000,
    });
    return sortInventoryItems(matched, sortOrder);
  }, [buses, source, destination, coachType, pricingCategory, minPrice, maxPrice, sortOrder]);

  const activeBus = buses.find((b) => b.inventory_id === activeBusId) ?? null;

  const toggleSeat = (seat: string) => {
    setSelectedSeats((prev) => {
      if (prev.includes(seat)) return prev.filter((s) => s !== seat);
      if (prev.length >= 6) return prev;
      return [...prev, seat];
    });
  };

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeBus) return;
    if (!user) {
      onNavigate('/login');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.createBooking({
        inventory_id: activeBus.inventory_id,
        booking_type: 'bus',
        journey_date: journeyDate,
        passenger_name: passengerName,
        passenger_phone: passengerPhone,
        payment_method: paymentMethod,
        selected_seats: selectedSeats,
        idempotency_key: `bus-${activeBus.inventory_id}-${selectedSeats.join('-')}-${Date.now()}`,
      });
      onNavigate(res.checkout_url || `/payment/${res.booking.booking_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
      loadBuses();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900">
          Bus Search &amp; Interactive Seat Selection
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Compare AC Sleeper, Semi-Sleeper, Electric EV, Double-Decker,
          Executive Seater, and Express coaches. Confirmed seats are locked
          atomically.
        </p>
      </div>

      {/* Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <div>
            <label
              htmlFor="bus-source"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              From
            </label>
            <input
              id="bus-source"
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. Bengaluru, Mumbai"
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="bus-dest"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              To
            </label>
            <input
              id="bus-dest"
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Hyderabad, Pune"
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="bus-type"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Coach Type
            </label>
            <select
              id="bus-type"
              value={coachType}
              onChange={(e) => setCoachType(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">All Coach Types</option>
              <option value="AC Sleeper">AC Sleeper (2+1)</option>
              <option value="Semi-Sleeper">AC Semi-Sleeper</option>
              <option value="Electric">Electric Intercity EV</option>
              <option value="Double-Decker">Luxury Double-Decker</option>
              <option value="Executive Seater">Executive Seater (2+2)</option>
              <option value="Non-AC">Non-AC Express Mini-Coach</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="bus-date"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Departure Date
            </label>
            <input
              id="bus-date"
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
                setCoachType('');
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
          travelType="bus"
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
          bus {filtered.length === 1 ? 'option' : 'options'}
        </div>
      </div>

      {/* 3-Column Profile Card Grid */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading bus schedules...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
          No buses matched your route or coach filter. Click Reset Search to
          view all routes.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((bus) => (
            <TravelProfileCard
              key={bus.inventory_id}
              item={bus}
              metaCategory={bus.coach_type ?? 'AC Coach'}
              metaCode={bus.code ?? bus.route_code ?? bus.inventory_id}
              subtitle={bus.operator_subtitle ?? 'Intercity Coach Lines'}
              leftTime={bus.departure_time ?? '21:00'}
              leftPlace={bus.source}
              centerLabel={bus.duration ?? '8h'}
              rightTime={bus.arrival_time ?? '06:00'}
              rightPlace={bus.destination}
              displayPrice={bus.price}
              priceUnitLabel="seat"
              availabilityLabel={`${bus.available_seats} seats left`}
              journeyDate={journeyDate}
              actionLabel="Select Seats"
              onAction={(item) => {
                setActiveBusId(item.inventory_id);
                setSelectedSeats([]);
                setError('');
              }}
            />
          ))}
        </div>
      )}

      {/* Interactive Seat Selection Modal */}
      {activeBus && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bus-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="bus-modal-title"
                  className="font-display text-xl font-bold text-slate-900"
                >
                  {activeBus.provider_name}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {activeBus.source} ({activeBus.departure_time}) &rarr;{' '}
                  {activeBus.destination} ({activeBus.arrival_time}) ·{' '}
                  {journeyDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBusId(null)}
                aria-label="Close seat selection"
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeBus.vehicle_model && (
              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">
                  Vehicle Profile: {activeBus.vehicle_model}
                </div>
                {activeBus.vehicle_specs && (
                  <div className="mt-0.5 text-slate-600">
                    {activeBus.vehicle_specs}
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-[240px_1fr]">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>White: Open</span>
                  <span>·</span>
                  <span className="font-semibold text-blue-600">
                    Blue: Picked
                  </span>
                  <span>·</span>
                  <span className="line-through">Grey: Booked</span>
                </div>
                <div
                  className="grid grid-cols-4 gap-2"
                  role="group"
                  aria-label="Bus Seat Layout"
                >
                  {Array.from(
                    { length: activeBus.total_seats ?? 24 },
                    (_, i) => `S${i + 1}`
                  ).map((seatCode) => {
                    const isBooked = (activeBus.booked_seats ?? []).includes(
                      seatCode
                    );
                    const isPicked = selectedSeats.includes(seatCode);
                    return (
                      <button
                        key={seatCode}
                        type="button"
                        disabled={isBooked}
                        onClick={() => toggleSeat(seatCode)}
                        aria-label={`Seat ${seatCode} ${
                          isBooked
                            ? 'booked'
                            : isPicked
                            ? 'selected'
                            : 'available'
                        }`}
                        className={`h-10 rounded-md border text-xs font-semibold transition-colors ${
                          isBooked
                            ? 'cursor-not-allowed border-slate-200 bg-slate-200 text-slate-400 line-through'
                            : isPicked
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-slate-800 hover:border-blue-600'
                        }`}
                      >
                        {seatCode}
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleBook} className="space-y-3">
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                  Selected Seats:{' '}
                  <strong>
                    {selectedSeats.length > 0
                      ? selectedSeats.join(', ')
                      : 'None'}
                  </strong>
                </div>

                {selectedSeats.length > 0 && (
                  <PriceBreakdownCard
                    breakdown={calculatePriceBreakdown({
                      category: 'bus',
                      unitPrice: activeBus.price,
                      quantity: selectedSeats.length,
                    })}
                    unitSummary={`${selectedSeats.length} seat(s)`}
                  />
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="bus-pax-name"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Passenger Name
                  </label>
                  <input
                    id="bus-pax-name"
                    type="text"
                    required
                    value={passengerName}
                    onChange={(e) => setPassengerName(e.target.value)}
                    placeholder="Full Name"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bus-pax-phone"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Contact Phone
                  </label>
                  <input
                    id="bus-pax-phone"
                    type="tel"
                    required
                    value={passengerPhone}
                    onChange={(e) => setPassengerPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <DemoPaymentBox
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  idPrefix="bus"
                />

                {user ? (
                  <button
                    type="submit"
                    disabled={selectedSeats.length === 0 || submitting}
                    className="h-11 w-full rounded-lg bg-blue-600 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                  >
                    {submitting ? 'Preparing Checkout...' : 'Proceed to Payment'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="h-11 w-full rounded-lg bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Sign In to Confirm Booking
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
