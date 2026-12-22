# NexGenCodify — School CRM (Edition 2)

Standalone Edition 2 School CRM app for growing schools: Everything in Dashboard + 10-Stage Admission Enquiry Pipeline, Enrolment Conversion, Communication, Homework, Timetable, Standard Exams & Parent Portal.

## Self-Contained Standalone App
This folder is a **completely independent, self-hosted Next.js + Prisma application** with its own `src/`, `prisma/`, `data/` persistent SQLite database, backups, and security stack (scrypt passwords, HTTP-only signed sessions, RBAC, and Ed25519 signed offline licensing).

## Run Locally
```bash
npm run dev
```
Opens on `http://localhost:3002`.

## Production Build & Tests
```bash
npm test
npm run build
npm start
```
