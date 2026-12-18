# AWS IAM Least-Privilege Configuration

Never store long-lived `AWS_ACCESS_KEY_ID` or `AWS_SECRET_ACCESS_KEY` credentials in code or on your EC2 server. Attach an IAM Role directly to the EC2 instance.

## 1. Create Least-Privilege Policy (`TravelGoAppPolicy`)
Open **IAM → Policies → Create policy → JSON** and paste (replacing `<REGION>` and `<ACCOUNT_ID>`):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "TravelGoDynamoDBAccess",
      "Effect": "Allow",
      "Action": [
        "dynamodb:DescribeTable",
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:BatchWriteItem",
        "dynamodb:Query",
        "dynamodb:Scan"
      ],
      "Resource": [
        "arn:aws:dynamodb:<REGION>:<ACCOUNT_ID>:table/TravelGoUsers",
        "arn:aws:dynamodb:<REGION>:<ACCOUNT_ID>:table/TravelGoUsers/index/*",
        "arn:aws:dynamodb:<REGION>:<ACCOUNT_ID>:table/TravelGoBookings",
        "arn:aws:dynamodb:<REGION>:<ACCOUNT_ID>:table/TravelGoBookings/index/*",
        "arn:aws:dynamodb:<REGION>:<ACCOUNT_ID>:table/TravelGoInventory",
        "arn:aws:dynamodb:<REGION>:<ACCOUNT_ID>:table/TravelGoNotifications"
      ]
    },
    {
      "Sid": "TravelGoSNSPublish",
      "Effect": "Allow",
      "Action": [
        "sns:Publish"
      ],
      "Resource": "arn:aws:sns:<REGION>:<ACCOUNT_ID>:TravelGo-Booking-Notifications"
    }
  ]
}
```

## 2. Create EC2 IAM Role (`TravelGoEC2Role`)
1. Open **IAM → Roles → Create role**.
2. Trusted entity type: **AWS service** → Use case: **EC2**.
3. Attach `TravelGoAppPolicy` (and optionally `CloudWatchAgentServerPolicy` if shipping logs to CloudWatch).
4. Name the role `TravelGoEC2Role` and click **Create role**.
5. On your EC2 instance: **Actions → Security → Modify IAM role → Select `TravelGoEC2Role`**.
