/**
 * Two-Factor Authentication API Routes
 *
 * Endpoints for 2FA management:
 * - Setup and enable 2FA
 * - Verify 2FA tokens
 * - Manage backup codes
 * - Disable 2FA
 */

import { Router, type Request, type Response } from "express";
import { body, validationResult } from "express-validator";
import { twoFactorAuthService } from "../lib/two-factor-auth";
import { storage } from "../storage";
import { requireAuth } from "../middleware/auth";

const router = Router();

/**
 * Validation middleware
 */
const handleValidationErrors = (req: Request, res: Response, next: Function) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * POST /api/2fa/setup
 * Initialize 2FA setup for current user
 */
router.post("/setup", requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const user = await storage.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Check if 2FA is already enabled
    if (user.twoFactorEnabled) {
      return res.status(400).json({
        error: "2FA already enabled",
        message: "Two-factor authentication is already enabled for this account",
      });
    }

    // Generate 2FA setup data
    const setup = twoFactorAuthService.initializeTwoFactorSetup(
      user.username,
      "Patient Deterioration Predictor"
    );

    // Store secret temporarily in session (not yet in database)
    if (req.session) {
      req.session.twoFactorSetup = {
        secret: setup.secret,
        backupCodes: setup.backupCodes,
      };
    }

    res.json({
      success: true,
      data: {
        qrCode: setup.qrCodeData,
        secret: setup.secret, // Show for manual entry
        backupCodes: setup.backupCodes,
      },
      message: "Scan QR code with your authenticator app",
    });
  } catch (error: any) {
    console.error("2FA setup error:", error);
    res.status(500).json({
      error: "Setup failed",
      message: error.message,
    });
  }
});

/**
 * POST /api/2fa/verify-setup
 * Verify and enable 2FA
 */
router.post(
  "/verify-setup",
  requireAuth,
  [body("token").isString().notEmpty().withMessage("Token is required"), handleValidationErrors],
  async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      const { token } = req.body;

      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await storage.getUserById(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Get setup data from session
      const setupData = req.session?.twoFactorSetup;
      if (!setupData) {
        return res.status(400).json({
          error: "Setup not initiated",
          message: "Please start 2FA setup first",
        });
      }

      // Verify the token
      const isValid = twoFactorAuthService.verifyTOTP(token, setupData.secret);
      if (!isValid) {
        return res.status(400).json({
          error: "Invalid token",
          message: "The verification code is incorrect",
        });
      }

      // Enable 2FA
      const twoFactorData = twoFactorAuthService.enableTwoFactor(
        setupData.secret,
        setupData.backupCodes
      );

      // Update user in database
      await storage.updateUser(userId, {
        twoFactorEnabled: true,
        twoFactorSecret: twoFactorData.secret,
        twoFactorBackupCodes: twoFactorData.backupCodes,
        twoFactorBackupCodesUsed: [],
        twoFactorVerifiedAt: new Date(),
        twoFactorSetupAt: new Date(),
      });

      // Clear setup data from session
      if (req.session) {
        delete req.session.twoFactorSetup;
      }

      res.json({
        success: true,
        message: "2FA enabled successfully",
        data: {
          enabled: true,
          backupCodesRemaining: setupData.backupCodes.length,
        },
      });
    } catch (error: any) {
      console.error("2FA verification error:", error);
      res.status(500).json({
        error: "Verification failed",
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/2fa/verify
 * Verify 2FA token during login
 */
router.post(
  "/verify",
  [
    body("userId").isNumeric().notEmpty(),
    body("token").isString().notEmpty(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { userId, token } = req.body;

      const user = await storage.getUserById(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (!user.twoFactorEnabled) {
        return res.status(400).json({
          error: "2FA not enabled",
          message: "Two-factor authentication is not enabled for this account",
        });
      }

      // Build 2FA data object
      const twoFactorData = {
        enabled: user.twoFactorEnabled,
        secret: user.twoFactorSecret ?? undefined,
        backupCodes: (Array.isArray(user.twoFactorBackupCodes)
          ? user.twoFactorBackupCodes
          : []) as string[],
        backupCodesUsed: (Array.isArray(user.twoFactorBackupCodesUsed)
          ? user.twoFactorBackupCodesUsed
          : []) as string[],
      };

      // Verify token
      const verification = twoFactorAuthService.verifyTwoFactorAuth(token, twoFactorData);

      if (!verification.valid) {
        return res.status(400).json({
          error: "Invalid token",
          message: "The verification code is incorrect",
        });
      }

      // If backup code was used, mark it as used
      if (verification.usedBackupCode && verification.backupCodeHash) {
        const updatedData = twoFactorAuthService.markBackupCodeAsUsed(
          twoFactorData,
          verification.backupCodeHash
        );

        await storage.updateUser(userId, {
          twoFactorBackupCodesUsed: updatedData.backupCodesUsed,
          twoFactorVerifiedAt: new Date(),
        });
      } else {
        // Update last verified time
        await storage.updateUser(userId, {
          twoFactorVerifiedAt: new Date(),
        });
      }

      // Create 2FA session
      const twoFactorSession = twoFactorAuthService.createTwoFactorSession(
        userId.toString(),
        30 // 30 minutes
      );

      if (req.session) {
        req.session.twoFactorVerified = twoFactorSession;
      }

      res.json({
        success: true,
        message: "2FA verified successfully",
        data: {
          verified: true,
          usedBackupCode: verification.usedBackupCode,
          remainingBackupCodes: verification.usedBackupCode
            ? twoFactorAuthService.getRemainingBackupCodesCount({
                ...twoFactorData,
                backupCodesUsed: [
                  ...(twoFactorData.backupCodesUsed || []),
                  verification.backupCodeHash!,
                ],
              })
            : undefined,
        },
      });
    } catch (error: any) {
      console.error("2FA verification error:", error);
      res.status(500).json({
        error: "Verification failed",
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/2fa/disable
 * Disable 2FA for current user
 */
router.post(
  "/disable",
  requireAuth,
  [
    body("password").isString().notEmpty().withMessage("Password is required"),
    body("token").optional().isString(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      const { password, token } = req.body;

      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await storage.getUserById(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Verify password
      const isPasswordValid = await storage.verifyPassword(user, password);
      if (!isPasswordValid) {
        return res.status(400).json({
          error: "Invalid password",
          message: "Password verification failed",
        });
      }

      // If 2FA is enabled, require token verification
      if (user.twoFactorEnabled && token) {
        // Build 2FA data object
        const twoFactorData = {
          enabled: user.twoFactorEnabled,
          secret: user.twoFactorSecret ?? undefined,
          backupCodes: (Array.isArray(user.twoFactorBackupCodes)
            ? user.twoFactorBackupCodes
            : []) as string[],
          backupCodesUsed: (Array.isArray(user.twoFactorBackupCodesUsed)
            ? user.twoFactorBackupCodesUsed
            : []) as string[],
        };

        const verification = twoFactorAuthService.verifyTwoFactorAuth(token, twoFactorData);

        if (!verification.valid) {
          return res.status(400).json({
            error: "Invalid token",
            message: "Please provide a valid 2FA token to disable",
          });
        }
      }

      // Disable 2FA
      await storage.updateUser(userId, {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorBackupCodes: null,
        twoFactorBackupCodesUsed: null,
      });

      // Clear 2FA session
      if (req.session) {
        delete req.session.twoFactorVerified;
      }

      res.json({
        success: true,
        message: "2FA disabled successfully",
      });
    } catch (error: any) {
      console.error("2FA disable error:", error);
      res.status(500).json({
        error: "Disable failed",
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/2fa/regenerate-backup-codes
 * Regenerate backup codes
 */
router.post(
  "/regenerate-backup-codes",
  requireAuth,
  [
    body("token").isString().notEmpty().withMessage("2FA token is required"),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      const { token } = req.body;

      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await storage.getUserById(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (!user.twoFactorEnabled) {
        return res.status(400).json({
          error: "2FA not enabled",
          message: "Two-factor authentication is not enabled",
        });
      }

      // Verify token
      // Build 2FA data object
      const twoFactorData = {
        enabled: user.twoFactorEnabled,
        secret: user.twoFactorSecret ?? undefined,
        backupCodes: (Array.isArray(user.twoFactorBackupCodes)
          ? user.twoFactorBackupCodes
          : []) as string[],
        backupCodesUsed: (Array.isArray(user.twoFactorBackupCodesUsed)
          ? user.twoFactorBackupCodesUsed
          : []) as string[],
      };

      const verification = twoFactorAuthService.verifyTwoFactorAuth(token, twoFactorData);

      if (!verification.valid) {
        return res.status(400).json({
          error: "Invalid token",
          message: "Please provide a valid 2FA token",
        });
      }

      // Regenerate backup codes
      const { twoFactorData: updatedData, backupCodes } =
        twoFactorAuthService.regenerateBackupCodes(twoFactorData);

      // Update user
      await storage.updateUser(userId, {
        twoFactorBackupCodes: updatedData.backupCodes,
        twoFactorBackupCodesUsed: [],
      });

      res.json({
        success: true,
        message: "Backup codes regenerated successfully",
        data: {
          backupCodes,
          count: backupCodes.length,
        },
      });
    } catch (error: any) {
      console.error("Backup codes regeneration error:", error);
      res.status(500).json({
        error: "Regeneration failed",
        message: error.message,
      });
    }
  }
);

/**
 * GET /api/2fa/status
 * Get 2FA status for current user
 */
router.get("/status", requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const user = await storage.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const twoFactorData = {
      enabled: user.twoFactorEnabled || false,
      secret: user.twoFactorSecret ?? undefined,
      backupCodes: (Array.isArray(user.twoFactorBackupCodes)
        ? user.twoFactorBackupCodes
        : []) as string[],
      backupCodesUsed: (Array.isArray(user.twoFactorBackupCodesUsed)
        ? user.twoFactorBackupCodesUsed
        : []) as string[],
      setupAt: user.twoFactorSetupAt?.toISOString(),
      verifiedAt: user.twoFactorVerifiedAt?.toISOString(),
    };

    const stats = twoFactorAuthService.getTwoFactorStats(twoFactorData);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    console.error("2FA status error:", error);
    res.status(500).json({
      error: "Status check failed",
      message: error.message,
    });
  }
});

/**
 * GET /api/2fa/check-session
 * Check if 2FA session is valid
 */
router.get("/check-session", requireAuth, async (req: Request, res: Response) => {
  try {
    const twoFactorSession = req.session?.twoFactorVerified;

    if (!twoFactorSession) {
      return res.json({
        success: true,
        data: { verified: false },
      });
    }

    const isValid = twoFactorAuthService.isTwoFactorSessionValid(twoFactorSession);

    res.json({
      success: true,
      data: {
        verified: isValid,
        expiresAt: twoFactorSession.expiresAt,
      },
    });
  } catch (error: any) {
    console.error("2FA session check error:", error);
    res.status(500).json({
      error: "Session check failed",
      message: error.message,
    });
  }
});

export default router;
