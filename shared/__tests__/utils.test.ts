/**
 * Comprehensive tests for shared utilities
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Import utilities from index
import {
  formatDate,
  formatTime,
  formatDateTime,
  getRelativeTime,
  isToday,
  daysSince,
  isValidEmail,
  isValidPhoneNumber,
  isValidUUID,
  isEmpty,
  isInRange,
  getRiskLevelFromScore,
  getRiskPriority,
  compareRiskLevels,
  getHigherRisk,
  getVitalStatus,
  isVitalAbnormal,
  isVitalCritical,
  formatVital,
  capitalize,
  toTitleCase,
  truncate,
  getInitials,
  slugify,
  clamp,
  roundTo,
  percentage,
  groupBy,
  sortBy,
  unique,
  uniqueBy,
  chunk,
  isDefined,
  isRiskLevel,
  isNonEmptyString,
  isPositiveNumber,
  generateUUID,
  generateShortId,
  sleep,
  safeJsonParse,
  getErrorMessage,
  RISK_LEVELS,
  VITAL_RANGES,
} from '../utils';

describe('Date/Time Utilities', () => {
  describe('formatDate', () => {
    it('should format a Date object correctly', () => {
      const date = new Date('2025-12-15T10:30:00Z');
      const result = formatDate(date);
      expect(result).toContain('2025');
      expect(result).toContain('Dec');
    });

    it('should format an ISO string correctly', () => {
      const result = formatDate('2025-06-20T14:00:00Z');
      expect(result).toContain('2025');
      expect(result).toContain('Jun');
    });

    it('should accept custom format options', () => {
      const date = new Date('2025-12-15T10:30:00Z');
      const result = formatDate(date, { weekday: 'long' });
      expect(typeof result).toBe('string');
    });
  });

  describe('formatTime', () => {
    it('should format time with AM/PM', () => {
      const date = new Date('2025-12-15T14:30:00Z');
      const result = formatTime(date);
      expect(result).toMatch(/\d{1,2}:\d{2}\s*(AM|PM)/i);
    });
  });

  describe('formatDateTime', () => {
    it('should include both date and time', () => {
      const date = new Date('2025-12-15T14:30:00Z');
      const result = formatDateTime(date);
      expect(result).toContain('Dec');
      expect(result).toMatch(/\d{1,2}:\d{2}/);
    });
  });

  describe('getRelativeTime', () => {
    it('should return "just now" for recent times', () => {
      const now = new Date();
      const result = getRelativeTime(now);
      expect(result).toBe('just now');
    });

    it('should return minutes ago for times within the hour', () => {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const result = getRelativeTime(fiveMinutesAgo);
      expect(result).toContain('minute');
    });

    it('should return hours ago for times within the day', () => {
      const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);
      const result = getRelativeTime(threeHoursAgo);
      expect(result).toContain('hour');
    });
  });

  describe('isToday', () => {
    it('should return true for today', () => {
      expect(isToday(new Date())).toBe(true);
    });

    it('should return false for yesterday', () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      expect(isToday(yesterday)).toBe(false);
    });
  });

  describe('daysSince', () => {
    it('should return 0 for today', () => {
      expect(daysSince(new Date())).toBe(0);
    });

    it('should return correct days for past dates', () => {
      const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      expect(daysSince(fiveDaysAgo)).toBe(5);
    });
  });
});

describe('Validation Utilities', () => {
  describe('isValidEmail', () => {
    it('should validate correct emails', () => {
      expect(isValidEmail('test@example.com')).toBe(true);
      expect(isValidEmail('user.name@domain.org')).toBe(true);
      expect(isValidEmail('user+tag@example.co.uk')).toBe(true);
    });

    it('should reject invalid emails', () => {
      expect(isValidEmail('invalid')).toBe(false);
      expect(isValidEmail('missing@domain')).toBe(false);
      expect(isValidEmail('@nodomain.com')).toBe(false);
      expect(isValidEmail('spaces in@email.com')).toBe(false);
    });

    it('should handle edge cases with property-based testing', () => {
      fc.assert(
        fc.property(fc.emailAddress(), (email) => {
          expect(isValidEmail(email)).toBe(true);
        })
      );
    });
  });

  describe('isValidPhoneNumber', () => {
    it('should validate correct phone numbers', () => {
      expect(isValidPhoneNumber('+1234567890')).toBe(true);
      expect(isValidPhoneNumber('123-456-7890')).toBe(true);
      expect(isValidPhoneNumber('(123) 456-7890')).toBe(true);
    });

    it('should reject invalid phone numbers', () => {
      expect(isValidPhoneNumber('123')).toBe(false);
      expect(isValidPhoneNumber('abcdefghij')).toBe(false);
    });
  });

  describe('isValidUUID', () => {
    it('should validate correct UUIDs', () => {
      expect(isValidUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
      expect(isValidUUID('6ba7b810-9dad-11d1-80b4-00c04fd430c8')).toBe(true);
    });

    it('should reject invalid UUIDs', () => {
      expect(isValidUUID('not-a-uuid')).toBe(false);
      expect(isValidUUID('550e8400-e29b-41d4-a716')).toBe(false);
      expect(isValidUUID('')).toBe(false);
    });
  });

  describe('isEmpty', () => {
    it('should return true for empty values', () => {
      expect(isEmpty('')).toBe(true);
      expect(isEmpty('   ')).toBe(true);
      expect(isEmpty(null)).toBe(true);
      expect(isEmpty(undefined)).toBe(true);
    });

    it('should return false for non-empty strings', () => {
      expect(isEmpty('hello')).toBe(false);
      expect(isEmpty('  hello  ')).toBe(false);
    });
  });

  describe('isInRange', () => {
    it('should return true for values in range', () => {
      expect(isInRange(5, 0, 10)).toBe(true);
      expect(isInRange(0, 0, 10)).toBe(true);
      expect(isInRange(10, 0, 10)).toBe(true);
    });

    it('should return false for values out of range', () => {
      expect(isInRange(-1, 0, 10)).toBe(false);
      expect(isInRange(11, 0, 10)).toBe(false);
    });
  });
});

describe('Risk Calculation Utilities', () => {
  describe('getRiskLevelFromScore', () => {
    it('should return correct risk levels', () => {
      expect(getRiskLevelFromScore(90)).toBe('critical');
      expect(getRiskLevelFromScore(80)).toBe('critical');
      expect(getRiskLevelFromScore(70)).toBe('high');
      expect(getRiskLevelFromScore(60)).toBe('high');
      expect(getRiskLevelFromScore(50)).toBe('medium');
      expect(getRiskLevelFromScore(40)).toBe('medium');
      expect(getRiskLevelFromScore(30)).toBe('low');
      expect(getRiskLevelFromScore(0)).toBe('low');
    });

    it('should handle boundary values', () => {
      expect(getRiskLevelFromScore(79)).toBe('high');
      expect(getRiskLevelFromScore(59)).toBe('medium');
      expect(getRiskLevelFromScore(39)).toBe('low');
    });
  });

  describe('getRiskPriority', () => {
    it('should return correct priorities (lower = more urgent)', () => {
      expect(getRiskPriority('critical')).toBe(0);
      expect(getRiskPriority('high')).toBe(1);
      expect(getRiskPriority('medium')).toBe(2);
      expect(getRiskPriority('low')).toBe(3);
    });
  });

  describe('compareRiskLevels', () => {
    it('should correctly compare risk levels', () => {
      expect(compareRiskLevels('critical', 'low')).toBeLessThan(0);
      expect(compareRiskLevels('low', 'critical')).toBeGreaterThan(0);
      expect(compareRiskLevels('high', 'high')).toBe(0);
    });
  });

  describe('getHigherRisk', () => {
    it('should return the more severe risk level', () => {
      expect(getHigherRisk('critical', 'low')).toBe('critical');
      expect(getHigherRisk('medium', 'high')).toBe('high');
      expect(getHigherRisk('low', 'low')).toBe('low');
    });
  });
});

describe('Vital Signs Utilities', () => {
  describe('getVitalStatus', () => {
    it('should return normal for values in range', () => {
      expect(getVitalStatus('heartRate', 75)).toBe('normal');
      expect(getVitalStatus('oxygenSaturation', 98)).toBe('normal');
    });

    it('should return low for values below range', () => {
      expect(getVitalStatus('heartRate', 50)).toBe('low');
      expect(getVitalStatus('temperature', 35.5)).toBe('low');
    });

    it('should return high for values above range', () => {
      expect(getVitalStatus('heartRate', 120)).toBe('high');
      expect(getVitalStatus('temperature', 39)).toBe('high');
    });

    it('should return critical for extreme values', () => {
      expect(getVitalStatus('heartRate', 160)).toBe('critical-high');
      expect(getVitalStatus('oxygenSaturation', 85)).toBe('critical-low');
    });
  });

  describe('isVitalAbnormal', () => {
    it('should return false for normal vitals', () => {
      expect(isVitalAbnormal('heartRate', 75)).toBe(false);
      expect(isVitalAbnormal('oxygenSaturation', 97)).toBe(false);
    });

    it('should return true for abnormal vitals', () => {
      expect(isVitalAbnormal('heartRate', 120)).toBe(true);
      expect(isVitalAbnormal('oxygenSaturation', 90)).toBe(true);
    });
  });

  describe('isVitalCritical', () => {
    it('should return false for non-critical vitals', () => {
      expect(isVitalCritical('heartRate', 110)).toBe(false);
    });

    it('should return true for critical vitals', () => {
      expect(isVitalCritical('heartRate', 160)).toBe(true);
      expect(isVitalCritical('oxygenSaturation', 85)).toBe(true);
    });
  });

  describe('formatVital', () => {
    it('should format vitals with correct units', () => {
      expect(formatVital('heartRate', 75)).toContain('bpm');
      expect(formatVital('temperature', 37.5)).toContain('°C');
      expect(formatVital('oxygenSaturation', 98)).toContain('%');
    });
  });
});

describe('String Utilities', () => {
  describe('capitalize', () => {
    it('should capitalize first letter', () => {
      expect(capitalize('hello')).toBe('Hello');
      expect(capitalize('WORLD')).toBe('WORLD');
    });

    it('should handle empty strings', () => {
      expect(capitalize('')).toBe('');
    });
  });

  describe('toTitleCase', () => {
    it('should convert to title case', () => {
      expect(toTitleCase('hello world')).toBe('Hello World');
      expect(toTitleCase('THE QUICK FOX')).toBe('The Quick Fox');
    });
  });

  describe('truncate', () => {
    it('should truncate long strings', () => {
      expect(truncate('This is a very long string', 10)).toBe('This is...');
    });

    it('should not truncate short strings', () => {
      expect(truncate('Short', 10)).toBe('Short');
    });
  });

  describe('getInitials', () => {
    it('should return initials from name', () => {
      expect(getInitials('John Doe')).toBe('JD');
      expect(getInitials('Alice Bob Cooper')).toBe('AB');
      expect(getInitials('SingleName')).toBe('S');
    });

    it('should respect maxLength parameter', () => {
      expect(getInitials('Alice Bob Cooper', 3)).toBe('ABC');
    });
  });

  describe('slugify', () => {
    it('should create URL-friendly slugs', () => {
      expect(slugify('Hello World')).toBe('hello-world');
      expect(slugify('  Multiple   Spaces  ')).toBe('multiple-spaces');
      expect(slugify('Special!@#Characters')).toBe('specialcharacters');
    });
  });
});

describe('Number Utilities', () => {
  describe('clamp', () => {
    it('should clamp values to range', () => {
      expect(clamp(5, 0, 10)).toBe(5);
      expect(clamp(-5, 0, 10)).toBe(0);
      expect(clamp(15, 0, 10)).toBe(10);
    });
  });

  describe('roundTo', () => {
    it('should round to specified decimals', () => {
      expect(roundTo(3.14159, 2)).toBe(3.14);
      expect(roundTo(3.14159, 4)).toBe(3.1416);
      expect(roundTo(3.5, 0)).toBe(4);
    });
  });

  describe('percentage', () => {
    it('should calculate percentage correctly', () => {
      expect(percentage(25, 100)).toBe(25);
      expect(percentage(1, 3)).toBeCloseTo(33.3, 1);
    });

    it('should handle zero total', () => {
      expect(percentage(5, 0)).toBe(0);
    });
  });
});

describe('Array Utilities', () => {
  describe('groupBy', () => {
    it('should group items by key', () => {
      const items = [
        { type: 'a', value: 1 },
        { type: 'b', value: 2 },
        { type: 'a', value: 3 },
      ];
      const grouped = groupBy(items, 'type');
      expect(grouped['a']).toHaveLength(2);
      expect(grouped['b']).toHaveLength(1);
    });
  });

  describe('sortBy', () => {
    it('should sort by key', () => {
      const items = [
        { name: 'Charlie', age: 30 },
        { name: 'Alice', age: 25 },
        { name: 'Bob', age: 35 },
      ];
      const sorted = sortBy(items, 'name');
      expect(sorted[0].name).toBe('Alice');
      expect(sorted[1].name).toBe('Bob');
      expect(sorted[2].name).toBe('Charlie');
    });
  });

  describe('unique', () => {
    it('should remove duplicates', () => {
      expect(unique([1, 2, 2, 3, 3, 3])).toEqual([1, 2, 3]);
      expect(unique(['a', 'b', 'a'])).toEqual(['a', 'b']);
    });
  });

  describe('uniqueBy', () => {
    it('should remove duplicates by key', () => {
      const items = [
        { id: 1, name: 'A' },
        { id: 2, name: 'B' },
        { id: 1, name: 'C' },
      ];
      const result = uniqueBy(items, 'id');
      expect(result).toHaveLength(2);
    });
  });

  describe('chunk', () => {
    it('should split array into chunks', () => {
      expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
      expect(chunk([1, 2, 3], 3)).toEqual([[1, 2, 3]]);
    });
  });
});

describe('Type Guards', () => {
  describe('isDefined', () => {
    it('should return true for defined values', () => {
      expect(isDefined(0)).toBe(true);
      expect(isDefined('')).toBe(true);
      expect(isDefined(false)).toBe(true);
    });

    it('should return false for null/undefined', () => {
      expect(isDefined(null)).toBe(false);
      expect(isDefined(undefined)).toBe(false);
    });
  });

  describe('isRiskLevel', () => {
    it('should validate risk levels', () => {
      RISK_LEVELS.forEach(level => {
        expect(isRiskLevel(level)).toBe(true);
      });
    });

    it('should reject invalid risk levels', () => {
      expect(isRiskLevel('invalid')).toBe(false);
      expect(isRiskLevel(123)).toBe(false);
      expect(isRiskLevel(null)).toBe(false);
    });
  });

  describe('isNonEmptyString', () => {
    it('should return true for non-empty strings', () => {
      expect(isNonEmptyString('hello')).toBe(true);
      expect(isNonEmptyString(' a ')).toBe(true);
    });

    it('should return false for empty or non-string values', () => {
      expect(isNonEmptyString('')).toBe(false);
      expect(isNonEmptyString('   ')).toBe(false);
      expect(isNonEmptyString(123)).toBe(false);
      expect(isNonEmptyString(null)).toBe(false);
    });
  });

  describe('isPositiveNumber', () => {
    it('should return true for positive numbers', () => {
      expect(isPositiveNumber(1)).toBe(true);
      expect(isPositiveNumber(0.5)).toBe(true);
      expect(isPositiveNumber(100)).toBe(true);
    });

    it('should return false for non-positive values', () => {
      expect(isPositiveNumber(0)).toBe(false);
      expect(isPositiveNumber(-1)).toBe(false);
      expect(isPositiveNumber(NaN)).toBe(false);
      expect(isPositiveNumber('5')).toBe(false);
    });
  });
});

describe('ID Generation', () => {
  describe('generateUUID', () => {
    it('should generate valid UUID v4 format', () => {
      const uuid = generateUUID();
      expect(isValidUUID(uuid)).toBe(true);
    });

    it('should generate unique UUIDs', () => {
      const uuids = new Set(Array.from({ length: 100 }, () => generateUUID()));
      expect(uuids.size).toBe(100);
    });
  });

  describe('generateShortId', () => {
    it('should generate ID of specified length', () => {
      expect(generateShortId(8)).toHaveLength(8);
      expect(generateShortId(16)).toHaveLength(16);
    });

    it('should only contain alphanumeric characters', () => {
      const id = generateShortId(100);
      expect(id).toMatch(/^[A-Za-z0-9]+$/);
    });
  });
});

describe('Async Utilities', () => {
  describe('sleep', () => {
    it('should delay execution', async () => {
      const start = Date.now();
      await sleep(50);
      const elapsed = Date.now() - start;
      expect(elapsed).toBeGreaterThanOrEqual(45);
    });
  });
});

describe('Error Handling', () => {
  describe('safeJsonParse', () => {
    it('should parse valid JSON', () => {
      expect(safeJsonParse('{"a":1}', {})).toEqual({ a: 1 });
      expect(safeJsonParse('[1,2,3]', [])).toEqual([1, 2, 3]);
    });

    it('should return fallback for invalid JSON', () => {
      expect(safeJsonParse('invalid', {})).toEqual({});
      expect(safeJsonParse('{broken', { default: true })).toEqual({ default: true });
    });
  });

  describe('getErrorMessage', () => {
    it('should extract message from Error objects', () => {
      expect(getErrorMessage(new Error('Test error'))).toBe('Test error');
    });

    it('should return string errors as-is', () => {
      expect(getErrorMessage('String error')).toBe('String error');
    });

    it('should return default message for unknown errors', () => {
      expect(getErrorMessage(null)).toBe('An unknown error occurred');
      expect(getErrorMessage(123)).toBe('An unknown error occurred');
    });
  });
});

describe('Property-Based Tests', () => {
  it('clamp should always return a value within range', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.integer(),
        fc.integer(),
        (value, min, max) => {
          if (min > max) [min, max] = [max, min];
          const result = clamp(value, min, max);
          return result >= min && result <= max;
        }
      )
    );
  });

  it('roundTo should produce consistent results', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1000, max: 1000, noNaN: true }),
        fc.integer({ min: 0, max: 10 }),
        (value, decimals) => {
          const result = roundTo(value, decimals);
          const multiplier = Math.pow(10, decimals);
          const expected = Math.round(value * multiplier) / multiplier;
          return Math.abs(result - expected) < Number.EPSILON;
        }
      )
    );
  });

  it('chunk should preserve all elements', () => {
    fc.assert(
      fc.property(
        fc.array(fc.anything()),
        fc.integer({ min: 1, max: 100 }),
        (arr, size) => {
          const chunks = chunk(arr, size);
          const flattened = chunks.flat();
          return flattened.length === arr.length;
        }
      )
    );
  });

  it('unique should never return duplicates', () => {
    fc.assert(
      fc.property(fc.array(fc.integer()), (arr) => {
        const result = unique(arr);
        const set = new Set(result);
        return result.length === set.size;
      })
    );
  });

  it('truncate should never exceed maxLength', () => {
    fc.assert(
      fc.property(
        fc.string(),
        fc.integer({ min: 4, max: 1000 }),
        (str, maxLength) => {
          const result = truncate(str, maxLength);
          return result.length <= maxLength;
        }
      )
    );
  });

  it('generateUUID should always produce valid UUIDs', () => {
    fc.assert(
      fc.property(fc.constant(null), () => {
        const uuid = generateUUID();
        return isValidUUID(uuid);
      }),
      { numRuns: 100 }
    );
  });
});
