---
description: How to deploy tutor-mate to tutor.yedatech.com.co on Hostinger VPS
---

# Deploy tutor-mate to VPS

// turbo-all

## Prerequisites
- SSH access to Hostinger VPS
- DNS record `tutor` → VPS IP already configured in Hostinger panel
- GitHub repo: https://github.com/MateoVR13/tutor-mate.git

## Steps (run on VPS via SSH)

1. Clone the repository
```bash
cd /var/www
git clone https://github.com/MateoVR13/tutor-mate.git tutor-mate
cd tutor-mate
```

2. Create the .env file
```bash
cat > .env << 'EOF'
DATABASE_URL="file:./prisma/tutor.db"
NEXTAUTH_SECRET="$(openssl rand -base64 32)"
NEXTAUTH_URL="https://tutor.yedatech.com.co"
GEMINI_API_KEY="AIzaSyDkxqzaAOR5Iu-0jjq3W01xKYHBgFFeFdM"
OPENROUTER_API_KEY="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"
OPENROUTER_MODEL="google/gemini-2.0-flash-001"
ADMIN_PASSWORD="admin2025"
TEACHER_ACCESS_CODE="YEDAPROF2025"
EOF
```

3. Install, generate Prisma client, push schema, and build
```bash
npm install
npx prisma generate
npx prisma db push
npm run build
```

4. Start with PM2 on port 3002
```bash
PORT=3002 pm2 start npm --name "tutor-mate" -- start -- -p 3002
pm2 save
```

5. Create Nginx config
```bash
cat > /etc/nginx/sites-available/tutor.yedatech.com.co << 'EOF'
server {
    listen 80;
    server_name tutor.yedatech.com.co;
    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
    }
}
EOF
ln -s /etc/nginx/sites-available/tutor.yedatech.com.co /etc/nginx/sites-enabled/
nginx -t && systemctl restart nginx
```

6. Install SSL certificate
```bash
certbot --nginx -d tutor.yedatech.com.co
```

7. Verify
```bash
curl -I https://tutor.yedatech.com.co
pm2 logs tutor-mate --lines 10
```

## Update workflow
```bash
cd /var/www/tutor-mate
git pull origin main
npm install
npx prisma generate
npx prisma db push
npm run build
pm2 restart tutor-mate
```
