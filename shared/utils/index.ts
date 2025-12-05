/**
 * Shared Utilities
 * Cross-cutting utilities used by both client and server
 */

// ============================================
// Date/Time Utilities
// ============================================

/**
 * Format a date to a localized string
 */
export function formatDate(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...options,
  });
}

/**
 * Format a date to a localized time string
 */
export function formatTime(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    ...options,
  });
}

/**
 * Format a date to a full datetime string
 */
export function formatDateTime(date: Date | string): string {
  return `${formatDate(date)} ${formatTime(date)}`;
}

/**
 * Get relative time string (e.g., "2 hours ago")
 */
export function getRelativeTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return "just now";
  if (diffMins < 60) return `${diffMins} minute${diffMins !== 1 ? "s" : ""} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`;
  return formatDate(d);
}

/**
 * Check if a date is today
 */
export function isToday(date: Date | string): boolean {
  const d = typeof date === "string" ? new Date(date) : date;
  const today = new Date();
  return d.toDateString() === today.toDateString();
}

/**
 * Get days since a date
 */
export function daysSince(date: Date | string): number {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

// ============================================
// Validation Utilities
// ============================================

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate phone number format
 */
export function isValidPhoneNumber(phone: string): boolean {
  const phoneRegex = /^\+?[\d\s-()]{10,}$/;
  return phoneRegex.test(phone);
}

/**
 * Validate UUID format
 */
export function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

/**
 * Check if a string is empty or whitespace only
 */
export function isEmpty(str: string | null | undefined): boolean {
  return !str || str.trim().length === 0;
}

/**
 * Check if a value is within a range
 */
export function isInRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

// ============================================
// Risk Calculation Utilities
// ============================================

export const RISK_LEVELS = ["low", "medium", "high", "critical"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const RISK_COLORS: Record<RiskLevel, string> = {
  low: "#22c55e", // green-500
  medium: "#f59e0b", // amber-500
  high: "#f97316", // orange-500
  critical: "#ef4444", // red-500
};

export const RISK_BG_COLORS: Record<RiskLevel, string> = {
  low: "bg-green-500",
  medium: "bg-amber-500",
  high: "bg-orange-500",
  critical: "bg-red-500",
};

export const RISK_TEXT_COLORS: Record<RiskLevel, string> = {
  low: "text-green-500",
  medium: "text-amber-500",
  high: "text-orange-500",
  critical: "text-red-500",
};

/**
 * Get risk level from score
 */
export function getRiskLevelFromScore(score: number): RiskLevel {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 40) return "medium";
  return "low";
}

/**
 * Get risk level priority (lower = more urgent)
 */
export function getRiskPriority(level: RiskLevel): number {
  const priorities: Record<RiskLevel, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  return priorities[level];
}

/**
 * Compare two risk levels
 * Returns negative if a is more severe, positive if b is more severe, 0 if equal
 */
export function compareRiskLevels(a: RiskLevel, b: RiskLevel): number {
  return getRiskPriority(a) - getRiskPriority(b);
}

/**
 * Get the more severe risk level
 */
export function getHigherRisk(a: RiskLevel, b: RiskLevel): RiskLevel {
  return compareRiskLevels(a, b) <= 0 ? a : b;
}

// ============================================
// Vital Signs Utilities
// ============================================

export interface VitalRange {
  min: number;
  max: number;
  unit: string;
  label: string;
  criticalLow?: number;
  criticalHigh?: number;
}

export const VITAL_RANGES: Record<string, VitalRange> = {
  heartRate: {
    min: 60,
    max: 100,
    unit: "bpm",
    label: "Heart Rate",
    criticalLow: 40,
    criticalHigh: 150,
  },
  bloodPressureSystolic: {
    min: 90,
    max: 140,
    unit: "mmHg",
    label: "Systolic BP",
    criticalLow: 70,
    criticalHigh: 180,
  },
  bloodPressureDiastolic: {
    min: 60,
    max: 90,
    unit: "mmHg",
    label: "Diastolic BP",
    criticalLow: 40,
    criticalHigh: 120,
  },
  oxygenSaturation: { min: 95, max: 100, unit: "%", label: "SpO2", criticalLow: 88 },
  temperature: {
    min: 36.1,
    max: 37.2,
    unit: "°C",
    label: "Temperature",
    criticalLow: 35,
    criticalHigh: 39.5,
  },
  respiratoryRate: {
    min: 12,
    max: 20,
    unit: "/min",
    label: "Resp Rate",
    criticalLow: 8,
    criticalHigh: 30,
  },
};

export type VitalStatus = "normal" | "low" | "high" | "critical-low" | "critical-high";

/**
 * Check vital sign status
 */
export function getVitalStatus(vitalType: string, value: number): VitalStatus {
  const range = VITAL_RANGES[vitalType];
  if (!range) return "normal";

  if (range.criticalLow !== undefined && value <= range.criticalLow) return "critical-low";
  if (range.criticalHigh !== undefined && value >= range.criticalHigh) return "critical-high";
  if (value < range.min) return "low";
  if (value > range.max) return "high";
  return "normal";
}

/**
 * Check if vital sign is abnormal
 */
export function isVitalAbnormal(vitalType: string, value: number): boolean {
  return getVitalStatus(vitalType, value) !== "normal";
}

/**
 * Check if vital sign is critical
 */
export function isVitalCritical(vitalType: string, value: number): boolean {
  const status = getVitalStatus(vitalType, value);
  return status === "critical-low" || status === "critical-high";
}

/**
 * Get vital deviation from normal range
 */
export function getVitalDeviation(vitalType: string, value: number): number {
  const range = VITAL_RANGES[vitalType];
  if (!range) return 0;

  if (value < range.min) return range.min - value;
  if (value > range.max) return value - range.max;
  return 0;
}

/**
 * Format vital sign with unit
 */
export function formatVital(vitalType: string, value: number): string {
  const range = VITAL_RANGES[vitalType];
  if (!range) return value.toString();

  const formattedValue =
    vitalType === "temperature" ? value.toFixed(1) : Math.round(value).toString();
  return `${formattedValue} ${range.unit}`;
}

// ============================================
// String Utilities
// ============================================

/**
 * Capitalize first letter of a string
 */
export function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Convert string to title case
 */
export function toTitleCase(str: string): string {
  return str.replace(/\w\S*/g, (txt) => capitalize(txt.toLowerCase()));
}

/**
 * Truncate string with ellipsis
 */
export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + "...";
}

/**
 * Generate initials from a name
 */
export function getInitials(name: string, maxLength = 2): string {
  return name
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase())
    .slice(0, maxLength)
    .join("");
}

/**
 * Slugify a string
 */
export function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

/**
 * Sanitize string for display (prevent XSS)
 */
export function sanitizeForDisplay(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ============================================
// Number Utilities
// ============================================

/**
 * Clamp a number between min and max
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Round to specified decimal places
 */
export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Format number with thousands separator
 */
export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

/**
 * Calculate percentage
 */
export function percentage(value: number, total: number): number {
  if (total === 0) return 0;
  return roundTo((value / total) * 100, 1);
}

// ============================================
// Array Utilities
// ============================================

/**
 * Group array items by a key
 */
export function groupBy<T>(array: T[], key: keyof T): Record<string, T[]> {
  return array.reduce(
    (groups, item) => {
      const value = String(item[key]);
      groups[value] = groups[value] || [];
      groups[value].push(item);
      return groups;
    },
    {} as Record<string, T[]>
  );
}

/**
 * Sort array by multiple keys
 */
export function sortBy<T>(array: T[], ...keys: (keyof T)[]): T[] {
  return [...array].sort((a, b) => {
    for (const key of keys) {
      if (a[key] < b[key]) return -1;
      if (a[key] > b[key]) return 1;
    }
    return 0;
  });
}

/**
 * Remove duplicates from array
 */
export function unique<T>(array: T[]): T[] {
  return Array.from(new Set(array));
}

/**
 * Remove duplicates by key
 */
export function uniqueBy<T>(array: T[], key: keyof T): T[] {
  const seen = new Set();
  return array.filter((item) => {
    const value = item[key];
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

/**
 * Chunk array into smaller arrays
 */
export function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// ============================================
// Type Guards
// ============================================

/**
 * Check if value is defined (not null or undefined)
 */
export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

/**
 * Check if value is a valid RiskLevel
 */
export function isRiskLevel(value: unknown): value is RiskLevel {
  return typeof value === "string" && RISK_LEVELS.includes(value as RiskLevel);
}

/**
 * Check if value is a non-empty string
 */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Check if value is a positive number
 */
export function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && value > 0 && !isNaN(value);
}

// ============================================
// ID Generation
// ============================================

/**
 * Generate a random UUID v4
 */
export function generateUUID(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Generate a short ID
 */
export function generateShortId(length = 8): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// ============================================
// Async Utilities
// ============================================

/**
 * Sleep for specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: { maxRetries?: number; baseDelay?: number; maxDelay?: number } = {}
): Promise<T> {
  const { maxRetries = 3, baseDelay = 1000, maxDelay = 10000 } = options;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxRetries) {
        const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
        await sleep(delay);
      }
    }
  }

  throw lastError;
}

/**
 * Debounce a function
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Throttle a function
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

// ============================================
// Error Handling
// ============================================

/**
 * Safe JSON parse with fallback
 */
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

/**
 * Extract error message from unknown error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "An unknown error occurred";
}

// ============================================
// Constants
// ============================================

export const WARDS = [
  "ICU",
  "Emergency",
  "Cardiology",
  "Neurology",
  "General",
  "Pediatrics",
  "Oncology",
] as const;
export type Ward = (typeof WARDS)[number];

export const USER_ROLES = ["admin", "doctor", "nurse"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ALERT_SEVERITIES = ["info", "warning", "critical"] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_STATUSES = ["active", "acknowledged", "resolved"] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

export const MEDICATION_STATUSES = ["taken", "missed", "refused", "pending"] as const;
export type MedicationStatus = (typeof MEDICATION_STATUSES)[number];

export const DEVICE_TYPES = ["monitor", "pump", "ventilator", "other"] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export const DEVICE_STATUSES = ["online", "offline", "maintenance", "error"] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];
