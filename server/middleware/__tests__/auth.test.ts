import { describe, it, expect, vi, beforeEach, Mock } from "vitest";
import type { Response, NextFunction } from "express";
import {
  requireAuth,
  requireRole,
  requireAdmin,
  requireDoctor,
  requireNurseOrHigher,
  requireOnDuty,
  requireOwnerOrAdmin,
  requireDepartment,
  hasRole,
  hasAnyRole,
  isAdmin,
  isDoctor,
  isNurse,
  canManagePatients,
  canViewPatients,
  canManageAlerts,
  canPrescribe,
  canAdministerMedication,
  getRateLimitForUser,
  roleLimits,
  UserRole,
} from "../auth";

// Extended Request type for testing
interface MockRequest {
  user?: Express.User;
  isAuthenticated?: () => boolean;
  params?: Record<string, string>;
}

// Mock Express Request, Response, and NextFunction
const createMockRequest = (
  user?: Express.User,
  isAuthenticated: boolean = !!user
): MockRequest => ({
  user,
  isAuthenticated: vi.fn().mockReturnValue(isAuthenticated),
});

const createMockResponse = (): Partial<Response> => {
  const res: Partial<Response> = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return res;
};

const createMockNext = (): NextFunction => vi.fn();

describe("Auth Middleware", () => {
  let mockReq: MockRequest;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRes = createMockResponse();
    mockNext = createMockNext();
  });

  describe("requireAuth", () => {
    it("should call next() when user is authenticated", () => {
      mockReq = createMockRequest({ id: 1, username: "admin", name: "Admin", role: "admin" }, true);

      requireAuth(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it("should return 401 when isAuthenticated returns false", () => {
      mockReq = createMockRequest(undefined, false);

      requireAuth(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Unauthorized",
        message: "Authentication required to access this resource",
        code: "AUTH_REQUIRED",
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should return 401 when user object is missing", () => {
      mockReq = createMockRequest(undefined, true);
      mockReq.user = undefined;

      requireAuth(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Unauthorized",
        message: "User session is invalid",
        code: "INVALID_SESSION",
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should return 401 when isAuthenticated is undefined", () => {
      mockReq = { user: undefined, isAuthenticated: undefined };

      requireAuth(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe("requireRole", () => {
    it("should call next() when user has the required role", () => {
      mockReq = createMockRequest({ id: 1, username: "admin", name: "Admin", role: "admin" });

      const middleware = requireRole("admin");
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it("should call next() when user has one of multiple allowed roles", () => {
      mockReq = createMockRequest({ id: 1, username: "doctor", name: "Doctor", role: "doctor" });

      const middleware = requireRole("admin", "doctor");
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should return 403 when user lacks required role", () => {
      mockReq = createMockRequest({ id: 1, username: "nurse", name: "Nurse", role: "nurse" });

      const middleware = requireRole("admin");
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Forbidden",
        message: "Access denied. Required role(s): admin",
        code: "INSUFFICIENT_PERMISSIONS",
        requiredRoles: ["admin"],
        userRole: "nurse",
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it("should return 401 when user is not authenticated", () => {
      mockReq = createMockRequest();

      const middleware = requireRole("admin");
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Unauthorized",
        message: "Authentication required",
        code: "AUTH_REQUIRED",
      });
    });
  });

  describe("requireAdmin", () => {
    it("should call next() for admin users", () => {
      mockReq = createMockRequest({ id: 1, username: "admin", name: "Admin", role: "admin" });

      requireAdmin(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should return 403 for non-admin users", () => {
      mockReq = createMockRequest({ id: 1, username: "doctor", name: "Doctor", role: "doctor" });

      requireAdmin(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Forbidden",
        message: "Administrator access required",
        code: "ADMIN_REQUIRED",
      });
    });

    it("should return 401 when not authenticated", () => {
      mockReq = createMockRequest();

      requireAdmin(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
    });
  });

  describe("requireDoctor", () => {
    it("should call next() for doctor users", () => {
      mockReq = createMockRequest({ id: 1, username: "doctor", name: "Doctor", role: "doctor" });

      requireDoctor(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should call next() for admin users (admin bypasses)", () => {
      mockReq = createMockRequest({ id: 1, username: "admin", name: "Admin", role: "admin" });

      requireDoctor(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should return 403 for nurse users", () => {
      mockReq = createMockRequest({ id: 1, username: "nurse", name: "Nurse", role: "nurse" });

      requireDoctor(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Forbidden",
        message: "Doctor or administrator access required",
        code: "DOCTOR_REQUIRED",
      });
    });
  });

  describe("requireNurseOrHigher", () => {
    it("should call next() for nurse users", () => {
      mockReq = createMockRequest({ id: 1, username: "nurse", name: "Nurse", role: "nurse" });

      requireNurseOrHigher(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should call next() for doctor users", () => {
      mockReq = createMockRequest({ id: 1, username: "doctor", name: "Doctor", role: "doctor" });

      requireNurseOrHigher(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should call next() for admin users", () => {
      mockReq = createMockRequest({ id: 1, username: "admin", name: "Admin", role: "admin" });

      requireNurseOrHigher(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should return 403 for unknown roles", () => {
      mockReq = createMockRequest({ id: 1, username: "guest", name: "Guest", role: "guest" });

      requireNurseOrHigher(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Forbidden",
        message: "Nurse, doctor, or administrator access required",
        code: "NURSE_OR_HIGHER_REQUIRED",
      });
    });
  });

  describe("requireOnDuty", () => {
    it("should call next() when user is on duty", () => {
      mockReq = createMockRequest({
        id: 1,
        username: "nurse",
        name: "Nurse",
        role: "nurse",
        onDuty: true,
      });

      requireOnDuty(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should call next() when onDuty is undefined (default behavior)", () => {
      mockReq = createMockRequest({ id: 1, username: "nurse", name: "Nurse", role: "nurse" });

      requireOnDuty(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should return 403 when user is not on duty", () => {
      mockReq = createMockRequest({
        id: 1,
        username: "nurse",
        name: "Nurse",
        role: "nurse",
        onDuty: false,
      });

      requireOnDuty(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Forbidden",
        message: "You must be on duty to access this resource",
        code: "NOT_ON_DUTY",
      });
    });
  });

  describe("requireOwnerOrAdmin", () => {
    it("should call next() when user is the owner", () => {
      mockReq = {
        ...createMockRequest({ id: 1, username: "user", name: "User", role: "nurse" }),
        params: { userId: "1" },
      };

      const middleware = requireOwnerOrAdmin((req: any) => req.params?.userId);
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should call next() when user is admin", () => {
      mockReq = {
        ...createMockRequest({ id: 2, username: "admin", name: "Admin", role: "admin" }),
        params: { userId: "1" },
      };

      const middleware = requireOwnerOrAdmin((req: any) => req.params?.userId);
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should return 403 when user is neither owner nor admin", () => {
      mockReq = {
        ...createMockRequest({ id: 2, username: "nurse", name: "Nurse", role: "nurse" }),
        params: { userId: "1" },
      };

      const middleware = requireOwnerOrAdmin((req: any) => req.params?.userId);
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Forbidden",
        message: "You do not have permission to access this resource",
        code: "NOT_OWNER",
      });
    });
  });

  describe("requireDepartment", () => {
    it("should call next() when user is in allowed department", () => {
      mockReq = createMockRequest({
        id: 1,
        username: "nurse",
        name: "Nurse",
        role: "nurse",
        department: "ICU",
      });

      const middleware = requireDepartment("ICU", "ER");
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should call next() for admin regardless of department", () => {
      mockReq = createMockRequest({
        id: 1,
        username: "admin",
        name: "Admin",
        role: "admin",
        department: "Administration",
      });

      const middleware = requireDepartment("ICU");
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it("should return 403 when user is not in allowed department", () => {
      mockReq = createMockRequest({
        id: 1,
        username: "nurse",
        name: "Nurse",
        role: "nurse",
        department: "Pediatrics",
      });

      const middleware = requireDepartment("ICU", "ER");
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: "Forbidden",
        message: "Access restricted to: ICU, ER",
        code: "DEPARTMENT_RESTRICTED",
        allowedDepartments: ["ICU", "ER"],
        userDepartment: "Pediatrics",
      });
    });

    it("should return 403 when user has no department", () => {
      mockReq = createMockRequest({
        id: 1,
        username: "nurse",
        name: "Nurse",
        role: "nurse",
      });

      const middleware = requireDepartment("ICU");
      middleware(mockReq as any, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect((mockRes.json as Mock).mock.calls[0][0].userDepartment).toBe("none");
    });
  });
});

describe("Helper Functions", () => {
  describe("hasRole", () => {
    it("should return true when user has the specified role", () => {
      const user: Express.User = { id: 1, username: "admin", name: "Admin", role: "admin" };
      expect(hasRole(user, "admin")).toBe(true);
    });

    it("should return false when user does not have the specified role", () => {
      const user: Express.User = { id: 1, username: "nurse", name: "Nurse", role: "nurse" };
      expect(hasRole(user, "admin")).toBe(false);
    });

    it("should return false when user is undefined", () => {
      expect(hasRole(undefined, "admin")).toBe(false);
    });
  });

  describe("hasAnyRole", () => {
    it("should return true when user has one of the specified roles", () => {
      const user: Express.User = { id: 1, username: "doctor", name: "Doctor", role: "doctor" };
      expect(hasAnyRole(user, ["admin", "doctor"])).toBe(true);
    });

    it("should return false when user has none of the specified roles", () => {
      const user: Express.User = { id: 1, username: "nurse", name: "Nurse", role: "nurse" };
      expect(hasAnyRole(user, ["admin", "doctor"])).toBe(false);
    });

    it("should return false when user is undefined", () => {
      expect(hasAnyRole(undefined, ["admin"])).toBe(false);
    });
  });

  describe("isAdmin", () => {
    it("should return true for admin users", () => {
      const user: Express.User = { id: 1, username: "admin", name: "Admin", role: "admin" };
      expect(isAdmin(user)).toBe(true);
    });

    it("should return false for non-admin users", () => {
      const user: Express.User = { id: 1, username: "nurse", name: "Nurse", role: "nurse" };
      expect(isAdmin(user)).toBe(false);
    });
  });

  describe("isDoctor", () => {
    it("should return true for doctor users", () => {
      const user: Express.User = { id: 1, username: "doctor", name: "Doctor", role: "doctor" };
      expect(isDoctor(user)).toBe(true);
    });

    it("should return false for non-doctor users", () => {
      const user: Express.User = { id: 1, username: "nurse", name: "Nurse", role: "nurse" };
      expect(isDoctor(user)).toBe(false);
    });
  });

  describe("isNurse", () => {
    it("should return true for nurse users", () => {
      const user: Express.User = { id: 1, username: "nurse", name: "Nurse", role: "nurse" };
      expect(isNurse(user)).toBe(true);
    });

    it("should return false for non-nurse users", () => {
      const user: Express.User = { id: 1, username: "doctor", name: "Doctor", role: "doctor" };
      expect(isNurse(user)).toBe(false);
    });
  });

  describe("canManagePatients", () => {
    it("should return true for admin", () => {
      const user: Express.User = { id: 1, username: "admin", name: "Admin", role: "admin" };
      expect(canManagePatients(user)).toBe(true);
    });

    it("should return true for doctor", () => {
      const user: Express.User = { id: 1, username: "doctor", name: "Doctor", role: "doctor" };
      expect(canManagePatients(user)).toBe(true);
    });

    it("should return false for nurse", () => {
      const user: Express.User = { id: 1, username: "nurse", name: "Nurse", role: "nurse" };
      expect(canManagePatients(user)).toBe(false);
    });
  });

  describe("canViewPatients", () => {
    it("should return true for all medical staff", () => {
      const roles = ["admin", "doctor", "nurse"];
      roles.forEach((role) => {
        const user: Express.User = { id: 1, username: role, name: role, role };
        expect(canViewPatients(user)).toBe(true);
      });
    });

    it("should return false for undefined user", () => {
      expect(canViewPatients(undefined)).toBe(false);
    });
  });

  describe("canManageAlerts", () => {
    it("should return true for all medical staff", () => {
      const roles = ["admin", "doctor", "nurse"];
      roles.forEach((role) => {
        const user: Express.User = { id: 1, username: role, name: role, role };
        expect(canManageAlerts(user)).toBe(true);
      });
    });
  });

  describe("canPrescribe", () => {
    it("should return true for admin and doctor", () => {
      const adminUser: Express.User = { id: 1, username: "admin", name: "Admin", role: "admin" };
      const doctorUser: Express.User = {
        id: 2,
        username: "doctor",
        name: "Doctor",
        role: "doctor",
      };

      expect(canPrescribe(adminUser)).toBe(true);
      expect(canPrescribe(doctorUser)).toBe(true);
    });

    it("should return false for nurse", () => {
      const user: Express.User = { id: 1, username: "nurse", name: "Nurse", role: "nurse" };
      expect(canPrescribe(user)).toBe(false);
    });
  });

  describe("canAdministerMedication", () => {
    it("should return true for all medical staff", () => {
      const roles = ["admin", "doctor", "nurse"];
      roles.forEach((role) => {
        const user: Express.User = { id: 1, username: role, name: role, role };
        expect(canAdministerMedication(user)).toBe(true);
      });
    });
  });
});

describe("Rate Limiting", () => {
  describe("roleLimits", () => {
    it("should have correct limits for admin", () => {
      expect(roleLimits.admin).toEqual({
        requestsPerMinute: 200,
        aiRequestsPerHour: 100,
      });
    });

    it("should have correct limits for doctor", () => {
      expect(roleLimits.doctor).toEqual({
        requestsPerMinute: 150,
        aiRequestsPerHour: 50,
      });
    });

    it("should have correct limits for nurse", () => {
      expect(roleLimits.nurse).toEqual({
        requestsPerMinute: 100,
        aiRequestsPerHour: 30,
      });
    });
  });

  describe("getRateLimitForUser", () => {
    it("should return admin limits for admin users", () => {
      const user: Express.User = { id: 1, username: "admin", name: "Admin", role: "admin" };
      expect(getRateLimitForUser(user)).toEqual(roleLimits.admin);
    });

    it("should return doctor limits for doctor users", () => {
      const user: Express.User = { id: 1, username: "doctor", name: "Doctor", role: "doctor" };
      expect(getRateLimitForUser(user)).toEqual(roleLimits.doctor);
    });

    it("should return nurse limits for nurse users", () => {
      const user: Express.User = { id: 1, username: "nurse", name: "Nurse", role: "nurse" };
      expect(getRateLimitForUser(user)).toEqual(roleLimits.nurse);
    });

    it("should return unauthenticated limits for undefined user", () => {
      expect(getRateLimitForUser(undefined)).toEqual({
        requestsPerMinute: 50,
        aiRequestsPerHour: 10,
      });
    });

    it("should return nurse limits for unknown roles", () => {
      const user: Express.User = { id: 1, username: "guest", name: "Guest", role: "guest" };
      expect(getRateLimitForUser(user)).toEqual(roleLimits.nurse);
    });
  });
});

describe("Middleware Chaining", () => {
  it("should support chaining requireAuth and requireRole", () => {
    const mockReq = createMockRequest(
      { id: 1, username: "admin", name: "Admin", role: "admin" },
      true
    );
    const mockRes = createMockResponse();
    const mockNext = createMockNext();

    // First middleware: requireAuth
    requireAuth(mockReq as any, mockRes as Response, mockNext);
    expect(mockNext).toHaveBeenCalled();

    // Reset mock for next middleware
    (mockNext as Mock).mockClear();

    // Second middleware: requireRole
    const roleMiddleware = requireRole("admin");
    roleMiddleware(mockReq as any, mockRes as Response, mockNext);
    expect(mockNext).toHaveBeenCalled();
  });

  it("should stop chain if first middleware fails", () => {
    const mockReq = createMockRequest(undefined, false);
    const mockRes = createMockResponse();
    const mockNext = createMockNext();

    // First middleware: requireAuth should fail
    requireAuth(mockReq as any, mockRes as Response, mockNext);
    expect(mockNext).not.toHaveBeenCalled();
    expect(mockRes.status).toHaveBeenCalledWith(401);
  });
});

describe("Edge Cases", () => {
  it("should handle case-sensitive role comparison", () => {
    const mockReq = createMockRequest({ id: 1, username: "admin", name: "Admin", role: "ADMIN" });
    const mockRes = createMockResponse();
    const mockNext = createMockNext();

    const middleware = requireRole("admin");
    middleware(mockReq as any, mockRes as Response, mockNext);

    // Role comparison is case-sensitive, so ADMIN !== admin
    expect(mockRes.status).toHaveBeenCalledWith(403);
  });

  it("should handle empty allowed roles array", () => {
    const mockReq = createMockRequest({ id: 1, username: "admin", name: "Admin", role: "admin" });
    const mockRes = createMockResponse();
    const mockNext = createMockNext();

    // @ts-ignore - Testing edge case
    const middleware = requireRole();
    middleware(mockReq as any, mockRes as Response, mockNext);

    // With empty array, no role matches
    expect(mockRes.status).toHaveBeenCalledWith(403);
  });
});
