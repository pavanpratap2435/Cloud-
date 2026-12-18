# TravelGo – Cloud-Based Travel Booking Platform

---

## 1. Title Page

- **Project Title:** TravelGo – Cloud-Based Travel Booking Platform
- **Technology Stack:** Python 3, Flask, Boto3, HTML5/CSS3/JavaScript, Amazon EC2, Amazon DynamoDB, Amazon SNS, AWS IAM
- **Submitted By:** [Student Name / Group Members Placeholder]
- **Roll Numbers:** [University Roll Numbers Placeholder]
- **Department:** Department of Computer Science & Engineering
- **Institution:** [College / University Name Placeholder]
- **Academic Year:** 2026–2027

---

## 2. Certificate

> **BONAFIDE CERTIFICATE**
>
> This is to certify that the project report entitled **"TravelGo – Cloud-Based Travel Booking Platform"** is a bonafide work carried out by **[Student Name(s)]** in partial fulfillment of the requirements for the award of the degree in **Computer Science & Engineering** during the academic year **2026–2027**.
>
> **Project Guide:** _______________________  
> **Head of Department:** ___________________  
> **External Examiner:** ____________________

---

## 3. Declaration

We hereby declare that the project work entitled **"TravelGo – Cloud-Based Travel Booking Platform"** submitted to **[Institution Name]** is an original record of work carried out by our team under the supervision of **[Guide Name]**. All external references, frameworks, and cloud documentation have been duly acknowledged, and simulated demo modules (train availability, flight listings, and demo payment gateway) are explicitly identified.

---

## 4. Acknowledgement

We express our sincere gratitude to our project guide, Head of the Department, faculty members, and lab coordinators for their continuous guidance throughout the design, cloud integration, and testing phases of TravelGo.

---

## 5. Abstract

TravelGo is a unified cloud-native travel reservation web application built with Python Flask and Amazon Web Services (AWS). It enables registered users to search, filter, book, and cancel **Bus tickets** (with visual seat selection and double-booking prevention), **Train tickets** (demo availability), **Flight tickets** (demo inventory), and **Hotel rooms** (multi-criteria filters and Cash on Arrival eligibility). Persistent user, inventory, booking, and notification records are stored in **Amazon DynamoDB**, while **Amazon SNS** dispatches confirmation and cancellation email alerts only after successful database writes. The platform follows least-privilege **AWS IAM** instance roles and deploys behind Gunicorn and Nginx with TLS on **Amazon EC2**.

---

## 6. Introduction

Modern travellers routinely switch between fragmented applications to book intercity buses, trains, flights, and hotel accommodations. TravelGo consolidates these four travel categories into a single responsive web application designed around cloud scalability, atomic seat locking, and automated transactional email notifications.

---

## 7. Problem Statement

Traditional student and small-scale booking prototypes rely on local flat files or single-server relational databases without concurrency safeguards, cloud notifications, or IAM credential hygiene—leading to double-booked seats, lost booking records upon server restarts, and exposed AWS access keys.

---

## 8. Project Objectives

1. Build a unified web platform supporting Bus, Train, Flight, and Hotel reservations.
2. Implement secure user authentication using Werkzeug password hashing, Flask sessions, and CSRF tokens.
3. Prevent double-booking of bus seats using atomic conditional writes.
4. Integrate **Amazon DynamoDB** with Global Secondary Indexes (GSIs) for fast email and booking history queries.
5. Integrate **Amazon SNS** to publish booking confirmation and cancellation emails safely after database operations succeed.
6. Deploy securely on **Amazon EC2** using IAM instance roles, Gunicorn, Nginx, and HTTPS.

---

## 9. Existing System

Existing fragmented systems require separate logins for transport and lodging, frequently store credentials insecurely in `.env` files on servers, or lack transparent separation between academic demo datasets and live GDS/IRCTC APIs.

---

## 10. Proposed System

TravelGo introduces:
- Single-account unified booking workflow across 4 travel categories.
- Visual 24-seat bus map with atomic conflict detection.
- Clearly labelled demo train/flight listings and non-custodial demo payment gateway.
- Serverless NoSQL persistence in DynamoDB + decoupled email alerting via Amazon SNS.
- Automatic local JSON fallback (`USE_LOCAL_DEMO`) so developers can test locally prior to AWS provisioning.

---

## 11. System Requirements

The system supports cross-platform browsers (Chrome, Firefox, Edge, Safari) on desktop and mobile viewports and runs on Linux/macOS/Windows for local development or Amazon Linux 2023 / Ubuntu 24.04 LTS on EC2.

---

## 12. Software Requirements

- **Operating System:** Ubuntu 24.04 LTS / Amazon Linux 2023 (EC2) or Windows/macOS/Linux (Local)
- **Backend Runtime:** Python 3.11+, Flask 3.1, Boto3 1.35, Werkzeug 3.1, Gunicorn 23.0
- **Reverse Proxy:** Nginx with Certbot TLS
- **Cloud Services:** Amazon EC2, Amazon DynamoDB, Amazon SNS, AWS IAM
- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Jinja2 Templates (`templates/`)

---

## 13. Hardware Requirements

- **Cloud Compute:** AWS EC2 `t3.micro` or `t3.small` (1–2 vCPU, 1–2 GB RAM, 16 GB EBS gp3)
- **Client Device:** Any smartphone, tablet, or desktop with 2 GB+ RAM and modern browser

---

## 14. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| Frontend | HTML5, CSS3, JS, Jinja2 | Responsive UI inside `templates/` |
| Backend | Python 3, Flask, Werkzeug | Routing, CSRF, password hashing, sessions |
| Database | Amazon DynamoDB (`boto3`) | Persistent NoSQL tables & GSIs |
| Notifications | Amazon SNS (`boto3`) | Confirmation & cancellation emails |
| Hosting | Amazon EC2 + Gunicorn + Nginx | Production WSGI serving & HTTPS |
| Security | AWS IAM Role | Keyless least-privilege AWS access |

---

## 15. System Architecture

```mermaid
flowchart LR
    User["User Browser (Desktop / Mobile)"] -->|HTTPS 443| Nginx["Nginx Reverse Proxy + TLS"]
    Nginx -->|Unix Socket / HTTP 8000| Gunicorn["Gunicorn WSGI Server"]
    Gunicorn --> Flask["Flask App (app.py)"]
    Flask -->|IAM Role / Boto3| DDB["Amazon DynamoDB\n(Users, Bookings, Inventory, Notifications)"]
    Flask -->|IAM Role / Boto3| SNS["Amazon SNS\n(TravelGo-Booking-Notifications)"]
    SNS -->|Email| Subscriber["User / Admin Email Inbox"]
```

---

## 16. Data Flow Diagram (DFD) & Application Workflow

```mermaid
flowchart TD
    A["Visitor Opens TravelGo /"] --> B{"Authenticated?"}
    B -->|No| C["Register (/register) or Login (/login)"]
    C -->|Hash Password & Write TravelGoUsers| D["Protected Dashboard (/dashboard)"]
    B -->|Yes| D
    D --> E["Search Buses / Trains / Flights / Hotels"]
    E --> F["Select Seats / Class / Room + Demo Payment"]
    F --> G["Atomic Write to TravelGoInventory & TravelGoBookings"]
    G -->|Write Succeeds| H["Publish to Amazon SNS + Log TravelGoNotifications"]
    H --> I["Render Booking Summary (/booking/<id>)"]
    I -->|Cancel Requested| J["Update Status CANCELLED & Release Seats"]
    J --> H
```

---

## 17. Use Case Diagram & User Booking Workflow

```mermaid
sequenceDiagram
    actor U as Traveller
    participant F as Flask Backend (app.py)
    participant D as DynamoDB
    participant S as Amazon SNS

    U->>F: POST /book (inventory_id, seats, payment_method)
    F->>F: Validate CSRF token, session & inputs
    F->>D: Conditional Update TravelGoInventory (available_seats >= qty & seat free)
    alt Seat Already Booked
        D-->>F: ConditionalCheckFailedException
        F-->>U: Flash error "Seat already booked"
    else Reservation Succeeds
        F->>D: PutItem TravelGoBookings (status=CONFIRMED)
        D-->>F: 200 OK
        F->>S: Publish Booking Confirmation Email
        F->>D: PutItem TravelGoNotifications
        F-->>U: Redirect to /booking/<booking_id>
    end
```

---

## 18. Database Design

TravelGo uses a single-partition-per-entity NoSQL schema across four DynamoDB tables with two Global Secondary Indexes (GSIs):
1. `TravelGoUsers` (`user_id` PK, GSI `email-index` on `email`)
2. `TravelGoBookings` (`booking_id` PK, GSI `user_id-created_at-index` on `user_id` + `created_at`)
3. `TravelGoInventory` (`inventory_id` PK)
4. `TravelGoNotifications` (`notification_id` PK)

---

## 19. DynamoDB Table Descriptions

Detailed attribute schemas, capacity modes, and AWS Console steps are provided in `documentation/DynamoDB_Design.md`.

---

## 20. AWS Service Integration

```mermaid
flowchart TB
    EC2["Amazon EC2 Instance\n(IAM Instance Profile: TravelGoEC2Role)"]
    IAM["AWS IAM Policy\nLeast-Privilege DynamoDB + SNS"]
    DDB1["TravelGoUsers"]
    DDB2["TravelGoBookings"]
    DDB3["TravelGoInventory"]
    DDB4["TravelGoNotifications"]
    SNS["Amazon SNS Topic\nTravelGo-Booking-Notifications"]

    IAM -.->|Attached to| EC2
    EC2 -->|Query / PutItem / UpdateItem| DDB1
    EC2 -->|PutItem / Query GSI / UpdateItem| DDB2
    EC2 -->|Scan / Conditional UpdateItem| DDB3
    EC2 -->|PutItem / Scan| DDB4
    EC2 -->|sns:Publish| SNS
```

---

## 21. Frontend Implementation

All 14 HTML templates reside inside `templates/` with zero external `static/` directory. Shared layout, typography (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`), responsive CSS grid rules, and interactive seat-map JavaScript are embedded cleanly inside the HTML templates.

---

## 22. Backend Implementation

All backend logic lives in `app.py` with clean separation between route handlers, security validators (`verify_csrf`, `@login_required`), and the `TravelGoStore` persistence abstraction supporting both live Boto3 AWS services and local JSON demo storage.

---

## 23. Testing and Results

Full functional, security, and integration test cases (16+ scenarios covering auth, seat locking, cancellation, SNS failure isolation, and unauthorized access) are documented in `documentation/Testing_Guide.md`.

---

## 24. Security Implementation

- **Password Storage:** PBKDF2-HMAC-SHA256 / scrypt salting via Werkzeug (`generate_password_hash`), never plain text.
- **Session & CSRF:** `HttpOnly` session cookies + per-session CSRF token validation on all mutating POST routes.
- **Authorization:** Resource-ownership check (`booking["user_id"] == session["user_id"]`) returns HTTP 403 on unauthorized access.
- **Credential Hygiene:** EC2 IAM instance role eliminates hardcoded AWS access keys; demo payment gateway never collects card numbers or CVV.

---

## 25. Advantages

1. Unified multi-modal booking interface.
2. Serverless database scaling via DynamoDB On-Demand capacity.
3. Reliable email notifications decoupled from booking integrity.
4. Zero-cost local fallback mode for rapid student development.

---

## 26. Limitations

1. Train and flight inventories are static demo datasets rather than live IRCTC/GDS feeds.
2. Payment module is a non-transactional demo gateway.
3. Amazon SNS standard email topics broadcast to verified topic subscribers unless paired with SES for arbitrary user inboxes.

---

## 27. Future Enhancements

1. Integrate Amazon SES for individualized HTML ticket PDFs per user email.
2. Add Razorpay/Stripe sandbox webhook verification.
3. Integrate live IRCTC/Amadeus travel partner APIs.
4. Add Amazon CloudWatch Logs and automated SNS billing alarms.

---

## 28. Conclusion

TravelGo successfully demonstrates how a modular Python Flask application can leverage Amazon DynamoDB, Amazon SNS, AWS IAM, and Amazon EC2 to deliver a responsive, concurrency-safe, and cloud-deployable travel booking experience.

---

## 29. References

1. Flask Documentation – https://flask.palletsprojects.com/
2. Boto3 AWS SDK for Python – https://boto3.amazonaws.com/v1/documentation/api/latest/index.html
3. Amazon DynamoDB Developer Guide – https://docs.aws.amazon.com/amazondynamodb/
4. Amazon SNS Developer Guide – https://docs.aws.amazon.com/sns/
5. Gunicorn & Nginx Deployment Guide – https://docs.gunicorn.org/
