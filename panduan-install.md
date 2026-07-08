# Panduan Instalasi BeExpress di Windows VPS

## Prasyarat
- Windows Server 2019/2022 (atau Windows 10/11)
- Node.js v18+ (https://nodejs.org)
- MySQL / XAMPP (https://www.apachefriends.org)
- Nginx untuk Windows (https://nginx.org/en/download.html)
- Git (opsional)

---

## 1. Install Node.js

1. Download Node.js LTS dari https://nodejs.org
2. Jalankan installer, centang **"Add to PATH"**
3. Verifikasi:
```cmd
node -v
npm -v
```

## 2. Install MySQL / XAMPP

### Opsi A: XAMPP (Mudah)
1. Download XAMPP dari https://www.apachefriends.org
2. Install, jalankan XAMPP Control Panel
3. Start **Apache** + **MySQL**
4. Buka http://localhost/phpmyadmin
5. Buat database baru: `beexpress`

### Opsi B: MySQL Standalone
1. Download MySQL Installer dari https://dev.mysql.com
2. Install MySQL Server + Workbench
3. Buat database:
```sql
CREATE DATABASE beexpress;
CREATE USER 'beemo'@'localhost' IDENTIFIED BY 'password';
GRANT ALL PRIVILEGES ON beexpress.* TO 'beemo'@'localhost';
FLUSH PRIVILEGES;
```

## 3. Setup Project

### Cara A: Copy dari Folder Lokal
```cmd
# Copy folder project ke C:\beexpress
xcopy /E /I C:\xampp\htdocs\beexpress C:\beexpress
cd C:\beexpress
```

### Cara B: Clone dari GitHub
```cmd
git clone https://github.com/username/beexpress.git
cd beexpress
```

## 4. Install Dependencies

```cmd
npm install
npx prisma generate
npx prisma db push
npx prisma db seed
```

## 5. Buat File .env

Buat file `C:\beexpress\.env`:

```
DATABASE_URL=mysql://root:@localhost:3306/beexpress
NEXTAUTH_SECRET=Mono@1979
NEXTAUTH_URL=http://localhost:3000
```

## 6. Build & Test

```cmd
npm run build
npm run dev
```

Buka http://localhost:3000 — login:
- superadmin@cargo.id / password123

## 7. Setup PM2 (Auto Start saat Windows Restart)

```cmd
npm install -g pm2 pm2-windows-service
pm2-service-install
```

Ikuti prompt:
- PM2 service name: (Enter — default)
- PM2 service description: (Enter — default)  
- PM2 display name: (Enter — default)
- PM2 environment variables: (Enter — kosong)
- PM2 user account: pilih **LocalSystem**
- Password: (kosong — Enter)

Verifikasi: buka `services.msc` → cari **PM2** → Running

Jalankan aplikasi:
```cmd
cd C:\beexpress
pm2 start npm --name "beexpress" -- start
pm2 save
```

## 8. Setup Nginx (Reverse Proxy)

### 8a. Download & Extract Nginx
1. Download https://nginx.org/en/download.html (Stable version)
2. Extract ke `C:\nginx`

### 8b. Konfigurasi
Edit `C:\nginx\conf\nginx.conf`:

```nginx
server {
    listen 80;
    server_name domain-anda.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /_next/static/ {
        proxy_pass http://localhost:3000;
        proxy_cache_valid 200 365d;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    location /uploads/ {
        alias C:/beexpress/public/uploads/;
    }

    client_max_body_size 10M;
}
```

### 8c. Jalankan Nginx
```cmd
cd C:\nginx
start nginx
```

### 8d. Nginx sebagai Windows Service (otomatis start)
Download **WinSW** (https://github.com/winsw/winsw/releases):
```cmd
# Copy winsw.exe ke C:\nginx\nginx-service.exe
# Buat C:\nginx\nginx-service.xml:

<service>
  <id>nginx</id>
  <name>nginx</name>
  <description>nginx web server</description>
  <executable>C:\nginx\nginx.exe</executable>
  <arguments>-p C:\nginx</arguments>
  <logpath>C:\nginx\logs</logpath>
  <logmode>roll</logmode>
  <startargument>-p</startargument>
  <startargument>C:\nginx</startargument>
  <stopexecutable>C:\nginx\nginx.exe</stopexecutable>
  <stoparguments>-s quit</stoparguments>
</service>

# Install service
C:\nginx\nginx-service.exe install
C:\nginx\nginx-service.exe start
```

## 9. Setup SSL (HTTPS) dengan Certbot

```cmd
# Download Certbot untuk Windows
# https://certbot.eff.org/instructions?ws=nginx&os=windows

certbot --nginx -d domain-anda.com
```

## 10. Firewall Rules

```cmd
# Buka port 80 dan 443
netsh advfirewall firewall add rule name="HTTP" dir=in action=allow protocol=TCP localport=80
netsh advfirewall firewall add rule name="HTTPS" dir=in action=allow protocol=TCP localport=443
```

---

## Troubleshooting

### "Port 3000 sudah dipakai"
```cmd
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### "MySQL connection refused"
- Pastikan MySQL running (XAMPP Control Panel)
- Cek port: `netstat -ano | findstr :3306`

### "PM2 tidak start"
```cmd
pm2 kill
pm2 start npm --name "beexpress" -- start
pm2 save
```

### "Nginx error"
```cmd
C:\nginx\nginx.exe -t   # cek konfigurasi
C:\nginx\nginx.exe -s reload  # reload config
```

### "Aplikasi Error"
```cmd
cd C:\beexpress
pm2 logs   # lihat log error
```

---

## Login

- **URL:** http://localhost:3000 atau https://domain-anda.com
- **Superadmin:** superadmin@cargo.id / password123
- **Admin Ops:** adminops@cargo.id / password123
- **Finance:** finance@cargo.id / password123
- **Customer:** customer@cargo.id / password123

---

## Ringkasan Service yang Running

| Service | Port | Cara Start |
|---------|------|------------|
| MySQL | 3306 | XAMPP Control Panel |
| Node.js (PM2) | 3000 | `pm2 start beexpress` |
| Nginx | 80/443 | `net start nginx` |
