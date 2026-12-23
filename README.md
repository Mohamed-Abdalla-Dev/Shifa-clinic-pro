# Shifa Smart Clinic Pro | عيادة الشفاء الذكية

An enterprise-grade, bilingual (**Arabic RTL / English LTR**) medical clinic booking & reception operations platform built with **Next.js 16 (Cache Components / PPR)**, **React 19**, **TypeScript**, **Drizzle ORM**, **Neon PostgreSQL**, **Better Auth**, and **Private Vercel Blob**.

## Core Capabilities

- **Zero Double-Booking & Collision-Resistant Booking Refs:**
  - PostgreSQL partial unique index on `(doctor_id, appointment_date, time_slot) WHERE status NOT IN ('cancelled', 'no_show')` guarantees atomic slot locking while automatically freeing cancelled/no-show slots.
  - Cryptographic Crockford Base32 booking references (`SHF-YYMM-XXXXXX`, `32^6 > 1B` unique refs/month) with automatic constraint-aware retry.
- **Timezone-Aware Flexible Schedules (`Africa/Tripoli`):**
  - Per-doctor working hours, optional midday break window, custom consultation duration (`15/20/30/45/60` min), follow-up pricing, and date-specific Time-Off / Holiday blocks.
  - Automatic past-slot filtering and configurable booking window (`7–30` days).
- **Digital QR Tickets & Patient Self-Service:**
  - Printable QR ticket, one-click RFC 5545 `.ics` calendar download, WhatsApp clinic confirmation, and phone-verified self-cancellation / rescheduling within cutoff policy.
  - Privacy-hardened `/lookup` requiring both Booking Reference + last 7 digits of phone number.
- **Clinic Reception & Operations Console (`/admin`):**
  - Live analytics dashboard (Today's Visits, Active Queue, Paid Revenue, 30-Day No-Show Rate, 7-Day `Recharts` trend).
  - Reception Queue with 7-stage lifecycle (`pending` → `confirmed` → `checked_in` → `in_progress` → `completed` / `no_show` / `cancelled`), Quick Walk-In / Phone Booking, immutable `feeSnapshot` billing, Returning Patient badges, and decoupled one-click WhatsApp status & reminder links (`src/lib/whatsapp.ts`).
  - Auto-indexed Patients Directory (`/admin/patients`) with visit history, no-show counter, and persistent reception notes.
  - Dynamic Clinic Settings (`/admin/settings`) with instant `updateTag` cache invalidation.

## Local Development

```bash
pnpm install
pnpm run db:push
pnpm run db:seed
pnpm run dev
```
