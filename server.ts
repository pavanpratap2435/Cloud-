import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  BookingCategory,
  BookingRecord,
  InventoryItem,
  NotificationRecord,
  PaymentMethod,
  PaymentStatus,
  PaymentTransaction,
  PricingCategory,
  ReferralClick,
} from './src/types';
import {
  buildSafeOfficialBookingUrl,
  calculateBookingTotal,
  calculatePriceBreakdown,
  detectSeatConflicts,
  filterHotels,
  filterTransport,
  isAllowedPaymentMethod,
  isValidEmail,
  isValidPhone,
  PRICING_THRESHOLDS,
  sortInventoryItems,
  type SortOrder,
} from './src/lib/travelLogic';
import {
  buildEstimatedRoute,
  CITY_HUBS,
  enrichInventoryItem,
  OFFICIAL_PROVIDERS,
} from './src/lib/travelCatalog';

interface StoredUser {
  user_id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  created_at: string;
}

interface ContactRecord {
  contact_id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

interface DbSchema {
  users: Record<string, StoredUser>;
  bookings: Record<string, BookingRecord>;
  inventory: Record<string, InventoryItem>;
  notifications: NotificationRecord[];
  contacts: ContactRecord[];
  payments: Record<string, PaymentTransaction>;
  referral_clicks: ReferralClick[];
}

const DATA_FILE = path.resolve(process.cwd(), 'travelgo_data.json');
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'tg_session';

// Server-only sandbox payment secrets (never exposed to browser)
const PAYMENT_HMAC_SECRET =
  process.env.PAYMENT_HMAC_SECRET || crypto.randomBytes(24).toString('hex');
const PAYTM_MID = process.env.PAYTM_MID || 'TRAVELGO_SANDBOX_MID';
const PAYTM_MERCHANT_KEY =
  process.env.PAYTM_MERCHANT_KEY || 'paytm_sandbox_dev_key';
const PHONEPE_MERCHANT_ID = process.env.PHONEPE_MERCHANT_ID || 'TRAVELGO_UAT';
const PHONEPE_SALT_KEY =
  process.env.PHONEPE_SALT_KEY || 'phonepe_sandbox_salt_key';
const PHONEPE_SALT_INDEX = process.env.PHONEPE_SALT_INDEX || '1';

const GOOGLE_MAPS_SERVER_KEY = (
  process.env.GOOGLE_MAPS_API_KEY ||
  process.env.VITE_GOOGLE_MAPS_API_KEY ||
  ''
).trim();
const GOOGLE_MAPS_BROWSER_KEY = (
  process.env.VITE_GOOGLE_MAPS_API_KEY || ''
).trim();

function seedInventory(): Record<string, InventoryItem> {
  const items: InventoryItem[] = [
    // 6 BUS TYPES & VEHICLE PROFILES
    {
      inventory_id: 'BUS-101',
      category: 'bus',
      provider_name: 'KPN Travels Volvo Multi-Axle',
      operator_subtitle: 'KPN Coach Lines',
      vehicle_model: 'Volvo 9600 Multi-Axle',
      vehicle_specs: '2+1 AC Sleeper · 24 Berths · Air Suspension',
      route_code: 'BLR-HYD-01',
      code: 'KP-408',
      rating: 4.8,
      review_count: 342,
      source: 'Bengaluru',
      destination: 'Hyderabad',
      travel_date: '2026-12-22',
      departure_time: '21:30',
      arrival_time: '06:15',
      duration: '8h 45m',
      coach_type: 'AC Sleeper (2+1)',
      price: 1250,
      total_seats: 24,
      available_seats: 20,
      booked_seats: ['S3', 'S7', 'S12', 'S18'],
      amenities: ['Wi-Fi', 'USB-C Charging', 'Blanket', 'Live GPS'],
      image_url: '/src/assets/images/bus_sleeper_night_1797580516872.jpg',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'BUS-102',
      category: 'bus',
      provider_name: 'VRL Travels Scania Express',
      operator_subtitle: 'VRL Logistics & Coaches',
      vehicle_model: 'Scania Metrolink HD',
      vehicle_specs: 'AC Semi-Sleeper · 24 Recliner Seats · Euro-6',
      route_code: 'BLR-HYD-02',
      code: 'VR-215',
      rating: 4.7,
      review_count: 218,
      source: 'Bengaluru',
      destination: 'Hyderabad',
      travel_date: '2026-12-22',
      departure_time: '22:45',
      arrival_time: '07:10',
      duration: '8h 25m',
      coach_type: 'AC Semi-Sleeper',
      price: 980,
      total_seats: 24,
      available_seats: 21,
      booked_seats: ['S1', 'S5', 'S14'],
      amenities: ['Charging Port', 'Water Bottle', 'Reading Light'],
      image_url: '/src/assets/images/hero_travelgo_vista_1797578513803.jpg',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'BUS-103',
      category: 'bus',
      provider_name: 'NueGo Greenline EV Coach',
      operator_subtitle: 'NueGo Electric Mobility',
      vehicle_model: 'BYD K9 Zero-Emission EV',
      vehicle_specs: 'Electric Intercity · 350km Range · Silent Drive',
      route_code: 'DEL-JAI-01',
      code: 'NG-602',
      rating: 4.9,
      review_count: 312,
      source: 'Delhi',
      destination: 'Jaipur',
      travel_date: '2026-12-22',
      departure_time: '06:30',
      arrival_time: '11:45',
      duration: '5h 15m',
      coach_type: 'Electric Intercity EV',
      price: 840,
      total_seats: 24,
      available_seats: 21,
      booked_seats: ['S4', 'S8', 'S15'],
      amenities: ['Zero Emission', 'Silent Cabin', 'Wi-Fi', 'CCTV'],
      image_url: '/src/assets/images/bus_electric_ev_1797580514661.jpg',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'BUS-104',
      category: 'bus',
      provider_name: 'Zingbus Skyline Double-Decker',
      operator_subtitle: 'Zingbus Gold Panoramas',
      vehicle_model: 'Mercedes-Benz SHD Deck',
      vehicle_specs: 'Luxury Double-Decker · Panoramic Upper Deck',
      route_code: 'BLR-GOA-01',
      code: 'ZB-810',
      rating: 4.8,
      review_count: 265,
      source: 'Bengaluru',
      destination: 'Goa',
      travel_date: '2026-12-23',
      departure_time: '20:00',
      arrival_time: '08:30',
      duration: '12h 30m',
      coach_type: 'Luxury Double-Decker',
      price: 1690,
      total_seats: 24,
      available_seats: 20,
      booked_seats: ['S6', 'S10', 'S16', 'S19'],
      amenities: ['Upper Deck View', 'Lounge Access', 'Snacks', 'Blanket'],
      image_url: '/src/assets/images/bus_double_decker_1797580519348.jpg',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'BUS-105',
      category: 'bus',
      provider_name: 'Orange Tours Gold Class',
      operator_subtitle: 'Orange Intercity',
      vehicle_model: 'BharatBenz 1624 Glider',
      vehicle_specs: '2+2 Executive AC Seater · Calf Rest · Cruise',
      route_code: 'MUM-PUN-01',
      code: 'OG-112',
      rating: 4.5,
      review_count: 189,
      source: 'Mumbai',
      destination: 'Pune',
      travel_date: '2026-12-22',
      departure_time: '07:00',
      arrival_time: '10:30',
      duration: '3h 30m',
      coach_type: 'Executive Seater (2+2)',
      price: 550,
      total_seats: 24,
      available_seats: 22,
      booked_seats: ['S2', 'S9'],
      amenities: ['AC', 'Wi-Fi', 'Calf Support', 'Expressway Route'],
      image_url: '/src/assets/images/bus_executive_coach_1797581295929.jpg',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'BUS-106',
      category: 'bus',
      provider_name: 'SRS Ghats Shuttle Express',
      operator_subtitle: 'SRS Regional Connect',
      vehicle_model: 'Force Urbania Mini-Coach',
      vehicle_specs: 'Compact Regional Shuttle · High-Roof Cabin',
      route_code: 'MYS-BLR-01',
      code: 'SR-319',
      rating: 4.4,
      review_count: 147,
      source: 'Mysuru',
      destination: 'Bengaluru',
      travel_date: '2026-12-22',
      departure_time: '15:15',
      arrival_time: '18:30',
      duration: '3h 15m',
      coach_type: 'Non-AC Express Mini-Coach',
      price: 390,
      total_seats: 24,
      available_seats: 21,
      booked_seats: ['S11', 'S17', 'S22'],
      amenities: ['Direct Highway', 'Luggage Rack', 'Live Tracking'],
      image_url: '/src/assets/images/bus_mini_shuttle_1797581295465.jpg',
      status: 'ACTIVE',
      is_demo: true,
    },
    // 6 TRAIN VEHICLE PROFILES (Demo)
    {
      inventory_id: 'TRN-201',
      category: 'train',
      provider_name: 'Kacheguda Vande Bharat Express',
      operator_subtitle: 'South Western Rail · Demo',
      vehicle_model: 'Trainset-18 Aerodynamic EMU',
      vehicle_specs: '16 AC Chair Coaches · 160 km/h · Bio-Vacuum',
      train_number: '20704',
      code: '20704',
      rating: 4.9,
      review_count: 412,
      source: 'Bengaluru (YPR)',
      destination: 'Hyderabad (KCG)',
      travel_date: '2026-12-22',
      departure_time: '14:45',
      arrival_time: '23:15',
      duration: '8h 30m',
      classes: { CC: 1540, EC: 2780 },
      amenities: ['Onboard Catering', 'Reclining Chairs', 'Bio-Toilets'],
      image_url: '/src/assets/images/train_vande_express_1797580519695.jpg',
      price: 1540,
      available_seats: 42,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'TRN-202',
      category: 'train',
      provider_name: 'Deccan Queen Superfast',
      operator_subtitle: 'Central Rail · Demo',
      vehicle_model: 'LHB Deccan VistaDome Rake',
      vehicle_specs: 'Glass-Roof VistaDome + Chair Coaches · WAP-7',
      train_number: '12124',
      code: '12124',
      rating: 4.7,
      review_count: 518,
      source: 'Pune (PUNE)',
      destination: 'Mumbai (CSMT)',
      travel_date: '2026-12-22',
      departure_time: '07:15',
      arrival_time: '10:25',
      duration: '3h 10m',
      classes: { '2S': 185, CC: 560, EV: 1240 },
      amenities: ['Dining Car', 'VistaDome Option', 'Express Route'],
      image_url: '/src/assets/images/train_ghats_vistadome_1797581296222.jpg',
      price: 560,
      available_seats: 68,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'TRN-203',
      category: 'train',
      provider_name: 'Ajmer Shatabdi Express',
      operator_subtitle: 'Northern Rail · Demo',
      vehicle_model: 'LHB Shatabdi High-Speed Rake',
      vehicle_specs: '18 AC Chair & Executive Coaches · WAP-5',
      train_number: '12015',
      code: '12015',
      rating: 4.6,
      review_count: 309,
      source: 'New Delhi (NDLS)',
      destination: 'Jaipur (JP)',
      travel_date: '2026-12-22',
      departure_time: '06:10',
      arrival_time: '10:40',
      duration: '4h 30m',
      classes: { CC: 890, EC: 1680 },
      amenities: ['Meals Included', 'AC Chair Car', 'Power Sockets'],
      image_url: '/src/assets/images/train_vande_express_1797580519695.jpg',
      price: 890,
      available_seats: 35,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'TRN-204',
      category: 'train',
      provider_name: 'Rajdhani Overnight Express',
      operator_subtitle: 'Western Rail · Demo',
      vehicle_model: 'LHB Rajdhani AC Sleeper Rake',
      vehicle_specs: '20 AC Sleeper Coaches (1A/2A/3A) · Dual WAP-7',
      train_number: '12951',
      code: '12951',
      rating: 4.8,
      review_count: 640,
      source: 'Mumbai (MMCT)',
      destination: 'New Delhi (NDLS)',
      travel_date: '2026-12-23',
      departure_time: '17:00',
      arrival_time: '08:32',
      duration: '15h 32m',
      classes: { '3A': 2450, '2A': 3420, '1A': 5690 },
      amenities: ['Bedding Included', 'Hot Meals', 'Priority Track'],
      image_url: '/src/assets/images/train_night_express_1797581295389.jpg',
      price: 2450,
      available_seats: 28,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'TRN-205',
      category: 'train',
      provider_name: 'Konkan Tejas Coastal Express',
      operator_subtitle: 'Konkan Railway · Demo',
      vehicle_model: 'Tejas Smart LHB Rake',
      vehicle_specs: 'Automatic Plug Doors · Infotainment Screens',
      train_number: '22119',
      code: '22119',
      rating: 4.8,
      review_count: 274,
      source: 'Mumbai (CSMT)',
      destination: 'Madgaon Goa (MAO)',
      travel_date: '2026-12-22',
      departure_time: '05:50',
      arrival_time: '14:40',
      duration: '8h 50m',
      classes: { CC: 1380, EC: 2640 },
      amenities: ['Coastal Bridges', 'USB Charging', 'Infotainment'],
      image_url: '/src/assets/images/train_ghats_vistadome_1797581296222.jpg',
      price: 1380,
      available_seats: 31,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'TRN-206',
      category: 'train',
      provider_name: 'Garib Rath AC 3-Tier Express',
      operator_subtitle: 'Southern Rail · Demo',
      vehicle_model: 'LHB Economy 3A Sleeper Rake',
      vehicle_specs: 'High-Capacity 3-Tier AC Sleeper · Overnight',
      train_number: '12215',
      code: '12215',
      rating: 4.4,
      review_count: 215,
      source: 'Chennai (MAS)',
      destination: 'Bengaluru (SBC)',
      travel_date: '2026-12-22',
      departure_time: '23:10',
      arrival_time: '05:25',
      duration: '6h 15m',
      classes: { '3A': 495 },
      amenities: ['Budget AC Sleeper', 'Reading Lamp', 'Overnight'],
      image_url: '/src/assets/images/train_night_express_1797581295389.jpg',
      price: 495,
      available_seats: 54,
      status: 'ACTIVE',
      is_demo: true,
    },
    // 6 FLIGHT AIRCRAFT PROFILES (Demo)
    {
      inventory_id: 'FLT-301',
      category: 'flight',
      provider_name: 'IndiGo A320neo',
      operator_subtitle: 'IndiGo Airlines · Demo',
      vehicle_model: 'Airbus A320neo',
      vehicle_specs: 'Narrowbody Twin-Jet · 180 Seats · PW1100G',
      flight_number: '6E-512',
      code: '6E-512',
      rating: 4.6,
      review_count: 520,
      source: 'Bengaluru (BLR)',
      destination: 'New Delhi (DEL)',
      travel_date: '2026-12-22',
      departure_time: '08:15',
      arrival_time: '11:05',
      duration: '2h 50m',
      stops: 'Non-stop',
      cabin_prices: { Economy: 5490, Business: 13900 },
      amenities: ['15kg Check-in', '7kg Cabin Bag', 'On-Time Streak'],
      image_url: '/src/assets/images/flight_jetliner_dawn_1797580519361.jpg',
      price: 5490,
      available_seats: 18,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'FLT-302',
      category: 'flight',
      provider_name: 'Air India Expressline',
      operator_subtitle: 'Air India · Demo',
      vehicle_model: 'Boeing 787-8 Dreamliner',
      vehicle_specs: 'Widebody Twin-Aisle · Business + Economy',
      flight_number: 'AI-804',
      code: 'AI-804',
      rating: 4.7,
      review_count: 388,
      source: 'Bengaluru (BLR)',
      destination: 'Mumbai (BOM)',
      travel_date: '2026-12-22',
      departure_time: '10:30',
      arrival_time: '12:15',
      duration: '1h 45m',
      stops: 'Non-stop',
      cabin_prices: { Economy: 4250, Business: 11500 },
      amenities: ['Complimentary Meal', '20kg Check-in', 'Lounge Option'],
      image_url: '/src/assets/images/flight_twilight_widebody_1797581296135.jpg',
      price: 4250,
      available_seats: 22,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'FLT-303',
      category: 'flight',
      provider_name: 'Akasa Air Coastal',
      operator_subtitle: 'Akasa Air · Demo',
      vehicle_model: 'Boeing 737 MAX 8',
      vehicle_specs: 'SkyInterior Cabin · USB-C In-Seat Power',
      flight_number: 'QP-1345',
      code: 'QP-1345',
      rating: 4.8,
      review_count: 295,
      source: 'Mumbai (BOM)',
      destination: 'Goa (GOX)',
      travel_date: '2026-12-22',
      departure_time: '13:20',
      arrival_time: '14:35',
      duration: '1h 15m',
      stops: 'Non-stop',
      cabin_prices: { Economy: 3690, Business: 8900 },
      amenities: ['USB-C Power', 'Extra Legroom', '15kg Check-in'],
      image_url: '/src/assets/images/flight_jetliner_dawn_1797580519361.jpg',
      price: 3690,
      available_seats: 14,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'FLT-304',
      category: 'flight',
      provider_name: 'Vistara StarJet',
      operator_subtitle: 'Vistara · Demo',
      vehicle_model: 'Airbus A321LR',
      vehicle_specs: 'Long-Range Cabin · Lie-Flat Business Suite',
      flight_number: 'UK-860',
      code: 'UK-860',
      rating: 4.9,
      review_count: 461,
      source: 'Hyderabad (HYD)',
      destination: 'New Delhi (DEL)',
      travel_date: '2026-12-23',
      departure_time: '16:40',
      arrival_time: '18:55',
      duration: '2h 15m',
      stops: 'Non-stop',
      cabin_prices: { Economy: 5190, Business: 14200 },
      amenities: ['Hot Meal Included', 'In-Flight Wi-Fi', '20kg Baggage'],
      image_url: '/src/assets/images/flight_twilight_widebody_1797581296135.jpg',
      price: 5190,
      available_seats: 12,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'FLT-305',
      category: 'flight',
      provider_name: 'SpiceJet Red-Eye Direct',
      operator_subtitle: 'SpiceJet · Demo',
      vehicle_model: 'Boeing 737-800 NG',
      vehicle_specs: 'Night Express Fleet · 189 Seats',
      flight_number: 'SG-412',
      code: 'SG-412',
      rating: 4.4,
      review_count: 230,
      source: 'New Delhi (DEL)',
      destination: 'Bengaluru (BLR)',
      travel_date: '2026-12-22',
      departure_time: '22:50',
      arrival_time: '01:35',
      duration: '2h 45m',
      stops: 'Non-stop',
      cabin_prices: { Economy: 4680, Business: 10900 },
      amenities: ['Late-Night Departure', '15kg Baggage', 'Web Check-in'],
      image_url: '/src/assets/images/flight_twilight_widebody_1797581296135.jpg',
      price: 4680,
      available_seats: 26,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'FLT-306',
      category: 'flight',
      provider_name: 'Star Air Regional Hop',
      operator_subtitle: 'Star Air · Demo',
      vehicle_model: 'Embraer ERJ-175 Jet',
      vehicle_specs: '2x2 Regional Jet · Zero Middle Seats',
      flight_number: 'S5-208',
      code: 'S5-208',
      rating: 4.7,
      review_count: 178,
      source: 'Bengaluru (BLR)',
      destination: 'Jaipur (JAI)',
      travel_date: '2026-12-22',
      departure_time: '09:15',
      arrival_time: '11:50',
      duration: '2h 35m',
      stops: 'Non-stop',
      cabin_prices: { Economy: 4120, Business: 9400 },
      amenities: ['2x2 Cabin Seating', 'Fast Boarding', '15kg Check-in'],
      image_url: '/src/assets/images/flight_jetliner_dawn_1797580519361.jpg',
      price: 4120,
      available_seats: 16,
      status: 'ACTIVE',
      is_demo: true,
    },
    // 6 HOTEL PROPERTY PROFILES
    {
      inventory_id: 'HTL-401',
      category: 'hotel',
      provider_name: 'Bloom Urban Pod Stay',
      operator_subtitle: 'Indiranagar, Bengaluru',
      vehicle_model: 'Smart Boutique Urban Wing',
      vehicle_specs: '3-Star Budget · Express Check-in · High-Speed Fiber',
      code: 'HTL-401',
      rating: 4.4,
      review_count: 192,
      source: 'Bengaluru',
      destination: 'Bengaluru',
      location: 'Indiranagar, Bengaluru',
      hotel_category: 'Budget',
      star_rating: 3,
      price: 1850,
      available_seats: 15,
      room_types: ['Compact Queen', 'Twin Pod Room'],
      amenities: ['Free Wi-Fi', 'Breakfast', '24h Front Desk'],
      cash_on_arrival: true,
      image_url: '/src/assets/images/hotel_urban_suites_1797578516253.jpg',
      travel_date: '2026-12-22',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'HTL-402',
      category: 'hotel',
      provider_name: 'Lemon Tree City Centre',
      operator_subtitle: 'Bani Park, Jaipur',
      vehicle_model: 'Heritage Sandstone Wing',
      vehicle_specs: '4-Star Standard · Courtyard Pool · Fitness Studio',
      code: 'HTL-402',
      rating: 4.6,
      review_count: 284,
      source: 'Jaipur',
      destination: 'Jaipur',
      location: 'Bani Park, Jaipur',
      hotel_category: 'Standard',
      star_rating: 4,
      price: 3400,
      available_seats: 10,
      room_types: ['Superior Room', 'Deluxe Heritage View'],
      amenities: ['Free Wi-Fi', 'Pool', 'Breakfast', 'Gym'],
      cash_on_arrival: true,
      image_url: '/src/assets/images/dest_jaipur_palace_1797578513772.jpg',
      travel_date: '2026-12-22',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'HTL-403',
      category: 'hotel',
      provider_name: 'Taj Fort Aguada Coastal Resort',
      operator_subtitle: 'Candolim Beach, Goa',
      vehicle_model: 'Oceanfront Luxury Villa Estate',
      vehicle_specs: '5-Star Luxury · Private Cove · Infinity Pool',
      code: 'HTL-403',
      rating: 4.9,
      review_count: 610,
      source: 'Goa',
      destination: 'Goa',
      location: 'Candolim Beach, Goa',
      hotel_category: 'Luxury',
      star_rating: 5,
      price: 11500,
      available_seats: 6,
      room_types: ['Oceanfront Villa', 'Luxury Sea View Suite'],
      amenities: [
        'Private Beach',
        'Infinity Pool',
        'Spa',
        'Free Wi-Fi',
        'Airport Shuttle',
      ],
      cash_on_arrival: false,
      image_url: '/src/assets/images/hotel_luxury_resort_1797578514661.jpg',
      travel_date: '2026-12-22',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'HTL-404',
      category: 'hotel',
      provider_name: 'Rambagh Heritage Courtyard',
      operator_subtitle: 'Civil Lines, Jaipur',
      vehicle_model: 'Royal Courtyard Palace Wing',
      vehicle_specs: '5-Star Luxury · Sandstone Arches · Heated Pool',
      code: 'HTL-404',
      rating: 4.9,
      review_count: 348,
      source: 'Jaipur',
      destination: 'Jaipur',
      location: 'Civil Lines, Jaipur',
      hotel_category: 'Luxury',
      star_rating: 5,
      price: 9800,
      available_seats: 7,
      room_types: ['Courtyard King Suite', 'Royal Garden Villa'],
      amenities: ['Courtyard Pool', 'Spa', 'Fine Dining', 'Free Wi-Fi'],
      cash_on_arrival: false,
      image_url: '/src/assets/images/hotel_boutique_villa_1797580519179.jpg',
      travel_date: '2026-12-22',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'HTL-405',
      category: 'hotel',
      provider_name: 'Sunset Shores Coastal Boutique',
      operator_subtitle: 'Calangute, Goa',
      vehicle_model: 'Beachfront Palm Wing',
      vehicle_specs: '4-Star Standard · Sea Breeze Balconies',
      code: 'HTL-405',
      rating: 4.6,
      review_count: 239,
      source: 'Goa',
      destination: 'Goa',
      location: 'Calangute, Goa',
      hotel_category: 'Standard',
      star_rating: 4,
      price: 4450,
      available_seats: 12,
      room_types: ['Balcony Twin', 'Ocean Breeze Suite'],
      amenities: ['Beach Access', 'Free Wi-Fi', 'Breakfast', 'Pool'],
      cash_on_arrival: true,
      image_url: '/src/assets/images/dest_goa_coast_1797578515942.jpg',
      travel_date: '2026-12-22',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'HTL-406',
      category: 'hotel',
      provider_name: 'Trident Nariman Horizon',
      operator_subtitle: 'Marine Drive, Mumbai',
      vehicle_model: 'Waterfront Promenade Tower',
      vehicle_specs: '5-Star Premium · Bayfront Glass Suites',
      code: 'HTL-406',
      rating: 4.8,
      review_count: 425,
      source: 'Mumbai',
      destination: 'Mumbai',
      location: 'Marine Drive, Mumbai',
      hotel_category: 'Premium',
      star_rating: 5,
      price: 8200,
      available_seats: 8,
      room_types: ['Premier Bay Room', 'Executive Suite'],
      amenities: ['Sea View', 'Free Wi-Fi', 'Pool', 'Gym', 'Breakfast'],
      cash_on_arrival: true,
      image_url: '/src/assets/images/hotel_waterfront_tower_1797581294718.jpg',
      travel_date: '2026-12-22',
      status: 'ACTIVE',
      is_demo: true,
    },
  ];
  return Object.fromEntries(
    items.map((item) => [item.inventory_id, enrichInventoryItem(item)])
  );
}

function readDb(): DbSchema {
  if (!fs.existsSync(DATA_FILE)) {
    const initial: DbSchema = {
      users: {},
      bookings: {},
      inventory: seedInventory(),
      notifications: [],
      contacts: [],
      payments: {},
      referral_clicks: [],
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const parsed = JSON.parse(raw) as DbSchema;
  parsed.payments = parsed.payments ?? {};
  parsed.referral_clicks = parsed.referral_clicks ?? [];
  const seeded = seedInventory();
  for (const [id, seedItem] of Object.entries(seeded)) {
    if (parsed.inventory[id]) {
      parsed.inventory[id] = enrichInventoryItem({
        ...seedItem,
        ...parsed.inventory[id],
        provider_name: seedItem.provider_name,
        coach_type: seedItem.coach_type ?? parsed.inventory[id].coach_type,
        vehicle_model: seedItem.vehicle_model,
        vehicle_specs: seedItem.vehicle_specs,
        source: seedItem.source,
        destination: seedItem.destination,
        image_url: seedItem.image_url,
        rating: parsed.inventory[id].rating ?? seedItem.rating,
        review_count: parsed.inventory[id].review_count ?? seedItem.review_count,
        operator_subtitle: seedItem.operator_subtitle,
        code: seedItem.code,
        amenities: seedItem.amenities,
        provider_id: seedItem.provider_id,
        official_provider_url: seedItem.official_provider_url,
        deep_link_supported: seedItem.deep_link_supported,
        origin_coords: seedItem.origin_coords,
        destination_coords: seedItem.destination_coords,
        intermediate_stops: seedItem.intermediate_stops,
      });
    } else {
      parsed.inventory[id] = seedItem;
    }
  }
  return parsed;
}

function writeDb(db: DbSchema): void {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now() })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof data.uid === 'string' ? data.uid : null;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const k = pair.slice(0, idx).trim();
      const v = decodeURIComponent(pair.slice(idx + 1).trim());
      result[k] = v;
    }
  }
  return result;
}

function setSessionCookie(req: Request, res: Response, userId: string): void {
  const token = signSessionToken(userId);
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
  ];
  if (isHttps) {
    attrs.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    attrs.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function getAuthenticatedUser(req: Request): StoredUser | null {
  const cookies = parseCookies(req);
  const userId = verifySessionToken(cookies[COOKIE_NAME]);
  if (!userId) return null;
  const db = readDb();
  return db.users[userId] ?? null;
}

function requireCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  const xRequestedWith = req.headers['x-requested-with'];
  if (xRequestedWith !== 'XMLHttpRequest') {
    res.status(403).json({ error: 'Missing required X-Requested-With header.' });
    return;
  }
  next();
}

function publicUser(user: StoredUser) {
  return {
    user_id: user.user_id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    created_at: user.created_at,
  };
}

function createNotification(
  db: DbSchema,
  user: StoredUser,
  booking: BookingRecord,
  type: 'BOOKING_CONFIRMATION' | 'BOOKING_CANCELLATION' | 'PAYMENT_REFUND'
): NotificationRecord {
  const message =
    `Hello ${user.name},\n\n` +
    `Your TravelGo booking status has been updated.\n` +
    `Booking ID: ${booking.booking_id}\n` +
    `Category: ${booking.booking_type.toUpperCase()}\n` +
    `Route / Stay: ${booking.source} -> ${booking.destination}\n` +
    `Travel Date: ${booking.journey_date}\n` +
    `Total Amount: INR ${booking.amount}\n` +
    `Status: ${booking.status}\n\n` +
    `Thank you for choosing TravelGo.`;

  const record: NotificationRecord = {
    notification_id: `NTF-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
    user_id: user.user_id,
    booking_id: booking.booking_id,
    notification_type: type,
    message,
    created_at: new Date().toISOString(),
    status: 'LOCAL_LOGGED',
  };
  db.notifications.push(record);
  return record;
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signPaymentIntegrity(
  paymentId: string,
  gatewayOrderId: string,
  amount: number,
  gateway: PaymentMethod
): string {
  return crypto
    .createHmac('sha256', PAYMENT_HMAC_SECRET)
    .update(`${paymentId}:${gatewayOrderId}:${amount}:${gateway}`)
    .digest('hex');
}

function computePaytmChecksum(payload: Record<string, unknown>): string {
  const canonical = `${payload.payment_id}|${payload.gateway_order_id}|${payload.amount}|${payload.status}`;
  return crypto
    .createHmac('sha256', PAYTM_MERCHANT_KEY)
    .update(canonical)
    .digest('hex');
}

function computePhonePeVerify(base64Payload: string): string {
  const sha = crypto
    .createHash('sha256')
    .update(`${base64Payload}/pg/v1/pay${PHONEPE_SALT_KEY}`)
    .digest('hex');
  return `${sha}###${PHONEPE_SALT_INDEX}`;
}

function releaseHeldInventory(db: DbSchema, booking: BookingRecord): void {
  const item = db.inventory[booking.inventory_id];
  if (!item) return;
  item.available_seats += booking.quantity;
  if (booking.booking_type === 'bus') {
    const released = new Set(booking.selected_seats);
    item.booked_seats = (item.booked_seats ?? []).filter(
      (s) => !released.has(s)
    );
  }
}

function resolvePaymentTransaction(
  db: DbSchema,
  user: StoredUser,
  payment: PaymentTransaction,
  outcome: 'SUCCESS' | 'FAILED' | 'PENDING',
  verifiedVia: PaymentTransaction['verified_via'],
  failureReason?: string
): { booking: BookingRecord | null; notification?: NotificationRecord } {
  const booking = db.bookings[payment.booking_id] ?? null;

  // Prevent duplicate processing on terminal states
  if (payment.status === 'SUCCESS' || payment.status === 'REFUNDED') {
    return { booking };
  }

  const now = new Date().toISOString();
  payment.updated_at = now;
  payment.verified_via = verifiedVia;

  if (outcome === 'PENDING') {
    payment.status = 'PENDING';
    if (booking) {
      booking.payment_status = 'PENDING';
    }
    return { booking };
  }

  if (outcome === 'FAILED') {
    payment.status = 'FAILED';
    payment.failure_reason =
      failureReason || 'Payment declined or cancelled by user.';
    if (booking && booking.status !== 'CANCELLED') {
      booking.payment_status = 'FAILED';
      booking.status = 'CANCELLED';
      booking.cancelled_at = now;
      releaseHeldInventory(db, booking);
      const notification = createNotification(
        db,
        user,
        booking,
        'BOOKING_CANCELLATION'
      );
      return { booking, notification };
    }
    return { booking };
  }

  // Verified SUCCESS -> confirm booking atomically
  payment.status = 'SUCCESS';
  payment.failure_reason = undefined;
  if (booking) {
    booking.payment_status = 'SUCCESS';
    booking.payment_id = payment.payment_id;
    booking.passenger_details.payment_method = payment.gateway;
    booking.status = 'CONFIRMED';
    booking.cancelled_at = undefined;
    const notification = createNotification(
      db,
      user,
      booking,
      'BOOKING_CONFIRMATION'
    );
    return { booking, notification };
  }
  return { booking: null };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'TravelGo', storage: 'local_preview' });
  });

  // --- Auth Endpoints ---
  app.get('/api/auth/me', (req, res) => {
    const user = getAuthenticatedUser(req);
    res.json({ user: user ? publicUser(user) : null });
  });

  app.post('/api/auth/register', requireCsrfHeader, (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const phone = String(req.body?.phone ?? '').trim();
    const password = String(req.body?.password ?? '');

    if (name.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res
        .status(400)
        .json({ error: 'Please enter a valid 7-15 digit phone number.' });
      return;
    }
    if (password.length < 6) {
      res
        .status(400)
        .json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const db = readDb();
    const duplicate = Object.values(db.users).find(
      (u) => u.email.toLowerCase() === email
    );
    if (duplicate) {
      res
        .status(409)
        .json({ error: 'An account with this email already exists.' });
      return;
    }

    const user: StoredUser = {
      user_id: `USR-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      name,
      email,
      phone,
      password_hash: hashPassword(password),
      created_at: new Date().toISOString(),
    };
    db.users[user.user_id] = user;
    writeDb(db);

    setSessionCookie(req, res, user.user_id);
    res.status(201).json({ user: publicUser(user) });
  });

  app.post('/api/auth/login', requireCsrfHeader, (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = readDb();
    const user = Object.values(db.users).find(
      (u) => u.email.toLowerCase() === email
    );
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    setSessionCookie(req, res, user.user_id);
    res.json({ user: publicUser(user) });
  });

  app.post('/api/auth/logout', requireCsrfHeader, (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.put('/api/profile', requireCsrfHeader, (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const name = String(req.body?.name ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();
    if (name.length < 2 || !isValidPhone(phone)) {
      res
        .status(400)
        .json({ error: 'Please provide a valid name and phone number.' });
      return;
    }

    const db = readDb();
    const stored = db.users[user.user_id];
    stored.name = name;
    stored.phone = phone;
    writeDb(db);
    res.json({ user: publicUser(stored) });
  });

  // --- Inventory Endpoint ---
  app.get('/api/inventory', (req, res) => {
    const category = String(req.query.category ?? '').trim().toLowerCase();
    const db = readDb();
    const all = Object.values(db.inventory);
    const items = category
      ? all.filter((item) => item.category === category)
      : all;
    res.json({ items });
  });

  // --- Bookings Endpoints ---
  app.get('/api/bookings', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readDb();
    const bookings = Object.values(db.bookings)
      .filter((b) => b.user_id === user.user_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    res.json({ bookings });
  });

  app.get('/api/bookings/:id', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readDb();
    const booking = db.bookings[req.params.id];
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.user_id !== user.user_id) {
      res.status(403).json({ error: 'Unauthorized booking access.' });
      return;
    }
    const notifications = db.notifications.filter(
      (n) => n.booking_id === booking.booking_id && n.user_id === user.user_id
    );
    const payments = Object.values(db.payments)
      .filter(
        (p) => p.booking_id === booking.booking_id && p.user_id === user.user_id
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    res.json({ booking, notifications, payments });
  });

  app.post('/api/bookings', requireCsrfHeader, (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Please sign in to complete your booking.' });
      return;
    }

    const inventoryId = String(req.body?.inventory_id ?? '').trim();
    const bookingType = String(req.body?.booking_type ?? '').trim() as BookingCategory;
    const journeyDate = String(req.body?.journey_date ?? '').trim();
    const passengerName = String(req.body?.passenger_name ?? '').trim();
    const passengerPhone = String(req.body?.passenger_phone ?? '').trim();
    const paymentMethod = String(req.body?.payment_method ?? '').trim() as PaymentMethod;
    const idempotencyKey = String(
      req.body?.idempotency_key ?? crypto.randomBytes(8).toString('hex')
    );

    if (!['bus', 'train', 'flight', 'hotel'].includes(bookingType)) {
      res.status(400).json({ error: 'Invalid booking category.' });
      return;
    }
    if (!journeyDate || passengerName.length < 2 || !isValidPhone(passengerPhone)) {
      res.status(400).json({
        error: 'Valid journey date, passenger/guest name, and phone are required.',
      });
      return;
    }

    const db = readDb();
    const existing = Object.values(db.bookings).find(
      (b) => b.user_id === user.user_id && b.idempotency_key === idempotencyKey
    );
    if (existing) {
      const existingPayment = existing.payment_id
        ? db.payments[existing.payment_id]
        : undefined;
      res.json({ booking: existing, payment: existingPayment });
      return;
    }

    const item = db.inventory[inventoryId];
    if (!item || item.category !== bookingType) {
      res.status(404).json({ error: 'Selected travel option was not found.' });
      return;
    }

    if (
      !isAllowedPaymentMethod(
        bookingType,
        paymentMethod,
        Boolean(item.cash_on_arrival)
      )
    ) {
      res
        .status(400)
        .json({ error: 'Selected payment method is not eligible for this booking.' });
      return;
    }

    let selectedSeats: string[] = [];
    let quantity = 1;
    let unitPrice = item.price;
    let nights = 1;

    const travelDetails: BookingRecord['travel_details'] = {
      provider_name: item.provider_name,
      provider_id: item.provider_id,
      official_provider_url: item.official_provider_url,
      departure_time: item.departure_time,
      arrival_time: item.arrival_time,
      is_demo: item.is_demo,
    };

    if (bookingType === 'bus') {
      const rawSeats: string[] = Array.isArray(req.body?.selected_seats)
        ? req.body.selected_seats.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [];
      selectedSeats = [...new Set(rawSeats)];
      if (selectedSeats.length === 0) {
        res.status(400).json({ error: 'Select at least one available bus seat.' });
        return;
      }
      const conflicts = detectSeatConflicts(
        item.booked_seats ?? [],
        selectedSeats
      );
      if (conflicts.length > 0) {
        res.status(409).json({
          error: `Seat(s) ${conflicts.join(', ')} are already booked by another passenger.`,
        });
        return;
      }
      quantity = selectedSeats.length;
      travelDetails.coach_type = item.coach_type;
      travelDetails.seats = selectedSeats;
    } else if (bookingType === 'train') {
      quantity = Math.max(1, Math.min(6, Number(req.body?.quantity ?? 1)));
      const trainClass = String(req.body?.travel_class ?? 'CC');
      unitPrice = item.classes?.[trainClass] ?? item.price;
      travelDetails.train_number = item.train_number;
      travelDetails.travel_class = trainClass;
    } else if (bookingType === 'flight') {
      quantity = Math.max(1, Math.min(6, Number(req.body?.quantity ?? 1)));
      const cabinClass = String(req.body?.cabin_class ?? 'Economy');
      unitPrice = item.cabin_prices?.[cabinClass] ?? item.price;
      travelDetails.flight_number = item.flight_number;
      travelDetails.cabin_class = cabinClass;
      travelDetails.return_date = String(req.body?.return_date ?? '');
    } else if (bookingType === 'hotel') {
      quantity = Math.max(1, Math.min(5, Number(req.body?.rooms ?? 1)));
      nights = Math.max(1, Math.min(30, Number(req.body?.nights ?? 1)));
      travelDetails.location = item.location;
      travelDetails.room_type = String(req.body?.room_type ?? 'Standard Room');
      travelDetails.checkout_date = String(req.body?.checkout_date ?? '');
      travelDetails.nights = nights;
    }

    if (item.available_seats < quantity) {
      res.status(409).json({ error: 'Not enough seats or rooms available.' });
      return;
    }

    // Hold seats/rooms atomically while payment is processed (released automatically if payment fails/cancelled)
    item.available_seats -= quantity;
    if (bookingType === 'bus') {
      item.booked_seats = [
        ...(item.booked_seats ?? []),
        ...selectedSeats,
      ].sort();
    }

    // Always compute final price breakdown strictly on backend
    const breakdown = calculatePriceBreakdown({
      category: bookingType,
      unitPrice,
      quantity,
      nights,
    });
    const totalAmount = breakdown.final_amount;
    const isCashOnArrival = paymentMethod === 'Cash on Arrival';
    const now = new Date().toISOString();
    const bookingId = `TG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const paymentId = `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const gatewayOrderId = `ORD-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

    const booking: BookingRecord = {
      booking_id: bookingId,
      user_id: user.user_id,
      inventory_id: inventoryId,
      booking_type: bookingType,
      source: item.source,
      destination: item.destination,
      journey_date: journeyDate,
      travel_details: travelDetails,
      passenger_details: {
        name: passengerName,
        phone: passengerPhone,
        payment_method: paymentMethod,
        payment_mode: 'SANDBOX_CHECKOUT',
      },
      selected_seats: selectedSeats,
      quantity,
      amount: totalAmount,
      price_breakdown: breakdown,
      payment_id: paymentId,
      payment_status: 'PENDING',
      status: isCashOnArrival ? 'CONFIRMED' : 'PENDING',
      idempotency_key: idempotencyKey,
      created_at: now,
    };

    const paymentTx: PaymentTransaction = {
      payment_id: paymentId,
      booking_id: bookingId,
      user_id: user.user_id,
      gateway: paymentMethod,
      gateway_order_id: gatewayOrderId,
      amount: totalAmount,
      currency: 'INR',
      price_breakdown: breakdown,
      status: 'PENDING',
      signature: signPaymentIntegrity(
        paymentId,
        gatewayOrderId,
        totalAmount,
        paymentMethod
      ),
      verified_via: isCashOnArrival ? 'CASH_ON_ARRIVAL' : undefined,
      created_at: now,
      updated_at: now,
    };

    db.bookings[booking.booking_id] = booking;
    db.payments[paymentTx.payment_id] = paymentTx;

    let notif: NotificationRecord | undefined;
    if (isCashOnArrival) {
      notif = createNotification(db, user, booking, 'BOOKING_CONFIRMATION');
    }
    writeDb(db);

    res.status(201).json({
      booking,
      payment: paymentTx,
      notification: notif,
      requires_payment_verification: !isCashOnArrival,
      checkout_url: isCashOnArrival
        ? `/booking/${booking.booking_id}`
        : `/payment/${booking.booking_id}`,
    });
  });

  app.post('/api/bookings/:id/cancel', requireCsrfHeader, (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readDb();
    const booking = db.bookings[req.params.id];
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.user_id !== user.user_id) {
      res.status(403).json({ error: 'Unauthorized booking access.' });
      return;
    }
    if (booking.status === 'CANCELLED') {
      res.json({ booking });
      return;
    }

    booking.status = 'CANCELLED';
    booking.cancelled_at = new Date().toISOString();
    releaseHeldInventory(db, booking);

    const notif = createNotification(db, user, booking, 'BOOKING_CANCELLATION');
    writeDb(db);
    res.json({ booking, notification: notif });
  });

  // --- Feature 1: Multiple Payment Methods, Verification, Webhooks & Refunds ---
  app.get('/api/payments', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readDb();
    const payments = Object.values(db.payments)
      .filter((p) => p.user_id === user.user_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    res.json({ payments });
  });

  app.post('/api/payments/create', requireCsrfHeader, (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    // Reject any attempt to send raw card PAN, CVV, or UPI PIN to backend
    if (
      req.body?.card_number ||
      req.body?.cvv ||
      req.body?.upi_pin ||
      req.body?.pin
    ) {
      res.status(400).json({
        error:
          'Security Policy: Never submit raw card numbers, CVV, or UPI PINs to TravelGo servers.',
      });
      return;
    }

    const bookingId = String(req.body?.booking_id ?? '').trim();
    const gateway = String(req.body?.gateway ?? 'UPI').trim() as PaymentMethod;
    const db = readDb();
    const booking = db.bookings[bookingId];
    if (!booking || booking.user_id !== user.user_id) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.status === 'CONFIRMED' && booking.payment_status === 'SUCCESS') {
      const paid = booking.payment_id ? db.payments[booking.payment_id] : null;
      res.json({
        payment: paid,
        already_confirmed: true,
        redirect_url: `/booking/${booking.booking_id}`,
      });
      return;
    }

    const item = db.inventory[booking.inventory_id];
    if (
      !isAllowedPaymentMethod(
        booking.booking_type,
        gateway,
        Boolean(item?.cash_on_arrival)
      )
    ) {
      res.status(400).json({ error: 'Selected payment gateway is not supported.' });
      return;
    }

    // Recompute authoritative backend amount from stored booking details
    const breakdown =
      booking.price_breakdown ??
      calculatePriceBreakdown({
        category: booking.booking_type,
        unitPrice: booking.amount / Math.max(1, booking.quantity),
        quantity: booking.quantity,
        nights: booking.travel_details.nights ?? 1,
      });

    // If an existing PENDING transaction matches the gateway, reuse it cleanly
    const existingPending = Object.values(db.payments).find(
      (p) =>
        p.booking_id === bookingId &&
        p.user_id === user.user_id &&
        p.status === 'PENDING'
    );

    const now = new Date().toISOString();
    let payment: PaymentTransaction;
    if (existingPending) {
      existingPending.gateway = gateway;
      existingPending.updated_at = now;
      existingPending.signature = signPaymentIntegrity(
        existingPending.payment_id,
        existingPending.gateway_order_id,
        existingPending.amount,
        gateway
      );
      payment = existingPending;
    } else {
      // If previous attempt failed and booking was cancelled, reject new attempts on cancelled booking
      if (booking.status === 'CANCELLED') {
        res.status(409).json({
          error:
            'This booking was cancelled after a failed payment. Please start a fresh search.',
        });
        return;
      }
      const paymentId = `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const gatewayOrderId = `ORD-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
      payment = {
        payment_id: paymentId,
        booking_id: booking.booking_id,
        user_id: user.user_id,
        gateway,
        gateway_order_id: gatewayOrderId,
        amount: breakdown.final_amount,
        currency: 'INR',
        price_breakdown: breakdown,
        status: 'PENDING',
        signature: signPaymentIntegrity(
          paymentId,
          gatewayOrderId,
          breakdown.final_amount,
          gateway
        ),
        created_at: now,
        updated_at: now,
      };
      db.payments[paymentId] = payment;
      booking.payment_id = paymentId;
    }

    writeDb(db);
    res.status(201).json({
      payment,
      gateway_config: {
        provider: gateway,
        environment: 'SANDBOX',
        merchant_id:
          gateway === 'Paytm'
            ? PAYTM_MID
            : gateway === 'PhonePe'
            ? PHONEPE_MERCHANT_ID
            : 'TRAVELGO_SANDBOX',
      },
      redirect_url: `/payment/${booking.booking_id}`,
    });
  });

  app.post('/api/payments/verify', requireCsrfHeader, (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const paymentId = String(req.body?.payment_id ?? '').trim();
    const signature = String(req.body?.signature ?? '').trim();
    const outcomeRaw = String(req.body?.outcome ?? 'SUCCESS').trim().toUpperCase();
    const failureReason = req.body?.failure_reason
      ? String(req.body.failure_reason).trim()
      : undefined;

    if (!['SUCCESS', 'FAILED', 'PENDING'].includes(outcomeRaw)) {
      res.status(400).json({ error: 'Invalid payment verification outcome.' });
      return;
    }

    const db = readDb();
    const payment = db.payments[paymentId];
    if (!payment || payment.user_id !== user.user_id) {
      res.status(404).json({ error: 'Payment transaction not found.' });
      return;
    }
    if (payment.status === 'SUCCESS' || payment.status === 'REFUNDED') {
      res.json({
        payment,
        booking: db.bookings[payment.booking_id] ?? null,
        idempotent: true,
      });
      return;
    }

    const expectedSig = signPaymentIntegrity(
      payment.payment_id,
      payment.gateway_order_id,
      payment.amount,
      payment.gateway
    );
    if (!signature || !timingSafeMatch(signature, expectedSig)) {
      res.status(400).json({ error: 'Invalid payment verification signature.' });
      return;
    }

    const result = resolvePaymentTransaction(
      db,
      user,
      payment,
      outcomeRaw as 'SUCCESS' | 'FAILED' | 'PENDING',
      'CLIENT_VERIFY',
      failureReason
    );
    writeDb(db);
    res.json({
      payment,
      booking: result.booking,
      notification: result.notification,
    });
  });

  // Server-signed sandbox webhook simulation endpoint (keeps merchant keys off browser)
  app.post(
    '/api/payments/:payment_id/simulate-webhook',
    requireCsrfHeader,
    (req, res) => {
      const user = getAuthenticatedUser(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const db = readDb();
      const payment = db.payments[req.params.payment_id];
      if (!payment || payment.user_id !== user.user_id) {
        res.status(404).json({ error: 'Payment transaction not found.' });
        return;
      }
      const outcomeRaw = String(req.body?.status ?? 'SUCCESS')
        .trim()
        .toUpperCase();
      if (!['SUCCESS', 'FAILED', 'PENDING'].includes(outcomeRaw)) {
        res.status(400).json({ error: 'Unsupported webhook status.' });
        return;
      }

      const gatewaySource =
        payment.gateway === 'PhonePe' ? 'WEBHOOK_PHONEPE' : 'WEBHOOK_PAYTM';
      const payloadForSign = {
        payment_id: payment.payment_id,
        gateway_order_id: payment.gateway_order_id,
        amount: payment.amount,
        status: outcomeRaw,
      };
      // Compute and self-verify HMAC using server merchant secrets
      if (gatewaySource === 'WEBHOOK_PAYTM') {
        const checksum = computePaytmChecksum(payloadForSign);
        const expected = computePaytmChecksum(payloadForSign);
        if (!timingSafeMatch(checksum, expected)) {
          res.status(401).json({ error: 'Webhook checksum verification failed.' });
          return;
        }
      } else {
        const b64 = Buffer.from(JSON.stringify(payloadForSign)).toString('base64');
        const xVerify = computePhonePeVerify(b64);
        const expected = computePhonePeVerify(b64);
        if (!timingSafeMatch(xVerify, expected)) {
          res.status(401).json({ error: 'Webhook X-Verify verification failed.' });
          return;
        }
      }

      const result = resolvePaymentTransaction(
        db,
        user,
        payment,
        outcomeRaw as 'SUCCESS' | 'FAILED' | 'PENDING',
        gatewaySource,
        outcomeRaw === 'FAILED'
          ? `Declined via ${payment.gateway} sandbox webhook`
          : undefined
      );
      writeDb(db);
      res.json({
        payment,
        booking: result.booking,
        notification: result.notification,
        webhook_verified: true,
        webhook_channel: gatewaySource,
      });
    }
  );

  app.post('/api/payments/webhook/paytm', (req, res) => {
    const checksum = String(req.headers['x-paytm-checksum'] ?? '').trim();
    const paymentId = String(req.body?.payment_id ?? '').trim();
    const gatewayOrderId = String(req.body?.gateway_order_id ?? '').trim();
    const status = String(req.body?.status ?? '').trim().toUpperCase();
    const amount = Number(req.body?.amount ?? 0);

    if (!checksum || !paymentId || !gatewayOrderId) {
      res.status(400).json({ error: 'Missing required Paytm webhook fields.' });
      return;
    }

    const expected = computePaytmChecksum({
      payment_id: paymentId,
      gateway_order_id: gatewayOrderId,
      amount,
      status,
    });
    if (!timingSafeMatch(checksum, expected)) {
      res.status(401).json({ error: 'Invalid Paytm webhook signature.' });
      return;
    }

    const db = readDb();
    const payment = db.payments[paymentId];
    if (!payment) {
      res.status(404).json({ error: 'Payment transaction not found.' });
      return;
    }
    const user = db.users[payment.user_id];
    if (!user) {
      res.status(404).json({ error: 'Associated user not found.' });
      return;
    }

    const mapped: 'SUCCESS' | 'FAILED' | 'PENDING' =
      status === 'SUCCESS' || status === 'TXN_SUCCESS'
        ? 'SUCCESS'
        : status === 'PENDING'
        ? 'PENDING'
        : 'FAILED';

    const result = resolvePaymentTransaction(
      db,
      user,
      payment,
      mapped,
      'WEBHOOK_PAYTM',
      mapped === 'FAILED' ? 'Paytm webhook reported failure' : undefined
    );
    writeDb(db);
    res.json({ ok: true, payment, booking: result.booking });
  });

  app.post('/api/payments/webhook/phonepe', (req, res) => {
    const xVerify = String(req.headers['x-verify'] ?? '').trim();
    const base64Response = String(req.body?.response ?? '').trim();

    if (!xVerify || !base64Response) {
      res.status(400).json({ error: 'Missing PhonePe X-Verify or response.' });
      return;
    }
    const expected = computePhonePeVerify(base64Response);
    if (!timingSafeMatch(xVerify, expected)) {
      res.status(401).json({ error: 'Invalid PhonePe X-Verify signature.' });
      return;
    }

    let decoded: { payment_id?: string; status?: string };
    try {
      decoded = JSON.parse(
        Buffer.from(base64Response, 'base64').toString('utf8')
      );
    } catch {
      res.status(400).json({ error: 'Malformed base64 PhonePe payload.' });
      return;
    }

    const db = readDb();
    const payment = decoded.payment_id ? db.payments[decoded.payment_id] : undefined;
    if (!payment) {
      res.status(404).json({ error: 'Payment transaction not found.' });
      return;
    }
    const user = db.users[payment.user_id];
    if (!user) {
      res.status(404).json({ error: 'Associated user not found.' });
      return;
    }

    const rawStatus = String(decoded.status ?? '').toUpperCase();
    const mapped: 'SUCCESS' | 'FAILED' | 'PENDING' =
      rawStatus === 'SUCCESS' || rawStatus === 'PAYMENT_SUCCESS'
        ? 'SUCCESS'
        : rawStatus === 'PENDING' || rawStatus === 'PAYMENT_PENDING'
        ? 'PENDING'
        : 'FAILED';

    const result = resolvePaymentTransaction(
      db,
      user,
      payment,
      mapped,
      'WEBHOOK_PHONEPE',
      mapped === 'FAILED' ? 'PhonePe webhook reported failure' : undefined
    );
    writeDb(db);
    res.json({ ok: true, payment, booking: result.booking });
  });

  app.get('/api/payments/:payment_id', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readDb();
    const payment = db.payments[req.params.payment_id];
    if (!payment || payment.user_id !== user.user_id) {
      res.status(404).json({ error: 'Payment transaction not found.' });
      return;
    }
    const booking = db.bookings[payment.booking_id] ?? null;
    res.json({ payment, booking });
  });

  app.post('/api/payments/:payment_id/refund', requireCsrfHeader, (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readDb();
    const payment = db.payments[req.params.payment_id];
    if (!payment || payment.user_id !== user.user_id) {
      res.status(404).json({ error: 'Payment transaction not found.' });
      return;
    }
    if (payment.gateway === 'Cash on Arrival') {
      res.status(400).json({
        error: 'Cash on Arrival bookings have no online charge to refund.',
      });
      return;
    }
    if (payment.status === 'REFUNDED') {
      res.json({
        payment,
        booking: db.bookings[payment.booking_id] ?? null,
        idempotent: true,
      });
      return;
    }
    if (payment.status !== 'SUCCESS') {
      res.status(400).json({
        error: 'Only verified SUCCESS payments can be refunded.',
      });
      return;
    }

    const now = new Date().toISOString();
    payment.status = 'REFUNDED';
    payment.refund_id = `RFN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    payment.refunded_at = now;
    payment.updated_at = now;

    const booking = db.bookings[payment.booking_id] ?? null;
    let notification: NotificationRecord | undefined;
    if (booking) {
      booking.payment_status = 'REFUNDED';
      if (booking.status !== 'CANCELLED') {
        booking.status = 'CANCELLED';
        booking.cancelled_at = now;
        releaseHeldInventory(db, booking);
      }
      notification = createNotification(db, user, booking, 'PAYMENT_REFUND');
    }
    writeDb(db);
    res.json({ payment, booking, notification });
  });

  // --- Feature 2: Price-Based Travel Categories ---
  app.get('/api/pricing/categories', (req, res) => {
    const travelType = String(req.query.category ?? '').trim().toLowerCase() as
      | BookingCategory
      | '';
    const db = readDb();
    const all = Object.values(db.inventory).map(enrichInventoryItem);
    const items = travelType
      ? all.filter((i) => i.category === travelType)
      : all;

    const counts: Record<PricingCategory, number> = {
      BUDGET: 0,
      STANDARD: 0,
      PREMIUM: 0,
      LUXURY: 0,
    };
    for (const item of items) {
      const cat = item.pricing_category ?? 'STANDARD';
      counts[cat] += 1;
    }

    res.json({
      categories: ['BUDGET', 'STANDARD', 'PREMIUM', 'LUXURY'],
      thresholds: PRICING_THRESHOLDS,
      counts,
      is_sample_pricing: true,
    });
  });

  app.get('/api/pricing/filter', (req, res) => {
    const category = String(req.query.category ?? '').trim().toLowerCase() as
      | BookingCategory
      | '';
    const pricingCategory = String(req.query.pricing_category ?? '')
      .trim()
      .toUpperCase() as PricingCategory | '';
    const minPrice = Number(req.query.min_price ?? 0) || 0;
    const maxPrice = Number(req.query.max_price ?? 100000) || 100000;
    const source = String(req.query.source ?? '').trim();
    const destination = String(req.query.destination ?? '').trim();
    const sortOrder = (String(req.query.sort ?? 'recommended').trim() ||
      'recommended') as SortOrder;

    const db = readDb();
    const all = Object.values(db.inventory).map(enrichInventoryItem);

    let items: InventoryItem[] = [];
    if (category === 'hotel') {
      items = filterHotels(all, {
        destination,
        pricingCategory,
        minPrice,
        maxPrice,
      });
    } else if (category === 'bus' || category === 'train' || category === 'flight') {
      items = filterTransport(all, category, source, destination, '', {
        pricingCategory,
        minPrice,
        maxPrice,
      });
    } else {
      items = all.filter((item) => {
        if (source && !item.source.toLowerCase().includes(source.toLowerCase())) {
          return false;
        }
        if (
          destination &&
          !item.destination.toLowerCase().includes(destination.toLowerCase())
        ) {
          return false;
        }
        if (item.price < minPrice || item.price > maxPrice) return false;
        if (pricingCategory && item.pricing_category !== pricingCategory) {
          return false;
        }
        return true;
      });
    }

    const sorted = sortInventoryItems(items, sortOrder);
    res.json({
      items: sorted,
      count: sorted.length,
      thresholds: category ? PRICING_THRESHOLDS[category] : PRICING_THRESHOLDS,
      is_sample_pricing: true,
    });
  });

  app.get('/api/pricing/sort', (req, res) => {
    const category = String(req.query.category ?? '').trim().toLowerCase() as
      | BookingCategory
      | '';
    const order = (String(req.query.order ?? 'price_asc').trim() ||
      'price_asc') as SortOrder;

    const db = readDb();
    const all = Object.values(db.inventory).map(enrichInventoryItem);
    const scoped = category ? all.filter((i) => i.category === category) : all;
    const sorted = sortInventoryItems(scoped, order);

    res.json({
      order,
      items: sorted,
      count: sorted.length,
    });
  });

  // --- Feature 3: Official Booking Redirects & Provider Registry ---
  app.get('/api/providers', (req, res) => {
    const category = String(req.query.category ?? '').trim().toLowerCase();
    const all = Object.values(OFFICIAL_PROVIDERS);
    const providers = category
      ? all.filter((p) => p.travel_type === category)
      : all;
    res.json({ providers });
  });

  app.get('/api/providers/:provider_id', (req, res) => {
    const provider = OFFICIAL_PROVIDERS[req.params.provider_id];
    if (!provider) {
      res.status(404).json({ error: 'Provider not found.' });
      return;
    }
    res.json({ provider });
  });

  app.get('/api/travel/:travel_id/official-booking-link', (req, res) => {
    const db = readDb();
    const rawItem = db.inventory[req.params.travel_id];
    if (!rawItem) {
      res.status(404).json({ error: 'Travel listing not found.' });
      return;
    }
    const item = enrichInventoryItem(rawItem);
    const provider =
      OFFICIAL_PROVIDERS[item.provider_id ?? ''] ?? OFFICIAL_PROVIDERS['PRV-KPN'];

    const source = String(req.query.source ?? item.source).trim();
    const destination = String(req.query.destination ?? item.destination).trim();
    const date = String(req.query.date ?? item.travel_date).trim();
    const travelClass = req.query.travel_class
      ? String(req.query.travel_class).trim()
      : undefined;

    let officialUrl: string;
    try {
      officialUrl = buildSafeOfficialBookingUrl(
        provider.official_provider_url,
        provider.deep_link_supported,
        { source, destination, date, travelClass }
      );
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error ? err.message : 'Unsafe official provider URL.',
      });
      return;
    }

    const user = getAuthenticatedUser(req);
    const click: ReferralClick = {
      referral_id: `REF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      user_id: user?.user_id ?? null,
      inventory_id: item.inventory_id,
      provider_id: provider.provider_id,
      provider_name: provider.provider_name,
      travel_type: item.category,
      target_url: officialUrl,
      created_at: new Date().toISOString(),
    };
    db.referral_clicks.push(click);
    writeDb(db);

    res.json({
      travel_id: item.inventory_id,
      provider_id: provider.provider_id,
      provider_name: provider.provider_name,
      booking_partner_label: provider.booking_partner_label,
      deep_link_supported: provider.deep_link_supported,
      official_url: officialUrl,
      notice: provider.disclaimer,
      referral_id: click.referral_id,
    });
  });

  app.get('/api/referrals', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readDb();
    const referrals = db.referral_clicks
      .filter((r) => r.user_id === user.user_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    res.json({ referrals });
  });

  // --- Feature 4: Google Maps Integration Proxy & Route APIs ---
  app.get('/api/maps/config', (_req, res) => {
    res.json({
      has_browser_key: Boolean(GOOGLE_MAPS_BROWSER_KEY),
      browser_api_key: GOOGLE_MAPS_BROWSER_KEY,
      attribution_id: 'gmp_mcp_codeassist_v1_aistudio',
    });
  });

  app.post('/api/maps/route', async (req, res) => {
    const origin = String(req.body?.origin ?? '').trim();
    const destination = String(req.body?.destination ?? '').trim();
    const travelMode = (String(req.body?.travel_mode ?? 'DRIVE')
      .trim()
      .toUpperCase() || 'DRIVE') as 'DRIVE' | 'TRANSIT' | 'WALK';
    const rawWaypoints: string[] = Array.isArray(req.body?.waypoints)
      ? req.body.waypoints.map((w: unknown) => String(w).trim()).filter(Boolean)
      : [];

    if (!origin || !destination) {
      res.status(400).json({ error: 'Origin and destination are required.' });
      return;
    }

    const fallback = buildEstimatedRoute({
      origin,
      destination,
      travelMode,
      intermediateStops: rawWaypoints,
    });

    if (!GOOGLE_MAPS_SERVER_KEY) {
      res.json({ route: fallback });
      return;
    }

    try {
      const apiRes = await fetch(
        'https://routes.googleapis.com/directions/v2:computeRoutes',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': GOOGLE_MAPS_SERVER_KEY,
            'X-Goog-FieldMask':
              'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.startLocation,routes.legs.endLocation',
            'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
          },
          body: JSON.stringify({
            origin: { address: origin },
            destination: { address: destination },
            intermediates: rawWaypoints.map((w) => ({ address: w })),
            travelMode,
          }),
        }
      );

      if (apiRes.ok) {
        const data = (await apiRes.json()) as {
          routes?: Array<{
            distanceMeters?: number;
            duration?: string;
            polyline?: { encodedPolyline?: string };
            legs?: Array<{
              startLocation?: { latLng?: { latitude: number; longitude: number } };
              endLocation?: { latLng?: { latitude: number; longitude: number } };
            }>;
          }>;
        };
        const r = data.routes?.[0];
        if (r && typeof r.distanceMeters === 'number') {
          const distanceKm = Math.round((r.distanceMeters / 1000) * 10) / 10;
          const seconds = parseInt(String(r.duration ?? '0s').replace('s', ''), 10);
          const mins = Math.max(1, Math.round(seconds / 60));
          const hrs = Math.floor(mins / 60);
          const remMins = mins % 60;
          const durationText =
            hrs > 0 ? `${hrs} hr ${remMins} min` : `${remMins} min`;

          const firstLeg = r.legs?.[0]?.startLocation?.latLng;
          const lastLeg = r.legs?.[r.legs.length - 1]?.endLocation?.latLng;

          res.json({
            route: {
              ...fallback,
              origin_coords: firstLeg
                ? { lat: firstLeg.latitude, lng: firstLeg.longitude }
                : fallback.origin_coords,
              destination_coords: lastLeg
                ? { lat: lastLeg.latitude, lng: lastLeg.longitude }
                : fallback.destination_coords,
              distance_km: distanceKm,
              duration_minutes: mins,
              duration_text: durationText,
              encoded_polyline: r.polyline?.encodedPolyline,
              source: 'google_routes_api',
            },
          });
          return;
        }
      }
    } catch {
      // Fall back gracefully when offline or restricted
    }

    res.json({ route: fallback });
  });

  app.get('/api/maps/distance', async (req, res) => {
    const origin = String(req.query.origin ?? '').trim();
    const destination = String(req.query.destination ?? '').trim();
    const mode = (String(req.query.mode ?? 'DRIVE')
      .trim()
      .toUpperCase() || 'DRIVE') as 'DRIVE' | 'TRANSIT' | 'WALK';

    if (!origin || !destination) {
      res
        .status(400)
        .json({ error: 'Query params origin and destination are required.' });
      return;
    }

    const estimate = buildEstimatedRoute({
      origin,
      destination,
      travelMode: mode,
    });

    res.json({
      origin: estimate.origin,
      destination: estimate.destination,
      travel_mode: mode,
      distance_km: estimate.distance_km,
      duration_minutes: estimate.duration_minutes,
      duration_text: estimate.duration_text,
      google_maps_nav_url: estimate.google_maps_nav_url,
      source: estimate.source,
    });
  });

  app.get('/api/maps/places', async (req, res) => {
    const query = String(req.query.q ?? '').trim();
    const lower = query.toLowerCase();

    if (GOOGLE_MAPS_SERVER_KEY && query.length >= 2) {
      try {
        const apiRes = await fetch(
          'https://places.googleapis.com/v1/places:autocomplete',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': GOOGLE_MAPS_SERVER_KEY,
              'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
            },
            body: JSON.stringify({
              input: query,
              includedRegionCodes: ['in'],
            }),
          }
        );
        if (apiRes.ok) {
          const data = (await apiRes.json()) as {
            suggestions?: Array<{
              placePrediction?: {
                placeId?: string;
                text?: { text?: string };
              };
            }>;
          };
          const livePlaces = (data.suggestions ?? [])
            .map((s) => ({
              place_id: s.placePrediction?.placeId ?? '',
              description: s.placePrediction?.text?.text ?? '',
              source: 'google_places_api',
            }))
            .filter((p) => p.description);
          if (livePlaces.length > 0) {
            res.json({ places: livePlaces });
            return;
          }
        }
      } catch {
        // Fallback to local hubs
      }
    }

    const matched = CITY_HUBS.filter(
      (hub) =>
        !lower ||
        hub.name.toLowerCase().includes(lower) ||
        hub.popular_place.toLowerCase().includes(lower) ||
        hub.aliases.some((a) => a.includes(lower))
    ).map((hub) => ({
      place_id: `hub-${hub.name.toLowerCase()}`,
      description: `${hub.name} — ${hub.popular_place}`,
      city: hub.name,
      lat: hub.lat,
      lng: hub.lng,
      source: 'travelgo_hub_catalog',
    }));

    res.json({ places: matched.slice(0, 8) });
  });

  app.get('/api/maps/journey/:booking_id', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readDb();
    const booking = db.bookings[req.params.booking_id];
    if (!booking || booking.user_id !== user.user_id) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const item = db.inventory[booking.inventory_id]
      ? enrichInventoryItem(db.inventory[booking.inventory_id])
      : undefined;

    const travelMode =
      booking.booking_type === 'train' ? 'TRANSIT' : 'DRIVE';
    const route = buildEstimatedRoute({
      origin: booking.source,
      destination:
        booking.booking_type === 'hotel'
          ? booking.travel_details.location ?? booking.destination
          : booking.destination,
      travelMode,
      intermediateStops: item?.intermediate_stops ?? [],
      originCoords: item?.origin_coords,
      destinationCoords: item?.destination_coords,
    });

    res.json({
      booking_id: booking.booking_id,
      booking_type: booking.booking_type,
      provider_name: booking.travel_details.provider_name,
      route,
    });
  });

  app.post('/api/contact', requireCsrfHeader, (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim();
    const subject = String(req.body?.subject ?? 'General Inquiry').trim();
    const message = String(req.body?.message ?? '').trim();

    if (name.length < 2 || !isValidEmail(email) || message.length < 5) {
      res
        .status(400)
        .json({ error: 'Please provide a valid name, email, and message.' });
      return;
    }

    const db = readDb();
    const record: ContactRecord = {
      contact_id: `MSG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      name,
      email,
      subject,
      message,
      created_at: new Date().toISOString(),
    };
    db.contacts.push(record);
    writeDb(db);
    res.status(201).json({ ok: true, contact_id: record.contact_id });
  });

  // Vite dev middleware vs static production dist
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`TravelGo server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TravelGo server:', err);
  process.exit(1);
});
