import { useState, type FormEvent } from 'react';
import { ArrowRight, Bus, Building2, Plane, Train } from 'lucide-react';
import { MediaImage } from '../components/MediaImage';
import type { BookingCategory, InventoryItem } from '../types';

interface HomePageProps {
  hotels: InventoryItem[];
  onNavigate: (path: string) => void;
}

export function HomePage({ hotels, onNavigate }: HomePageProps) {
  const [category, setCategory] = useState<BookingCategory>('bus');
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('2026-12-22');
  const [count, setCount] = useState('1');

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (category !== 'hotel' && source.trim()) params.set('source', source.trim());
    if (destination.trim()) params.set('destination', destination.trim());
    if (category === 'hotel') {
      params.set('checkin', date);
      params.set('guests', count);
      onNavigate(`/hotels?${params.toString()}`);
      return;
    }
    params.set('date', date);
    params.set('passengers', count);
    const routeMap: Record<Exclude<BookingCategory, 'hotel'>, string> = {
      bus: '/buses',
      train: '/trains',
      flight: '/flights',
    };
    onNavigate(`${routeMap[category]}?${params.toString()}`);
  };

  const categories: { id: BookingCategory; label: string; icon: typeof Bus }[] = [
    { id: 'bus', label: 'Buses', icon: Bus },
    { id: 'train', label: 'Trains', icon: Train },
    { id: 'flight', label: 'Flights', icon: Plane },
    { id: 'hotel', label: 'Hotels', icon: Building2 },
  ];

  return (
    <div className="space-y-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-2xl bg-slate-900 text-white">
        <MediaImage
          src="/src/assets/images/hero_travelgo_vista_1797578513803.jpg"
          alt="Scenic coastal highway overlooking turquoise sea at golden hour"
          className="absolute inset-0 h-full w-full object-cover"
          fallbackTitle="TravelGo Coastal Route"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/65 to-slate-900/45" />

        <div className="relative z-10 px-6 py-12 md:px-12 md:py-16">
          <div className="max-w-2xl">
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-white [text-wrap:balance] md:text-5xl">
              One cloud platform for buses, trains, flights, and stays
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-100 md:text-lg">
              Compare routes, reserve bus seats visually, and manage every
              reservation with instant booking confirmations and cancellation
              alerts.
            </p>
          </div>

          {/* Search Booking Interface */}
          <div className="mt-8 rounded-xl bg-white p-5 text-slate-900 shadow-xl">
            <div
              role="tablist"
              aria-label="Booking Category"
              className="mb-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3"
            >
              {categories.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategory(cat.id)}
                    className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleSearch}
              className="grid grid-cols-1 gap-3 md:grid-cols-5"
            >
              {category !== 'hotel' && (
                <div>
                  <label
                    htmlFor="home-source"
                    className="mb-1 block text-xs font-semibold text-slate-600"
                  >
                    From
                  </label>
                  <input
                    id="home-source"
                    type="text"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder="e.g. Bengaluru"
                    className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <div className={category === 'hotel' ? 'md:col-span-2' : ''}>
                <label
                  htmlFor="home-dest"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  {category === 'hotel' ? 'Destination City' : 'To'}
                </label>
                <input
                  id="home-dest"
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder={
                    category === 'hotel' ? 'e.g. Goa, Jaipur' : 'e.g. Hyderabad'
                  }
                  className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="home-date"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  {category === 'hotel' ? 'Check-in Date' : 'Travel Date'}
                </label>
                <input
                  id="home-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="home-count"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  {category === 'hotel' ? 'Guests' : 'Passengers'}
                </label>
                <select
                  id="home-count"
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="1">1 Traveller</option>
                  <option value="2">2 Travellers</option>
                  <option value="3">3 Travellers</option>
                  <option value="4">4 Travellers</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                >
                  Search
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Popular Destinations */}
      <section>
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Popular Destinations
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/buses')}
            className="text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            Browse all routes
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <MediaImage
              src="/src/assets/images/dest_jaipur_palace_1797578513772.jpg"
              alt="Sandstone facade of Hawa Mahal in Jaipur in morning sunlight"
              className="aspect-[4/3] w-full object-cover"
              fallbackTitle="Jaipur Heritage Circuit"
            />
            <div className="p-5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Rajasthan</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Bus &amp; Shatabdi Demo</span>
              </div>
              <h3 className="mt-1.5 text-lg font-semibold text-slate-900">
                Delhi to Jaipur
              </h3>
              <div className="mt-3 flex items-center justify-between">
                <span className="tabular-nums text-sm font-semibold text-slate-900">
                  From INR 790
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('/buses?source=Delhi&destination=Jaipur')}
                  className="text-sm font-semibold text-blue-700 hover:underline"
                >
                  View buses
                </button>
              </div>
            </div>
          </article>

          <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <MediaImage
              src="/src/assets/images/dest_goa_coast_1797578515942.jpg"
              alt="Palm-fringed coastal cove in Goa with calm turquoise waves"
              className="aspect-[4/3] w-full object-cover"
              fallbackTitle="Goa Coastal Escape"
            />
            <div className="p-5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Konkan Coast</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Sleeper &amp; Flights</span>
              </div>
              <h3 className="mt-1.5 text-lg font-semibold text-slate-900">
                Bengaluru &amp; Mumbai to Goa
              </h3>
              <div className="mt-3 flex items-center justify-between">
                <span className="tabular-nums text-sm font-semibold text-slate-900">
                  From INR 1,490
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('/flights?destination=Goa')}
                  className="text-sm font-semibold text-blue-700 hover:underline"
                >
                  View flights
                </button>
              </div>
            </div>
          </article>

          <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <MediaImage
              src="/src/assets/images/hotel_urban_suites_1797578516253.jpg"
              alt="Modern city hotel suite overlooking skyline"
              className="aspect-[4/3] w-full object-cover"
              fallbackTitle="Hyderabad Express Corridor"
            />
            <div className="p-5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Deccan Corridor</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Overnight Volvo</span>
              </div>
              <h3 className="mt-1.5 text-lg font-semibold text-slate-900">
                Bengaluru to Hyderabad
              </h3>
              <div className="mt-3 flex items-center justify-between">
                <span className="tabular-nums text-sm font-semibold text-slate-900">
                  From INR 980
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('/buses?source=Bengaluru&destination=Hyderabad')
                  }
                  className="text-sm font-semibold text-blue-700 hover:underline"
                >
                  Select seats
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Recommended Hotels */}
      <section>
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Recommended Hotels
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/hotels')}
            className="text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            Filter all stays
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {hotels.slice(0, 3).map((hotel) => (
            <article
              key={hotel.inventory_id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <MediaImage
                src={hotel.image_url}
                alt={hotel.provider_name}
                className="aspect-[4/3] w-full object-cover"
                fallbackTitle={hotel.provider_name}
              />
              <div className="p-5">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{hotel.hotel_category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{hotel.star_rating} Star</span>
                </div>
                <h3 className="mt-1.5 text-lg font-semibold text-slate-900">
                  {hotel.provider_name}
                </h3>
                <p className="mt-1 text-sm text-slate-600">{hotel.location}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="tabular-nums text-base font-bold text-slate-900">
                    INR {hotel.price.toLocaleString('en-IN')} / night
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `/hotels?destination=${encodeURIComponent(hotel.destination)}`
                      )
                    }
                    className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    View Rooms
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Why Choose TravelGo + Featured Travel Packages */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-lg font-bold text-slate-900">
            01. Atomic Bus Seat Locking
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Visual 24-seat coach maps validate seat availability on the server
            before confirmation so two travellers never claim the same seat.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-lg font-bold text-slate-900">
            02. Verified Booking Alerts
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Every confirmed or cancelled trip records a notification log entry
            designed for Amazon SNS email delivery after persistence succeeds.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-lg font-bold text-slate-900">
            03. Transparent Demo Checkout
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Supports simulated UPI, cards, net banking, and Cash on Arrival for
            eligible hotels without storing sensitive card details.
          </p>
        </div>
      </section>

      {/* Testimonials */}
      <section>
        <h2 className="font-display mb-6 text-2xl font-bold text-slate-900">
          Customer Testimonials
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <blockquote className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-sm leading-relaxed text-slate-700">
              “Coordinating our 12-person engineering offsite used to take three
              separate booking portals. With TravelGo, we reserved bus sleepers
              and hotel rooms in under 10 minutes with instant booking IDs.”
            </p>
            <footer className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <strong className="font-semibold text-slate-900">
                Ananya Deshmukh
              </strong>
              <span aria-hidden="true">·</span>
              <span>Operations Lead, FinGrid Systems</span>
            </footer>
          </blockquote>

          <blockquote className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-sm leading-relaxed text-slate-700">
              “The hotel star and amenity filters plus one-click cancellation
              with automatic seat release saved us when our Jaipur itinerary
              shifted by a day.”
            </p>
            <footer className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <strong className="font-semibold text-slate-900">
                Rohan Kulkarni
              </strong>
              <span aria-hidden="true">·</span>
              <span>Cloud Architect, Deccan Digital</span>
            </footer>
          </blockquote>
        </div>
      </section>
    </div>
  );
}
