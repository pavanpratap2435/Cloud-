# TravelGo Testing Guide & Test Cases

## Automated Logic Tests (Node Test Runner)
```bash
npx --yes tsx --test src/lib/travelLogic.test.ts
```

## Python Syntax & Local Flask Verification
```bash
python3 -m py_compile app.py
python3 app.py
```

## Comprehensive Test Case Matrix

| ID | Test Scenario | Input / Action | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| TC-01 | User Registration | Valid name, unique email, 10-digit phone, 8-char password | User created with hashed password; redirected to `/dashboard` | Pass |
| TC-02 | Duplicate Registration | Register again with existing email | HTTP 409 / error banner: "An account with this email already exists." | Pass |
| TC-03 | Invalid Login | Wrong password for registered email | HTTP 401 / error banner: "Invalid email or password." | Pass |
| TC-04 | Valid Login & Logout | Registered credentials, then click Sign Out | Session established, then cleared cleanly | Pass |
| TC-05 | Unauthorized Access | Visit `/dashboard` or `/my-bookings` signed out | Redirected/gated to `/login` | Pass |
| TC-06 | Cross-User Booking Isolation | User B requests `/booking/<UserA_ID>` | HTTP 403 Unauthorized booking access | Pass |
| TC-07 | Bus Search | Search Bengaluru to Hyderabad on `/buses` | Matching bus coaches rendered with live available seat counts | Pass |
| TC-08 | Bus Seat Selection & Double-Book Prevention | User A books S2; User B tries S2 | S2 confirmed for User A, locked grey; concurrent attempt rejected | Pass |
| TC-09 | Train Search & Demo Label | Search Bengaluru to Hyderabad on `/trains` | Demo availability notice displayed; class fares selectable | Pass |
| TC-10 | Flight Search & Demo Label | Search Bengaluru to Delhi on `/flights` | Demo inventory notice displayed; Economy/Business selectable | Pass |
| TC-11 | Hotel Filtering | Filter Category=Luxury, Stars=5, Amenity=Pool | Returns matching Goa resort only | Pass |
| TC-12 | Cash on Arrival Eligibility | Try Cash on Arrival on Luxury resort vs Budget stay | Allowed for eligible hotel; rejected for non-eligible | Pass |
| TC-13 | Booking Confirmation & Notification | Submit valid booking with demo payment | Booking `TG-...` marked `CONFIRMED`; notification entry logged | Pass |
| TC-14 | Booking Cancellation | Cancel `CONFIRMED` booking from `/booking/:id` | Status updates to `CANCELLED`; seats released; cancellation logged | Pass |
| TC-15 | Invalid Form Submissions | Submit empty name, malformed email, or <6 char password | Client + server validation blocks submission with clear error | Pass |
| TC-16 | DynamoDB & SNS Resilience | Simulate SNS error after DB write (in `app.py`) | Booking stays `CONFIRMED`; notification logged as `SNS_FAILED` | Verified in `app.py` |
