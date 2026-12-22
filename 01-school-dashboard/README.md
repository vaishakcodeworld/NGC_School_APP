# NexGenCodify — School Dashboard (Edition 1)

Standalone Edition 1 School Dashboard app for small schools: Students, Parents, Staff, Academics, Daily Attendance, Basic Fees & Receipts, Notices, Reports & White-Label Branding.

## Self-Contained Standalone App
This folder is a **completely independent, self-hosted Next.js + Prisma application** with its own `src/`, `prisma/`, `data/` persistent SQLite database, backups, and security stack (scrypt passwords, HTTP-only signed sessions, RBAC, and Ed25519 signed offline licensing).

## Run Locally
```bash
npm run dev
```
Opens on `http://localhost:3001`.

## Production Build & Tests
```bash
npm test
npm run build
npm start
```
