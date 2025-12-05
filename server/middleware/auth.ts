import { Request, Response, NextFunction } from "express";
import type { User } from "@shared/schema";

/**
 * Authentication Middleware
 * Provides route protection and role-based access control
 */

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface User {
      id: number;
      username: string;
      name: string;
      role: string;
      department?: string;
      specialization?: string;
      onDuty?: boolean;
    }
  }
}

export type UserRole = "admin" | "doctor" | "nurse";

/**
 * Middleware to require authentication for a route
 * Returns 401 if user is not authenticated
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.isAuthenticated || !req.isAuthenticated()) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Authentication required to access this resource",
      code: "AUTH_REQUIRED",
    });
    return;
  }

  if (!req.user) {
    res.status(401).json({
      error: "Unauthorized",
      message: "User session is invalid",
      code: "INVALID_SESSION",
    });
    return;
  }

  next();
}

/**
 * Middleware to require specific role(s) for a route
 * Must be used after requireAuth middleware
 * @param allowedRoles - Array of roles that are allowed to access the route
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: "Unauthorized",
        message: "Authentication required",
        code: "AUTH_REQUIRED",
      });
      return;
    }

    const userRole = req.user.role as UserRole;

    if (!allowedRoles.includes(userRole)) {
      res.status(403).json({
        error: "Forbidden",
        message: `Access denied. Required role(s): ${allowedRoles.join(", ")}`,
        code: "INSUFFICIENT_PERMISSIONS",
        requiredRoles: allowedRoles,
        userRole: userRole,
      });
      return;
    }

    next();
  };
}

/**
 * Middleware for optional authentication
 * Allows both authenticated and unauthenticated access
 * Attaches user to request if authenticated
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  // Just proceed - Passport will attach user if session exists
  next();
}

/**
 * Middleware to check if user is an admin
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Authentication required",
      code: "AUTH_REQUIRED",
    });
    return;
  }

  if (req.user.role !== "admin") {
    res.status(403).json({
      error: "Forbidden",
      message: "Administrator access required",
      code: "ADMIN_REQUIRED",
    });
    return;
  }

  next();
}

/**
 * Middleware to check if user is a doctor
 */
export function requireDoctor(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Authentication required",
      code: "AUTH_REQUIRED",
    });
    return;
  }

  if (req.user.role !== "doctor" && req.user.role !== "admin") {
    res.status(403).json({
      error: "Forbidden",
      message: "Doctor or administrator access required",
      code: "DOCTOR_REQUIRED",
    });
    return;
  }

  next();
}

/**
 * Middleware to check if user is a nurse or higher
 */
export function requireNurseOrHigher(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Authentication required",
      code: "AUTH_REQUIRED",
    });
    return;
  }

  const allowedRoles = ["nurse", "doctor", "admin"];
  if (!allowedRoles.includes(req.user.role)) {
    res.status(403).json({
      error: "Forbidden",
      message: "Nurse, doctor, or administrator access required",
      code: "NURSE_OR_HIGHER_REQUIRED",
    });
    return;
  }

  next();
}

/**
 * Middleware to check if user is on duty
 */
export function requireOnDuty(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      error: "Unauthorized",
      message: "Authentication required",
      code: "AUTH_REQUIRED",
    });
    return;
  }

  if (req.user.onDuty === false) {
    res.status(403).json({
      error: "Forbidden",
      message: "You must be on duty to access this resource",
      code: "NOT_ON_DUTY",
    });
    return;
  }

  next();
}

/**
 * Middleware to check resource ownership or admin access
 * @param getResourceOwnerId - Function to extract owner ID from request
 */
export function requireOwnerOrAdmin(
  getResourceOwnerId: (req: Request) => number | string | undefined
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: "Unauthorized",
        message: "Authentication required",
        code: "AUTH_REQUIRED",
      });
      return;
    }

    const resourceOwnerId = getResourceOwnerId(req);

    // Admin can access any resource
    if (req.user.role === "admin") {
      next();
      return;
    }

    // Check if user owns the resource
    if (resourceOwnerId !== undefined && String(resourceOwnerId) === String(req.user.id)) {
      next();
      return;
    }

    res.status(403).json({
      error: "Forbidden",
      message: "You do not have permission to access this resource",
      code: "NOT_OWNER",
    });
  };
}

/**
 * Middleware to restrict access to specific departments
 * @param allowedDepartments - Array of departments that are allowed access
 */
export function requireDepartment(...allowedDepartments: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: "Unauthorized",
        message: "Authentication required",
        code: "AUTH_REQUIRED",
      });
      return;
    }

    // Admin bypasses department check
    if (req.user.role === "admin") {
      next();
      return;
    }

    const userDepartment = req.user.department;

    if (!userDepartment || !allowedDepartments.includes(userDepartment)) {
      res.status(403).json({
        error: "Forbidden",
        message: `Access restricted to: ${allowedDepartments.join(", ")}`,
        code: "DEPARTMENT_RESTRICTED",
        allowedDepartments,
        userDepartment: userDepartment || "none",
      });
      return;
    }

    next();
  };
}

/**
 * Helper function to check if a user has a specific role
 */
export function hasRole(user: Express.User | undefined, role: UserRole): boolean {
  return user?.role === role;
}

/**
 * Helper function to check if user has any of the specified roles
 */
export function hasAnyRole(user: Express.User | undefined, roles: UserRole[]): boolean {
  return user !== undefined && roles.includes(user.role as UserRole);
}

/**
 * Helper function to check if user is admin
 */
export function isAdmin(user: Express.User | undefined): boolean {
  return hasRole(user, "admin");
}

/**
 * Helper function to check if user is doctor
 */
export function isDoctor(user: Express.User | undefined): boolean {
  return hasRole(user, "doctor");
}

/**
 * Helper function to check if user is nurse
 */
export function isNurse(user: Express.User | undefined): boolean {
  return hasRole(user, "nurse");
}

/**
 * Helper function to check if user can manage patients
 * (doctors and admins can manage, nurses can view)
 */
export function canManagePatients(user: Express.User | undefined): boolean {
  return hasAnyRole(user, ["admin", "doctor"]);
}

/**
 * Helper function to check if user can view patients
 */
export function canViewPatients(user: Express.User | undefined): boolean {
  return hasAnyRole(user, ["admin", "doctor", "nurse"]);
}

/**
 * Helper function to check if user can manage alerts
 */
export function canManageAlerts(user: Express.User | undefined): boolean {
  return hasAnyRole(user, ["admin", "doctor", "nurse"]);
}

/**
 * Helper function to check if user can prescribe medications
 */
export function canPrescribe(user: Express.User | undefined): boolean {
  return hasAnyRole(user, ["admin", "doctor"]);
}

/**
 * Helper function to check if user can administer medications
 */
export function canAdministerMedication(user: Express.User | undefined): boolean {
  return hasAnyRole(user, ["admin", "doctor", "nurse"]);
}

/**
 * Rate limiting configuration per role
 */
export const roleLimits: Record<UserRole, { requestsPerMinute: number; aiRequestsPerHour: number }> = {
  admin: { requestsPerMinute: 200, aiRequestsPerHour: 100 },
  doctor: { requestsPerMinute: 150, aiRequestsPerHour: 50 },
  nurse: { requestsPerMinute: 100, aiRequestsPerHour: 30 },
};

/**
 * Get rate limit for user's role
 */
export function getRateLimitForUser(user: Express.User | undefined): { requestsPerMinute: number; aiRequestsPerHour: number } {
  if (!user) {
    return { requestsPerMinute: 50, aiRequestsPerHour: 10 }; // Unauthenticated limits
  }
  return roleLimits[user.role as UserRole] || roleLimits.nurse;
}
