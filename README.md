# NexGenCodify — White-Label School Management Platform (v5.1)

Three separate, self-contained standalone applications sharing a consistent database schema, security architecture (salted `scrypt` passwords, HMAC-SHA256 HTTP-only sessions, RBAC + record-level isolation, Ed25519 offline licensing), and unified multi-child Parent Dashboard:

1. **`01-school-dashboard`** (Port `3001`) — Entry-level app for small schools (Students, CSV Import, Parents/Siblings, Staff, Academics, Daily Attendance + Offline Queue, Fees & Receipts, Notices, Reports, Audit Logs, White-Label Branding & Backups).
2. **`02-school-crm`** (Port `3002`) — Mid-level app adding 10-Stage Admission Enquiry CRM, 1-Click Enrolment Conversion, Communication, Homework, Timetable, Standard Exams (CBSE Grades) & Parent Portal.
3. **`03-school-erp`** (Port `3003`) — Enterprise app adding HR/Payroll, Approval Workflows, Transport Fleet, Campus Safety & Gatekeeper (Pickup OTP), Library, Hostel, Inventory & SHA-256 Verified Certificates.

## Blueprint
Open `White_Label_School_App_Master_Plan.html` in any browser to view or print/export the full v5.1 architecture blueprint as PDF.

## Quick Start (Any App Folder)
```bash
cd 01-school-dashboard   # or 02-school-crm / 03-school-erp
npm install
npm run db:generate
npm run db:push
npm run dev
```
