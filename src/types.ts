export type BookingCategory = 'bus' | 'train' | 'flight' | 'hotel';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED' | 'PENDING';

export type PaymentMethod =
  | 'Paytm'
  | 'PhonePe'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Net Banking'
  | 'Cash on Arrival';

export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export type PricingCategory = 'BUDGET' | 'STANDARD' | 'PREMIUM' | 'LUXURY';

export interface PriceBreakdown {
  base_fare: number;
  taxes: number;
  provider_charges: number;
  additional_fees: number;
  final_amount: number;
  pricing_category: PricingCategory;
  currency: 'INR';
  is_sample_pricing: boolean;
}

export interface PricingThresholdConfig {
  budgetMax: number;
  standardMax: number;
  premiumMax: number;
}

export interface ProviderInfo {
  provider_id: string;
  provider_name: string;
  travel_type: BookingCategory;
  official_provider_url: string;
  deep_link_supported: boolean;
  booking_partner_label: string;
  disclaimer: string;
}

export interface ReferralClick {
  referral_id: string;
  user_id: string | null;
  inventory_id: string;
  provider_id: string;
  provider_name: string;
  travel_type: BookingCategory;
  target_url: string;
  created_at: string;
}

export interface PaymentTransaction {
  payment_id: string;
  booking_id: string;
  user_id: string;
  gateway: PaymentMethod;
  gateway_order_id: string;
  amount: number;
  currency: 'INR';
  price_breakdown: PriceBreakdown;
  status: PaymentStatus;
  signature: string;
  verified_via?: 'CLIENT_VERIFY' | 'WEBHOOK_PAYTM' | 'WEBHOOK_PHONEPE' | 'CASH_ON_ARRIVAL';
  failure_reason?: string;
  refund_id?: string;
  refunded_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface MapStop {
  name: string;
  lat: number;
  lng: number;
  type: 'origin' | 'intermediate' | 'destination';
}

export interface MapRouteResult {
  origin: string;
  destination: string;
  origin_coords: Coordinates;
  destination_coords: Coordinates;
  waypoints: MapStop[];
  travel_mode: 'DRIVE' | 'TRANSIT' | 'WALK';
  distance_km: number;
  duration_minutes: number;
  duration_text: string;
  encoded_polyline?: string;
  google_maps_nav_url: string;
  source: 'google_routes_api' | 'geocoded_estimate';
}

export interface UserProfile {
  user_id: string;
  name: string;
  email: string;
  phone: string;
  created_at: string;
}

export interface InventoryItem {
  inventory_id: string;
  category: BookingCategory;
  provider_id?: string;
  provider_name: string;
  official_provider_url?: string;
  deep_link_supported?: boolean;
  pricing_category?: PricingCategory;
  price_breakdown?: PriceBreakdown;
  route_code?: string;
  train_number?: string;
  flight_number?: string;
  source: string;
  destination: string;
  location?: string;
  origin_coords?: Coordinates;
  destination_coords?: Coordinates;
  intermediate_stops?: string[];
  travel_date: string;
  departure_time?: string;
  arrival_time?: string;
  duration?: string;
  coach_type?: string;
  stops?: string;
  classes?: Record<string, number>;
  cabin_prices?: Record<string, number>;
  hotel_category?: 'Budget' | 'Standard' | 'Premium' | 'Luxury';
  star_rating?: number;
  room_types?: string[];
  cash_on_arrival?: boolean;
  image_url?: string;
  price: number;
  total_seats?: number;
  available_seats: number;
  booked_seats?: string[];
  amenities?: string[];
  status: 'ACTIVE' | 'INACTIVE';
  is_demo: boolean;
  rating?: number;
  review_count?: number;
  operator_subtitle?: string;
  code?: string;
  vehicle_model?: string;
  vehicle_specs?: string;
}

export interface BookingRecord {
  booking_id: string;
  user_id: string;
  inventory_id: string;
  booking_type: BookingCategory;
  source: string;
  destination: string;
  journey_date: string;
  travel_details: {
    provider_name: string;
    provider_id?: string;
    official_provider_url?: string;
    departure_time?: string;
    arrival_time?: string;
    coach_type?: string;
    train_number?: string;
    travel_class?: string;
    flight_number?: string;
    cabin_class?: string;
    return_date?: string;
    location?: string;
    room_type?: string;
    checkout_date?: string;
    nights?: number;
    seats?: string[];
    is_demo: boolean;
  };
  passenger_details: {
    name: string;
    phone: string;
    payment_method: PaymentMethod;
    payment_mode: 'DEMO_GATEWAY' | 'SANDBOX_CHECKOUT';
  };
  selected_seats: string[];
  quantity: number;
  amount: number;
  price_breakdown?: PriceBreakdown;
  payment_id?: string;
  payment_status?: PaymentStatus;
  status: BookingStatus;
  idempotency_key: string;
  created_at: string;
  cancelled_at?: string;
}

export interface NotificationRecord {
  notification_id: string;
  user_id: string;
  booking_id: string;
  notification_type:
    | 'BOOKING_CONFIRMATION'
    | 'BOOKING_CANCELLATION'
    | 'PAYMENT_REFUND';
  message: string;
  created_at: string;
  status: 'LOCAL_LOGGED' | 'SENT_VIA_SNS' | 'SNS_FAILED';
}
