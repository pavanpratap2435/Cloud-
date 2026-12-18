# Amazon SNS Setup Guide (`TravelGo-Booking-Notifications`)

TravelGo publishes booking confirmation and cancellation messages to Amazon Simple Notification Service (SNS) after DynamoDB writes succeed.

## 1. Create the SNS Topic
1. Open **AWS Console → Simple Notification Service (SNS) → Topics → Create topic**.
2. Type: **Standard**.
3. Name: `TravelGo-Booking-Notifications`.
4. Display name: `TravelGo Alerts`.
5. Click **Create topic** and copy the resulting **ARN** (e.g., `arn:aws:sns:ap-south-1:123456789012:TravelGo-Booking-Notifications`).

## 2. Create & Verify an Email Subscription
1. Inside the `TravelGo-Booking-Notifications` topic, click **Create subscription**.
2. Protocol: **Email**.
3. Endpoint: Enter your notification inbox email address.
4. Click **Create subscription**.
5. Open your email inbox, find the message from **AWS Notifications**, and click **Confirm subscription**. The status in AWS Console will change from *Pending confirmation* to *Confirmed*.

## 3. Connect SNS with Flask
Set `SNS_TOPIC_ARN` in `.env` to the copied ARN. In `app.py`, `record_and_send_notification()` wraps `self.sns.publish(...)` in a `try/except (ClientError, BotoCoreError)` block so transient SNS failures are logged to `TravelGoNotifications` (`SNS_FAILED`) without rolling back or corrupting a confirmed DynamoDB booking.

## 4. Test SNS Delivery
```bash
python3 -c "import boto3, os; sns = boto3.client('sns', region_name='ap-south-1'); print(sns.publish(TopicArn=os.environ['SNS_TOPIC_ARN'], Subject='TravelGo Test', Message='SNS connectivity verified.'))"
```
