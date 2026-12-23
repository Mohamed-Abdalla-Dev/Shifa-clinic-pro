import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ============================================================================
// Enums
// ============================================================================

export const appointmentStatusEnum = pgEnum("appointment_status", [
  "pending",
  "confirmed",
  "checked_in",
  "in_progress",
  "completed",
  "no_show",
  "cancelled",
]);

export const visitTypeEnum = pgEnum("visit_type", [
  "new_visit",
  "follow_up",
  "consultation",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "paid",
  "refunded",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cash",
  "card",
  "bank_transfer",
]);

export const bookingSourceEnum = pgEnum("booking_source", [
  "online",
  "walk_in",
  "phone",
]);

// ============================================================================
// 1. clinic_settings — Dynamic Clinic Identity, Contact & Booking Rules
// ============================================================================

export const clinicSettings = pgTable("clinic_settings", {
  id: serial("id").primaryKey(),
  nameAr: text("name_ar").notNull().default("عيادة الشفاء الذكية"),
  nameEn: text("name_en").notNull().default("Shifa Smart Clinic"),
  taglineAr: text("tagline_ar")
    .notNull()
    .default("رعاية طبية دقيقة بحجز فوري بدون انتظار"),
  taglineEn: text("tagline_en")
    .notNull()
    .default("Precision Clinical Care with Instant Zero-Wait Booking"),
  addressAr: text("address_ar")
    .notNull()
    .default("شارع جمال عبدالناصر، بنغازي، ليبيا"),
  addressEn: text("address_en")
    .notNull()
    .default("Gamal Abdel Nasser St, Benghazi, Libya"),
  phone: text("phone").notNull().default("+218 91-2345678"),
  whatsappPhone: text("whatsapp_phone").notNull().default("218912345678"),
  currencyCode: text("currency_code").notNull().default("LYD"),
  currencySymbolAr: text("currency_symbol_ar").notNull().default("د.ل"),
  currencySymbolEn: text("currency_symbol_en").notNull().default("LYD"),
  workingHoursAr: text("working_hours_ar")
    .notNull()
    .default("السبت – الخميس: 9:00 ص – 7:00 م"),
  workingHoursEn: text("working_hours_en")
    .notNull()
    .default("Sat – Thu: 9:00 AM – 7:00 PM"),
  bookingWindowDays: integer("booking_window_days").notNull().default(14),
  cancelCutoffHours: integer("cancel_cutoff_hours").notNull().default(2),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// ============================================================================
// 2. doctors — Specialists, Flexible Schedules & Consultation Fees
// ============================================================================

export const doctors = pgTable(
  "doctors",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    nameAr: text("name_ar").notNull(),
    nameEn: text("name_en").notNull(),
    specialtyAr: text("specialty_ar").notNull(),
    specialtyEn: text("specialty_en").notNull(),
    bioAr: text("bio_ar").notNull(),
    bioEn: text("bio_en").notNull(),
    consultationFee: integer("consultation_fee").notNull(),
    followUpFee: integer("follow_up_fee").notNull().default(60),
    avatarUrl: text("avatar_url").notNull().default(""),
    avatarBlobKey: text("avatar_blob_key"),
    // Working days: 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
    availableDays: jsonb("available_days")
      .$type<number[]>()
      .notNull()
      .default([0, 1, 2, 3, 4, 6]),
    // Canonical 24h HH:mm strings for clean, deterministic slot generation
    workStartTime: text("work_start_time").notNull().default("09:00"),
    workEndTime: text("work_end_time").notNull().default("18:30"),
    breakStartTime: text("break_start_time").default("13:00"),
    breakEndTime: text("break_end_time").default("16:00"),
    slotDurationMinutes: integer("slot_duration_minutes").notNull().default(30),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("doctors_slug_idx").on(table.slug),
    index("doctors_is_active_idx").on(table.isActive),
  ],
);

// ============================================================================
// 3. doctor_time_off — Blocked Dates / Holidays / Conferences per Doctor
// ============================================================================

export const doctorTimeOff = pgTable(
  "doctor_time_off",
  {
    id: serial("id").primaryKey(),
    doctorId: integer("doctor_id")
      .notNull()
      .references(() => doctors.id, { onDelete: "cascade" }),
    offDate: text("off_date").notNull(), // 'YYYY-MM-DD'
    reasonAr: text("reason_ar").notNull().default("إجازة الطبيب"),
    reasonEn: text("reason_en").notNull().default("Doctor Leave"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("doctor_time_off_unique_idx").on(table.doctorId, table.offDate),
    index("doctor_time_off_date_idx").on(table.offDate),
  ],
);

// ============================================================================
// 4. patients — Auto-Indexed Patient Directory & Visit History
// ============================================================================

export const patients = pgTable(
  "patients",
  {
    id: serial("id").primaryKey(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    normalizedPhone: text("normalized_phone").notNull(),
    receptionNotes: text("reception_notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("patients_normalized_phone_idx").on(table.normalizedPhone),
  ],
);

// ============================================================================
// 5. appointments — Atomic Slot Locks, Immutable Snapshots & Queue Lifecycle
// ============================================================================

export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    bookingRef: text("booking_ref").notNull(),
    doctorId: integer("doctor_id")
      .notNull()
      .references(() => doctors.id, { onDelete: "restrict" }),
    patientId: integer("patient_id").references(() => patients.id, {
      onDelete: "set null",
    }),
    // Immutable historical snapshots (protect past reports if doctor fees/names change)
    doctorNameArSnapshot: text("doctor_name_ar_snapshot").notNull(),
    doctorNameEnSnapshot: text("doctor_name_en_snapshot").notNull(),
    specialtyArSnapshot: text("specialty_ar_snapshot").notNull(),
    specialtyEnSnapshot: text("specialty_en_snapshot").notNull(),
    feeSnapshot: integer("fee_snapshot").notNull(),
    // Patient info
    patientName: text("patient_name").notNull(),
    patientPhone: text("patient_phone").notNull(),
    patientPhoneNormalized: text("patient_phone_normalized").notNull(),
    // Canonical date & 24h time ('YYYY-MM-DD', 'HH:mm') for true chronological SQL sorting
    appointmentDate: text("appointment_date").notNull(),
    timeSlot: text("time_slot").notNull(),
    durationMinutes: integer("duration_minutes").notNull().default(30),
    visitType: visitTypeEnum("visit_type").notNull().default("new_visit"),
    bookingSource: bookingSourceEnum("booking_source")
      .notNull()
      .default("online"),
    status: appointmentStatusEnum("status").notNull().default("pending"),
    paymentStatus: paymentStatusEnum("payment_status")
      .notNull()
      .default("unpaid"),
    paymentMethod: paymentMethodEnum("payment_method"),
    notes: text("notes").notNull().default(""),
    internalNotes: text("internal_notes").notNull().default(""),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("appointments_booking_ref_idx").on(table.bookingRef),
    // Database-enforced zero double-booking: frees slot automatically if cancelled or no_show!
    uniqueIndex("appointments_active_slot_idx")
      .on(table.doctorId, table.appointmentDate, table.timeSlot)
      .where(sql`${table.status} NOT IN ('cancelled', 'no_show')`),
    index("appointments_date_idx").on(table.appointmentDate),
    index("appointments_status_idx").on(table.status),
    index("appointments_patient_id_idx").on(table.patientId),
    index("appointments_phone_norm_idx").on(table.patientPhoneNormalized),
  ],
);

// ============================================================================
// Relations
// ============================================================================

export const doctorsRelations = relations(doctors, ({ many }) => ({
  appointments: many(appointments),
  timeOffs: many(doctorTimeOff),
}));

export const doctorTimeOffRelations = relations(doctorTimeOff, ({ one }) => ({
  doctor: one(doctors, {
    fields: [doctorTimeOff.doctorId],
    references: [doctors.id],
  }),
}));

export const patientsRelations = relations(patients, ({ many }) => ({
  appointments: many(appointments),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  doctor: one(doctors, {
    fields: [appointments.doctorId],
    references: [doctors.id],
  }),
  patient: one(patients, {
    fields: [appointments.patientId],
    references: [patients.id],
  }),
}));

// ============================================================================
// Inferred Types
// ============================================================================

export type ClinicSettings = typeof clinicSettings.$inferSelect;
export type Doctor = typeof doctors.$inferSelect;
export type NewDoctor = typeof doctors.$inferInsert;
export type DoctorTimeOff = typeof doctorTimeOff.$inferSelect;
export type Patient = typeof patients.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
export type NewAppointment = typeof appointments.$inferInsert;

export type AppointmentStatus = Appointment["status"];
export type VisitType = Appointment["visitType"];
export type PaymentStatus = Appointment["paymentStatus"];
export type PaymentMethod = NonNullable<Appointment["paymentMethod"]>;
export type BookingSource = Appointment["bookingSource"];

export * from "./auth-schema";
