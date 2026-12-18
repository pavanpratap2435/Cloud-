import type { SortOrder } from './travelLogic';
import type {
  BookingCategory,
  BookingRecord,
  InventoryItem,
  MapRouteResult,
  NotificationRecord,
  PaymentMethod,
  PaymentStatus,
  PaymentTransaction,
  PricingCategory,
  PricingThresholdConfig,
  ProviderInfo,
  ReferralClick,
  UserProfile,
} from '../types';

async function requestJson<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.method && options.method !== 'GET') {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getMe: () => requestJson<{ user: UserProfile | null }>('/api/auth/me'),

  register: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) =>
    requestJson<{ user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    requestJson<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  updateProfile: (payload: { name: string; phone: string }) =>
    requestJson<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listInventory: (category?: BookingCategory) =>
    requestJson<{ items: InventoryItem[] }>(
      category
        ? `/api/inventory?category=${encodeURIComponent(category)}`
        : '/api/inventory'
    ),

  listBookings: () =>
    requestJson<{ bookings: BookingRecord[] }>('/api/bookings'),

  getBooking: (bookingId: string) =>
    requestJson<{
      booking: BookingRecord;
      notifications: NotificationRecord[];
      payments: PaymentTransaction[];
    }>(`/api/bookings/${encodeURIComponent(bookingId)}`),

  createBooking: (payload: {
    inventory_id: string;
    booking_type: BookingCategory;
    journey_date: string;
    passenger_name: string;
    passenger_phone: string;
    payment_method: PaymentMethod;
    idempotency_key: string;
    selected_seats?: string[];
    quantity?: number;
    travel_class?: string;
    cabin_class?: string;
    return_date?: string;
    rooms?: number;
    nights?: number;
    room_type?: string;
    checkout_date?: string;
  }) =>
    requestJson<{
      booking: BookingRecord;
      payment?: PaymentTransaction;
      notification?: NotificationRecord;
      requires_payment_verification?: boolean;
      checkout_url?: string;
    }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelBooking: (bookingId: string) =>
    requestJson<{
      booking: BookingRecord;
      notification: NotificationRecord;
    }>(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
    }),

  // --- Payments API ---
  listPayments: () =>
    requestJson<{ payments: PaymentTransaction[] }>('/api/payments'),

  createPayment: (payload: { booking_id: string; gateway: PaymentMethod }) =>
    requestJson<{
      payment: PaymentTransaction;
      already_confirmed?: boolean;
      gateway_config?: {
        provider: PaymentMethod;
        environment: string;
        merchant_id: string;
      };
      redirect_url: string;
    }>('/api/payments/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyPayment: (payload: {
    payment_id: string;
    signature: string;
    outcome: 'SUCCESS' | 'FAILED' | 'PENDING';
    failure_reason?: string;
  }) =>
    requestJson<{
      payment: PaymentTransaction;
      booking: BookingRecord | null;
      notification?: NotificationRecord;
      idempotent?: boolean;
    }>('/api/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simulateGatewayWebhook: (
    paymentId: string,
    status: Exclude<PaymentStatus, 'REFUNDED'>
  ) =>
    requestJson<{
      payment: PaymentTransaction;
      booking: BookingRecord | null;
      notification?: NotificationRecord;
      webhook_verified: boolean;
      webhook_channel: string;
    }>(`/api/payments/${encodeURIComponent(paymentId)}/simulate-webhook`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),

  getPayment: (paymentId: string) =>
    requestJson<{ payment: PaymentTransaction; booking: BookingRecord | null }>(
      `/api/payments/${encodeURIComponent(paymentId)}`
    ),

  refundPayment: (paymentId: string) =>
    requestJson<{
      payment: PaymentTransaction;
      booking: BookingRecord | null;
      notification?: NotificationRecord;
      idempotent?: boolean;
    }>(`/api/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
    }),

  // --- Pricing Categories API ---
  getPricingCategories: (category?: BookingCategory) =>
    requestJson<{
      categories: PricingCategory[];
      thresholds: Record<BookingCategory, PricingThresholdConfig>;
      counts: Record<PricingCategory, number>;
      is_sample_pricing: boolean;
    }>(
      category
        ? `/api/pricing/categories?category=${encodeURIComponent(category)}`
        : '/api/pricing/categories'
    ),

  filterPricing: (params: {
    category?: BookingCategory;
    pricing_category?: PricingCategory | '';
    min_price?: number;
    max_price?: number;
    source?: string;
    destination?: string;
    sort?: SortOrder;
  }) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.pricing_category)
      qs.set('pricing_category', params.pricing_category);
    if (params.min_price !== undefined)
      qs.set('min_price', String(params.min_price));
    if (params.max_price !== undefined)
      qs.set('max_price', String(params.max_price));
    if (params.source) qs.set('source', params.source);
    if (params.destination) qs.set('destination', params.destination);
    if (params.sort) qs.set('sort', params.sort);
    return requestJson<{
      items: InventoryItem[];
      count: number;
      thresholds: PricingThresholdConfig | Record<BookingCategory, PricingThresholdConfig>;
      is_sample_pricing: boolean;
    }>(`/api/pricing/filter?${qs.toString()}`);
  },

  sortPricing: (order: SortOrder, category?: BookingCategory) => {
    const qs = new URLSearchParams({ order });
    if (category) qs.set('category', category);
    return requestJson<{
      order: SortOrder;
      items: InventoryItem[];
      count: number;
    }>(`/api/pricing/sort?${qs.toString()}`);
  },

  // --- Providers & Official Booking Redirects ---
  listProviders: (category?: BookingCategory) =>
    requestJson<{ providers: ProviderInfo[] }>(
      category
        ? `/api/providers?category=${encodeURIComponent(category)}`
        : '/api/providers'
    ),

  getProvider: (providerId: string) =>
    requestJson<{ provider: ProviderInfo }>(
      `/api/providers/${encodeURIComponent(providerId)}`
    ),

  getOfficialBookingLink: (
    travelId: string,
    params?: {
      source?: string;
      destination?: string;
      date?: string;
      travel_class?: string;
    }
  ) => {
    const qs = new URLSearchParams();
    if (params?.source) qs.set('source', params.source);
    if (params?.destination) qs.set('destination', params.destination);
    if (params?.date) qs.set('date', params.date);
    if (params?.travel_class) qs.set('travel_class', params.travel_class);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{
      travel_id: string;
      provider_id: string;
      provider_name: string;
      booking_partner_label: string;
      deep_link_supported: boolean;
      official_url: string;
      notice: string;
      referral_id: string;
    }>(`/api/travel/${encodeURIComponent(travelId)}/official-booking-link${suffix}`);
  },

  listReferrals: () =>
    requestJson<{ referrals: ReferralClick[] }>('/api/referrals'),

  // --- Google Maps APIs ---
  getMapsConfig: () =>
    requestJson<{
      has_browser_key: boolean;
      browser_api_key: string;
      attribution_id: string;
    }>('/api/maps/config'),

  computeRoute: (payload: {
    origin: string;
    destination: string;
    travel_mode?: 'DRIVE' | 'TRANSIT' | 'WALK';
    waypoints?: string[];
  }) =>
    requestJson<{ route: MapRouteResult }>('/api/maps/route', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDistance: (
    origin: string,
    destination: string,
    mode: 'DRIVE' | 'TRANSIT' | 'WALK' = 'DRIVE'
  ) =>
    requestJson<{
      origin: string;
      destination: string;
      travel_mode: string;
      distance_km: number;
      duration_minutes: number;
      duration_text: string;
      google_maps_nav_url: string;
      source: string;
    }>(
      `/api/maps/distance?origin=${encodeURIComponent(
        origin
      )}&destination=${encodeURIComponent(destination)}&mode=${encodeURIComponent(
        mode
      )}`
    ),

  searchPlaces: (query: string) =>
    requestJson<{
      places: Array<{
        place_id: string;
        description: string;
        city?: string;
        lat?: number;
        lng?: number;
        source: string;
      }>;
    }>(`/api/maps/places?q=${encodeURIComponent(query)}`),

  getJourneyMap: (bookingId: string) =>
    requestJson<{
      booking_id: string;
      booking_type: BookingCategory;
      provider_name: string;
      route: MapRouteResult;
    }>(`/api/maps/journey/${encodeURIComponent(bookingId)}`),

  sendContact: (payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }) =>
    requestJson<{ ok: boolean; contact_id: string }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
