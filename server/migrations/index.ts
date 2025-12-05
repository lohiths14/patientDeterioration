/**
 * Database Migration System
 * Handles schema migrations and version tracking for the Patient Deterioration Prediction System
 *
 * Note: Migrations only run when DATABASE_URL is configured.
 * In demo mode (no database), the app uses in-memory storage.
 */

import { sql } from "drizzle-orm";
import { db } from "../db";

export interface Migration {
  id: string;
  name: string;
  up: () => Promise<void>;
  down: () => Promise<void>;
}

export interface MigrationRecord {
  id: string;
  name: string;
  applied_at: string;
  checksum: string;
  success: boolean;
  execution_time_ms: string | null;
  rolled_back: boolean | null;
}

/**
 * Calculate a simple checksum for migration content
 */
function calculateChecksum(content: string): string {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, "0");
}

/**
 * Logger for migration events
 */
const logger = {
  info: (message: string) => console.log(`[Migration] ${message}`),
  success: (message: string) => console.log(`[Migration] ✓ ${message}`),
  error: (message: string) => console.error(`[Migration] ✗ ${message}`),
  warn: (message: string) => console.warn(`[Migration] ⚠ ${message}`),
};

/**
 * Check if database is available
 */
function isDatabaseAvailable(): boolean {
  return db !== null && process.env.DATABASE_URL !== undefined;
}

/**
 * Migration Runner
 * Executes migrations in order and tracks their status
 */
export class MigrationRunner {
  private migrations: Migration[] = [];

  /**
   * Register a migration
   */
  register(migration: Migration): void {
    this.migrations.push(migration);
    this.migrations.sort((a, b) => a.id.localeCompare(b.id));
  }

  /**
   * Register multiple migrations
   */
  registerAll(migrations: Migration[]): void {
    migrations.forEach((m) => this.register(m));
  }

  /**
   * Ensure the migrations table exists
   */
  async ensureMigrationsTable(): Promise<boolean> {
    if (!isDatabaseAvailable() || !db) {
      logger.info("No database configured, skipping migrations");
      return false;
    }

    try {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS _migrations (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at TIMESTAMP NOT NULL DEFAULT NOW(),
          checksum TEXT NOT NULL,
          success BOOLEAN NOT NULL DEFAULT true,
          execution_time_ms TEXT,
          rolled_back BOOLEAN DEFAULT false
        )
      `);
      return true;
    } catch (error) {
      logger.error(`Failed to create migrations table: ${error}`);
      return false;
    }
  }

  /**
   * Get all applied migrations
   */
  async getAppliedMigrations(): Promise<MigrationRecord[]> {
    if (!isDatabaseAvailable() || !db) {
      return [];
    }

    try {
      const result = await db.execute(sql`
        SELECT id, name, applied_at, checksum, success, execution_time_ms, rolled_back
        FROM _migrations
        WHERE success = true AND (rolled_back = false OR rolled_back IS NULL)
        ORDER BY applied_at ASC
      `);
      return result.rows as unknown as MigrationRecord[];
    } catch {
      return [];
    }
  }

  /**
   * Check if a migration has been applied
   */
  async isMigrationApplied(id: string): Promise<boolean> {
    const applied = await this.getAppliedMigrations();
    return applied.some((m) => m.id === id);
  }

  /**
   * Get pending migrations
   */
  async getPendingMigrations(): Promise<Migration[]> {
    const applied = await this.getAppliedMigrations();
    const appliedIds = new Set(applied.map((m) => m.id));
    return this.migrations.filter((m) => !appliedIds.has(m.id));
  }

  /**
   * Run all pending migrations
   */
  async runAll(): Promise<{ success: number; failed: number; skipped: number }> {
    const results = { success: 0, failed: 0, skipped: 0 };

    const tableCreated = await this.ensureMigrationsTable();
    if (!tableCreated) {
      return results;
    }

    const pending = await this.getPendingMigrations();

    if (pending.length === 0) {
      logger.info("No pending migrations");
      return results;
    }

    logger.info(`Found ${pending.length} pending migration(s)`);

    for (const migration of pending) {
      try {
        await this.runMigration(migration);
        results.success++;
      } catch (error) {
        results.failed++;
        logger.error(`Migration ${migration.id} failed: ${error}`);
        break;
      }
    }

    logger.info(`Migrations complete: ${results.success} succeeded, ${results.failed} failed`);
    return results;
  }

  /**
   * Run a single migration
   */
  async runMigration(migration: Migration): Promise<void> {
    if (!isDatabaseAvailable() || !db) {
      throw new Error("Database not available");
    }

    const startTime = Date.now();
    const checksum = calculateChecksum(migration.up.toString());

    logger.info(`Running migration: ${migration.id} - ${migration.name}`);

    try {
      await migration.up();

      const executionTime = Date.now() - startTime;

      await db.execute(sql`
        INSERT INTO _migrations (id, name, checksum, success, execution_time_ms)
        VALUES (${migration.id}, ${migration.name}, ${checksum}, true, ${executionTime.toString()})
      `);

      logger.success(`Migration ${migration.id} completed in ${executionTime}ms`);
    } catch (error) {
      const executionTime = Date.now() - startTime;

      await db.execute(sql`
        INSERT INTO _migrations (id, name, checksum, success, execution_time_ms)
        VALUES (${migration.id}, ${migration.name}, ${checksum}, false, ${executionTime.toString()})
      `);

      throw error;
    }
  }

  /**
   * Rollback the last migration
   */
  async rollbackLast(): Promise<boolean> {
    if (!isDatabaseAvailable() || !db) {
      logger.info("No database configured, nothing to rollback");
      return false;
    }

    const tableCreated = await this.ensureMigrationsTable();
    if (!tableCreated) {
      return false;
    }

    const applied = await this.getAppliedMigrations();
    if (applied.length === 0) {
      logger.info("No migrations to rollback");
      return false;
    }

    const lastApplied = applied[applied.length - 1];
    const migration = this.migrations.find((m) => m.id === lastApplied.id);

    if (!migration) {
      logger.error(`Migration ${lastApplied.id} not found in registered migrations`);
      return false;
    }

    logger.info(`Rolling back migration: ${migration.id} - ${migration.name}`);

    try {
      await migration.down();

      await db.execute(sql`
        UPDATE _migrations SET rolled_back = true WHERE id = ${migration.id}
      `);

      logger.success(`Rollback of ${migration.id} completed`);
      return true;
    } catch (error) {
      logger.error(`Rollback of ${migration.id} failed: ${error}`);
      throw error;
    }
  }

  /**
   * Rollback all migrations
   */
  async rollbackAll(): Promise<number> {
    let count = 0;
    while (await this.rollbackLast()) {
      count++;
    }
    return count;
  }

  /**
   * Get migration status
   */
  async getStatus(): Promise<{
    databaseAvailable: boolean;
    applied: MigrationRecord[];
    pending: Migration[];
    total: number;
  }> {
    const applied = await this.getAppliedMigrations();
    const pending = await this.getPendingMigrations();

    return {
      databaseAvailable: isDatabaseAvailable(),
      applied,
      pending,
      total: this.migrations.length,
    };
  }
}

// Global migration runner instance
export const migrationRunner = new MigrationRunner();

/**
 * Create a migration helper
 */
export function createMigration(
  id: string,
  name: string,
  up: () => Promise<void>,
  down: () => Promise<void>
): Migration {
  return { id, name, up, down };
}

/**
 * Create SQL migration helper
 */
export function createSqlMigration(
  id: string,
  name: string,
  upSql: string,
  downSql: string
): Migration {
  return {
    id,
    name,
    up: async () => {
      if (!db) throw new Error("Database not available");
      await db.execute(sql.raw(upSql));
    },
    down: async () => {
      if (!db) throw new Error("Database not available");
      await db.execute(sql.raw(downSql));
    },
  };
}

// ============================================
// Migrations
// ============================================

/**
 * Initial schema migration
 */
const migration_001_initial_schema = createMigration(
  "001",
  "initial_schema",
  async () => {
    if (!db) throw new Error("Database not available");

    // Users table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'nurse',
        name TEXT NOT NULL,
        department TEXT,
        specialization TEXT,
        on_duty BOOLEAN DEFAULT true
      )
    `);

    // Patients table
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
        vitals_history JSONB DEFAULT '[]'
      )
    `);

    // Alerts table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL REFERENCES patients(id),
        patient_name TEXT NOT NULL,
        room_number TEXT NOT NULL,
        type TEXT NOT NULL,
        message TEXT NOT NULL,
        severity TEXT NOT NULL,
        triggered_vitals JSONB NOT NULL,
        timestamp TEXT NOT NULL,
        status TEXT NOT NULL
      )
    `);

    // Create indexes
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_patients_risk_level ON patients(risk_level)`
    );
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_alerts_patient_id ON alerts(patient_id)`);
  },
  async () => {
    if (!db) throw new Error("Database not available");
    await db.execute(sql`DROP TABLE IF EXISTS alerts CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS patients CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS users CASCADE`);
  }
);

/**
 * Add medications table migration
 */
const migration_002_medications = createMigration(
  "002",
  "add_medications",
  async () => {
    if (!db) throw new Error("Database not available");

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS medications (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL REFERENCES patients(id),
        name TEXT NOT NULL,
        dosage TEXT NOT NULL,
        frequency TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT,
        active BOOLEAN DEFAULT true NOT NULL
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS medication_logs (
        id TEXT PRIMARY KEY,
        medication_id TEXT NOT NULL REFERENCES medications(id),
        patient_id TEXT NOT NULL REFERENCES patients(id),
        taken_at TEXT NOT NULL,
        given_by TEXT NOT NULL,
        status TEXT NOT NULL,
        notes TEXT
      )
    `);

    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_medications_patient_id ON medications(patient_id)`
    );
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_medication_logs_patient_id ON medication_logs(patient_id)`
    );
  },
  async () => {
    if (!db) throw new Error("Database not available");
    await db.execute(sql`DROP TABLE IF EXISTS medication_logs CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS medications CASCADE`);
  }
);

/**
 * Add clinical data tables migration
 */
const migration_003_clinical_data = createMigration(
  "003",
  "add_clinical_data",
  async () => {
    if (!db) throw new Error("Database not available");

    // Prescriptions
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS prescriptions (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL REFERENCES patients(id),
        doctor_name TEXT NOT NULL,
        medication_details TEXT NOT NULL,
        instructions TEXT NOT NULL,
        date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        priority TEXT NOT NULL DEFAULT 'normal'
      )
    `);

    // Patient Reports
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS patient_reports (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL REFERENCES patients(id),
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        file_url TEXT NOT NULL,
        uploaded_at TEXT NOT NULL,
        description TEXT
      )
    `);

    // Daily Checks
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS daily_checks (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL REFERENCES patients(id),
        check_time TEXT NOT NULL,
        checked_by TEXT NOT NULL,
        next_check_time TEXT NOT NULL,
        status TEXT NOT NULL,
        notes TEXT
      )
    `);

    // Vital Annotations
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS vital_annotations (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL REFERENCES patients(id),
        vital_type TEXT NOT NULL,
        vital_value DOUBLE PRECISION NOT NULL,
        timestamp TEXT NOT NULL,
        annotation TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);

    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON prescriptions(patient_id)`
    );
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_patient_reports_patient_id ON patient_reports(patient_id)`
    );
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_daily_checks_patient_id ON daily_checks(patient_id)`
    );
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_vital_annotations_patient_id ON vital_annotations(patient_id)`
    );
  },
  async () => {
    if (!db) throw new Error("Database not available");
    await db.execute(sql`DROP TABLE IF EXISTS vital_annotations CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS daily_checks CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS patient_reports CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS prescriptions CASCADE`);
  }
);

/**
 * Add devices and assignments migration
 */
const migration_004_devices_assignments = createMigration(
  "004",
  "add_devices_and_assignments",
  async () => {
    if (!db) throw new Error("Database not available");

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'offline',
        battery_level INTEGER DEFAULT 100,
        patient_id TEXT REFERENCES patients(id),
        last_heartbeat TEXT
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS assignments (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL REFERENCES patients(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        role TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT,
        active BOOLEAN DEFAULT true NOT NULL
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        sender_id INTEGER NOT NULL REFERENCES users(id),
        receiver_id INTEGER REFERENCES users(id),
        content TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        read BOOLEAN DEFAULT false NOT NULL,
        type TEXT DEFAULT 'text'
      )
    `);

    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_devices_patient_id ON devices(patient_id)`);
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_assignments_user_id ON assignments(user_id)`
    );
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_assignments_patient_id ON assignments(patient_id)`
    );
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id)`);
    await db.execute(
      sql`CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id)`
    );
  },
  async () => {
    if (!db) throw new Error("Database not available");
    await db.execute(sql`DROP TABLE IF EXISTS messages CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS assignments CASCADE`);
    await db.execute(sql`DROP TABLE IF EXISTS devices CASCADE`);
  }
);

// Register all migrations
migrationRunner.registerAll([
  migration_001_initial_schema,
  migration_002_medications,
  migration_003_clinical_data,
  migration_004_devices_assignments,
]);

/**
 * Run migrations on startup (if DATABASE_URL is configured)
 */
export async function runMigrationsOnStartup(): Promise<void> {
  if (!isDatabaseAvailable()) {
    logger.info("No DATABASE_URL configured, running in demo mode");
    return;
  }

  try {
    const status = await migrationRunner.getStatus();
    logger.info(
      `Migration status: ${status.applied.length} applied, ${status.pending.length} pending`
    );

    if (status.pending.length > 0) {
      await migrationRunner.runAll();
    }
  } catch (error) {
    logger.error(`Migration startup failed: ${error}`);
  }
}

export default migrationRunner;
