# Rinz Group Platform

Repository ini sekarang dipisah jelas:

- `frontend/` untuk interface React + Vite.
- `backend/` untuk API Express yang membaca Firestore atau fallback ke mock data.

## User Flow

1. User masuk ke `rinzgroup.com`.
2. Mereka melihat Rinz Group sebagai company portfolio.
3. Dari halaman utama, mereka memilih business unit atau partner.
4. Setiap entitas bisa dibuka lewat kartu di hub utama dan memiliki halaman detail sendiri via subdomain.

## Menjalankan Project

Install dependency per aplikasi:

```bash
npm --prefix frontend install
npm --prefix backend install
```

Jalankan di dua terminal:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

## Setup Env

Salin file contoh env berikut lalu isi credential asli:

```bash
backend/.env.example
frontend/.env.example
```

Backend memakai Firestore jika seluruh `FIREBASE_*` terisi. Kalau belum, API otomatis fallback ke mock data.

Cloudinary dipakai untuk render asset dari `cloudinary_public_id` atau `cloudinary_folder_path`. Untuk upload aman dari admin/client, backend sekarang menyediakan:

- `GET /api/config/public`
- `GET /api/config/status`
- `POST /api/admin/media/signature`

Field Cloudinary yang perlu diisi di backend:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_UPLOAD_FOLDER`

Field Firebase yang perlu diisi:

- `FIREBASE_API_KEY`
- `FIREBASE_AUTH_DOMAIN`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_STORAGE_BUCKET`
- `FIREBASE_MESSAGING_SENDER_ID`
- `FIREBASE_APP_ID`

## Kontrak Data

Backend menyediakan:

- `GET /api/site`
- `GET /api/people`
- `GET /api/news`
- `GET /api/news/:slug`
- `GET /api/portfolio`
- `GET /api/portfolio/:slug`
- `GET /api/config/public`
- `GET /api/config/status`
- `POST /api/admin/media/signature`

Firestore collection default yang dipakai:

- `portfolio_entries`
- `people`
- `news`

Field utama:

- `slug`
- `name`
- `tagline`
- `description`
- `industry`
- `kind` dengan nilai `business` atau `partner`
- `cloudinary_folder_path`
- `social_links`
