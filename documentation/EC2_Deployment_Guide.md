# Amazon EC2 Deployment Guide (Ubuntu 24.04 LTS + Gunicorn + Nginx + HTTPS)

> **Security Note:** Never expose Flask's built-in development server (`flask run` / `app.run()`) directly to the public internet. Always run Gunicorn behind Nginx with HTTPS enabled.

## 1. Launch EC2 Instance
1. Open **EC2 → Instances → Launch instances**.
2. Name: `TravelGo-Web-Server`.
3. AMI: **Ubuntu Server 24.04 LTS** (64-bit x86).
4. Instance type: `t3.micro` (Free-tier eligible) or `t3.small`.
5. Key pair: Create or select an `.pem` SSH key pair.
6. Security Group Inbound Rules:
   - SSH (`22`) from **My IP**
   - HTTP (`80`) from `0.0.0.0/0` (for Let's Encrypt & HTTPS redirect)
   - HTTPS (`443`) from `0.0.0.0/0`
7. Under **Advanced details → IAM instance profile**, select `TravelGoEC2Role`.

## 2. Connect via SSH & Install Dependencies
```bash
chmod 400 travelgo-key.pem
ssh -i travelgo-key.pem ubuntu@<EC2_PUBLIC_IP>

sudo apt update && sudo apt upgrade -y
sudo apt install -y python3-pip python3-venv nginx certbot python3-certbot-nginx
```

## 3. Upload Project & Install Requirements
```bash
mkdir -p /home/ubuntu/TravelGo
# From local machine: scp -i travelgo-key.pem -r app.py requirements.txt .env.example templates ubuntu@<EC2_PUBLIC_IP>:/home/ubuntu/TravelGo/

cd /home/ubuntu/TravelGo
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env: set FLASK_ENV=production, USE_LOCAL_DEMO=false, FLASK_SECRET_KEY, SNS_TOPIC_ARN
```

## 4. Configure Gunicorn Systemd Service
Create `/etc/systemd/system/travelgo.service`:
```ini
[Unit]
Description=TravelGo Gunicorn Application
After=network.target

[Service]
User=ubuntu
Group=www-data
WorkingDirectory=/home/ubuntu/TravelGo
EnvironmentFile=/home/ubuntu/TravelGo/.env
ExecStart=/home/ubuntu/TravelGo/.venv/bin/gunicorn --workers 3 --bind 127.0.0.1:8000 app:app
Restart=always

[Install]
WantedBy=multi-user.target
```
Enable and start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now travelgo
sudo systemctl status travelgo
```

## 5. Configure Nginx Reverse Proxy & HTTPS
Create `/etc/nginx/sites-available/travelgo`:
```nginx
server {
    listen 80;
    server_name your-domain.example;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Enable site and issue TLS certificate:
```bash
sudo ln -s /etc/nginx/sites-available/travelgo /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.example
```

## 6. Verify Live Deployment
Visit `https://your-domain.example/api/health` and confirm `{"service": "TravelGo", "status": "ok", "storage": "dynamodb"}`.
