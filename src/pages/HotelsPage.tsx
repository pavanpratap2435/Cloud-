import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import {
  calculateNights,
  calculatePriceBreakdown,
  filterHotels,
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

interface HotelsPageProps {
  user: UserProfile | null;
  initialQuery: URLSearchParams;
  onNavigate: (path: string) => void;
}

export function HotelsPage({
  user,
  initialQuery,
  onNavigate,
}: HotelsPageProps) {
  const [hotels, setHotels] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [destination, setDestination] = useState(
    initialQuery.get('destination') ?? ''
  );
  const [category, setCategory] = useState('');
  const [minStars, setMinStars] = useState(0);
  const [maxPrice, setMaxPrice] = useState(20000);
  const [minPrice, setMinPrice] = useState('');
  const [pricingCategory, setPricingCategory] = useState<PricingCategory | ''>('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recommended');
  const [amenity, setAmenity] = useState('');
  const [checkin, setCheckin] = useState(
    initialQuery.get('checkin') ?? '2026-12-22'
  );
  const [checkout, setCheckout] = useState('2026-12-24');

  const [activeHotelId, setActiveHotelId] = useState<string | null>(null);
  const [roomType, setRoomType] = useState('');
  const [rooms, setRooms] = useState(1);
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
      .listInventory('hotel')
      .then((res) => setHotels(res.items))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveHotelId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = useMemo(() => {
    const matched = filterHotels(hotels, {
      destination,
      category,
      minStars,
      minPrice: minPrice ? Number(minPrice) : 0,
      maxPrice,
      amenity,
      pricingCategory,
    });
    return sortInventoryItems(matched, sortOrder);
  }, [
    hotels,
    destination,
    category,
    minStars,
    minPrice,
    maxPrice,
    amenity,
    pricingCategory,
    sortOrder,
  ]);

  const nights = calculateNights(checkin, checkout);
  const activeHotel =
    hotels.find((h) => h.inventory_id === activeHotelId) ?? null;

  const openHotelModal = (hotel: InventoryItem) => {
    setActiveHotelId(hotel.inventory_id);
    setRoomType(hotel.room_types?.[0] ?? 'Standard Room');
    setRooms(1);
    if (paymentMethod === 'Cash on Arrival' && !hotel.cash_on_arrival) {
      setPaymentMethod('UPI');
    }
    setError('');
  };

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeHotel) return;
    if (!user) {
      onNavigate('/login');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.createBooking({
        inventory_id: activeHotel.inventory_id,
        booking_type: 'hotel',
        journey_date: checkin,
        checkout_date: checkout,
        rooms,
        nights,
        room_type: roomType,
        passenger_name: passengerName,
        passenger_phone: passengerPhone,
        payment_method: paymentMethod,
        idempotency_key: `hotel-${activeHotel.inventory_id}-${Date.now()}`,
      });
      onNavigate(res.checkout_url || `/booking/${res.booking.booking_id}`);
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
          Hotels &amp; Curated Stays
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Filter Budget, Standard, Premium, and Luxury properties by price,
          star rating, location, and amenities.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label
              htmlFor="htl-dest"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Destination or Location
            </label>
            <input
              id="htl-dest"
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Goa, Jaipur, Mumbai..."
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="htl-cat"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Hotel Category
            </label>
            <select
              id="htl-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">All Categories</option>
              <option value="Budget">Budget</option>
              <option value="Standard">Standard</option>
              <option value="Premium">Premium</option>
              <option value="Luxury">Luxury</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="htl-stars"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Star Rating
            </label>
            <select
              id="htl-stars"
              value={minStars}
              onChange={(e) => setMinStars(Number(e.target.value))}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value={0}>Any Rating</option>
              <option value={3}>3+ Stars</option>
              <option value={4}>4+ Stars</option>
              <option value={5}>5 Stars</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="htl-price"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Max Price / Night (&#8377;{maxPrice.toLocaleString('en-IN')})
            </label>
            <input
              id="htl-price"
              type="range"
              min={2000}
              max={20000}
              step={500}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="mt-3 w-full accent-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="htl-amenity"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Amenity Filter
            </label>
            <input
              id="htl-amenity"
              type="text"
              value={amenity}
              onChange={(e) => setAmenity(e.target.value)}
              placeholder="Pool, Wi-Fi, Spa..."
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="htl-in"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Check-in Date
            </label>
            <input
              id="htl-in"
              type="date"
              value={checkin}
              onChange={(e) => setCheckin(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="htl-out"
              className="mb-1 block text-xs font-semibold text-slate-600"
            >
              Check-out Date
            </label>
            <input
              id="htl-out"
              type="date"
              value={checkout}
              onChange={(e) => setCheckout(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setDestination('');
                setCategory('');
                setMinStars(0);
                setMaxPrice(20000);
                setMinPrice('');
                setPricingCategory('');
                setSortOrder('recommended');
                setAmenity('');
              }}
              className="h-11 w-full rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Reset Filters
            </button>
          </div>
        </div>

        <PriceFilterToolbar
          travelType="hotel"
          pricingCategory={pricingCategory}
          onPricingCategoryChange={setPricingCategory}
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
          minPrice={minPrice}
          maxPrice={maxPrice === 20000 ? '' : String(maxPrice)}
          onMinPriceChange={setMinPrice}
          onMaxPriceChange={(val) => setMaxPrice(val ? Number(val) : 20000)}
        />

        <div className="mt-3 text-xs text-slate-500">
          Showing <strong className="text-slate-800">{filtered.length}</strong>{' '}
          hotel {filtered.length === 1 ? 'property' : 'properties'}
        </div>
      </div>

      {/* 3-Column Profile Card Grid */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading hotels...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
          No hotels matched your selected filters. Try widening your price range
          or clearing category filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((hotel) => (
            <TravelProfileCard
              key={hotel.inventory_id}
              item={hotel}
              metaCategory={`${hotel.hotel_category ?? 'Standard'} · ${hotel.star_rating ?? 4}★`}
              metaCode={hotel.code ?? hotel.inventory_id}
              subtitle={hotel.location ?? hotel.destination}
              leftTime="14:00"
              leftPlace="Check-in"
              centerLabel={`${nights} ${nights === 1 ? 'night' : 'nights'}`}
              rightTime="11:00"
              rightPlace="Check-out"
              displayPrice={hotel.price}
              priceUnitLabel="night"
              availabilityLabel={`${hotel.available_seats} rooms left`}
              journeyDate={checkin}
              actionLabel="Select Room"
              onAction={openHotelModal}
            />
          ))}
        </div>
      )}

      {/* Hotel Room Selection & Checkout Modal */}
      {activeHotel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hotel-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="hotel-modal-title"
                  className="font-display text-xl font-bold text-slate-900"
                >
                  {activeHotel.provider_name}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {activeHotel.location} · {checkin} to {checkout} ({nights}{' '}
                  {nights === 1 ? 'night' : 'nights'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveHotelId(null)}
                aria-label="Close hotel booking"
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeHotel.vehicle_model && (
              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">
                  Property Profile: {activeHotel.vehicle_model}
                </div>
                {activeHotel.vehicle_specs && (
                  <div className="mt-0.5 text-slate-600">
                    {activeHotel.vehicle_specs}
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
                    htmlFor="htl-room-type"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Room Type
                  </label>
                  <select
                    id="htl-room-type"
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    {(activeHotel.room_types ?? ['Standard Room']).map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="htl-rooms"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Rooms
                  </label>
                  <input
                    id="htl-rooms"
                    type="number"
                    min={1}
                    max={5}
                    value={rooms}
                    onChange={(e) =>
                      setRooms(
                        Math.max(1, Math.min(5, Number(e.target.value) || 1))
                      )
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="htl-pax-name"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Primary Guest Name
                </label>
                <input
                  id="htl-pax-name"
                  type="text"
                  required
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                  placeholder="Guest Name"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="htl-pax-phone"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Contact Phone
                </label>
                <input
                  id="htl-pax-phone"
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
                allowCashOnArrival={Boolean(activeHotel.cash_on_arrival)}
                idPrefix="hotel-modal"
              />

              <PriceBreakdownCard
                breakdown={calculatePriceBreakdown({
                  category: 'hotel',
                  unitPrice: activeHotel.price,
                  quantity: rooms,
                  nights,
                })}
                unitSummary={`${rooms} room × ${nights} nights`}
              />

              <div className="flex items-center justify-end">
                {user ? (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 w-full rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {submitting
                      ? 'Preparing Checkout...'
                      : paymentMethod === 'Cash on Arrival'
                      ? 'Confirm Hotel Stay'
                      : 'Proceed to Payment'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="h-11 w-full rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Sign In to Reserve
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
