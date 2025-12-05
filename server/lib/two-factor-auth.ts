/**
 * Two-Factor Authentication (2FA) Service
 *
 * Implements TOTP-based 2FA with:
 * - QR code generation for authenticator apps
 * - Backup codes generation and validation
 * - Token verification
 * - Recovery mechanisms
 *
 * Compatible with Google Authenticator, Authy, Microsoft Authenticator, etc.
 */

import crypto from 'crypto';

/**
 * TOTP Configuration
 */
const TOTP_CONFIG = {
  algorithm: 'sha1',
  digits: 6,
  period: 30, // seconds
  window: 1, // allow 1 time step before and after
};

/**
 * Generate a secret key for TOTP
 */
export function generateSecret(): string {
  // Generate 20 random bytes and encode as base32
  const buffer = crypto.randomBytes(20);
  return base32Encode(buffer);
}

/**
 * Base32 encoding (RFC 4648)
 */
function base32Encode(buffer: Buffer): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += alphabet[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Base32 decoding (RFC 4648)
 */
function base32Decode(encoded: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleanedInput = encoded.toUpperCase().replace(/=+$/, '');

  let bits = 0;
  let value = 0;
  let index = 0;
  const output = Buffer.alloc(Math.ceil((cleanedInput.length * 5) / 8));

  for (let i = 0; i < cleanedInput.length; i++) {
    const charIndex = alphabet.indexOf(cleanedInput[i]);
    if (charIndex === -1) {
      throw new Error('Invalid base32 character');
    }

    value = (value << 5) | charIndex;
    bits += 5;

    if (bits >= 8) {
      output[index++] = (value >>> (bits - 8)) & 255;
      bits -= 8;
    }
  }

  return output.slice(0, index);
}

/**
 * Generate HOTP (HMAC-based One-Time Password)
 */
function generateHOTP(secret: string, counter: number): string {
  const decodedSecret = base32Decode(secret);
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigInt64BE(BigInt(counter));

  const hmac = crypto.createHmac(TOTP_CONFIG.algorithm, decodedSecret);
  hmac.update(counterBuffer);
  const hash = hmac.digest();

  const offset = hash[hash.length - 1] & 0x0f;
  const binary =
    ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff);

  const otp = (binary % Math.pow(10, TOTP_CONFIG.digits)).toString();
  return otp.padStart(TOTP_CONFIG.digits, '0');
}

/**
 * Generate TOTP (Time-based One-Time Password)
 */
export function generateTOTP(secret: string, time?: number): string {
  const currentTime = time || Math.floor(Date.now() / 1000);
  const counter = Math.floor(currentTime / TOTP_CONFIG.period);
  return generateHOTP(secret, counter);
}

/**
 * Verify TOTP token
 */
export function verifyTOTP(token: string, secret: string): boolean {
  const currentTime = Math.floor(Date.now() / 1000);
  const currentCounter = Math.floor(currentTime / TOTP_CONFIG.period);

  // Check current time and time windows before and after
  for (let i = -TOTP_CONFIG.window; i <= TOTP_CONFIG.window; i++) {
    const counterToCheck = currentCounter + i;
    const expectedToken = generateHOTP(secret, counterToCheck);

    if (constantTimeCompare(token, expectedToken)) {
      return true;
    }
  }

  return false;
}

/**
 * Constant-time string comparison to prevent timing attacks
 */
function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

/**
 * Generate QR code data URL for authenticator apps
 */
export function generateQRCodeData(
  secret: string,
  accountName: string,
  issuer: string = 'Patient Deterioration Predictor'
): string {
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedAccount = encodeURIComponent(accountName);

  // OTP Auth URL format: otpauth://totp/Issuer:Account?secret=SECRET&issuer=Issuer
  const otpAuthUrl = `otpauth://totp/${encodedIssuer}:${encodedAccount}?secret=${secret}&issuer=${encodedIssuer}&algorithm=${TOTP_CONFIG.algorithm.toUpperCase()}&digits=${TOTP_CONFIG.digits}&period=${TOTP_CONFIG.period}`;

  return otpAuthUrl;
}

/**
 * Generate backup codes
 */
export function generateBackupCodes(count: number = 10): string[] {
  const codes: string[] = [];

  for (let i = 0; i < count; i++) {
    // Generate 8-character alphanumeric codes
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    // Format as XXXX-XXXX
    const formattedCode = `${code.slice(0, 4)}-${code.slice(4, 8)}`;
    codes.push(formattedCode);
  }

  return codes;
}

/**
 * Hash backup code for storage
 */
export function hashBackupCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

/**
 * Verify backup code against hash
 */
export function verifyBackupCode(code: string, hash: string): boolean {
  const codeHash = hashBackupCode(code);
  return constantTimeCompare(codeHash, hash);
}

/**
 * 2FA User Data Structure
 */
export interface TwoFactorAuthData {
  enabled: boolean;
  secret?: string;
  backupCodes?: string[]; // Hashed backup codes
  backupCodesUsed?: string[]; // Hashed codes that have been used
  verifiedAt?: string;
  setupAt?: string;
}

/**
 * 2FA Setup Result
 */
export interface TwoFactorSetupResult {
  secret: string;
  qrCodeData: string;
  backupCodes: string[]; // Plain text codes (show once to user)
}

/**
 * Initialize 2FA setup for a user
 */
export function initializeTwoFactorSetup(
  username: string,
  issuer?: string
): TwoFactorSetupResult {
  const secret = generateSecret();
  const qrCodeData = generateQRCodeData(secret, username, issuer);
  const backupCodes = generateBackupCodes();

  return {
    secret,
    qrCodeData,
    backupCodes,
  };
}

/**
 * Enable 2FA after verification
 */
export function enableTwoFactor(
  secret: string,
  backupCodes: string[]
): TwoFactorAuthData {
  // Hash all backup codes before storing
  const hashedBackupCodes = backupCodes.map(hashBackupCode);

  return {
    enabled: true,
    secret,
    backupCodes: hashedBackupCodes,
    backupCodesUsed: [],
    verifiedAt: new Date().toISOString(),
    setupAt: new Date().toISOString(),
  };
}

/**
 * Disable 2FA
 */
export function disableTwoFactor(): TwoFactorAuthData {
  return {
    enabled: false,
  };
}

/**
 * Verify 2FA token or backup code
 */
export function verifyTwoFactorAuth(
  token: string,
  twoFactorData: TwoFactorAuthData
): {
  valid: boolean;
  usedBackupCode: boolean;
  backupCodeHash?: string;
} {
  if (!twoFactorData.enabled || !twoFactorData.secret) {
    return { valid: false, usedBackupCode: false };
  }

  // Try TOTP token first
  if (verifyTOTP(token, twoFactorData.secret)) {
    return { valid: true, usedBackupCode: false };
  }

  // Try backup codes
  if (twoFactorData.backupCodes) {
    for (const hashedCode of twoFactorData.backupCodes) {
      // Skip already used codes
      if (twoFactorData.backupCodesUsed?.includes(hashedCode)) {
        continue;
      }

      if (verifyBackupCode(token, hashedCode)) {
        return {
          valid: true,
          usedBackupCode: true,
          backupCodeHash: hashedCode,
        };
      }
    }
  }

  return { valid: false, usedBackupCode: false };
}

/**
 * Mark backup code as used
 */
export function markBackupCodeAsUsed(
  twoFactorData: TwoFactorAuthData,
  backupCodeHash: string
): TwoFactorAuthData {
  const usedCodes = twoFactorData.backupCodesUsed || [];

  if (!usedCodes.includes(backupCodeHash)) {
    usedCodes.push(backupCodeHash);
  }

  return {
    ...twoFactorData,
    backupCodesUsed: usedCodes,
  };
}

/**
 * Get remaining backup codes count
 */
export function getRemainingBackupCodesCount(
  twoFactorData: TwoFactorAuthData
): number {
  const totalCodes = twoFactorData.backupCodes?.length || 0;
  const usedCodes = twoFactorData.backupCodesUsed?.length || 0;
  return Math.max(0, totalCodes - usedCodes);
}

/**
 * Regenerate backup codes
 */
export function regenerateBackupCodes(
  twoFactorData: TwoFactorAuthData
): {
  twoFactorData: TwoFactorAuthData;
  backupCodes: string[];
} {
  const newBackupCodes = generateBackupCodes();
  const hashedBackupCodes = newBackupCodes.map(hashBackupCode);

  return {
    twoFactorData: {
      ...twoFactorData,
      backupCodes: hashedBackupCodes,
      backupCodesUsed: [],
    },
    backupCodes: newBackupCodes,
  };
}

/**
 * Validate token format
 */
export function isValidTokenFormat(token: string): boolean {
  // TOTP token: 6 digits
  const totpRegex = /^\d{6}$/;
  // Backup code: XXXX-XXXX format
  const backupCodeRegex = /^[A-F0-9]{4}-[A-F0-9]{4}$/i;

  return totpRegex.test(token) || backupCodeRegex.test(token.toUpperCase());
}

/**
 * Generate recovery token for 2FA reset
 */
export function generateRecoveryToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Hash recovery token for storage
 */
export function hashRecoveryToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Verify recovery token
 */
export function verifyRecoveryToken(token: string, hash: string): boolean {
  const tokenHash = hashRecoveryToken(token);
  return constantTimeCompare(tokenHash, hash);
}

/**
 * 2FA Statistics
 */
export interface TwoFactorStats {
  enabled: boolean;
  setupAt?: string;
  lastVerifiedAt?: string;
  totalBackupCodes: number;
  remainingBackupCodes: number;
  usedBackupCodes: number;
}

/**
 * Get 2FA statistics for user
 */
export function getTwoFactorStats(
  twoFactorData: TwoFactorAuthData
): TwoFactorStats {
  return {
    enabled: twoFactorData.enabled,
    setupAt: twoFactorData.setupAt,
    lastVerifiedAt: twoFactorData.verifiedAt,
    totalBackupCodes: twoFactorData.backupCodes?.length || 0,
    remainingBackupCodes: getRemainingBackupCodesCount(twoFactorData),
    usedBackupCodes: twoFactorData.backupCodesUsed?.length || 0,
  };
}

/**
 * Session-based 2FA verification tracking
 */
export interface TwoFactorSession {
  userId: string;
  verified: boolean;
  verifiedAt?: string;
  expiresAt: string;
}

/**
 * Create 2FA session after successful verification
 */
export function createTwoFactorSession(
  userId: string,
  durationMinutes: number = 30
): TwoFactorSession {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationMinutes * 60000);

  return {
    userId,
    verified: true,
    verifiedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

/**
 * Check if 2FA session is valid
 */
export function isTwoFactorSessionValid(session: TwoFactorSession): boolean {
  if (!session.verified) {
    return false;
  }

  const now = new Date();
  const expiresAt = new Date(session.expiresAt);

  return now < expiresAt;
}

/**
 * Export service interface
 */
export const twoFactorAuthService = {
  generateSecret,
  generateTOTP,
  verifyTOTP,
  generateQRCodeData,
  generateBackupCodes,
  hashBackupCode,
  verifyBackupCode,
  initializeTwoFactorSetup,
  enableTwoFactor,
  disableTwoFactor,
  verifyTwoFactorAuth,
  markBackupCodeAsUsed,
  getRemainingBackupCodesCount,
  regenerateBackupCodes,
  isValidTokenFormat,
  generateRecoveryToken,
  hashRecoveryToken,
  verifyRecoveryToken,
  getTwoFactorStats,
  createTwoFactorSession,
  isTwoFactorSessionValid,
};
