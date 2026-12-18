"""
TravelGo – Cloud-Based Travel Booking Platform
Single-file Flask Backend with AWS DynamoDB, Amazon SNS, and Local Demo Fallback.
"""

from datetime import datetime, timezone
from decimal import Decimal
from functools import wraps
import base64
import hashlib
import hmac
import json
import logging
import math
import os
import re
import secrets
import threading
import urllib.parse
import urllib.request
import uuid

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError
from dotenv import load_dotenv
from flask import (
    Flask,
    abort,
    flash,
    jsonify,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()

# ---------------------------------------------------------------------------
# Logging & Flask App Configuration
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("TravelGo")

app = Flask(__name__, template_folder="templates")
app.secret_key = os.environ.get("FLASK_SECRET_KEY") or secrets.token_hex(32)
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("FLASK_ENV") == "production",
)

# ---------------------------------------------------------------------------
# AWS Environment Configuration
# ---------------------------------------------------------------------------
AWS_REGION = os.environ.get("AWS_REGION", "ap-south-1")
USERS_TABLE_NAME = os.environ.get("DYNAMODB_USERS_TABLE", "TravelGoUsers")
BOOKINGS_TABLE_NAME = os.environ.get("DYNAMODB_BOOKINGS_TABLE", "TravelGoBookings")
INVENTORY_TABLE_NAME = os.environ.get("DYNAMODB_INVENTORY_TABLE", "TravelGoInventory")
NOTIFICATIONS_TABLE_NAME = os.environ.get(
    "DYNAMODB_NOTIFICATIONS_TABLE", "TravelGoNotifications"
)
SNS_TOPIC_ARN = os.environ.get("SNS_TOPIC_ARN", "").strip()
USE_LOCAL_DEMO = os.environ.get("USE_LOCAL_DEMO", "auto").lower()
LOCAL_DB_PATH = os.environ.get("LOCAL_DB_PATH", ".travelgo_local_db.json")

# Server-only sandbox payment & Google Maps credentials (never exposed in API payloads)
PAYMENT_HMAC_SECRET = os.environ.get("PAYMENT_HMAC_SECRET") or secrets.token_hex(24)
PAYTM_MID = os.environ.get("PAYTM_MID", "TRAVELGO_SANDBOX_MID")
PAYTM_MERCHANT_KEY = os.environ.get("PAYTM_MERCHANT_KEY", "paytm_sandbox_dev_key")
PHONEPE_MERCHANT_ID = os.environ.get("PHONEPE_MERCHANT_ID", "TRAVELGO_UAT")
PHONEPE_SALT_KEY = os.environ.get("PHONEPE_SALT_KEY", "phonepe_sandbox_salt_key")
PHONEPE_SALT_INDEX = os.environ.get("PHONEPE_SALT_INDEX", "1")
GOOGLE_MAPS_SERVER_KEY = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()
GOOGLE_MAPS_BROWSER_KEY = os.environ.get("VITE_GOOGLE_MAPS_API_KEY", "").strip()

_local_lock = threading.Lock()

PRICING_THRESHOLDS = {
    "bus": {"budgetMax": 600, "standardMax": 1050, "premiumMax": 1450},
    "train": {"budgetMax": 650, "standardMax": 1350, "premiumMax": 2100},
    "flight": {"budgetMax": 4000, "standardMax": 4750, "premiumMax": 5250},
    "hotel": {"budgetMax": 2500, "standardMax": 5000, "premiumMax": 8500},
}

OFFICIAL_PROVIDERS = {
    "PRV-KPN": {
        "provider_id": "PRV-KPN",
        "provider_name": "KPN Travels",
        "travel_type": "bus",
        "official_provider_url": "https://www.kpntravels.in/",
        "deep_link_supported": True,
        "booking_partner_label": "KPN Travels Official Portal",
        "disclaimer": "You are leaving TravelGo to visit KPN Travels. TravelGo does not confirm external reservations.",
    },
    "PRV-VRL": {
        "provider_id": "PRV-VRL",
        "provider_name": "VRL Travels",
        "travel_type": "bus",
        "official_provider_url": "https://www.vrlbus.in/",
        "deep_link_supported": True,
        "booking_partner_label": "VRL Bus Official Website",
        "disclaimer": "You are leaving TravelGo to visit VRL Bus. TravelGo does not confirm external reservations.",
    },
    "PRV-NUEGO": {
        "provider_id": "PRV-NUEGO",
        "provider_name": "NueGo Electric Mobility",
        "travel_type": "bus",
        "official_provider_url": "https://www.nuego.in/",
        "deep_link_supported": True,
        "booking_partner_label": "NueGo Official Website",
        "disclaimer": "You are leaving TravelGo to visit NueGo. External fares are governed by NueGo.",
    },
    "PRV-ZINGBUS": {
        "provider_id": "PRV-ZINGBUS",
        "provider_name": "Zingbus",
        "travel_type": "bus",
        "official_provider_url": "https://www.zingbus.com/",
        "deep_link_supported": True,
        "booking_partner_label": "Zingbus Official Portal",
        "disclaimer": "You are leaving TravelGo to visit Zingbus.",
    },
    "PRV-ORANGE": {
        "provider_id": "PRV-ORANGE",
        "provider_name": "Orange Tours & Travels",
        "travel_type": "bus",
        "official_provider_url": "https://www.orangetravels.in/",
        "deep_link_supported": False,
        "booking_partner_label": "Orange Travels Homepage",
        "disclaimer": "You are leaving TravelGo to visit Orange Travels.",
    },
    "PRV-SRS": {
        "provider_id": "PRV-SRS",
        "provider_name": "SRS Travels",
        "travel_type": "bus",
        "official_provider_url": "https://www.srstravels.com/",
        "deep_link_supported": False,
        "booking_partner_label": "SRS Travels Homepage",
        "disclaimer": "You are leaving TravelGo to visit SRS Travels.",
    },
    "PRV-IRCTC": {
        "provider_id": "PRV-IRCTC",
        "provider_name": "Indian Railways (IRCTC)",
        "travel_type": "train",
        "official_provider_url": "https://www.irctc.co.in/",
        "deep_link_supported": False,
        "booking_partner_label": "Official IRCTC Rail Portal",
        "disclaimer": "You are leaving TravelGo for the official IRCTC portal. TravelGo does not issue official IRCTC PNR tickets.",
    },
    "PRV-INDIGO": {
        "provider_id": "PRV-INDIGO",
        "provider_name": "IndiGo Airlines",
        "travel_type": "flight",
        "official_provider_url": "https://www.goindigo.in/",
        "deep_link_supported": True,
        "booking_partner_label": "IndiGo Official Website",
        "disclaimer": "You are leaving TravelGo to book directly with IndiGo.",
    },
    "PRV-AIRINDIA": {
        "provider_id": "PRV-AIRINDIA",
        "provider_name": "Air India",
        "travel_type": "flight",
        "official_provider_url": "https://www.airindia.com/",
        "deep_link_supported": True,
        "booking_partner_label": "Air India Official Website",
        "disclaimer": "You are leaving TravelGo to visit Air India.",
    },
    "PRV-AKASA": {
        "provider_id": "PRV-AKASA",
        "provider_name": "Akasa Air",
        "travel_type": "flight",
        "official_provider_url": "https://www.akasaair.com/",
        "deep_link_supported": True,
        "booking_partner_label": "Akasa Air Official Website",
        "disclaimer": "You are leaving TravelGo to visit Akasa Air.",
    },
    "PRV-SPICEJET": {
        "provider_id": "PRV-SPICEJET",
        "provider_name": "SpiceJet",
        "travel_type": "flight",
        "official_provider_url": "https://www.spicejet.com/",
        "deep_link_supported": True,
        "booking_partner_label": "SpiceJet Official Website",
        "disclaimer": "You are leaving TravelGo to visit SpiceJet.",
    },
    "PRV-STARAIR": {
        "provider_id": "PRV-STARAIR",
        "provider_name": "Star Air",
        "travel_type": "flight",
        "official_provider_url": "https://www.starair.in/",
        "deep_link_supported": False,
        "booking_partner_label": "Star Air Official Website",
        "disclaimer": "You are leaving TravelGo to visit Star Air.",
    },
    "PRV-BLOOM": {
        "provider_id": "PRV-BLOOM",
        "provider_name": "Bloom Hotels",
        "travel_type": "hotel",
        "official_provider_url": "https://www.staybloom.com/",
        "deep_link_supported": True,
        "booking_partner_label": "Bloom Hotels Official Site",
        "disclaimer": "You are leaving TravelGo to visit Bloom Hotels.",
    },
    "PRV-LEMONTREE": {
        "provider_id": "PRV-LEMONTREE",
        "provider_name": "Lemon Tree Hotels",
        "travel_type": "hotel",
        "official_provider_url": "https://www.lemontreehotels.com/",
        "deep_link_supported": True,
        "booking_partner_label": "Lemon Tree Official Site",
        "disclaimer": "You are leaving TravelGo to visit Lemon Tree Hotels.",
    },
    "PRV-TAJ": {
        "provider_id": "PRV-TAJ",
        "provider_name": "Taj Hotels",
        "travel_type": "hotel",
        "official_provider_url": "https://www.tajhotels.com/",
        "deep_link_supported": True,
        "booking_partner_label": "Taj Hotels Official Site",
        "disclaimer": "You are leaving TravelGo to visit Taj Hotels.",
    },
    "PRV-SUNSET": {
        "provider_id": "PRV-SUNSET",
        "provider_name": "Sunset Shores Coastal",
        "travel_type": "hotel",
        "official_provider_url": "https://www.incredibleindia.gov.in/",
        "deep_link_supported": False,
        "booking_partner_label": "Coastal Tourism Info",
        "disclaimer": "You are leaving TravelGo to visit an external hospitality site.",
    },
    "PRV-TRIDENT": {
        "provider_id": "PRV-TRIDENT",
        "provider_name": "Trident Hotels",
        "travel_type": "hotel",
        "official_provider_url": "https://www.tridenthotels.com/",
        "deep_link_supported": True,
        "booking_partner_label": "Trident Hotels Official Site",
        "disclaimer": "You are leaving TravelGo to visit Trident Hotels.",
    },
}

CITY_HUBS = [
    {"name": "Bengaluru", "lat": 12.9716, "lng": 77.5946, "aliases": ["bengaluru", "bangalore", "blr", "ypr", "sbc", "indiranagar"]},
    {"name": "Hyderabad", "lat": 17.3850, "lng": 78.4867, "aliases": ["hyderabad", "hyd", "kcg"]},
    {"name": "Delhi", "lat": 28.6139, "lng": 77.2090, "aliases": ["delhi", "new delhi", "ndls", "del"]},
    {"name": "Jaipur", "lat": 26.9124, "lng": 75.7873, "aliases": ["jaipur", "jp", "jai", "bani park", "civil lines"]},
    {"name": "Goa", "lat": 15.4909, "lng": 73.8278, "aliases": ["goa", "madgaon", "mao", "gox", "candolim", "calangute"]},
    {"name": "Mumbai", "lat": 19.0760, "lng": 72.8777, "aliases": ["mumbai", "csmt", "mmct", "bom", "marine drive"]},
    {"name": "Pune", "lat": 18.5204, "lng": 73.8567, "aliases": ["pune", "pnq"]},
    {"name": "Mysuru", "lat": 12.2958, "lng": 76.6394, "aliases": ["mysuru", "mysore", "mys"]},
    {"name": "Chennai", "lat": 13.0827, "lng": 80.2707, "aliases": ["chennai", "mas", "maa"]},
]

INVENTORY_META = {
    "BUS-101": ("PRV-KPN", ["Anantapur", "Kurnool"]),
    "BUS-102": ("PRV-VRL", ["Anantapur", "Kurnool"]),
    "BUS-103": ("PRV-NUEGO", ["Gurugram"]),
    "BUS-104": ("PRV-ZINGBUS", ["Hubballi"]),
    "BUS-105": ("PRV-ORANGE", ["Lonavala"]),
    "BUS-106": ("PRV-SRS", ["Mandya"]),
    "TRN-201": ("PRV-IRCTC", ["Anantapur", "Kurnool"]),
    "TRN-202": ("PRV-IRCTC", ["Lonavala"]),
    "TRN-203": ("PRV-IRCTC", ["Gurugram"]),
    "TRN-204": ("PRV-IRCTC", ["Surat", "Vadodara", "Kota"]),
    "TRN-205": ("PRV-IRCTC", ["Pune", "Ratnagiri"]),
    "TRN-206": ("PRV-IRCTC", ["Mysuru"]),
    "FLT-301": ("PRV-INDIGO", []),
    "FLT-302": ("PRV-AIRINDIA", []),
    "FLT-303": ("PRV-AKASA", []),
    "FLT-304": ("PRV-AIRINDIA", []),
    "FLT-305": ("PRV-SPICEJET", []),
    "FLT-306": ("PRV-STARAIR", []),
    "HTL-401": ("PRV-BLOOM", []),
    "HTL-402": ("PRV-LEMONTREE", []),
    "HTL-403": ("PRV-TAJ", []),
    "HTL-404": ("PRV-TAJ", []),
    "HTL-405": ("PRV-SUNSET", []),
    "HTL-406": ("PRV-TRIDENT", []),
}


def classify_price_category(category: str, unit_price: float) -> str:
    cfg = PRICING_THRESHOLDS.get(category, PRICING_THRESHOLDS["bus"])
    if unit_price <= cfg["budgetMax"]:
        return "BUDGET"
    if unit_price <= cfg["standardMax"]:
        return "STANDARD"
    if unit_price <= cfg["premiumMax"]:
        return "PREMIUM"
    return "LUXURY"


def calculate_price_breakdown(category: str, unit_price: float, quantity: int, nights: int = 1) -> dict:
    qty = max(1, quantity)
    stay_nights = max(1, nights) if category == "hotel" else 1
    base_fare = round(unit_price * qty * stay_nights, 2)
    tax_rate = 0.12 if (category == "flight" or (category == "hotel" and unit_price > 7500)) else 0.05
    taxes = round(base_fare * tax_rate)
    provider_map = {"bus": 25, "train": 30, "flight": 240, "hotel": 120}
    fee_map = {"bus": 20, "train": 25, "flight": 150, "hotel": 75}
    provider_charges = provider_map.get(category, 25) * qty
    additional_fees = fee_map.get(category, 25)
    final_amount = round(base_fare + taxes + provider_charges + additional_fees, 2)
    return {
        "base_fare": base_fare,
        "taxes": taxes,
        "provider_charges": provider_charges,
        "additional_fees": additional_fees,
        "final_amount": final_amount,
        "pricing_category": classify_price_category(category, unit_price),
        "currency": "INR",
        "is_sample_pricing": True,
    }


def enrich_inventory_item(item: dict) -> dict:
    enriched = dict(item)
    meta = INVENTORY_META.get(item.get("inventory_id", ""))
    provider_id = item.get("provider_id") or (meta[0] if meta else "PRV-KPN")
    provider = OFFICIAL_PROVIDERS.get(provider_id, OFFICIAL_PROVIDERS["PRV-KPN"])
    enriched["provider_id"] = provider_id
    enriched["official_provider_url"] = provider["official_provider_url"]
    enriched["deep_link_supported"] = provider["deep_link_supported"]
    enriched["pricing_category"] = classify_price_category(
        item.get("category", "bus"), float(item.get("price", 0))
    )
    enriched["price_breakdown"] = calculate_price_breakdown(
        item.get("category", "bus"), float(item.get("price", 0)), 1, 1
    )
    enriched["intermediate_stops"] = meta[1] if meta else []
    return enriched


def build_safe_official_url(base_url: str, deep_link: bool, params: dict) -> str:
    parsed = urllib.parse.urlparse(base_url.strip())
    if parsed.scheme != "https" or not parsed.netloc:
        raise ValueError("Official provider URL must use HTTPS.")
    if not deep_link or not params:
        return base_url
    query = urllib.parse.parse_qs(parsed.query)
    for k in ("source", "destination", "date", "travel_class"):
        if params.get(k):
            target_k = {"source": "from", "destination": "to", "travel_class": "class"}.get(k, k)
            query[target_k] = [params[k]]
    encoded = urllib.parse.urlencode(query, doseq=True)
    return urllib.parse.urlunparse(parsed._replace(query=encoded))


def resolve_city_coords(text: str) -> dict:
    lower = (text or "").strip().lower()
    for hub in CITY_HUBS:
        if any(alias in lower for alias in hub["aliases"]):
            return {"name": hub["name"], "lat": hub["lat"], "lng": hub["lng"]}
    return {"name": text or "India Hub", "lat": 20.5937, "lng": 78.9629}


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2) ** 2
    )
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def build_estimated_route(origin: str, destination: str, mode: str = "DRIVE", stops=None) -> dict:
    o = resolve_city_coords(origin)
    d = resolve_city_coords(destination)
    km = max(2.0, round(haversine_km(o["lat"], o["lng"], d["lat"], d["lng"]) * 1.18, 1))
    speed = 4.8 if mode == "WALK" else (68.0 if mode == "TRANSIT" else 62.0)
    mins = max(12, round((km / speed) * 60))
    hrs, rem = divmod(mins, 60)
    dur_text = f"{hrs} hr {rem} min" if hrs > 0 else f"{rem} min"
    nav_mode = "transit" if mode == "TRANSIT" else ("walking" if mode == "WALK" else "driving")
    nav_url = f"https://www.google.com/maps/dir/?api=1&origin={urllib.parse.quote(origin)}&destination={urllib.parse.quote(destination)}&travelmode={nav_mode}"
    waypoints = [{"name": origin, "lat": o["lat"], "lng": o["lng"], "type": "origin"}]
    for s in stops or []:
        sc = resolve_city_coords(s)
        waypoints.append({"name": s, "lat": sc["lat"], "lng": sc["lng"], "type": "intermediate"})
    waypoints.append({"name": destination, "lat": d["lat"], "lng": d["lng"], "type": "destination"})
    return {
        "origin": origin,
        "destination": destination,
        "origin_coords": {"lat": o["lat"], "lng": o["lng"]},
        "destination_coords": {"lat": d["lat"], "lng": d["lng"]},
        "waypoints": waypoints,
        "travel_mode": mode,
        "distance_km": km,
        "duration_minutes": mins,
        "duration_text": dur_text,
        "google_maps_nav_url": nav_url,
        "source": "geocoded_estimate",
    }


# ---------------------------------------------------------------------------
# Seeded Realistic Travel Inventory (Used for Demo & Initial Table Seeding)
# ---------------------------------------------------------------------------
def get_seed_inventory():
    return [
        # 6 BUS TYPES & VEHICLE PROFILES
        {
            "inventory_id": "BUS-101",
            "category": "bus",
            "provider_name": "KPN Travels Volvo Multi-Axle",
            "operator_subtitle": "KPN Coach Lines",
            "vehicle_model": "Volvo 9600 Multi-Axle",
            "vehicle_specs": "2+1 AC Sleeper · 24 Berths · Air Suspension",
            "route_code": "BLR-HYD-01",
            "code": "KP-408",
            "rating": 4.8,
            "review_count": 342,
            "source": "Bengaluru",
            "destination": "Hyderabad",
            "travel_date": "2026-12-22",
            "departure_time": "21:30",
            "arrival_time": "06:15",
            "duration": "8h 45m",
            "coach_type": "AC Sleeper (2+1)",
            "price": 1250,
            "total_seats": 24,
            "available_seats": 20,
            "booked_seats": ["S3", "S7", "S12", "S18"],
            "amenities": ["Wi-Fi", "USB-C Charging", "Blanket", "Live GPS"],
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "BUS-102",
            "category": "bus",
            "provider_name": "VRL Travels Scania Express",
            "operator_subtitle": "VRL Logistics & Coaches",
            "vehicle_model": "Scania Metrolink HD",
            "vehicle_specs": "AC Semi-Sleeper · 24 Recliner Seats · Euro-6",
            "route_code": "BLR-HYD-02",
            "code": "VR-215",
            "rating": 4.7,
            "review_count": 218,
            "source": "Bengaluru",
            "destination": "Hyderabad",
            "travel_date": "2026-12-22",
            "departure_time": "22:45",
            "arrival_time": "07:10",
            "duration": "8h 25m",
            "coach_type": "AC Semi-Sleeper",
            "price": 980,
            "total_seats": 24,
            "available_seats": 21,
            "booked_seats": ["S1", "S5", "S14"],
            "amenities": ["Charging Port", "Water Bottle", "Reading Light"],
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "BUS-103",
            "category": "bus",
            "provider_name": "NueGo Greenline EV Coach",
            "operator_subtitle": "NueGo Electric Mobility",
            "vehicle_model": "BYD K9 Zero-Emission EV",
            "vehicle_specs": "Electric Intercity · 350km Range · Silent Drive",
            "route_code": "DEL-JAI-01",
            "code": "NG-602",
            "rating": 4.9,
            "review_count": 312,
            "source": "Delhi",
            "destination": "Jaipur",
            "travel_date": "2026-12-22",
            "departure_time": "06:30",
            "arrival_time": "11:45",
            "duration": "5h 15m",
            "coach_type": "Electric Intercity EV",
            "price": 840,
            "total_seats": 24,
            "available_seats": 21,
            "booked_seats": ["S4", "S8", "S15"],
            "amenities": ["Zero Emission", "Silent Cabin", "Wi-Fi", "CCTV"],
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "BUS-104",
            "category": "bus",
            "provider_name": "Zingbus Skyline Double-Decker",
            "operator_subtitle": "Zingbus Gold Panoramas",
            "vehicle_model": "Mercedes-Benz SHD Deck",
            "vehicle_specs": "Luxury Double-Decker · Panoramic Upper Deck",
            "route_code": "BLR-GOA-01",
            "code": "ZB-810",
            "rating": 4.8,
            "review_count": 265,
            "source": "Bengaluru",
            "destination": "Goa",
            "travel_date": "2026-12-23",
            "departure_time": "20:00",
            "arrival_time": "08:30",
            "duration": "12h 30m",
            "coach_type": "Luxury Double-Decker",
            "price": 1690,
            "total_seats": 24,
            "available_seats": 20,
            "booked_seats": ["S6", "S10", "S16", "S19"],
            "amenities": ["Upper Deck View", "Lounge Access", "Snacks", "Blanket"],
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "BUS-105",
            "category": "bus",
            "provider_name": "Orange Tours Gold Class",
            "operator_subtitle": "Orange Intercity",
            "vehicle_model": "BharatBenz 1624 Glider",
            "vehicle_specs": "2+2 Executive AC Seater · Calf Rest · Cruise",
            "route_code": "MUM-PUN-01",
            "code": "OG-112",
            "rating": 4.5,
            "review_count": 189,
            "source": "Mumbai",
            "destination": "Pune",
            "travel_date": "2026-12-22",
            "departure_time": "07:00",
            "arrival_time": "10:30",
            "duration": "3h 30m",
            "coach_type": "Executive Seater (2+2)",
            "price": 550,
            "total_seats": 24,
            "available_seats": 22,
            "booked_seats": ["S2", "S9"],
            "amenities": ["AC", "Wi-Fi", "Calf Support", "Expressway Route"],
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "BUS-106",
            "category": "bus",
            "provider_name": "SRS Ghats Shuttle Express",
            "operator_subtitle": "SRS Regional Connect",
            "vehicle_model": "Force Urbania Mini-Coach",
            "vehicle_specs": "Compact Regional Shuttle · High-Roof Cabin",
            "route_code": "MYS-BLR-01",
            "code": "SR-319",
            "rating": 4.4,
            "review_count": 147,
            "source": "Mysuru",
            "destination": "Bengaluru",
            "travel_date": "2026-12-22",
            "departure_time": "15:15",
            "arrival_time": "18:30",
            "duration": "3h 15m",
            "coach_type": "Non-AC Express Mini-Coach",
            "price": 390,
            "total_seats": 24,
            "available_seats": 21,
            "booked_seats": ["S11", "S17", "S22"],
            "amenities": ["Direct Highway", "Luggage Rack", "Live Tracking"],
            "status": "ACTIVE",
            "is_demo": True,
        },
        # TRAINS (Clearly flagged as Demo Train Availability, NOT live IRCTC)
        {
            "inventory_id": "TRN-201",
            "category": "train",
            "provider_name": "Kacheguda Vande Bharat Express",
            "operator_subtitle": "South Western Rail · Demo",
            "vehicle_model": "Trainset-18 Aerodynamic EMU",
            "vehicle_specs": "16 AC Chair Coaches · 160 km/h · Bio-Vacuum",
            "train_number": "20704",
            "code": "20704",
            "rating": 4.9,
            "review_count": 412,
            "source": "Bengaluru (YPR)",
            "destination": "Hyderabad (KCG)",
            "travel_date": "2026-12-22",
            "departure_time": "14:45",
            "arrival_time": "23:15",
            "duration": "8h 30m",
            "classes": {"CC": 1540, "EC": 2780},
            "amenities": ["Onboard Catering", "Reclining Chairs", "Bio-Toilets"],
            "price": 1540,
            "available_seats": 42,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "TRN-202",
            "category": "train",
            "provider_name": "Deccan Queen Superfast",
            "operator_subtitle": "Central Rail · Demo",
            "vehicle_model": "LHB Deccan VistaDome Rake",
            "vehicle_specs": "Glass-Roof VistaDome + Chair Coaches · WAP-7",
            "train_number": "12124",
            "code": "12124",
            "rating": 4.7,
            "review_count": 518,
            "source": "Pune (PUNE)",
            "destination": "Mumbai (CSMT)",
            "travel_date": "2026-12-22",
            "departure_time": "07:15",
            "arrival_time": "10:25",
            "duration": "3h 10m",
            "classes": {"2S": 185, "CC": 560, "EV": 1240},
            "amenities": ["Dining Car", "VistaDome Option", "Express Route"],
            "price": 560,
            "available_seats": 68,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "TRN-203",
            "category": "train",
            "provider_name": "Ajmer Shatabdi Express",
            "operator_subtitle": "Northern Rail · Demo",
            "vehicle_model": "LHB Shatabdi High-Speed Rake",
            "vehicle_specs": "18 AC Chair & Executive Coaches · WAP-5",
            "train_number": "12015",
            "code": "12015",
            "rating": 4.6,
            "review_count": 309,
            "source": "New Delhi (NDLS)",
            "destination": "Jaipur (JP)",
            "travel_date": "2026-12-22",
            "departure_time": "06:10",
            "arrival_time": "10:40",
            "duration": "4h 30m",
            "classes": {"CC": 890, "EC": 1680},
            "amenities": ["Meals Included", "AC Chair Car", "Power Sockets"],
            "price": 890,
            "available_seats": 35,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "TRN-204",
            "category": "train",
            "provider_name": "Rajdhani Overnight Express",
            "operator_subtitle": "Western Rail · Demo",
            "vehicle_model": "LHB Rajdhani AC Sleeper Rake",
            "vehicle_specs": "20 AC Sleeper Coaches (1A/2A/3A) · Dual WAP-7",
            "train_number": "12951",
            "code": "12951",
            "rating": 4.8,
            "review_count": 640,
            "source": "Mumbai (MMCT)",
            "destination": "New Delhi (NDLS)",
            "travel_date": "2026-12-23",
            "departure_time": "17:00",
            "arrival_time": "08:32",
            "duration": "15h 32m",
            "classes": {"3A": 2450, "2A": 3420, "1A": 5690},
            "amenities": ["Bedding Included", "Hot Meals", "Priority Track"],
            "price": 2450,
            "available_seats": 28,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "TRN-205",
            "category": "train",
            "provider_name": "Konkan Tejas Coastal Express",
            "operator_subtitle": "Konkan Railway · Demo",
            "vehicle_model": "Tejas Smart LHB Rake",
            "vehicle_specs": "Automatic Plug Doors · Infotainment Screens",
            "train_number": "22119",
            "code": "22119",
            "rating": 4.8,
            "review_count": 274,
            "source": "Mumbai (CSMT)",
            "destination": "Madgaon Goa (MAO)",
            "travel_date": "2026-12-22",
            "departure_time": "05:50",
            "arrival_time": "14:40",
            "duration": "8h 50m",
            "classes": {"CC": 1380, "EC": 2640},
            "amenities": ["Coastal Bridges", "USB Charging", "Infotainment"],
            "price": 1380,
            "available_seats": 31,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "TRN-206",
            "category": "train",
            "provider_name": "Garib Rath AC 3-Tier Express",
            "operator_subtitle": "Southern Rail · Demo",
            "vehicle_model": "LHB Economy 3A Sleeper Rake",
            "vehicle_specs": "High-Capacity 3-Tier AC Sleeper · Overnight",
            "train_number": "12215",
            "code": "12215",
            "rating": 4.4,
            "review_count": 215,
            "source": "Chennai (MAS)",
            "destination": "Bengaluru (SBC)",
            "travel_date": "2026-12-22",
            "departure_time": "23:10",
            "arrival_time": "05:25",
            "duration": "6h 15m",
            "classes": {"3A": 495},
            "amenities": ["Budget AC Sleeper", "Reading Lamp", "Overnight"],
            "price": 495,
            "available_seats": 54,
            "status": "ACTIVE",
            "is_demo": True,
        },
        # FLIGHTS (Clearly flagged as Demo Flight Listings, NOT live airline GDS)
        {
            "inventory_id": "FLT-301",
            "category": "flight",
            "provider_name": "IndiGo A320neo",
            "operator_subtitle": "IndiGo Airlines · Demo",
            "vehicle_model": "Airbus A320neo",
            "vehicle_specs": "Narrowbody Twin-Jet · 180 Seats · PW1100G",
            "flight_number": "6E-512",
            "code": "6E-512",
            "rating": 4.6,
            "review_count": 520,
            "source": "Bengaluru (BLR)",
            "destination": "New Delhi (DEL)",
            "travel_date": "2026-12-22",
            "departure_time": "08:15",
            "arrival_time": "11:05",
            "duration": "2h 50m",
            "stops": "Non-stop",
            "cabin_prices": {"Economy": 5490, "Business": 13900},
            "amenities": ["15kg Check-in", "7kg Cabin Bag", "On-Time Streak"],
            "price": 5490,
            "available_seats": 18,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "FLT-302",
            "category": "flight",
            "provider_name": "Air India Expressline",
            "operator_subtitle": "Air India · Demo",
            "vehicle_model": "Boeing 787-8 Dreamliner",
            "vehicle_specs": "Widebody Twin-Aisle · Business + Economy",
            "flight_number": "AI-804",
            "code": "AI-804",
            "rating": 4.7,
            "review_count": 388,
            "source": "Bengaluru (BLR)",
            "destination": "Mumbai (BOM)",
            "travel_date": "2026-12-22",
            "departure_time": "10:30",
            "arrival_time": "12:15",
            "duration": "1h 45m",
            "stops": "Non-stop",
            "cabin_prices": {"Economy": 4250, "Business": 11500},
            "amenities": ["Complimentary Meal", "20kg Check-in", "Lounge Option"],
            "price": 4250,
            "available_seats": 22,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "FLT-303",
            "category": "flight",
            "provider_name": "Akasa Air Coastal",
            "operator_subtitle": "Akasa Air · Demo",
            "vehicle_model": "Boeing 737 MAX 8",
            "vehicle_specs": "SkyInterior Cabin · USB-C In-Seat Power",
            "flight_number": "QP-1345",
            "code": "QP-1345",
            "rating": 4.8,
            "review_count": 295,
            "source": "Mumbai (BOM)",
            "destination": "Goa (GOX)",
            "travel_date": "2026-12-22",
            "departure_time": "13:20",
            "arrival_time": "14:35",
            "duration": "1h 15m",
            "stops": "Non-stop",
            "cabin_prices": {"Economy": 3690, "Business": 8900},
            "amenities": ["USB-C Power", "Extra Legroom", "15kg Check-in"],
            "price": 3690,
            "available_seats": 14,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "FLT-304",
            "category": "flight",
            "provider_name": "Vistara StarJet",
            "operator_subtitle": "Vistara · Demo",
            "vehicle_model": "Airbus A321LR",
            "vehicle_specs": "Long-Range Cabin · Lie-Flat Business Suite",
            "flight_number": "UK-860",
            "code": "UK-860",
            "rating": 4.9,
            "review_count": 461,
            "source": "Hyderabad (HYD)",
            "destination": "New Delhi (DEL)",
            "travel_date": "2026-12-23",
            "departure_time": "16:40",
            "arrival_time": "18:55",
            "duration": "2h 15m",
            "stops": "Non-stop",
            "cabin_prices": {"Economy": 5190, "Business": 14200},
            "amenities": ["Hot Meal Included", "In-Flight Wi-Fi", "20kg Baggage"],
            "price": 5190,
            "available_seats": 12,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "FLT-305",
            "category": "flight",
            "provider_name": "SpiceJet Red-Eye Direct",
            "operator_subtitle": "SpiceJet · Demo",
            "vehicle_model": "Boeing 737-800 NG",
            "vehicle_specs": "Night Express Fleet · 189 Seats",
            "flight_number": "SG-412",
            "code": "SG-412",
            "rating": 4.4,
            "review_count": 230,
            "source": "New Delhi (DEL)",
            "destination": "Bengaluru (BLR)",
            "travel_date": "2026-12-22",
            "departure_time": "22:50",
            "arrival_time": "01:35",
            "duration": "2h 45m",
            "stops": "Non-stop",
            "cabin_prices": {"Economy": 4680, "Business": 10900},
            "amenities": ["Late-Night Departure", "15kg Baggage", "Web Check-in"],
            "price": 4680,
            "available_seats": 26,
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "FLT-306",
            "category": "flight",
            "provider_name": "Star Air Regional Hop",
            "operator_subtitle": "Star Air · Demo",
            "vehicle_model": "Embraer ERJ-175 Jet",
            "vehicle_specs": "2x2 Regional Jet · Zero Middle Seats",
            "flight_number": "S5-208",
            "code": "S5-208",
            "rating": 4.7,
            "review_count": 178,
            "source": "Bengaluru (BLR)",
            "destination": "Jaipur (JAI)",
            "travel_date": "2026-12-22",
            "departure_time": "09:15",
            "arrival_time": "11:50",
            "duration": "2h 35m",
            "stops": "Non-stop",
            "cabin_prices": {"Economy": 4120, "Business": 9400},
            "amenities": ["2x2 Cabin Seating", "Fast Boarding", "15kg Check-in"],
            "price": 4120,
            "available_seats": 16,
            "status": "ACTIVE",
            "is_demo": True,
        },
        # HOTELS (Budget, Standard, Premium, Luxury)
        {
            "inventory_id": "HTL-401",
            "category": "hotel",
            "provider_name": "Bloom Urban Pod Stay",
            "operator_subtitle": "Indiranagar, Bengaluru",
            "vehicle_model": "Smart Boutique Urban Wing",
            "vehicle_specs": "3-Star Budget · Express Check-in · High-Speed Fiber",
            "code": "HTL-401",
            "rating": 4.4,
            "review_count": 192,
            "source": "Bengaluru",
            "destination": "Bengaluru",
            "location": "Indiranagar, Bengaluru",
            "hotel_category": "Budget",
            "star_rating": 3,
            "price": 1850,
            "available_seats": 15,
            "room_types": ["Compact Queen", "Twin Pod Room"],
            "amenities": ["Free Wi-Fi", "Breakfast", "24h Front Desk"],
            "cash_on_arrival": True,
            "travel_date": "2026-12-22",
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "HTL-402",
            "category": "hotel",
            "provider_name": "Lemon Tree City Centre",
            "operator_subtitle": "Bani Park, Jaipur",
            "vehicle_model": "Heritage Sandstone Wing",
            "vehicle_specs": "4-Star Standard · Courtyard Pool · Fitness Studio",
            "code": "HTL-402",
            "rating": 4.6,
            "review_count": 284,
            "source": "Jaipur",
            "destination": "Jaipur",
            "location": "Bani Park, Jaipur",
            "hotel_category": "Standard",
            "star_rating": 4,
            "price": 3400,
            "available_seats": 10,
            "room_types": ["Superior Room", "Deluxe Heritage View"],
            "amenities": ["Free Wi-Fi", "Pool", "Breakfast", "Gym"],
            "cash_on_arrival": True,
            "travel_date": "2026-12-22",
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "HTL-403",
            "category": "hotel",
            "provider_name": "Taj Fort Aguada Coastal Resort",
            "operator_subtitle": "Candolim Beach, Goa",
            "vehicle_model": "Oceanfront Luxury Villa Estate",
            "vehicle_specs": "5-Star Luxury · Private Cove · Infinity Pool",
            "code": "HTL-403",
            "rating": 4.9,
            "review_count": 610,
            "source": "Goa",
            "destination": "Goa",
            "location": "Candolim Beach, Goa",
            "hotel_category": "Luxury",
            "star_rating": 5,
            "price": 11500,
            "available_seats": 6,
            "room_types": ["Oceanfront Villa", "Luxury Sea View Suite"],
            "amenities": ["Private Beach", "Infinity Pool", "Spa", "Free Wi-Fi", "Airport Shuttle"],
            "cash_on_arrival": False,
            "travel_date": "2026-12-22",
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "HTL-404",
            "category": "hotel",
            "provider_name": "Rambagh Heritage Courtyard",
            "operator_subtitle": "Civil Lines, Jaipur",
            "vehicle_model": "Royal Courtyard Palace Wing",
            "vehicle_specs": "5-Star Luxury · Sandstone Arches · Heated Pool",
            "code": "HTL-404",
            "rating": 4.9,
            "review_count": 348,
            "source": "Jaipur",
            "destination": "Jaipur",
            "location": "Civil Lines, Jaipur",
            "hotel_category": "Luxury",
            "star_rating": 5,
            "price": 9800,
            "available_seats": 7,
            "room_types": ["Courtyard King Suite", "Royal Garden Villa"],
            "amenities": ["Courtyard Pool", "Spa", "Fine Dining", "Free Wi-Fi"],
            "cash_on_arrival": False,
            "travel_date": "2026-12-22",
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "HTL-405",
            "category": "hotel",
            "provider_name": "Sunset Shores Coastal Boutique",
            "operator_subtitle": "Calangute, Goa",
            "vehicle_model": "Beachfront Palm Wing",
            "vehicle_specs": "4-Star Standard · Sea Breeze Balconies",
            "code": "HTL-405",
            "rating": 4.6,
            "review_count": 239,
            "source": "Goa",
            "destination": "Goa",
            "location": "Calangute, Goa",
            "hotel_category": "Standard",
            "star_rating": 4,
            "price": 4450,
            "available_seats": 12,
            "room_types": ["Balcony Twin", "Ocean Breeze Suite"],
            "amenities": ["Beach Access", "Free Wi-Fi", "Breakfast", "Pool"],
            "cash_on_arrival": True,
            "travel_date": "2026-12-22",
            "status": "ACTIVE",
            "is_demo": True,
        },
        {
            "inventory_id": "HTL-406",
            "category": "hotel",
            "provider_name": "Trident Nariman Horizon",
            "operator_subtitle": "Marine Drive, Mumbai",
            "vehicle_model": "Waterfront Promenade Tower",
            "vehicle_specs": "5-Star Premium · Bayfront Glass Suites",
            "code": "HTL-406",
            "rating": 4.8,
            "review_count": 425,
            "source": "Mumbai",
            "destination": "Mumbai",
            "location": "Marine Drive, Mumbai",
            "hotel_category": "Premium",
            "star_rating": 5,
            "price": 8200,
            "available_seats": 8,
            "room_types": ["Premier Bay Room", "Executive Suite"],
            "amenities": ["Sea View", "Free Wi-Fi", "Pool", "Gym", "Breakfast"],
            "cash_on_arrival": True,
            "travel_date": "2026-12-22",
            "status": "ACTIVE",
            "is_demo": True,
        },
    ]


# ---------------------------------------------------------------------------
# Data Storage Abstraction (AWS DynamoDB + Local JSON Fallback)
# ---------------------------------------------------------------------------
def _to_ddb(obj):
    if isinstance(obj, float):
        return Decimal(str(obj))
    if isinstance(obj, dict):
        return {k: _to_ddb(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_to_ddb(v) for v in obj]
    return obj


def _from_ddb(obj):
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    if isinstance(obj, dict):
        return {k: _from_ddb(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_from_ddb(v) for v in obj]
    return obj


class TravelGoStore:
    def __init__(self):
        self.use_aws = False
        self.dynamodb = None
        self.sns = None
        self.users_table = None
        self.bookings_table = None
        self.inventory_table = None
        self.notifications_table = None

        if USE_LOCAL_DEMO != "true":
            try:
                session_boto = boto3.Session(region_name=AWS_REGION)
                creds = session_boto.get_credentials()
                if creds is not None:
                    self.dynamodb = session_boto.resource("dynamodb")
                    self.sns = session_boto.client("sns")
                    self.users_table = self.dynamodb.Table(USERS_TABLE_NAME)
                    self.bookings_table = self.dynamodb.Table(BOOKINGS_TABLE_NAME)
                    self.inventory_table = self.dynamodb.Table(INVENTORY_TABLE_NAME)
                    self.notifications_table = self.dynamodb.Table(
                        NOTIFICATIONS_TABLE_NAME
                    )
                    # Lightweight connectivity check
                    self.users_table.load()
                    self.use_aws = True
                    logger.info(
                        "Connected to AWS DynamoDB in region %s.", AWS_REGION
                    )
                    self._seed_dynamodb_inventory_if_empty()
            except (NoCredentialsError, ClientError, BotoCoreError) as exc:
                logger.warning(
                    "AWS DynamoDB unavailable (%s). Falling back to local JSON store at %s.",
                    exc,
                    LOCAL_DB_PATH,
                )
                self.use_aws = False

        if not self.use_aws:
            self._init_local_db()

    def _init_local_db(self):
        with _local_lock:
            if not os.path.exists(LOCAL_DB_PATH):
                data = {
                    "users": {},
                    "bookings": {},
                    "inventory": {
                        item["inventory_id"]: enrich_inventory_item(item)
                        for item in get_seed_inventory()
                    },
                    "notifications": [],
                    "contacts": [],
                    "payments": {},
                    "referral_clicks": [],
                }
                with open(LOCAL_DB_PATH, "w", encoding="utf-8") as fh:
                    json.dump(data, fh, indent=2)

    def _read_local(self):
        self._init_local_db()
        with open(LOCAL_DB_PATH, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        data.setdefault("payments", {})
        data.setdefault("referral_clicks", [])
        return data

    def _write_local(self, data):
        with open(LOCAL_DB_PATH, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2)

    def _seed_dynamodb_inventory_if_empty(self):
        try:
            resp = self.inventory_table.scan(Limit=1)
            if resp.get("Count", 0) == 0:
                with self.inventory_table.batch_writer() as batch:
                    for item in get_seed_inventory():
                        batch.put_item(Item=_to_ddb(item))
                logger.info("Seeded TravelGoInventory DynamoDB table.")
        except (ClientError, BotoCoreError) as exc:
            logger.warning("Could not seed TravelGoInventory: %s", exc)

    # --- Users ---
    def get_user_by_email(self, email: str):
        normalized = email.strip().lower()
        if self.use_aws:
            resp = self.users_table.query(
                IndexName="email-index",
                KeyConditionExpression=Key("email").eq(normalized),
                Limit=1,
            )
            items = resp.get("Items", [])
            return _from_ddb(items[0]) if items else None
        with _local_lock:
            db = self._read_local()
            for user in db["users"].values():
                if user["email"].lower() == normalized:
                    return dict(user)
            return None

    def get_user_by_id(self, user_id: str):
        if self.use_aws:
            resp = self.users_table.get_item(Key={"user_id": user_id})
            item = resp.get("Item")
            return _from_ddb(item) if item else None
        with _local_lock:
            db = self._read_local()
            user = db["users"].get(user_id)
            return dict(user) if user else None

    def create_user(self, name: str, email: str, phone: str, password: str):
        normalized = email.strip().lower()
        if self.get_user_by_email(normalized):
            raise ValueError("An account with this email already exists.")
        user_record = {
            "user_id": f"USR-{uuid.uuid4().hex[:10].upper()}",
            "name": name.strip(),
            "email": normalized,
            "phone": phone.strip(),
            "password_hash": generate_password_hash(password),
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        if self.use_aws:
            self.users_table.put_item(
                Item=_to_ddb(user_record),
                ConditionExpression="attribute_not_exists(user_id)",
            )
        else:
            with _local_lock:
                db = self._read_local()
                for existing in db["users"].values():
                    if existing["email"].lower() == normalized:
                        raise ValueError("An account with this email already exists.")
                db["users"][user_record["user_id"]] = user_record
                self._write_local(db)
        return user_record

    def update_user_profile(self, user_id: str, name: str, phone: str):
        if self.use_aws:
            resp = self.users_table.update_item(
                Key={"user_id": user_id},
                UpdateExpression="SET #n = :name, phone = :phone",
                ExpressionAttributeNames={"#n": "name"},
                ExpressionAttributeValues={":name": name.strip(), ":phone": phone.strip()},
                ReturnValues="ALL_NEW",
            )
            return _from_ddb(resp["Attributes"])
        with _local_lock:
            db = self._read_local()
            user = db["users"].get(user_id)
            if not user:
                raise ValueError("User not found.")
            user["name"] = name.strip()
            user["phone"] = phone.strip()
            self._write_local(db)
            return dict(user)

    # --- Inventory ---
    def list_inventory(self, category: str):
        if self.use_aws:
            resp = self.inventory_table.scan(
                FilterExpression=Key("category").eq(category)
            )
            return [enrich_inventory_item(_from_ddb(item)) for item in resp.get("Items", [])]
        with _local_lock:
            db = self._read_local()
            return [
                enrich_inventory_item(dict(item))
                for item in db["inventory"].values()
                if (not category or item.get("category") == category)
            ]

    def get_inventory_item(self, inventory_id: str):
        if self.use_aws:
            resp = self.inventory_table.get_item(Key={"inventory_id": inventory_id})
            item = resp.get("Item")
            return _from_ddb(item) if item else None
        with _local_lock:
            db = self._read_local()
            item = db["inventory"].get(inventory_id)
            return dict(item) if item else None

    # --- Bookings (Atomic Reservation + Safe Persistence) ---
    def create_booking_atomic(
        self,
        user_id: str,
        inventory_id: str,
        booking_type: str,
        journey_date: str,
        quantity: int,
        selected_seats: list,
        travel_details: dict,
        passenger_details: dict,
        amount: float,
        idempotency_key: str,
        initial_status: str = "CONFIRMED",
        price_breakdown: dict | None = None,
    ):
        now_iso = datetime.now(timezone.utc).isoformat()
        booking_id = f"TG-{secrets.token_hex(4).upper()}"

        if self.use_aws:
            # Check idempotency to avoid duplicate submissions
            existing_user_bookings = self.get_user_bookings(user_id)
            for b in existing_user_bookings:
                if b.get("idempotency_key") == idempotency_key:
                    return b

            item = self.get_inventory_item(inventory_id)
            if not item:
                raise ValueError("Selected travel option was not found.")
            if int(item.get("available_seats", 0)) < quantity:
                raise ValueError("Not enough seats or rooms available.")

            if booking_type == "bus":
                current_booked = set(item.get("booked_seats", []))
                conflict = current_booked.intersection(set(selected_seats))
                if conflict:
                    raise ValueError(
                        f"Seat(s) {', '.join(sorted(conflict))} have already been booked."
                    )
                new_booked = sorted(current_booked.union(set(selected_seats)))
                condition = "available_seats >= :qty AND booked_seats = :expected_seats"
                expr_vals = {
                    ":qty": Decimal(str(quantity)),
                    ":new_booked": new_booked,
                    ":expected_seats": item.get("booked_seats", []),
                }
                self.inventory_table.update_item(
                    Key={"inventory_id": inventory_id},
                    UpdateExpression="SET available_seats = available_seats - :qty, booked_seats = :new_booked",
                    ConditionExpression=condition,
                    ExpressionAttributeValues=expr_vals,
                )
            else:
                self.inventory_table.update_item(
                    Key={"inventory_id": inventory_id},
                    UpdateExpression="SET available_seats = available_seats - :qty",
                    ConditionExpression="available_seats >= :qty",
                    ExpressionAttributeValues={":qty": Decimal(str(quantity))},
                )

            booking_record = {
                "booking_id": booking_id,
                "user_id": user_id,
                "inventory_id": inventory_id,
                "booking_type": booking_type,
                "source": item.get("source", ""),
                "destination": item.get("destination", ""),
                "journey_date": journey_date,
                "travel_details": travel_details,
                "passenger_details": passenger_details,
                "selected_seats": selected_seats,
                "quantity": quantity,
                "amount": amount,
                "price_breakdown": price_breakdown or {},
                "payment_status": "PENDING",
                "status": initial_status,
                "idempotency_key": idempotency_key,
                "created_at": now_iso,
            }
            self.bookings_table.put_item(
                Item=_to_ddb(booking_record),
                ConditionExpression="attribute_not_exists(booking_id)",
            )
            return booking_record

        # Local atomic store
        with _local_lock:
            db = self._read_local()
            for existing in db["bookings"].values():
                if (
                    existing["user_id"] == user_id
                    and existing.get("idempotency_key") == idempotency_key
                ):
                    return dict(existing)

            item = db["inventory"].get(inventory_id)
            if not item:
                raise ValueError("Selected travel option was not found.")
            if int(item.get("available_seats", 0)) < quantity:
                raise ValueError("Not enough seats or rooms available.")

            if booking_type == "bus":
                current_booked = set(item.get("booked_seats", []))
                conflict = current_booked.intersection(set(selected_seats))
                if conflict:
                    raise ValueError(
                        f"Seat(s) {', '.join(sorted(conflict))} are already booked by another passenger."
                    )
                item["booked_seats"] = sorted(current_booked.union(set(selected_seats)))

            item["available_seats"] = int(item["available_seats"]) - quantity

            booking_record = {
                "booking_id": booking_id,
                "user_id": user_id,
                "inventory_id": inventory_id,
                "booking_type": booking_type,
                "source": item.get("source", ""),
                "destination": item.get("destination", ""),
                "journey_date": journey_date,
                "travel_details": travel_details,
                "passenger_details": passenger_details,
                "selected_seats": selected_seats,
                "quantity": quantity,
                "amount": amount,
                "price_breakdown": price_breakdown or {},
                "payment_status": "PENDING",
                "status": initial_status,
                "idempotency_key": idempotency_key,
                "created_at": now_iso,
            }
            db["bookings"][booking_id] = booking_record
            self._write_local(db)
            return dict(booking_record)

    def get_booking(self, booking_id: str):
        if self.use_aws:
            resp = self.bookings_table.get_item(Key={"booking_id": booking_id})
            item = resp.get("Item")
            return _from_ddb(item) if item else None
        with _local_lock:
            db = self._read_local()
            booking = db["bookings"].get(booking_id)
            return dict(booking) if booking else None

    def get_user_bookings(self, user_id: str):
        if self.use_aws:
            resp = self.bookings_table.query(
                IndexName="user_id-created_at-index",
                KeyConditionExpression=Key("user_id").eq(user_id),
                ScanIndexForward=False,
            )
            return [_from_ddb(item) for item in resp.get("Items", [])]
        with _local_lock:
            db = self._read_local()
            items = [
                dict(b) for b in db["bookings"].values() if b["user_id"] == user_id
            ]
            items.sort(key=lambda x: x["created_at"], reverse=True)
            return items

    def cancel_booking(self, booking_id: str, user_id: str):
        now_iso = datetime.now(timezone.utc).isoformat()
        if self.use_aws:
            booking = self.get_booking(booking_id)
            if not booking or booking["user_id"] != user_id:
                raise PermissionError("Unauthorized booking access.")
            if booking["status"] == "CANCELLED":
                return booking

            self.bookings_table.update_item(
                Key={"booking_id": booking_id},
                UpdateExpression="SET #s = :cancelled, cancelled_at = :ts",
                ConditionExpression="#s = :confirmed",
                ExpressionAttributeNames={"#s": "status"},
                ExpressionAttributeValues={
                    ":cancelled": "CANCELLED",
                    ":confirmed": "CONFIRMED",
                    ":ts": now_iso,
                },
            )
            inv_id = booking["inventory_id"]
            qty = int(booking.get("quantity", 1))
            if booking["booking_type"] == "bus":
                item = self.get_inventory_item(inv_id)
                if item:
                    updated_seats = [
                        s
                        for s in item.get("booked_seats", [])
                        if s not in set(booking.get("selected_seats", []))
                    ]
                    self.inventory_table.update_item(
                        Key={"inventory_id": inv_id},
                        UpdateExpression="SET available_seats = available_seats + :qty, booked_seats = :seats",
                        ExpressionAttributeValues={
                            ":qty": Decimal(str(qty)),
                            ":seats": updated_seats,
                        },
                    )
            else:
                self.inventory_table.update_item(
                    Key={"inventory_id": inv_id},
                    UpdateExpression="SET available_seats = available_seats + :qty",
                    ExpressionAttributeValues={":qty": Decimal(str(qty))},
                )
            booking["status"] = "CANCELLED"
            booking["cancelled_at"] = now_iso
            return booking

        with _local_lock:
            db = self._read_local()
            booking = db["bookings"].get(booking_id)
            if not booking or booking["user_id"] != user_id:
                raise PermissionError("Unauthorized booking access.")
            if booking["status"] == "CANCELLED":
                return dict(booking)

            booking["status"] = "CANCELLED"
            booking["cancelled_at"] = now_iso
            inv = db["inventory"].get(booking["inventory_id"])
            if inv:
                qty = int(booking.get("quantity", 1))
                inv["available_seats"] = int(inv["available_seats"]) + qty
                if booking["booking_type"] == "bus":
                    released = set(booking.get("selected_seats", []))
                    inv["booked_seats"] = [
                        s for s in inv.get("booked_seats", []) if s not in released
                    ]
            self._write_local(db)
            return dict(booking)

    # --- Notifications (SNS + TravelGoNotifications Table) ---
    def record_and_send_notification(
        self, user: dict, booking: dict, notification_type: str
    ):
        subject = (
            f"TravelGo Booking {booking['status']} — {booking['booking_id']}"
        )
        message = (
            f"Hello {user['name']},\n\n"
            f"Your TravelGo booking status has been updated.\n"
            f"Booking ID: {booking['booking_id']}\n"
            f"Category: {booking['booking_type'].title()}\n"
            f"Route / Location: {booking['source']} -> {booking['destination']}\n"
            f"Travel Date: {booking['journey_date']}\n"
            f"Total Amount: INR {booking['amount']}\n"
            f"Status: {booking['status']}\n\n"
            f"Thank you for travelling with TravelGo."
        )

        delivery_status = "LOCAL_LOGGED"
        if self.use_aws and self.sns and SNS_TOPIC_ARN:
            try:
                self.sns.publish(
                    TopicArn=SNS_TOPIC_ARN,
                    Subject=subject[:100],
                    Message=message,
                )
                delivery_status = "SENT_VIA_SNS"
            except (ClientError, BotoCoreError) as exc:
                logger.error("SNS notification failed (booking intact): %s", exc)
                delivery_status = "SNS_FAILED"

        notif_record = {
            "notification_id": f"NTF-{uuid.uuid4().hex[:10].upper()}",
            "user_id": user["user_id"],
            "booking_id": booking["booking_id"],
            "notification_type": notification_type,
            "message": message,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "status": delivery_status,
        }

        if self.use_aws:
            try:
                self.notifications_table.put_item(Item=_to_ddb(notif_record))
            except (ClientError, BotoCoreError) as exc:
                logger.error("Could not write notification log to DynamoDB: %s", exc)
        else:
            with _local_lock:
                db = self._read_local()
                db["notifications"].append(notif_record)
                self._write_local(db)
        return notif_record

    def get_booking_notifications(self, booking_id: str, user_id: str):
        if self.use_aws:
            try:
                resp = self.notifications_table.scan(
                    FilterExpression=Key("booking_id").eq(booking_id)
                )
                return [
                    _from_ddb(n)
                    for n in resp.get("Items", [])
                    if n.get("user_id") == user_id
                ]
            except (ClientError, BotoCoreError):
                return []
        with _local_lock:
            db = self._read_local()
            return [
                dict(n)
                for n in db["notifications"]
                if n["booking_id"] == booking_id and n["user_id"] == user_id
            ]

    def save_contact_message(self, name: str, email: str, subject: str, message: str):
        record = {
            "contact_id": f"MSG-{uuid.uuid4().hex[:8].upper()}",
            "name": name.strip(),
            "email": email.strip(),
            "subject": subject.strip(),
            "message": message.strip(),
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        if not self.use_aws:
            with _local_lock:
                db = self._read_local()
                db.setdefault("contacts", []).append(record)
                self._write_local(db)
        return record

    # --- Payments & Referrals (Local Sandbox Persistence) ---
    def _sign_payment(self, payment_id: str, order_id: str, amount: float, gateway: str) -> str:
        msg = f"{payment_id}:{order_id}:{amount}:{gateway}".encode("utf-8")
        return hmac.new(PAYMENT_HMAC_SECRET.encode("utf-8"), msg, hashlib.sha256).hexdigest()

    def create_payment_tx(self, booking: dict, gateway: str) -> dict:
        now = datetime.now(timezone.utc).isoformat()
        with _local_lock:
            db = self._read_local()
            for tx in db.get("payments", {}).values():
                if tx["booking_id"] == booking["booking_id"] and tx["status"] == "PENDING":
                    tx["gateway"] = gateway
                    tx["updated_at"] = now
                    tx["signature"] = self._sign_payment(
                        tx["payment_id"], tx["gateway_order_id"], float(tx["amount"]), gateway
                    )
                    self._write_local(db)
                    return dict(tx)

            pid = f"PAY-{secrets.token_hex(4).upper()}"
            oid = f"ORD-{secrets.token_hex(5).upper()}"
            amt = float(booking.get("amount", 0))
            tx = {
                "payment_id": pid,
                "booking_id": booking["booking_id"],
                "user_id": booking["user_id"],
                "gateway": gateway,
                "gateway_order_id": oid,
                "amount": amt,
                "currency": "INR",
                "price_breakdown": booking.get("price_breakdown", {}),
                "status": "PENDING",
                "signature": self._sign_payment(pid, oid, amt, gateway),
                "created_at": now,
                "updated_at": now,
            }
            db["payments"][pid] = tx
            if booking["booking_id"] in db["bookings"]:
                db["bookings"][booking["booking_id"]]["payment_id"] = pid
            self._write_local(db)
            return dict(tx)

    def get_payment(self, payment_id: str):
        with _local_lock:
            db = self._read_local()
            tx = db.get("payments", {}).get(payment_id)
            return dict(tx) if tx else None

    def get_booking_payments(self, booking_id: str, user_id: str):
        with _local_lock:
            db = self._read_local()
            items = [
                dict(tx)
                for tx in db.get("payments", {}).values()
                if tx["booking_id"] == booking_id and tx["user_id"] == user_id
            ]
            items.sort(key=lambda x: x["created_at"], reverse=True)
            return items

    def get_user_payments(self, user_id: str):
        with _local_lock:
            db = self._read_local()
            items = [
                dict(tx)
                for tx in db.get("payments", {}).values()
                if tx["user_id"] == user_id
            ]
            items.sort(key=lambda x: x["created_at"], reverse=True)
            return items

    def resolve_payment_tx(self, payment_id: str, outcome: str, verified_via: str):
        now = datetime.now(timezone.utc).isoformat()
        with _local_lock:
            db = self._read_local()
            tx = db.get("payments", {}).get(payment_id)
            if not tx:
                return None, None
            if tx["status"] in ("SUCCESS", "REFUNDED"):
                return dict(tx), db["bookings"].get(tx["booking_id"])

            booking = db["bookings"].get(tx["booking_id"])
            tx["updated_at"] = now
            tx["verified_via"] = verified_via
            if outcome == "PENDING":
                tx["status"] = "PENDING"
                if booking:
                    booking["payment_status"] = "PENDING"
            elif outcome == "FAILED":
                tx["status"] = "FAILED"
                if booking and booking["status"] != "CANCELLED":
                    booking["payment_status"] = "FAILED"
                    booking["status"] = "CANCELLED"
                    booking["cancelled_at"] = now
                    inv = db["inventory"].get(booking["inventory_id"])
                    if inv:
                        inv["available_seats"] = int(inv["available_seats"]) + int(booking.get("quantity", 1))
                        if booking["booking_type"] == "bus":
                            rel = set(booking.get("selected_seats", []))
                            inv["booked_seats"] = [s for s in inv.get("booked_seats", []) if s not in rel]
            else:
                tx["status"] = "SUCCESS"
                if booking:
                    booking["payment_status"] = "SUCCESS"
                    booking["payment_id"] = tx["payment_id"]
                    booking["status"] = "CONFIRMED"
            self._write_local(db)
            return dict(tx), (dict(booking) if booking else None)

    def refund_payment_tx(self, payment_id: str, user_id: str):
        now = datetime.now(timezone.utc).isoformat()
        with _local_lock:
            db = self._read_local()
            tx = db.get("payments", {}).get(payment_id)
            if not tx or tx["user_id"] != user_id:
                raise PermissionError("Payment not found.")
            if tx["gateway"] == "Cash on Arrival":
                raise ValueError("Cash on Arrival has no online charge to refund.")
            if tx["status"] == "REFUNDED":
                return dict(tx), db["bookings"].get(tx["booking_id"])
            if tx["status"] != "SUCCESS":
                raise ValueError("Only SUCCESS payments can be refunded.")
            tx["status"] = "REFUNDED"
            tx["refund_id"] = f"RFN-{secrets.token_hex(4).upper()}"
            tx["refunded_at"] = now
            tx["updated_at"] = now
            booking = db["bookings"].get(tx["booking_id"])
            if booking:
                booking["payment_status"] = "REFUNDED"
                if booking["status"] != "CANCELLED":
                    booking["status"] = "CANCELLED"
                    booking["cancelled_at"] = now
                    inv = db["inventory"].get(booking["inventory_id"])
                    if inv:
                        inv["available_seats"] = int(inv["available_seats"]) + int(booking.get("quantity", 1))
                        if booking["booking_type"] == "bus":
                            rel = set(booking.get("selected_seats", []))
                            inv["booked_seats"] = [s for s in inv.get("booked_seats", []) if s not in rel]
            self._write_local(db)
            return dict(tx), (dict(booking) if booking else None)

    def log_referral_click(self, user_id, item: dict, provider: dict, target_url: str) -> dict:
        click = {
            "referral_id": f"REF-{secrets.token_hex(4).upper()}",
            "user_id": user_id,
            "inventory_id": item["inventory_id"],
            "provider_id": provider["provider_id"],
            "provider_name": provider["provider_name"],
            "travel_type": item["category"],
            "target_url": target_url,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        with _local_lock:
            db = self._read_local()
            db.setdefault("referral_clicks", []).append(click)
            self._write_local(db)
        return click


store = TravelGoStore()


# ---------------------------------------------------------------------------
# Security Helpers: CSRF Protection, Auth Guard & Input Validation
# ---------------------------------------------------------------------------
def get_csrf_token() -> str:
    if "_csrf_token" not in session:
        session["_csrf_token"] = secrets.token_urlsafe(32)
    return session["_csrf_token"]


app.jinja_env.globals["csrf_token"] = get_csrf_token


def verify_csrf():
    session_token = session.get("_csrf_token", "")
    form_token = request.form.get("csrf_token", "")
    if not session_token or not hmac.compare_digest(session_token, form_token):
        abort(400, description="Invalid or missing CSRF security token.")


def login_required(view_fn):
    @wraps(view_fn)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            flash("Please sign in to access this page.", "error")
            return redirect(url_for("login", next=request.path))
        return view_fn(*args, **kwargs)

    return wrapped


EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_REGEX = re.compile(r"^[0-9+\-\s]{7,15}$")


@app.context_processor
def inject_user_context():
    user = None
    if "user_id" in session:
        user = store.get_user_by_id(session["user_id"])
    return {
        "current_user": user,
        "storage_mode": "AWS DynamoDB" if store.use_aws else "Local Demo Store",
    }


# ---------------------------------------------------------------------------
# Public Routes
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    hotels = store.list_inventory("hotel")[:3]
    return render_template("index.html", featured_hotels=hotels)


@app.route("/about")
def about():
    return render_template("about.html")


@app.route("/contact", methods=["GET", "POST"])
def contact():
    if request.method == "POST":
        verify_csrf()
        name = request.form.get("name", "").strip()
        email = request.form.get("email", "").strip()
        subject = request.form.get("subject", "").strip()
        message = request.form.get("message", "").strip()
        if not name or not EMAIL_REGEX.match(email) or not message:
            flash("Please provide a valid name, email address, and message.", "error")
            return render_template("contact.html"), 400
        store.save_contact_message(name, email, subject or "General Inquiry", message)
        flash("Thank you for contacting TravelGo. Our support team will reply soon.", "success")
        return redirect(url_for("contact"))
    return render_template("contact.html")


# ---------------------------------------------------------------------------
# Authentication & Profile Routes
# ---------------------------------------------------------------------------
@app.route("/register", methods=["GET", "POST"])
def register():
    if "user_id" in session:
        return redirect(url_for("dashboard"))
    if request.method == "POST":
        verify_csrf()
        name = request.form.get("name", "").strip()
        email = request.form.get("email", "").strip().lower()
        phone = request.form.get("phone", "").strip()
        password = request.form.get("password", "")
        confirm_password = request.form.get("confirm_password", "")

        if len(name) < 2:
            flash("Full name must be at least 2 characters.", "error")
            return render_template("register.html"), 400
        if not EMAIL_REGEX.match(email):
            flash("Please enter a valid email address.", "error")
            return render_template("register.html"), 400
        if not PHONE_REGEX.match(phone):
            flash("Please enter a valid 7-15 digit phone number.", "error")
            return render_template("register.html"), 400
        if len(password) < 6:
            flash("Password must be at least 6 characters long.", "error")
            return render_template("register.html"), 400
        if password != confirm_password:
            flash("Passwords do not match.", "error")
            return render_template("register.html"), 400

        try:
            user = store.create_user(name, email, phone, password)
        except ValueError as exc:
            flash(str(exc), "error")
            return render_template("register.html"), 409

        session["user_id"] = user["user_id"]
        session["user_name"] = user["name"]
        flash("Account created successfully. Welcome to TravelGo.", "success")
        return redirect(url_for("dashboard"))

    return render_template("register.html")


@app.route("/login", methods=["GET", "POST"])
def login():
    if "user_id" in session:
        return redirect(url_for("dashboard"))
    if request.method == "POST":
        verify_csrf()
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        if not EMAIL_REGEX.match(email) or not password:
            flash("Please provide a valid email and password.", "error")
            return render_template("login.html"), 400

        user = store.get_user_by_email(email)
        if not user or not check_password_hash(user["password_hash"], password):
            flash("Invalid email or password.", "error")
            return render_template("login.html"), 401

        session["user_id"] = user["user_id"]
        session["user_name"] = user["name"]
        flash(f"Welcome back, {user['name']}.", "success")
        next_url = request.args.get("next", "")
        if next_url.startswith("/") and not next_url.startswith("//"):
            return redirect(next_url)
        return redirect(url_for("dashboard"))

    return render_template("login.html")


@app.route("/logout", methods=["POST"])
def logout():
    verify_csrf()
    session.clear()
    flash("You have been logged out securely.", "success")
    return redirect(url_for("index"))


@app.route("/dashboard")
@login_required
def dashboard():
    bookings = store.get_user_bookings(session["user_id"])
    payments = store.get_user_payments(session["user_id"])
    confirmed_count = sum(1 for b in bookings if b["status"] == "CONFIRMED")
    cancelled_count = sum(1 for b in bookings if b["status"] == "CANCELLED")
    total_spent = sum(
        float(b["amount"]) for b in bookings if b["status"] == "CONFIRMED"
    )
    return render_template(
        "dashboard.html",
        recent_bookings=bookings[:5],
        payments=payments[:6],
        total_bookings=len(bookings),
        confirmed_count=confirmed_count,
        cancelled_count=cancelled_count,
        total_spent=total_spent,
        google_maps_browser_key=GOOGLE_MAPS_BROWSER_KEY,
    )


@app.route("/profile", methods=["GET", "POST"])
@login_required
def profile():
    user = store.get_user_by_id(session["user_id"])
    if request.method == "POST":
        verify_csrf()
        name = request.form.get("name", "").strip()
        phone = request.form.get("phone", "").strip()
        if len(name) < 2 or not PHONE_REGEX.match(phone):
            flash("Please provide a valid name and phone number.", "error")
            return render_template("profile.html", user=user), 400
        user = store.update_user_profile(session["user_id"], name, phone)
        session["user_name"] = user["name"]
        flash("Profile updated successfully.", "success")
        return redirect(url_for("profile"))
    return render_template("profile.html", user=user)


# ---------------------------------------------------------------------------
# Search & Booking Module Routes
# ---------------------------------------------------------------------------
def _apply_pricing_and_sort(items: list, args) -> list:
    tier = args.get("pricing_category", "").strip().upper()
    sort_order = args.get("sort", "recommended").strip()
    min_price = float(args.get("min_price") or 0)
    max_price_raw = args.get("max_price")
    max_price = float(max_price_raw) if max_price_raw else 100000.0
    out = []
    for it in items:
        price = float(it.get("price", 0))
        if price < min_price or price > max_price:
            continue
        if tier and it.get("pricing_category") != tier:
            continue
        out.append(it)
    if sort_order == "price_asc":
        out.sort(key=lambda x: float(x.get("price", 0)))
    elif sort_order == "price_desc":
        out.sort(key=lambda x: float(x.get("price", 0)), reverse=True)
    elif sort_order == "rating_desc":
        out.sort(key=lambda x: float(x.get("rating", 0)), reverse=True)
    return out


@app.route("/buses")
def buses():
    source = request.args.get("source", "").strip()
    destination = request.args.get("destination", "").strip()
    coach_type = request.args.get("coach_type", "").strip()
    journey_date = request.args.get("date", "2026-12-22").strip()
    passengers = int(request.args.get("passengers", "1") or 1)
    pricing_category = request.args.get("pricing_category", "").strip().upper()
    sort_order = request.args.get("sort", "recommended").strip()

    all_buses = store.list_inventory("bus")
    filtered = [
        b
        for b in all_buses
        if (not source or source.lower() in b["source"].lower())
        and (not destination or destination.lower() in b["destination"].lower())
        and (not coach_type or coach_type.lower() in b.get("coach_type", "").lower())
    ]
    filtered = _apply_pricing_and_sort(filtered, request.args)
    return render_template(
        "buses.html",
        buses=filtered,
        source=source,
        destination=destination,
        coach_type=coach_type,
        journey_date=journey_date,
        passengers=passengers,
        pricing_category=pricing_category,
        sort_order=sort_order,
        idempotency_key=secrets.token_hex(12),
    )


@app.route("/trains")
def trains():
    source = request.args.get("source", "").strip()
    destination = request.args.get("destination", "").strip()
    journey_date = request.args.get("date", "2026-12-22").strip()
    passengers = int(request.args.get("passengers", "1") or 1)
    pricing_category = request.args.get("pricing_category", "").strip().upper()
    sort_order = request.args.get("sort", "recommended").strip()

    all_trains = store.list_inventory("train")
    filtered = [
        t
        for t in all_trains
        if (not source or source.lower() in t["source"].lower())
        and (not destination or destination.lower() in t["destination"].lower())
    ]
    filtered = _apply_pricing_and_sort(filtered, request.args)
    return render_template(
        "trains.html",
        trains=filtered,
        source=source,
        destination=destination,
        journey_date=journey_date,
        passengers=passengers,
        pricing_category=pricing_category,
        sort_order=sort_order,
        idempotency_key=secrets.token_hex(12),
    )


@app.route("/flights")
def flights():
    source = request.args.get("source", "").strip()
    destination = request.args.get("destination", "").strip()
    departure_date = request.args.get("date", "2026-12-22").strip()
    return_date = request.args.get("return_date", "").strip()
    passengers = int(request.args.get("passengers", "1") or 1)
    pricing_category = request.args.get("pricing_category", "").strip().upper()
    sort_order = request.args.get("sort", "recommended").strip()

    all_flights = store.list_inventory("flight")
    filtered = [
        f
        for f in all_flights
        if (not source or source.lower() in f["source"].lower())
        and (not destination or destination.lower() in f["destination"].lower())
    ]
    filtered = _apply_pricing_and_sort(filtered, request.args)
    return render_template(
        "flights.html",
        flights=filtered,
        source=source,
        destination=destination,
        departure_date=departure_date,
        return_date=return_date,
        passengers=passengers,
        pricing_category=pricing_category,
        sort_order=sort_order,
        idempotency_key=secrets.token_hex(12),
    )


@app.route("/hotels")
def hotels():
    destination = request.args.get("destination", "").strip()
    checkin = request.args.get("checkin", "2026-12-22").strip()
    checkout = request.args.get("checkout", "2026-12-24").strip()
    category = request.args.get("category", "").strip()
    min_stars = int(request.args.get("stars", "0") or 0)
    max_price = int(request.args.get("max_price", "20000") or 20000)
    amenity = request.args.get("amenity", "").strip()
    guests = int(request.args.get("guests", "2") or 2)
    rooms = int(request.args.get("rooms", "1") or 1)
    pricing_category = request.args.get("pricing_category", "").strip().upper()
    sort_order = request.args.get("sort", "recommended").strip()

    all_hotels = store.list_inventory("hotel")
    filtered = []
    for h in all_hotels:
        if destination and (
            destination.lower() not in h["destination"].lower()
            and destination.lower() not in h.get("location", "").lower()
        ):
            continue
        if category and h.get("hotel_category", "").lower() != category.lower():
            continue
        if int(h.get("star_rating", 0)) < min_stars:
            continue
        if int(h.get("price", 0)) > max_price:
            continue
        if amenity and not any(
            amenity.lower() in a.lower() for a in h.get("amenities", [])
        ):
            continue
        filtered.append(h)

    filtered = _apply_pricing_and_sort(filtered, request.args)
    return render_template(
        "hotels.html",
        hotels=filtered,
        destination=destination,
        checkin=checkin,
        checkout=checkout,
        category=category,
        min_stars=min_stars,
        max_price=max_price,
        amenity=amenity,
        guests=guests,
        rooms=rooms,
        pricing_category=pricing_category,
        sort_order=sort_order,
        idempotency_key=secrets.token_hex(12),
    )


@app.route("/book", methods=["POST"])
@login_required
def book():
    verify_csrf()
    user = store.get_user_by_id(session["user_id"])
    inventory_id = request.form.get("inventory_id", "").strip()
    booking_type = request.form.get("booking_type", "").strip().lower()
    journey_date = request.form.get("journey_date", "").strip()
    passenger_name = request.form.get("passenger_name", "").strip()
    passenger_phone = request.form.get("passenger_phone", "").strip()
    payment_method = request.form.get("payment_method", "").strip()
    idempotency_key = request.form.get("idempotency_key", secrets.token_hex(8))

    if booking_type not in {"bus", "train", "flight", "hotel"}:
        flash("Invalid booking category.", "error")
        return redirect(url_for("index"))
    if not journey_date or len(passenger_name) < 2 or not PHONE_REGEX.match(passenger_phone):
        flash("Please provide valid journey date, passenger/guest name, and phone.", "error")
        return redirect(request.referrer or url_for("index"))

    allowed_payments = {
        "Paytm",
        "PhonePe",
        "UPI",
        "Debit Card",
        "Credit Card",
        "Net Banking",
    }
    if booking_type == "hotel":
        allowed_payments.add("Cash on Arrival")
    if payment_method not in allowed_payments:
        flash("Selected payment method is not supported for this booking.", "error")
        return redirect(request.referrer or url_for("index"))

    item = store.get_inventory_item(inventory_id)
    if not item or item.get("category") != booking_type:
        flash("Selected travel listing could not be found.", "error")
        return redirect(url_for("index"))

    selected_seats = []
    quantity = 1
    unit_price = float(item.get("price", 0))
    nights = 1
    travel_details = {
        "provider_name": item["provider_name"],
        "provider_id": item.get("provider_id"),
        "departure_time": item.get("departure_time", "14:00"),
        "arrival_time": item.get("arrival_time", "11:00"),
        "is_demo": bool(item.get("is_demo", True)),
    }

    if booking_type == "bus":
        raw_seats = request.form.get("selected_seats", "")
        selected_seats = [s.strip() for s in raw_seats.split(",") if s.strip()]
        if not selected_seats:
            flash("Please select at least one available bus seat.", "error")
            return redirect(url_for("buses"))
        quantity = len(selected_seats)
        travel_details["coach_type"] = item.get("coach_type", "AC Sleeper")
        travel_details["seats"] = selected_seats
    elif booking_type == "train":
        quantity = max(1, min(6, int(request.form.get("quantity", "1") or 1)))
        train_class = request.form.get("travel_class", "CC")
        unit_price = float(item.get("classes", {}).get(train_class, item["price"]))
        travel_details["train_number"] = item.get("train_number")
        travel_details["travel_class"] = train_class
    elif booking_type == "flight":
        quantity = max(1, min(6, int(request.form.get("quantity", "1") or 1)))
        cabin_class = request.form.get("cabin_class", "Economy")
        unit_price = float(item.get("cabin_prices", {}).get(cabin_class, item["price"]))
        travel_details["flight_number"] = item.get("flight_number")
        travel_details["cabin_class"] = cabin_class
        travel_details["return_date"] = request.form.get("return_date", "")
    elif booking_type == "hotel":
        if payment_method == "Cash on Arrival" and not item.get("cash_on_arrival", False):
            flash("Cash on Arrival is not eligible for this luxury property.", "error")
            return redirect(url_for("hotels"))
        rooms = max(1, min(5, int(request.form.get("rooms", "1") or 1)))
        nights = max(1, min(30, int(request.form.get("nights", "1") or 1)))
        quantity = rooms
        travel_details["location"] = item.get("location")
        travel_details["room_type"] = request.form.get("room_type", "Standard Room")
        travel_details["checkout_date"] = request.form.get("checkout_date", "")
        travel_details["nights"] = nights

    breakdown = calculate_price_breakdown(booking_type, unit_price, quantity, nights)
    total_amount = breakdown["final_amount"]
    is_cash = payment_method == "Cash on Arrival"
    passenger_details = {
        "name": passenger_name,
        "phone": passenger_phone,
        "payment_method": payment_method,
        "payment_mode": "SANDBOX_CHECKOUT",
    }

    try:
        booking = store.create_booking_atomic(
            user_id=user["user_id"],
            inventory_id=inventory_id,
            booking_type=booking_type,
            journey_date=journey_date,
            quantity=quantity,
            selected_seats=selected_seats,
            travel_details=travel_details,
            passenger_details=passenger_details,
            amount=total_amount,
            idempotency_key=idempotency_key,
            initial_status="CONFIRMED" if is_cash else "PENDING",
            price_breakdown=breakdown,
        )
    except ValueError as exc:
        flash(str(exc), "error")
        return redirect(request.referrer or url_for("index"))

    store.create_payment_tx(booking, payment_method)
    if is_cash:
        store.record_and_send_notification(user, booking, "BOOKING_CONFIRMATION")
        flash(f"Booking {booking['booking_id']} confirmed.", "success")
        return redirect(url_for("booking_details", booking_id=booking["booking_id"]))

    return redirect(url_for("payment_checkout", booking_id=booking["booking_id"]))


@app.route("/payment/<booking_id>")
@login_required
def payment_checkout(booking_id):
    booking = store.get_booking(booking_id)
    if not booking:
        abort(404)
    if booking["user_id"] != session["user_id"]:
        abort(403)
    payment = store.create_payment_tx(
        booking, booking["passenger_details"].get("payment_method", "Paytm")
    )
    return render_template("payment.html", booking=booking, payment=payment)


@app.route("/payment/<booking_id>/action", methods=["POST"])
@login_required
def payment_checkout_action(booking_id):
    verify_csrf()
    user = store.get_user_by_id(session["user_id"])
    booking = store.get_booking(booking_id)
    if not booking or booking["user_id"] != session["user_id"]:
        abort(403)
    payment_id = request.form.get("payment_id", "").strip()
    gateway = request.form.get("gateway", "Paytm").strip()
    outcome = request.form.get("outcome", "SUCCESS").strip().upper()
    tx = store.create_payment_tx(booking, gateway)
    tx, updated_booking = store.resolve_payment_tx(
        payment_id or tx["payment_id"], outcome, "CLIENT_VERIFY"
    )
    if outcome == "SUCCESS" and updated_booking:
        store.record_and_send_notification(user, updated_booking, "BOOKING_CONFIRMATION")
        flash("Payment verified and booking confirmed!", "success")
        return redirect(url_for("booking_details", booking_id=booking_id))
    if outcome == "PENDING":
        flash("Payment marked PENDING. Booking remains unconfirmed until paid.", "error")
        return redirect(url_for("payment_checkout", booking_id=booking_id))
    flash("Payment cancelled/failed. Held seats released.", "error")
    return redirect(url_for("booking_details", booking_id=booking_id))


@app.route("/booking/<booking_id>")
@login_required
def booking_details(booking_id):
    booking = store.get_booking(booking_id)
    if not booking:
        abort(404)
    if booking["user_id"] != session["user_id"]:
        abort(403)
    notifications = store.get_booking_notifications(booking_id, session["user_id"])
    payments = store.get_booking_payments(booking_id, session["user_id"])
    route = build_estimated_route(
        booking["source"],
        booking.get("travel_details", {}).get("location") or booking["destination"],
        "TRANSIT" if booking["booking_type"] == "train" else "DRIVE",
    )
    return render_template(
        "booking_details.html",
        booking=booking,
        notifications=notifications,
        payments=payments,
        route=route,
        google_maps_browser_key=GOOGLE_MAPS_BROWSER_KEY,
    )


@app.route("/my-bookings")
@login_required
def my_bookings():
    category_filter = request.args.get("category", "all").lower()
    bookings = store.get_user_bookings(session["user_id"])
    if category_filter in {"bus", "train", "flight", "hotel"}:
        bookings = [b for b in bookings if b["booking_type"] == category_filter]
    return render_template(
        "my_bookings.html", bookings=bookings, active_category=category_filter
    )


@app.route("/cancel-booking/<booking_id>", methods=["POST"])
@login_required
def cancel_booking(booking_id):
    verify_csrf()
    user = store.get_user_by_id(session["user_id"])
    try:
        booking = store.cancel_booking(booking_id, session["user_id"])
    except PermissionError:
        abort(403)

    store.record_and_send_notification(user, booking, "BOOKING_CANCELLATION")
    flash(f"Booking {booking_id} has been cancelled.", "success")
    return redirect(url_for("booking_details", booking_id=booking_id))


# ---------------------------------------------------------------------------
# Feature 1-4 JSON REST APIs (Payments, Pricing, Providers, Google Maps)
# ---------------------------------------------------------------------------
@app.route("/api/payments/create", methods=["POST"])
def api_payments_create():
    if "user_id" not in session:
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    if any(k in data for k in ("card_number", "cvv", "upi_pin", "pin")):
        return jsonify({"error": "Never send card numbers, CVV, or UPI PINs."}), 400
    booking = store.get_booking(str(data.get("booking_id", "")).strip())
    if not booking or booking["user_id"] != session["user_id"]:
        return jsonify({"error": "Booking not found."}), 404
    gateway = str(data.get("gateway", "Paytm")).strip()
    tx = store.create_payment_tx(booking, gateway)
    return jsonify({"payment": tx, "redirect_url": url_for("payment_checkout", booking_id=booking["booking_id"])}), 201


@app.route("/api/payments/verify", methods=["POST"])
def api_payments_verify():
    if "user_id" not in session:
        return jsonify({"error": "Authentication required."}), 401
    data = request.get_json(silent=True) or {}
    pid = str(data.get("payment_id", "")).strip()
    sig = str(data.get("signature", "")).strip()
    outcome = str(data.get("outcome", "SUCCESS")).strip().upper()
    tx = store.get_payment(pid)
    if not tx or tx["user_id"] != session["user_id"]:
        return jsonify({"error": "Payment transaction not found."}), 404
    expected = store._sign_payment(tx["payment_id"], tx["gateway_order_id"], float(tx["amount"]), tx["gateway"])
    if not sig or not hmac.compare_digest(sig, expected):
        return jsonify({"error": "Invalid signature."}), 400
    tx, booking = store.resolve_payment_tx(pid, outcome, "CLIENT_VERIFY")
    if outcome == "SUCCESS" and booking:
        user = store.get_user_by_id(session["user_id"])
        store.record_and_send_notification(user, booking, "BOOKING_CONFIRMATION")
    return jsonify({"payment": tx, "booking": booking})


@app.route("/api/payments/webhook/paytm", methods=["POST"])
def api_payments_webhook_paytm():
    checksum = request.headers.get("X-Paytm-Checksum", "").strip()
    data = request.get_json(silent=True) or {}
    canonical = f"{data.get('payment_id')}|{data.get('gateway_order_id')}|{data.get('amount')}|{data.get('status')}"
    expected = hmac.new(PAYTM_MERCHANT_KEY.encode("utf-8"), canonical.encode("utf-8"), hashlib.sha256).hexdigest()
    if not checksum or not hmac.compare_digest(checksum, expected):
        return jsonify({"error": "Invalid Paytm webhook signature."}), 401
    outcome = "SUCCESS" if str(data.get("status", "")).upper() in ("SUCCESS", "TXN_SUCCESS") else "FAILED"
    tx, booking = store.resolve_payment_tx(str(data.get("payment_id")), outcome, "WEBHOOK_PAYTM")
    if not tx:
        return jsonify({"error": "Payment not found."}), 404
    return jsonify({"ok": True, "payment": tx, "booking": booking})


@app.route("/api/payments/webhook/phonepe", methods=["POST"])
def api_payments_webhook_phonepe():
    x_verify = request.headers.get("X-Verify", "").strip()
    data = request.get_json(silent=True) or {}
    b64 = str(data.get("response", "")).strip()
    sha = hashlib.sha256(f"{b64}/pg/v1/pay{PHONEPE_SALT_KEY}".encode("utf-8")).hexdigest()
    expected = f"{sha}###{PHONEPE_SALT_INDEX}"
    if not x_verify or not hmac.compare_digest(x_verify, expected):
        return jsonify({"error": "Invalid PhonePe X-Verify signature."}), 401
    decoded = json.loads(base64.b64decode(b64).decode("utf-8"))
    outcome = "SUCCESS" if str(decoded.get("status", "")).upper() in ("SUCCESS", "PAYMENT_SUCCESS") else "FAILED"
    tx, booking = store.resolve_payment_tx(str(decoded.get("payment_id")), outcome, "WEBHOOK_PHONEPE")
    if not tx:
        return jsonify({"error": "Payment not found."}), 404
    return jsonify({"ok": True, "payment": tx, "booking": booking})


@app.route("/api/payments/<payment_id>")
def api_get_payment(payment_id):
    if "user_id" not in session:
        return jsonify({"error": "Authentication required."}), 401
    tx = store.get_payment(payment_id)
    if not tx or tx["user_id"] != session["user_id"]:
        return jsonify({"error": "Payment not found."}), 404
    return jsonify({"payment": tx, "booking": store.get_booking(tx["booking_id"])})


@app.route("/api/payments/<payment_id>/refund", methods=["POST"])
def api_refund_payment(payment_id):
    if "user_id" not in session:
        return jsonify({"error": "Authentication required."}), 401
    try:
        tx, booking = store.refund_payment_tx(payment_id, session["user_id"])
    except (PermissionError, ValueError) as exc:
        return jsonify({"error": str(exc)}), 400
    if booking:
        user = store.get_user_by_id(session["user_id"])
        store.record_and_send_notification(user, booking, "PAYMENT_REFUND")
    return jsonify({"payment": tx, "booking": booking})


@app.route("/api/pricing/categories")
def api_pricing_categories():
    cat = request.args.get("category", "").strip().lower()
    items = store.list_inventory(cat)
    counts = {"BUDGET": 0, "STANDARD": 0, "PREMIUM": 0, "LUXURY": 0}
    for it in items:
        counts[it.get("pricing_category", "STANDARD")] += 1
    return jsonify({"categories": ["BUDGET", "STANDARD", "PREMIUM", "LUXURY"], "thresholds": PRICING_THRESHOLDS, "counts": counts, "is_sample_pricing": True})


@app.route("/api/pricing/filter")
def api_pricing_filter():
    cat = request.args.get("category", "").strip().lower()
    items = store.list_inventory(cat)
    filtered = _apply_pricing_and_sort(items, request.args)
    return jsonify({"items": filtered, "count": len(filtered), "is_sample_pricing": True})


@app.route("/api/pricing/sort")
def api_pricing_sort():
    cat = request.args.get("category", "").strip().lower()
    order = request.args.get("order", "price_asc").strip()
    items = store.list_inventory(cat)
    args = {"sort": order}
    sorted_items = _apply_pricing_and_sort(items, args)
    return jsonify({"order": order, "items": sorted_items, "count": len(sorted_items)})


@app.route("/api/providers")
def api_providers():
    cat = request.args.get("category", "").strip().lower()
    all_providers = list(OFFICIAL_PROVIDERS.values())
    if cat:
        all_providers = [p for p in all_providers if p["travel_type"] == cat]
    return jsonify({"providers": all_providers})


@app.route("/api/providers/<provider_id>")
def api_provider_detail(provider_id):
    p = OFFICIAL_PROVIDERS.get(provider_id)
    if not p:
        return jsonify({"error": "Provider not found."}), 404
    return jsonify({"provider": p})


@app.route("/api/travel/<travel_id>/official-booking-link")
def api_official_booking_link(travel_id):
    raw_item = store.get_inventory_item(travel_id)
    if not raw_item:
        return jsonify({"error": "Travel listing not found."}), 404
    item = enrich_inventory_item(raw_item)
    provider = OFFICIAL_PROVIDERS.get(item["provider_id"], OFFICIAL_PROVIDERS["PRV-KPN"])
    official_url = build_safe_official_url(
        provider["official_provider_url"],
        provider["deep_link_supported"],
        {
            "source": request.args.get("source", item.get("source", "")),
            "destination": request.args.get("destination", item.get("destination", "")),
            "date": request.args.get("date", item.get("travel_date", "")),
        },
    )
    click = store.log_referral_click(session.get("user_id"), item, provider, official_url)
    return jsonify({
        "travel_id": item["inventory_id"],
        "provider_id": provider["provider_id"],
        "provider_name": provider["provider_name"],
        "booking_partner_label": provider["booking_partner_label"],
        "deep_link_supported": provider["deep_link_supported"],
        "official_url": official_url,
        "notice": provider["disclaimer"],
        "referral_id": click["referral_id"],
    })


@app.route("/api/maps/route", methods=["POST"])
def api_maps_route():
    data = request.get_json(silent=True) or {}
    origin = str(data.get("origin", "")).strip()
    destination = str(data.get("destination", "")).strip()
    mode = str(data.get("travel_mode", "DRIVE")).strip().upper()
    waypoints = data.get("waypoints") or []
    if not origin or not destination:
        return jsonify({"error": "Origin and destination are required."}), 400
    return jsonify({"route": build_estimated_route(origin, destination, mode, waypoints)})


@app.route("/api/maps/distance")
def api_maps_distance():
    origin = request.args.get("origin", "").strip()
    destination = request.args.get("destination", "").strip()
    mode = request.args.get("mode", "DRIVE").strip().upper()
    if not origin or not destination:
        return jsonify({"error": "Origin and destination are required."}), 400
    route = build_estimated_route(origin, destination, mode)
    return jsonify(route)


@app.route("/api/maps/places")
def api_maps_places():
    q = request.args.get("q", "").strip().lower()
    matched = [
        {"place_id": f"hub-{h['name'].lower()}", "description": h["name"], "lat": h["lat"], "lng": h["lng"]}
        for h in CITY_HUBS
        if not q or q in h["name"].lower() or any(q in a for a in h["aliases"])
    ]
    return jsonify({"places": matched})


@app.route("/api/maps/journey/<booking_id>")
def api_maps_journey(booking_id):
    if "user_id" not in session:
        return jsonify({"error": "Authentication required."}), 401
    booking = store.get_booking(booking_id)
    if not booking or booking["user_id"] != session["user_id"]:
        return jsonify({"error": "Booking not found."}), 404
    route = build_estimated_route(
        booking["source"],
        booking.get("travel_details", {}).get("location") or booking["destination"],
        "TRANSIT" if booking["booking_type"] == "train" else "DRIVE",
    )
    return jsonify({"booking_id": booking_id, "route": route})


@app.route("/api/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "service": "TravelGo",
            "storage": "dynamodb" if store.use_aws else "local_demo",
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug_mode = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug_mode)
