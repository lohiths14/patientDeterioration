import { z } from "zod";

// ============================================
// Common Validation Patterns
// ============================================

export const patterns = {
  // UUID v4 pattern
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,

  // Email pattern (RFC 5322 simplified)
  email: /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,

  // Phone number (international format)
  phone: /^\+?[1-9]\d{1,14}$/,

  // Time format (HH:MM)
  time: /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/,

  // Date format (ISO 8601)
  isoDate: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z?$/,

  // Room number format (alphanumeric)
  roomNumber: /^[A-Z]?\d{1,4}[A-Z]?$/i,

  // Username (alphanumeric with underscores)
  username: /^[a-zA-Z][a-zA-Z0-9_]{2,29}$/,

  // Strong password pattern
  strongPassword: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
} as const;

// ============================================
// Vital Signs Validation
// ============================================

export const vitalSignRanges = {
  heartRate: { min: 20, max: 250, criticalLow: 40, criticalHigh: 180 },
  bloodPressureSystolic: { min: 50, max: 250, criticalLow: 70, criticalHigh: 200 },
  bloodPressureDiastolic: { min: 30, max: 150, criticalLow: 40, criticalHigh: 120 },
  oxygenSaturation: { min: 50, max: 100, criticalLow: 88, criticalHigh: 100 },
  temperature: { min: 30, max: 45, criticalLow: 35, criticalHigh: 40 },
  respiratoryRate: { min: 4, max: 60, criticalLow: 8, criticalHigh: 35 },
} as const;

export function isValidVitalSign(
  type: keyof typeof vitalSignRanges,
  value: number
): boolean {
  const range = vitalSignRanges[type];
  return value >= range.min && value <= range.max;
}

export function isCriticalVitalSign(
  type: keyof typeof vitalSignRanges,
  value: number
): boolean {
  const range = vitalSignRanges[type];
  return value <= range.criticalLow || value >= range.criticalHigh;
}

export function getVitalSignStatus(
  type: keyof typeof vitalSignRanges,
  value: number
): "normal" | "abnormal" | "critical" | "invalid" {
  if (!isValidVitalSign(type, value)) return "invalid";
  if (isCriticalVitalSign(type, value)) return "critical";

  // Check against normal ranges (from schema)
  const normalRanges = {
    heartRate: { min: 60, max: 100 },
    bloodPressureSystolic: { min: 90, max: 140 },
    bloodPressureDiastolic: { min: 60, max: 90 },
    oxygenSaturation: { min: 95, max: 100 },
    temperature: { min: 36.1, max: 37.2 },
    respiratoryRate: { min: 12, max: 20 },
  };

  const normalRange = normalRanges[type];
  if (value >= normalRange.min && value <= normalRange.max) return "normal";
  return "abnormal";
}

// ============================================
// Zod Schemas for Reusable Validation
// ============================================

export const uuidSchema = z.string().regex(patterns.uuid, "Invalid UUID format");

export const emailSchema = z.string().email("Invalid email address");

export const phoneSchema = z.string().regex(patterns.phone, "Invalid phone number");

export const usernameSchema = z
  .string()
  .min(3, "Username must be at least 3 characters")
  .max(30, "Username must be at most 30 characters")
  .regex(patterns.username, "Username must start with a letter and contain only letters, numbers, and underscores");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(
    patterns.strongPassword,
    "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
  );

export const roomNumberSchema = z
  .string()
  .min(1, "Room number is required")
  .max(10, "Room number too long")
  .regex(patterns.roomNumber, "Invalid room number format");

export const timeSchema = z.string().regex(patterns.time, "Invalid time format (HH:MM)");

export const isoDateSchema = z.string().datetime({ message: "Invalid ISO date format" });

// ============================================
// Patient Validation Schemas
// ============================================

export const patientAgeSchema = z
  .number()
  .int("Age must be a whole number")
  .min(0, "Age cannot be negative")
  .max(150, "Age must be realistic");

export const patientGenderSchema = z.enum(["male", "female", "other"], {
  errorMap: () => ({ message: "Gender must be male, female, or other" }),
});

export const riskScoreSchema = z
  .number()
  .min(0, "Risk score cannot be negative")
  .max(100, "Risk score cannot exceed 100");

export const vitalSignsInputSchema = z.object({
  heartRate: z.number().min(vitalSignRanges.heartRate.min).max(vitalSignRanges.heartRate.max),
  bloodPressureSystolic: z.number().min(vitalSignRanges.bloodPressureSystolic.min).max(vitalSignRanges.bloodPressureSystolic.max),
  bloodPressureDiastolic: z.number().min(vitalSignRanges.bloodPressureDiastolic.min).max(vitalSignRanges.bloodPressureDiastolic.max),
  oxygenSaturation: z.number().min(vitalSignRanges.oxygenSaturation.min).max(vitalSignRanges.oxygenSaturation.max),
  temperature: z.number().min(vitalSignRanges.temperature.min).max(vitalSignRanges.temperature.max),
  respiratoryRate: z.number().min(vitalSignRanges.respiratoryRate.min).max(vitalSignRanges.respiratoryRate.max),
});

// ============================================
// Sanitization Utilities
// ============================================

/**
 * Sanitize a string by removing potentially dangerous characters
 */
export function sanitizeString(input: string): string {
  return input
    .replace(/<[^>]*>/g, "") // Remove HTML tags
    .replace(/[<>'"]/g, "") // Remove dangerous characters
    .trim();
}

/**
 * Sanitize an object's string properties recursively
 */
export function sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
  const result = { ...obj };

  for (const key in result) {
    const value = result[key];
    if (typeof value === "string") {
      (result as Record<string, unknown>)[key] = sanitizeString(value);
    } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      (result as Record<string, unknown>)[key] = sanitizeObject(value as Record<string, unknown>);
    }
  }

  return result;
}

/**
 * Escape HTML entities to prevent XSS
 */
export function escapeHtml(input: string): string {
  const htmlEntities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return input.replace(/[&<>"']/g, (char) => htmlEntities[char] || char);
}

// ============================================
// Type Guards
// ============================================

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isValidNumber(value: unknown): value is number {
  return typeof value === "number" && !Number.isNaN(value) && Number.isFinite(value);
}

export function isPositiveInteger(value: unknown): value is number {
  return isValidNumber(value) && Number.isInteger(value) && value > 0;
}

export function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

export function isValidISOString(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime());
}

// ============================================
// Error Formatting
// ============================================

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

/**
 * Format Zod errors into a consistent structure
 */
export function formatZodErrors(error: z.ZodError): ValidationError[] {
  return error.errors.map((err) => ({
    field: err.path.join("."),
    message: err.message,
    code: err.code,
  }));
}

/**
 * Create a validation result helper
 */
export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: ValidationError[] };

export function validateWithSchema<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): ValidationResult<T> {
  const result = schema.safeParse(data);

  if (result.success) {
    return { success: true, data: result.data };
  }

  return { success: false, errors: formatZodErrors(result.error) };
}

// ============================================
// Specific Validators
// ============================================

/**
 * Validate patient ID format
 */
export function isValidPatientId(id: unknown): boolean {
  if (typeof id !== "string") return false;
  return patterns.uuid.test(id) || /^patient-\d+$/.test(id);
}

/**
 * Validate alert ID format
 */
export function isValidAlertId(id: unknown): boolean {
  if (typeof id !== "string") return false;
  return patterns.uuid.test(id) || /^alert-\d+$/.test(id);
}

/**
 * Validate medication dosage format
 */
export function isValidDosage(dosage: string): boolean {
  // Matches formats like "500mg", "10ml", "2 tablets", "0.5mg/kg"
  const dosagePattern = /^\d+(?:\.\d+)?\s*(?:mg|g|ml|mcg|units?|tablets?|capsules?|drops?|IU)(?:\/(?:kg|day|hr|dose))?$/i;
  return dosagePattern.test(dosage.trim());
}

/**
 * Validate frequency format
 */
export function isValidFrequency(frequency: string): boolean {
  const validFrequencies = [
    "once daily",
    "twice daily",
    "three times daily",
    "four times daily",
    "every 4 hours",
    "every 6 hours",
    "every 8 hours",
    "every 12 hours",
    "as needed",
    "prn",
    "stat",
    "once",
    "bid",
    "tid",
    "qid",
    "qd",
    "qhs",
  ];

  return validFrequencies.some(
    (f) => frequency.toLowerCase().includes(f) || f.includes(frequency.toLowerCase())
  );
}
