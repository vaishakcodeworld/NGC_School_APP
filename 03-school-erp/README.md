# NexGenCodify — Complete School ERP (Edition 3)

Standalone Edition 3 Complete School ERP app for large schools & groups: Full Dashboard + CRM + HR & Payroll, Approval Workflows, Transport Fleet, Safety & Gatekeeper Pickup OTP, Library, Hostel, Inventory & Certificates.

## Self-Contained Standalone App
This folder is a **completely independent, self-hosted Next.js + Prisma application** with its own `src/`, `prisma/`, `data/` persistent SQLite database, backups, and security stack (scrypt passwords, HTTP-only signed sessions, RBAC, and Ed25519 signed offline licensing).

## Run Locally
```bash
npm run dev
```
Opens on `http://localhost:3003`.

## Production Build & Tests
```bash
npm test
npm run build
npm start
```
