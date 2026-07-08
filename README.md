# Beesmart Cargo Express

ERP ekspedisi & kargo modern dengan tracking real-time, akuntansi double-entry, dan integrasi API.

## Stack

- **Framework:** Next.js 16 (App Router)
- **UI:** Tailwind CSS + shadcn/ui + Framer Motion
- **Database:** MySQL + Prisma ORM
- **Auth:** NextAuth.js

## Persiapan

```bash
# clone & install
git clone <repo-url>
cd trialbeexpress
npm install

# database
cp .env.example .env   # isi DATABASE_URL dan NEXTAUTH_SECRET
npm run setup           # prisma generate + migrate

# seed data (demo)
npx tsx prisma/seed.ts
```

## Menjalankan

| Mode | Perintah |
|------|----------|
| Development | `npm run dev` |
| Production | `npm run start:prod` |
| Production (langsung) | `npm start` |

Server berjalan di `http://localhost:3000`.

### Akun Demo

| Role | Email | Password |
|------|-------|----------|
| Super Admin | superadmin@cargo.id | password123 |
| Admin Ops | adminops@cargo.id | password123 |
| Finance | finance@cargo.id | password123 |
| Customer | customer@cargo.id | password123 |

## Deploy

```bash
npm run start:prod
```

Atau via PM2:

```bash
npm i -g pm2
pm2 start start.sh --name beexpress
```

## Environment

| Variable | Contoh |
|----------|--------|
| `DATABASE_URL` | `mysql://user:pass@host:3306/beexpress` |
| `NEXTAUTH_SECRET` | `random-secret` |
| `NEXTAUTH_URL` | `http://localhost:3000` |
