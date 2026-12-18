import type {
  BookingCategory,
  Coordinates,
  InventoryItem,
  PaymentMethod,
  PriceBreakdown,
  PricingCategory,
  PricingThresholdConfig,
} from '../types';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^[0-9+\-\s]{7,15}$/;

export const ALL_PAYMENT_METHODS: PaymentMethod[] = [
  'Paytm',
  'PhonePe',
  'UPI',
  'Debit Card',
  'Credit Card',
  'Net Banking',
];

/**
 * Distinct, configurable per-travel-type price thresholds (INR).
 * Buses, trains, flights, and hotels use independent bracket calibrations.
 */
export const PRICING_THRESHOLDS: Record<BookingCategory, PricingThresholdConfig> = {
  bus: {
    budgetMax: 600,
    standardMax: 1050,
    premiumMax: 1450,
  },
  train: {
    budgetMax: 650,
    standardMax: 1350,
    premiumMax: 2100,
  },
  flight: {
    budgetMax: 4000,
    standardMax: 4750,
    premiumMax: 5250,
  },
  hotel: {
    budgetMax: 2500,
    standardMax: 5000,
    premiumMax: 8500,
  },
};

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  return PHONE_RE.test(phone.trim());
}

export function isAllowedPaymentMethod(
  category: BookingCategory,
  method: PaymentMethod,
  cashOnArrivalEligible = false
): boolean {
  if (method === 'Cash on Arrival') {
    return category === 'hotel' && cashOnArrivalEligible;
  }
  return ALL_PAYMENT_METHODS.includes(method);
}

export function detectSeatConflicts(
  alreadyBooked: string[],
  requestedSeats: string[]
): string[] {
  const bookedSet = new Set(alreadyBooked);
  return requestedSeats.filter((seat) => bookedSet.has(seat));
}

export function calculateNights(checkin: string, checkout: string): number {
  const start = new Date(checkin);
  const end = new Date(checkout);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 1;
  }
  const diffDays = Math.round(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(1, Math.min(30, diffDays));
}

export function classifyPriceCategory(
  category: BookingCategory,
  unitPrice: number,
  thresholds: Record<BookingCategory, PricingThresholdConfig> = PRICING_THRESHOLDS
): PricingCategory {
  const cfg = thresholds[category];
  if (unitPrice <= cfg.budgetMax) return 'BUDGET';
  if (unitPrice <= cfg.standardMax) return 'STANDARD';
  if (unitPrice <= cfg.premiumMax) return 'PREMIUM';
  return 'LUXURY';
}

export function calculatePriceBreakdown(params: {
  category: BookingCategory;
  unitPrice: number;
  quantity: number;
  nights?: number;
  thresholds?: Record<BookingCategory, PricingThresholdConfig>;
}): PriceBreakdown {
  const qty = Math.max(1, params.quantity);
  const nights = params.category === 'hotel' ? Math.max(1, params.nights ?? 1) : 1;
  const baseFare = Math.round(params.unitPrice * qty * nights * 100) / 100;

  const taxRate =
    params.category === 'flight'
      ? 0.12
      : params.category === 'hotel' && params.unitPrice > 7500
      ? 0.12
      : 0.05;
  const taxes = Math.round(baseFare * taxRate);

  const providerChargePerUnit: Record<BookingCategory, number> = {
    bus: 25,
    train: 30,
    flight: 240,
    hotel: 120,
  };
  const additionalFeeMap: Record<BookingCategory, number> = {
    bus: 20,
    train: 25,
    flight: 150,
    hotel: 75,
  };

  const providerCharges = providerChargePerUnit[params.category] * qty;
  const additionalFees = additionalFeeMap[params.category];
  const finalAmount =
    Math.round((baseFare + taxes + providerCharges + additionalFees) * 100) / 100;

  return {
    base_fare: baseFare,
    taxes,
    provider_charges: providerCharges,
    additional_fees: additionalFees,
    final_amount: finalAmount,
    pricing_category: classifyPriceCategory(
      params.category,
      params.unitPrice,
      params.thresholds
    ),
    currency: 'INR',
    is_sample_pricing: true,
  };
}

export function calculateBookingTotal(params: {
  category: BookingCategory;
  unitPrice: number;
  quantity: number;
  nights?: number;
}): number {
  return calculatePriceBreakdown(params).final_amount;
}

export interface HotelFilterOptions {
  destination?: string;
  category?: string;
  minStars?: number;
  maxPrice?: number;
  amenity?: string;
  pricingCategory?: PricingCategory | '';
  minPrice?: number;
}

export function filterHotels(
  hotels: InventoryItem[],
  filters: HotelFilterOptions
): InventoryItem[] {
  const dest = (filters.destination ?? '').trim().toLowerCase();
  const cat = (filters.category ?? '').trim().toLowerCase();
  const minStars = filters.minStars ?? 0;
  const minPrice = filters.minPrice ?? 0;
  const maxPrice = filters.maxPrice ?? 50000;
  const amenity = (filters.amenity ?? '').trim().toLowerCase();
  const tier = filters.pricingCategory ?? '';

  return hotels.filter((h) => {
    if (h.category !== 'hotel') return false;
    if (
      dest &&
      !h.destination.toLowerCase().includes(dest) &&
      !(h.location ?? '').toLowerCase().includes(dest)
    ) {
      return false;
    }
    if (cat && (h.hotel_category ?? '').toLowerCase() !== cat) {
      return false;
    }
    if ((h.star_rating ?? 0) < minStars) {
      return false;
    }
    if (h.price < minPrice || h.price > maxPrice) {
      return false;
    }
    if (
      amenity &&
      !(h.amenities ?? []).some((a) => a.toLowerCase().includes(amenity))
    ) {
      return false;
    }
    if (tier) {
      const resolvedTier =
        h.pricing_category ?? classifyPriceCategory('hotel', h.price);
      if (resolvedTier !== tier) return false;
    }
    return true;
  });
}

export interface TransportFilterOptions {
  source?: string;
  destination?: string;
  coachType?: string;
  pricingCategory?: PricingCategory | '';
  minPrice?: number;
  maxPrice?: number;
}

export function filterTransport(
  items: InventoryItem[],
  category: 'bus' | 'train' | 'flight',
  source?: string,
  destination?: string,
  coachType?: string,
  extra: Pick<TransportFilterOptions, 'pricingCategory' | 'minPrice' | 'maxPrice'> = {}
): InventoryItem[] {
  const src = (source ?? '').trim().toLowerCase();
  const dst = (destination ?? '').trim().toLowerCase();
  const coach = (coachType ?? '').trim().toLowerCase();
  const tier = extra.pricingCategory ?? '';
  const minPrice = extra.minPrice ?? 0;
  const maxPrice = extra.maxPrice ?? 100000;

  return items.filter((item) => {
    if (item.category !== category) return false;
    if (src && !item.source.toLowerCase().includes(src)) return false;
    if (dst && !item.destination.toLowerCase().includes(dst)) return false;
    if (coach && !(item.coach_type ?? '').toLowerCase().includes(coach)) {
      return false;
    }
    if (item.price < minPrice || item.price > maxPrice) {
      return false;
    }
    if (tier) {
      const resolvedTier =
        item.pricing_category ?? classifyPriceCategory(category, item.price);
      if (resolvedTier !== tier) return false;
    }
    return true;
  });
}

export type SortOrder = 'recommended' | 'price_asc' | 'price_desc' | 'rating_desc';

export function sortInventoryItems(
  items: InventoryItem[],
  order: SortOrder
): InventoryItem[] {
  const copy = [...items];
  if (order === 'price_asc') {
    return copy.sort((a, b) => a.price - b.price);
  }
  if (order === 'price_desc') {
    return copy.sort((a, b) => b.price - a.price);
  }
  if (order === 'rating_desc') {
    return copy.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  }
  return copy;
}

/**
 * Safely constructs an official external provider booking URL.
 * Rejects non-HTTPS targets and appends URL-encoded query parameters only when
 * deep linking is explicitly supported by that partner.
 */
export function buildSafeOfficialBookingUrl(
  officialProviderUrl: string,
  deepLinkSupported: boolean,
  params?: {
    source?: string;
    destination?: string;
    date?: string;
    travelClass?: string;
  }
): string {
  const trimmed = officialProviderUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid official provider URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Official provider URL must use HTTPS.');
  }
  if (!deepLinkSupported || !params) {
    return parsed.toString();
  }
  if (params.source) parsed.searchParams.set('from', params.source);
  if (params.destination) parsed.searchParams.set('to', params.destination);
  if (params.date) parsed.searchParams.set('date', params.date);
  if (params.travelClass) parsed.searchParams.set('class', params.travelClass);
  return parsed.toString();
}

export function calculateHaversineKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 10) / 10;
}

export function buildGoogleMapsNavUrl(
  origin: string,
  destination: string,
  travelMode: 'driving' | 'transit' | 'walking' = 'driving',
  waypoints: string[] = []
): string {
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('origin', origin);
  url.searchParams.set('destination', destination);
  url.searchParams.set('travelmode', travelMode);
  if (waypoints.length > 0) {
    url.searchParams.set('waypoints', waypoints.join('|'));
  }
  return url.toString();
}
