import type {
  BookingCategory,
  Coordinates,
  InventoryItem,
  MapStop,
  ProviderInfo,
} from '../types';
import {
  buildGoogleMapsNavUrl,
  calculateHaversineKm,
  calculatePriceBreakdown,
  classifyPriceCategory,
} from './travelLogic';

export const OFFICIAL_PROVIDERS: Record<string, ProviderInfo> = {
  'PRV-KPN': {
    provider_id: 'PRV-KPN',
    provider_name: 'KPN Travels',
    travel_type: 'bus',
    official_provider_url: 'https://www.kpntravels.in/',
    deep_link_supported: true,
    booking_partner_label: 'KPN Travels Official Portal',
    disclaimer:
      'You are leaving TravelGo to visit KPN Travels. Final booking and ticketing happen on the external operator website.',
  },
  'PRV-VRL': {
    provider_id: 'PRV-VRL',
    provider_name: 'VRL Travels',
    travel_type: 'bus',
    official_provider_url: 'https://www.vrlbus.in/',
    deep_link_supported: true,
    booking_partner_label: 'VRL Bus Official Website',
    disclaimer:
      'You are leaving TravelGo to visit VRL Bus. TravelGo does not confirm external operator reservations.',
  },
  'PRV-NUEGO': {
    provider_id: 'PRV-NUEGO',
    provider_name: 'NueGo Electric Mobility',
    travel_type: 'bus',
    official_provider_url: 'https://www.nuego.in/',
    deep_link_supported: true,
    booking_partner_label: 'NueGo Official Website',
    disclaimer:
      'You are leaving TravelGo to visit NueGo. External fares and seat availability are governed by NueGo.',
  },
  'PRV-ZINGBUS': {
    provider_id: 'PRV-ZINGBUS',
    provider_name: 'Zingbus',
    travel_type: 'bus',
    official_provider_url: 'https://www.zingbus.com/',
    deep_link_supported: true,
    booking_partner_label: 'Zingbus Official Portal',
    disclaimer:
      'You are leaving TravelGo to visit Zingbus. Complete payment directly on Zingbus if booking externally.',
  },
  'PRV-ORANGE': {
    provider_id: 'PRV-ORANGE',
    provider_name: 'Orange Tours & Travels',
    travel_type: 'bus',
    official_provider_url: 'https://www.orangetravels.in/',
    deep_link_supported: false,
    booking_partner_label: 'Orange Travels Homepage',
    disclaimer:
      'You are leaving TravelGo to visit Orange Travels. Search your route again on the external homepage.',
  },
  'PRV-SRS': {
    provider_id: 'PRV-SRS',
    provider_name: 'SRS Travels',
    travel_type: 'bus',
    official_provider_url: 'https://www.srstravels.com/',
    deep_link_supported: false,
    booking_partner_label: 'SRS Travels Homepage',
    disclaimer:
      'You are leaving TravelGo to visit SRS Travels. TravelGo does not process external operator tickets.',
  },
  'PRV-IRCTC': {
    provider_id: 'PRV-IRCTC',
    provider_name: 'Indian Railways (IRCTC)',
    travel_type: 'train',
    official_provider_url: 'https://www.irctc.co.in/',
    deep_link_supported: false,
    booking_partner_label: 'Official IRCTC Rail Portal',
    disclaimer:
      'You are leaving TravelGo for the official IRCTC portal. TravelGo does not issue or confirm official Indian Railways PNR tickets.',
  },
  'PRV-INDIGO': {
    provider_id: 'PRV-INDIGO',
    provider_name: 'IndiGo Airlines',
    travel_type: 'flight',
    official_provider_url: 'https://www.goindigo.in/',
    deep_link_supported: true,
    booking_partner_label: 'IndiGo Official Website',
    disclaimer:
      'You are leaving TravelGo to book directly with IndiGo. External airline baggage and fare rules apply.',
  },
  'PRV-AIRINDIA': {
    provider_id: 'PRV-AIRINDIA',
    provider_name: 'Air India',
    travel_type: 'flight',
    official_provider_url: 'https://www.airindia.com/',
    deep_link_supported: true,
    booking_partner_label: 'Air India Official Website',
    disclaimer:
      'You are leaving TravelGo to visit Air India. Reservations completed externally are managed by Air India.',
  },
  'PRV-AKASA': {
    provider_id: 'PRV-AKASA',
    provider_name: 'Akasa Air',
    travel_type: 'flight',
    official_provider_url: 'https://www.akasaair.com/',
    deep_link_supported: true,
    booking_partner_label: 'Akasa Air Official Website',
    disclaimer:
      'You are leaving TravelGo to visit Akasa Air. Complete external check-in and ticketing on akasaair.com.',
  },
  'PRV-SPICEJET': {
    provider_id: 'PRV-SPICEJET',
    provider_name: 'SpiceJet',
    travel_type: 'flight',
    official_provider_url: 'https://www.spicejet.com/',
    deep_link_supported: true,
    booking_partner_label: 'SpiceJet Official Website',
    disclaimer:
      'You are leaving TravelGo to visit SpiceJet. External bookings are fulfilled solely by SpiceJet.',
  },
  'PRV-STARAIR': {
    provider_id: 'PRV-STARAIR',
    provider_name: 'Star Air',
    travel_type: 'flight',
    official_provider_url: 'https://www.starair.in/',
    deep_link_supported: false,
    booking_partner_label: 'Star Air Official Website',
    disclaimer:
      'You are leaving TravelGo to visit Star Air. Select your flight sectors on starair.in.',
  },
  'PRV-BLOOM': {
    provider_id: 'PRV-BLOOM',
    provider_name: 'Bloom Hotels',
    travel_type: 'hotel',
    official_provider_url: 'https://www.staybloom.com/',
    deep_link_supported: true,
    booking_partner_label: 'Bloom Hotels Official Site',
    disclaimer:
      'You are leaving TravelGo to visit Bloom Hotels. Direct hotel policies govern external stays.',
  },
  'PRV-LEMONTREE': {
    provider_id: 'PRV-LEMONTREE',
    provider_name: 'Lemon Tree Hotels',
    travel_type: 'hotel',
    official_provider_url: 'https://www.lemontreehotels.com/',
    deep_link_supported: true,
    booking_partner_label: 'Lemon Tree Official Site',
    disclaimer:
      'You are leaving TravelGo to visit Lemon Tree Hotels. Complete direct stay booking externally.',
  },
  'PRV-TAJ': {
    provider_id: 'PRV-TAJ',
    provider_name: 'Taj Hotels',
    travel_type: 'hotel',
    official_provider_url: 'https://www.tajhotels.com/',
    deep_link_supported: true,
    booking_partner_label: 'Taj Hotels Official Site',
    disclaimer:
      'You are leaving TravelGo to visit Taj Hotels. TravelGo does not confirm external luxury reservations.',
  },
  'PRV-SUNSET': {
    provider_id: 'PRV-SUNSET',
    provider_name: 'Sunset Shores Coastal',
    travel_type: 'hotel',
    official_provider_url: 'https://www.incredibleindia.gov.in/',
    deep_link_supported: false,
    booking_partner_label: 'Coastal Tourism & Partner Info',
    disclaimer:
      'You are leaving TravelGo to view regional hospitality information. External sites operate independently.',
  },
  'PRV-TRIDENT': {
    provider_id: 'PRV-TRIDENT',
    provider_name: 'Trident Hotels',
    travel_type: 'hotel',
    official_provider_url: 'https://www.tridenthotels.com/',
    deep_link_supported: true,
    booking_partner_label: 'Trident Hotels Official Site',
    disclaimer:
      'You are leaving TravelGo to visit Trident Hotels. External bookings follow Trident terms.',
  },
};

export interface CityHub {
  name: string;
  lat: number;
  lng: number;
  aliases: string[];
  popular_place: string;
}

export const CITY_HUBS: CityHub[] = [
  {
    name: 'Bengaluru',
    lat: 12.9716,
    lng: 77.5946,
    aliases: ['bengaluru', 'bangalore', 'blr', 'ypr', 'sbc', 'indiranagar'],
    popular_place: 'Kempegowda Bus & Rail Hub, Bengaluru',
  },
  {
    name: 'Hyderabad',
    lat: 17.385,
    lng: 78.4867,
    aliases: ['hyderabad', 'hyd', 'kcg'],
    popular_place: 'Kacheguda & MGBS Terminal, Hyderabad',
  },
  {
    name: 'Delhi',
    lat: 28.6139,
    lng: 77.209,
    aliases: ['delhi', 'new delhi', 'ndls', 'del'],
    popular_place: 'New Delhi Central Terminal & IGI',
  },
  {
    name: 'Jaipur',
    lat: 26.9124,
    lng: 75.7873,
    aliases: ['jaipur', 'jp', 'jai', 'bani park', 'civil lines'],
    popular_place: 'Jaipur Junction & Sindhi Camp',
  },
  {
    name: 'Goa',
    lat: 15.4909,
    lng: 73.8278,
    aliases: ['goa', 'madgaon', 'mao', 'gox', 'candolim', 'calangute'],
    popular_place: 'Panaji & Candolim Coastal Belt, Goa',
  },
  {
    name: 'Mumbai',
    lat: 19.076,
    lng: 72.8777,
    aliases: ['mumbai', 'csmt', 'mmct', 'bom', 'marine drive'],
    popular_place: 'Mumbai CSMT & Marine Drive Hub',
  },
  {
    name: 'Pune',
    lat: 18.5204,
    lng: 73.8567,
    aliases: ['pune', 'pnq'],
    popular_place: 'Pune Junction & Shivajinagar',
  },
  {
    name: 'Mysuru',
    lat: 12.2958,
    lng: 76.6394,
    aliases: ['mysuru', 'mysore', 'mys'],
    popular_place: 'Mysuru City Suburban Terminal',
  },
  {
    name: 'Chennai',
    lat: 13.0827,
    lng: 80.2707,
    aliases: ['chennai', 'mas', 'maa'],
    popular_place: 'Chennai Central Station',
  },
  {
    name: 'Anantapur',
    lat: 14.6819,
    lng: 77.6006,
    aliases: ['anantapur'],
    popular_place: 'Anantapur Highway Stop',
  },
  {
    name: 'Kurnool',
    lat: 15.8281,
    lng: 78.0373,
    aliases: ['kurnool'],
    popular_place: 'Kurnool Junction',
  },
  {
    name: 'Gurugram',
    lat: 28.4595,
    lng: 77.0266,
    aliases: ['gurugram', 'gurgaon'],
    popular_place: 'Gurugram IFFCO Chowk',
  },
  {
    name: 'Lonavala',
    lat: 18.7557,
    lng: 73.4091,
    aliases: ['lonavala'],
    popular_place: 'Lonavala Expressway Ghat',
  },
  {
    name: 'Hubballi',
    lat: 15.3647,
    lng: 75.124,
    aliases: ['hubballi', 'hubli'],
    popular_place: 'Hubballi Transit Stop',
  },
  {
    name: 'Mandya',
    lat: 12.5218,
    lng: 76.8951,
    aliases: ['mandya'],
    popular_place: 'Mandya Express Bypass',
  },
  {
    name: 'Surat',
    lat: 21.1702,
    lng: 72.8311,
    aliases: ['surat'],
    popular_place: 'Surat Junction',
  },
  {
    name: 'Vadodara',
    lat: 22.3072,
    lng: 73.1812,
    aliases: ['vadodara'],
    popular_place: 'Vadodara Junction',
  },
  {
    name: 'Kota',
    lat: 25.2138,
    lng: 75.8648,
    aliases: ['kota'],
    popular_place: 'Kota Junction',
  },
  {
    name: 'Ratnagiri',
    lat: 16.9902,
    lng: 73.312,
    aliases: ['ratnagiri'],
    popular_place: 'Ratnagiri Coastal Station',
  },
];

export function resolveCityCoordinates(locationText: string): Coordinates & {
  resolved_name: string;
} {
  const lower = locationText.trim().toLowerCase();
  for (const hub of CITY_HUBS) {
    if (hub.aliases.some((a) => lower.includes(a))) {
      return { lat: hub.lat, lng: hub.lng, resolved_name: hub.name };
    }
  }
  return {
    lat: 20.5937,
    lng: 78.9629,
    resolved_name: locationText || 'India Central Hub',
  };
}

const INVENTORY_META: Record<
  string,
  { provider_id: string; intermediate_stops: string[] }
> = {
  'BUS-101': {
    provider_id: 'PRV-KPN',
    intermediate_stops: ['Anantapur', 'Kurnool'],
  },
  'BUS-102': {
    provider_id: 'PRV-VRL',
    intermediate_stops: ['Anantapur', 'Kurnool'],
  },
  'BUS-103': {
    provider_id: 'PRV-NUEGO',
    intermediate_stops: ['Gurugram'],
  },
  'BUS-104': {
    provider_id: 'PRV-ZINGBUS',
    intermediate_stops: ['Hubballi'],
  },
  'BUS-105': {
    provider_id: 'PRV-ORANGE',
    intermediate_stops: ['Lonavala'],
  },
  'BUS-106': {
    provider_id: 'PRV-SRS',
    intermediate_stops: ['Mandya'],
  },
  'TRN-201': {
    provider_id: 'PRV-IRCTC',
    intermediate_stops: ['Anantapur', 'Kurnool'],
  },
  'TRN-202': {
    provider_id: 'PRV-IRCTC',
    intermediate_stops: ['Lonavala'],
  },
  'TRN-203': {
    provider_id: 'PRV-IRCTC',
    intermediate_stops: ['Gurugram'],
  },
  'TRN-204': {
    provider_id: 'PRV-IRCTC',
    intermediate_stops: ['Surat', 'Vadodara', 'Kota'],
  },
  'TRN-205': {
    provider_id: 'PRV-IRCTC',
    intermediate_stops: ['Pune', 'Ratnagiri'],
  },
  'TRN-206': {
    provider_id: 'PRV-IRCTC',
    intermediate_stops: ['Mysuru'],
  },
  'FLT-301': {
    provider_id: 'PRV-INDIGO',
    intermediate_stops: [],
  },
  'FLT-302': {
    provider_id: 'PRV-AIRINDIA',
    intermediate_stops: [],
  },
  'FLT-303': {
    provider_id: 'PRV-AKASA',
    intermediate_stops: [],
  },
  'FLT-304': {
    provider_id: 'PRV-AIRINDIA',
    intermediate_stops: [],
  },
  'FLT-305': {
    provider_id: 'PRV-SPICEJET',
    intermediate_stops: [],
  },
  'FLT-306': {
    provider_id: 'PRV-STARAIR',
    intermediate_stops: [],
  },
  'HTL-401': {
    provider_id: 'PRV-BLOOM',
    intermediate_stops: [],
  },
  'HTL-402': {
    provider_id: 'PRV-LEMONTREE',
    intermediate_stops: [],
  },
  'HTL-403': {
    provider_id: 'PRV-TAJ',
    intermediate_stops: [],
  },
  'HTL-404': {
    provider_id: 'PRV-TAJ',
    intermediate_stops: [],
  },
  'HTL-405': {
    provider_id: 'PRV-SUNSET',
    intermediate_stops: [],
  },
  'HTL-406': {
    provider_id: 'PRV-TRIDENT',
    intermediate_stops: [],
  },
};

export function enrichInventoryItem(item: InventoryItem): InventoryItem {
  const meta = INVENTORY_META[item.inventory_id];
  const providerId =
    item.provider_id ||
    meta?.provider_id ||
    (item.category === 'train' ? 'PRV-IRCTC' : 'PRV-KPN');
  const provider = OFFICIAL_PROVIDERS[providerId];

  const originResolved = resolveCityCoordinates(item.source);
  const destResolved = resolveCityCoordinates(item.location ?? item.destination);

  const originCoords: Coordinates = item.origin_coords ?? {
    lat: originResolved.lat,
    lng: originResolved.lng,
  };
  // Slightly offset local hotels from city centroid so hotel markers are distinct
  const destCoords: Coordinates =
    item.destination_coords ??
    (item.category === 'hotel'
      ? {
          lat: Number((destResolved.lat + 0.018).toFixed(4)),
          lng: Number((destResolved.lng + 0.016).toFixed(4)),
        }
      : {
          lat: destResolved.lat,
          lng: destResolved.lng,
        });

  const pricingCategory = classifyPriceCategory(item.category, item.price);
  const priceBreakdown = calculatePriceBreakdown({
    category: item.category,
    unitPrice: item.price,
    quantity: 1,
    nights: 1,
  });

  return {
    ...item,
    provider_id: providerId,
    official_provider_url:
      item.official_provider_url ??
      provider?.official_provider_url ??
      'https://www.incredibleindia.gov.in/',
    deep_link_supported:
      item.deep_link_supported ?? provider?.deep_link_supported ?? false,
    pricing_category: pricingCategory,
    price_breakdown: priceBreakdown,
    origin_coords: originCoords,
    destination_coords: destCoords,
    intermediate_stops:
      item.intermediate_stops ?? meta?.intermediate_stops ?? [],
  };
}

export function buildEstimatedRoute(params: {
  origin: string;
  destination: string;
  travelMode?: 'DRIVE' | 'TRANSIT' | 'WALK';
  intermediateStops?: string[];
  originCoords?: Coordinates;
  destinationCoords?: Coordinates;
}) {
  const mode = params.travelMode ?? 'DRIVE';
  const origResolved = params.originCoords
    ? { ...params.originCoords, resolved_name: params.origin }
    : resolveCityCoordinates(params.origin);
  const destResolved = params.destinationCoords
    ? { ...params.destinationCoords, resolved_name: params.destination }
    : resolveCityCoordinates(params.destination);

  const stops = params.intermediateStops ?? [];
  const waypoints: MapStop[] = [
    {
      name: params.origin,
      lat: origResolved.lat,
      lng: origResolved.lng,
      type: 'origin',
    },
    ...stops.map((stopName) => {
      const c = resolveCityCoordinates(stopName);
      return {
        name: stopName,
        lat: c.lat,
        lng: c.lng,
        type: 'intermediate' as const,
      };
    }),
    {
      name: params.destination,
      lat: destResolved.lat,
      lng: destResolved.lng,
      type: 'destination',
    },
  ];

  // Sum segment distances when intermediate stops exist
  let rawKm = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    rawKm += calculateHaversineKm(waypoints[i], waypoints[i + 1]);
  }
  const roadFactor = mode === 'WALK' ? 1.15 : 1.18;
  const distanceKm = Math.max(1.5, Math.round(rawKm * roadFactor * 10) / 10);

  const avgSpeedKmh =
    mode === 'WALK' ? 4.8 : mode === 'TRANSIT' ? 68 : 62;
  const durationMinutes = Math.max(12, Math.round((distanceKm / avgSpeedKmh) * 60));
  const hours = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  const durationText = hours > 0 ? `${hours} hr ${mins} min` : `${mins} min`;

  const navMode: 'driving' | 'transit' | 'walking' =
    mode === 'TRANSIT' ? 'transit' : mode === 'WALK' ? 'walking' : 'driving';

  return {
    origin: params.origin,
    destination: params.destination,
    origin_coords: { lat: origResolved.lat, lng: origResolved.lng },
    destination_coords: { lat: destResolved.lat, lng: destResolved.lng },
    waypoints,
    travel_mode: mode,
    distance_km: distanceKm,
    duration_minutes: durationMinutes,
    duration_text: durationText,
    google_maps_nav_url: buildGoogleMapsNavUrl(
      params.origin,
      params.destination,
      navMode,
      stops
    ),
    source: 'geocoded_estimate' as const,
  };
}
