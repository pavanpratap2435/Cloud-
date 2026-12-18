import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsNavUrl,
  buildSafeOfficialBookingUrl,
  calculateBookingTotal,
  calculateHaversineKm,
  calculateNights,
  calculatePriceBreakdown,
  classifyPriceCategory,
  detectSeatConflicts,
  filterHotels,
  filterTransport,
  isAllowedPaymentMethod,
  isValidEmail,
  isValidPhone,
  PRICING_THRESHOLDS,
  sortInventoryItems,
} from './travelLogic';
import type { InventoryItem } from '../types';

test('email and phone validation rules reject invalid inputs', () => {
  assert.equal(isValidEmail('traveler@travelgo.in'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidPhone('+91 9876543210'), true);
  assert.equal(isValidPhone('123'), false);
});

test('payment gateway validation allows Paytm/PhonePe/Cards/UPI and restricts Cash on Arrival', () => {
  assert.equal(isAllowedPaymentMethod('bus', 'Paytm', false), true);
  assert.equal(isAllowedPaymentMethod('flight', 'PhonePe', false), true);
  assert.equal(isAllowedPaymentMethod('hotel', 'Cash on Arrival', true), true);
  assert.equal(isAllowedPaymentMethod('hotel', 'Cash on Arrival', false), false);
  assert.equal(isAllowedPaymentMethod('bus', 'Cash on Arrival', true), false);
  assert.equal(isAllowedPaymentMethod('flight', 'UPI', false), true);
});

test('bus seat conflict detection prevents double booking', () => {
  const conflicts = detectSeatConflicts(['S3', 'S7', 'S12'], ['S2', 'S7', 'S15']);
  assert.deepEqual(conflicts, ['S7']);
  assert.deepEqual(detectSeatConflicts(['S3'], ['S1', 'S2']), []);
});

test('pricing thresholds differ cleanly by travel mode', () => {
  assert.notEqual(PRICING_THRESHOLDS.bus.budgetMax, PRICING_THRESHOLDS.flight.budgetMax);
  assert.equal(classifyPriceCategory('bus', 550), 'BUDGET');
  assert.equal(classifyPriceCategory('bus', 980), 'STANDARD');
  assert.equal(classifyPriceCategory('bus', 1250), 'PREMIUM');
  assert.equal(classifyPriceCategory('bus', 1690), 'LUXURY');

  assert.equal(classifyPriceCategory('flight', 3690), 'BUDGET');
  assert.equal(classifyPriceCategory('flight', 4680), 'STANDARD');
  assert.equal(classifyPriceCategory('flight', 5190), 'PREMIUM');
  assert.equal(classifyPriceCategory('flight', 5490), 'LUXURY');

  assert.equal(classifyPriceCategory('hotel', 1850), 'BUDGET');
  assert.equal(classifyPriceCategory('hotel', 11500), 'LUXURY');
});

test('price breakdown computes base fare, taxes, provider charges, and final total', () => {
  const bd = calculatePriceBreakdown({
    category: 'bus',
    unitPrice: 1000,
    quantity: 2,
  });
  assert.equal(bd.base_fare, 2000);
  assert.equal(bd.taxes, 100); // 5% of 2000
  assert.equal(bd.provider_charges, 50); // 25 * 2
  assert.equal(bd.additional_fees, 20);
  assert.equal(bd.final_amount, 2170);
  assert.equal(bd.pricing_category, 'STANDARD');

  assert.equal(calculateNights('2026-12-22', '2026-12-25'), 3);
  assert.equal(
    calculateBookingTotal({
      category: 'hotel',
      unitPrice: 3400,
      quantity: 2,
      nights: 3,
    }),
    20400 + Math.round(20400 * 0.05) + 120 * 2 + 75
  );
});

test('safe official booking URL builder validates HTTPS and conditionally encodes query params', () => {
  assert.equal(
    buildSafeOfficialBookingUrl('https://www.irctc.co.in/nget/train-search', false, {
      source: 'Bengaluru',
      destination: 'Hyderabad',
    }),
    'https://www.irctc.co.in/nget/train-search'
  );
  const deepUrl = buildSafeOfficialBookingUrl('https://www.redbus.in/', true, {
    source: 'Bengaluru (BLR)',
    destination: 'Hyderabad',
    date: '2026-12-22',
  });
  assert.ok(deepUrl.startsWith('https://www.redbus.in/?from=Bengaluru'));
  assert.throws(() =>
    buildSafeOfficialBookingUrl('http://insecure.example.com', false)
  );
});

test('hotel and transport filters + price sorting work across categories', () => {
  const sampleHotels: InventoryItem[] = [
    {
      inventory_id: 'H1',
      category: 'hotel',
      provider_name: 'Budget Stay',
      source: 'Bengaluru',
      destination: 'Bengaluru',
      location: 'Indiranagar, Bengaluru',
      hotel_category: 'Budget',
      star_rating: 3,
      price: 1850,
      available_seats: 10,
      amenities: ['Free WiFi', 'Breakfast'],
      travel_date: '2026-12-22',
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'H2',
      category: 'hotel',
      provider_name: 'Luxury Cove',
      source: 'Goa',
      destination: 'Goa',
      location: 'Candolim, Goa',
      hotel_category: 'Luxury',
      star_rating: 5,
      price: 11500,
      available_seats: 4,
      amenities: ['Infinity Pool', 'Spa'],
      travel_date: '2026-12-22',
      status: 'ACTIVE',
      is_demo: true,
    },
  ];

  const luxuryGoa = filterHotels(sampleHotels, {
    destination: 'Goa',
    category: 'Luxury',
    minStars: 5,
    maxPrice: 15000,
    amenity: 'Pool',
    pricingCategory: 'LUXURY',
  });
  assert.equal(luxuryGoa.length, 1);
  assert.equal(luxuryGoa[0].inventory_id, 'H2');

  const sortedDesc = sortInventoryItems(sampleHotels, 'price_desc');
  assert.equal(sortedDesc[0].inventory_id, 'H2');
  const sortedAsc = sortInventoryItems(sampleHotels, 'price_asc');
  assert.equal(sortedAsc[0].inventory_id, 'H1');

  const buses: InventoryItem[] = [
    {
      inventory_id: 'B1',
      category: 'bus',
      provider_name: 'KPN Volvo',
      coach_type: 'AC Sleeper (2+1)',
      source: 'Bengaluru',
      destination: 'Hyderabad',
      travel_date: '2026-12-22',
      price: 1250,
      available_seats: 20,
      status: 'ACTIVE',
      is_demo: true,
    },
    {
      inventory_id: 'B2',
      category: 'bus',
      provider_name: 'NueGo EV',
      coach_type: 'Electric Intercity EV',
      source: 'Delhi',
      destination: 'Jaipur',
      travel_date: '2026-12-22',
      price: 840,
      available_seats: 22,
      status: 'ACTIVE',
      is_demo: true,
    },
  ];
  assert.equal(
    filterTransport(buses, 'bus', 'bengaluru', 'hyderabad', '', {
      pricingCategory: 'PREMIUM',
    }).length,
    1
  );
  assert.equal(filterTransport(buses, 'bus', 'delhi', 'jaipur').length, 1);
  assert.equal(filterTransport(buses, 'bus', '', '', 'Electric').length, 1);
  assert.equal(filterTransport(buses, 'bus', 'bengaluru', 'jaipur').length, 0);
});

test('Haversine distance and Google Maps navigation link format correctly', () => {
  const km = calculateHaversineKm(
    { lat: 12.9716, lng: 77.5946 },
    { lat: 17.385, lng: 78.4867 }
  );
  assert.ok(km > 480 && km < 520);
  const nav = buildGoogleMapsNavUrl('Bengaluru', 'Hyderabad', 'driving', ['Kurnool']);
  assert.ok(nav.includes('https://www.google.com/maps/dir/'));
  assert.ok(nav.includes('origin=Bengaluru'));
  assert.ok(nav.includes('destination=Hyderabad'));
});
