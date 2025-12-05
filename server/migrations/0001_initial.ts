/**
 * Initial Database Migration
 * Creates all core tables for the Patient Deterioration Prediction System
 *
 * Run with: npm run db:migrate
 */

import { sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

export const migrationId = '0001_initial';
export const timestamp = '2025-01-15T00:00:00.000Z';

export async function up(db: PostgresJsDatabase): Promise<void> {
  // Create users table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'nurse',
      name TEXT NOT NULL,
      department TEXT,
      specialization TEXT,
      on_duty BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create index on username for faster lookups
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
  `);

  // Create patients table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      room_number TEXT NOT NULL,
      ward TEXT NOT NULL,
      admission_date TEXT NOT NULL,
      diagnosis TEXT NOT NULL,
      risk_level TEXT NOT NULL,
      risk_score INTEGER NOT NULL,
      current_vitals JSONB NOT NULL,
      vitals_history JSONB DEFAULT '[]',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create indexes on patients for common queries
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_patients_risk_level ON patients(risk_level);
    CREATE INDEX IF NOT EXISTS idx_patients_ward ON patients(ward);
    CREATE INDEX IF NOT EXISTS idx_patients_room_number ON patients(room_number);
  `);

  // Create alerts table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      patient_name TEXT NOT NULL,
      room_number TEXT NOT NULL,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL,
      triggered_vitals JSONB NOT NULL,
      timestamp TEXT NOT NULL,
      status TEXT NOT NULL,
      acknowledged_by INTEGER REFERENCES users(id),
      acknowledged_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create indexes on alerts
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_alerts_patient_id ON alerts(patient_id);
    CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
    CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity);
    CREATE INDEX IF NOT EXISTS idx_alerts_timestamp ON alerts(timestamp DESC);
  `);

  // Create medications table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS medications (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      dosage TEXT NOT NULL,
      frequency TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT,
      active BOOLEAN DEFAULT true NOT NULL,
      prescribed_by INTEGER REFERENCES users(id),
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create index on medications
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_medications_patient_id ON medications(patient_id);
    CREATE INDEX IF NOT EXISTS idx_medications_active ON medications(active);
  `);

  // Create medication_logs table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS medication_logs (
      id TEXT PRIMARY KEY,
      medication_id TEXT NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      taken_at TEXT NOT NULL,
      given_by TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create index on medication_logs
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_medication_logs_patient_id ON medication_logs(patient_id);
    CREATE INDEX IF NOT EXISTS idx_medication_logs_medication_id ON medication_logs(medication_id);
  `);

  // Create prescriptions table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS prescriptions (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_name TEXT NOT NULL,
      medication_details TEXT NOT NULL,
      instructions TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      priority TEXT NOT NULL DEFAULT 'normal',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create index on prescriptions
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON prescriptions(patient_id);
    CREATE INDEX IF NOT EXISTS idx_prescriptions_status ON prescriptions(status);
  `);

  // Create patient_reports table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS patient_reports (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      file_url TEXT NOT NULL,
      uploaded_at TEXT NOT NULL,
      description TEXT,
      uploaded_by INTEGER REFERENCES users(id),
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create index on patient_reports
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_patient_reports_patient_id ON patient_reports(patient_id);
    CREATE INDEX IF NOT EXISTS idx_patient_reports_type ON patient_reports(type);
  `);

  // Create daily_checks table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS daily_checks (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      check_time TEXT NOT NULL,
      checked_by TEXT NOT NULL,
      next_check_time TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create index on daily_checks
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_daily_checks_patient_id ON daily_checks(patient_id);
  `);

  // Create vital_annotations table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS vital_annotations (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      vital_type TEXT NOT NULL,
      vital_value DOUBLE PRECISION NOT NULL,
      timestamp TEXT NOT NULL,
      annotation TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // Create index on vital_annotations
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_vital_annotations_patient_id ON vital_annotations(patient_id);
    CREATE INDEX IF NOT EXISTS idx_vital_annotations_vital_type ON vital_annotations(vital_type);
  `);

  // Create assignments table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS assignments (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      active BOOLEAN DEFAULT true NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create indexes on assignments
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_assignments_patient_id ON assignments(patient_id);
    CREATE INDEX IF NOT EXISTS idx_assignments_user_id ON assignments(user_id);
    CREATE INDEX IF NOT EXISTS idx_assignments_active ON assignments(active);
  `);

  // Create devices table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'offline',
      battery_level INTEGER DEFAULT 100,
      patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
      last_heartbeat TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create indexes on devices
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_devices_patient_id ON devices(patient_id);
    CREATE INDEX IF NOT EXISTS idx_devices_status ON devices(status);
  `);

  // Create messages table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      read BOOLEAN DEFAULT false NOT NULL,
      type TEXT DEFAULT 'text',
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Create indexes on messages
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
    CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id);
    CREATE INDEX IF NOT EXISTS idx_messages_read ON messages(read);
  `);

  // Create notification_preferences table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS notification_preferences (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      low_priority_channels JSONB DEFAULT '["in_app"]',
      medium_priority_channels JSONB DEFAULT '["in_app"]',
      high_priority_channels JSONB DEFAULT '["in_app", "email"]',
      critical_priority_channels JSONB DEFAULT '["in_app", "email", "web_push"]',
      quiet_hours_start TEXT,
      quiet_hours_end TEXT,
      email TEXT,
      phone_number TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  // Create index on notification_preferences
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_preferences_user_id ON notification_preferences(user_id);
  `);

  // Create push_subscriptions table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  // Create indexes on push_subscriptions
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON push_subscriptions(user_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_push_subscriptions_endpoint ON push_subscriptions(endpoint);
  `);

  // Create notification_logs table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS notification_logs (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      alert_id TEXT,
      title TEXT,
      message TEXT NOT NULL,
      sent_at TIMESTAMP,
      delivered_at TIMESTAMP,
      failure_reason TEXT,
      retry_count INTEGER DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  // Create indexes on notification_logs
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_notification_logs_user_id ON notification_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_notification_logs_status ON notification_logs(status);
    CREATE INDEX IF NOT EXISTS idx_notification_logs_created_at ON notification_logs(created_at DESC);
  `);

  // Create audit_logs table for compliance tracking
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      old_value JSONB,
      new_value JSONB,
      ip_address TEXT,
      user_agent TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  // Create indexes on audit_logs
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_type ON audit_logs(resource_type);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
  `);

  // Create sessions table for express-session with connect-pg-simple
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "session" (
      "sid" VARCHAR NOT NULL COLLATE "default",
      "sess" JSON NOT NULL,
      "expire" TIMESTAMP(6) NOT NULL,
      CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
    );
  `);

  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
  `);

  console.log('Migration 0001_initial completed successfully');
}

export async function down(db: PostgresJsDatabase): Promise<void> {
  // Drop tables in reverse order of creation (respecting foreign keys)
  await db.execute(sql`DROP TABLE IF EXISTS "session" CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS audit_logs CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS notification_logs CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS push_subscriptions CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS notification_preferences CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS messages CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS devices CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS assignments CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS vital_annotations CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS daily_checks CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS patient_reports CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS prescriptions CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS medication_logs CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS medications CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS alerts CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS patients CASCADE;`);
  await db.execute(sql`DROP TABLE IF EXISTS users CASCADE;`);

  console.log('Migration 0001_initial rolled back successfully');
}
