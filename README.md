# TravelGo – Cloud-Based Travel Booking Platform

TravelGo is a full-stack, cloud-ready travel booking web application for booking **Bus tickets**, **Train tickets**, **Flight tickets**, and **Hotel rooms**. It combines a **Python Flask** backend (`app.py`), responsive **Jinja2 HTML5/CSS3/JS** templates (`templates/`), **Amazon DynamoDB** persistence, **Amazon SNS** email notifications, and **Amazon EC2 + IAM** deployment support—plus a live **Node/Express/React** interactive preview for instant container evaluation.

## Features

- **User Authentication & Security**: Registration, login, logout, Werkzeug password hashing, CSRF protection, session cookies, and protected routes.
- **Bus Booking**: Visual interactive 24-seat bus layout with atomic seat locking so two users cannot book the same seat.
- **Train & Flight Booking**: Multi-class search and booking with explicit demo availability notices distinguishing sample listings from live railway/airline GDS APIs.
- **Hotel Booking**: Budget, Standard, Premium, and Luxury hotels with price range, star rating, location, and amenity filters, plus Cash on Arrival support for eligible properties.
- **Booking Management & SNS Alerts**: Unique booking IDs (`TG-...`), status tracking (`CONFIRMED`, `CANCELLED`), booking history, instant cancellation with seat release, and Amazon SNS email notifications.
- **Demo Payment Gateway**: Clearly labelled simulated checkout supporting UPI, Debit Card, Credit Card, Net Banking, and Cash on Arrival without collecting or storing real card/CVV secrets.

## Folder Structure

```text
TravelGo/
├── app.py
├── requirements.txt
├── .env.example
├── .gitignore
├── README.md
├── templates/
│   ├── base.html
│   ├── index.html
│   ├── register.html
│   ├── login.html
│   ├── dashboard.html
│   ├── buses.html
│   ├── trains.html
│   ├── flights.html
│   ├── hotels.html
│   ├── booking_details.html
│   ├── my_bookings.html
│   ├── profile.html
│   ├── about.html
│   └── contact.html
└── documentation/
    ├── Project_Report.md
    ├── AWS_Setup_Guide.md
    ├── DynamoDB_Design.md
    ├── SNS_Setup_Guide.md
    ├── IAM_Configuration.md
    ├── EC2_Deployment_Guide.md
    └── Testing_Guide.md
```

## Quick Start (Python Flask Local Demo)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python app.py
```

Open `http://127.0.0.1:5000` in your browser. When AWS credentials are not configured, `app.py` automatically uses a local JSON persistence store (`.travelgo_local_db.json`) so every feature works offline before deploying to AWS.

## AWS Setup & EC2 Deployment

See the step-by-step guides in `documentation/`:
- `documentation/AWS_Setup_Guide.md`
- `documentation/DynamoDB_Design.md`
- `documentation/SNS_Setup_Guide.md`
- `documentation/IAM_Configuration.md`
- `documentation/EC2_Deployment_Guide.md`
- `documentation/Testing_Guide.md`
- `documentation/Project_Report.md`
