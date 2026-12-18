# Amazon DynamoDB Design & Console Setup Guide

TravelGo uses 4 Amazon DynamoDB tables configured with **On-demand** capacity mode (ideal for unpredictable traffic and student free-tier budgets).

## Table Summary

| Table Name | Partition Key | Sort Key | Global Secondary Index |
| :--- | :--- | :--- | :--- |
| `TravelGoUsers` | `user_id` (String) | — | `email-index` (`email` PK) |
| `TravelGoBookings` | `booking_id` (String) | — | `user_id-created_at-index` (`user_id` PK, `created_at` SK) |
| `TravelGoInventory` | `inventory_id` (String) | — | — |
| `TravelGoNotifications` | `notification_id` (String) | — | — |

## Step-by-Step AWS Management Console Creation

### 1. Create `TravelGoUsers`
1. Open **DynamoDB → Tables → Create table**.
2. Table name: `TravelGoUsers`
3. Partition key: `user_id` (`String`).
4. Table settings: **Customize settings → On-demand**.
5. Under **Secondary indexes**, click **Create global index**:
   - Partition key: `email` (`String`)
   - Index name: `email-index`
   - Attribute projections: `All`
6. Click **Create table**.

### 2. Create `TravelGoBookings`
1. Click **Create table**.
2. Table name: `TravelGoBookings`
3. Partition key: `booking_id` (`String`).
4. Capacity mode: **On-demand**.
5. Create Global Secondary Index:
   - Partition key: `user_id` (`String`)
   - Sort key: `created_at` (`String`)
   - Index name: `user_id-created_at-index`
   - Attribute projections: `All`
6. Click **Create table**.

### 3. Create `TravelGoInventory`
1. Table name: `TravelGoInventory`, Partition key: `inventory_id` (`String`), On-demand capacity.
2. Note: `app.py` automatically seeds sample bus, train, flight, and hotel items into `TravelGoInventory` on first startup when empty.

### 4. Create `TravelGoNotifications`
1. Table name: `TravelGoNotifications`, Partition key: `notification_id` (`String`), On-demand capacity.

## Testing Connection from Python
```bash
python3 -c "import boto3; ddb = boto3.client('dynamodb', region_name='ap-south-1'); print(ddb.list_tables()['TableNames'])"
```
