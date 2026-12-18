# AWS Setup Guide for TravelGo

Follow these steps to configure the AWS cloud services required by TravelGo in region `ap-south-1` (Mumbai) or your preferred AWS region.

## 1. Create an AWS Account & Enable MFA
1. Visit https://aws.amazon.com and create a free-tier eligible account.
2. Sign in as root user, open **IAM → Security credentials**, and enable Multi-Factor Authentication (MFA).
3. Create an administrative IAM user for console management rather than using the root account daily.

## 2. Provision Services in Order
1. **DynamoDB Tables** (`documentation/DynamoDB_Design.md`): Create `TravelGoUsers`, `TravelGoBookings`, `TravelGoInventory`, and `TravelGoNotifications` with their GSIs.
2. **Amazon SNS Topic** (`documentation/SNS_Setup_Guide.md`): Create `TravelGo-Booking-Notifications` and confirm your email subscription.
3. **IAM Role** (`documentation/IAM_Configuration.md`): Create `TravelGoEC2Role` with least-privilege permissions for those 4 tables and the SNS topic.
4. **Amazon EC2 Instance** (`documentation/EC2_Deployment_Guide.md`): Launch Ubuntu 24.04 LTS, attach `TravelGoEC2Role`, configure `.env`, and serve Flask via Gunicorn + Nginx + HTTPS.

## 3. Environment Variable Mapping
In `/home/ubuntu/TravelGo/.env` on EC2:
```env
FLASK_ENV=production
FLASK_SECRET_KEY=<generate-64-char-random-hex>
USE_LOCAL_DEMO=false
AWS_REGION=ap-south-1
DYNAMODB_USERS_TABLE=TravelGoUsers
DYNAMODB_BOOKINGS_TABLE=TravelGoBookings
DYNAMODB_INVENTORY_TABLE=TravelGoInventory
DYNAMODB_NOTIFICATIONS_TABLE=TravelGoNotifications
SNS_TOPIC_ARN=arn:aws:sns:ap-south-1:<YOUR_ACCOUNT_ID>:TravelGo-Booking-Notifications
```
