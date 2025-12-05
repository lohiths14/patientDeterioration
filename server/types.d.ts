import { User as DbUser } from "@shared/schema";
import { TwoFactorSession } from "./lib/two-factor-auth";

declare global {
  namespace Express {
    interface User extends DbUser {}
  }
}

declare module "express-session" {
  interface SessionData {
    passport: { user: number };
    twoFactorSetup?: {
      secret: string;
      backupCodes: string[];
    };
    twoFactorVerified?: TwoFactorSession;
  }
}
