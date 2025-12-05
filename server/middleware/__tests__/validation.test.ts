/**
 * @vitest-environment node
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import express, { type Express } from "express";
import request from "supertest";
import fc from "fast-check";
import { registerRoutes } from "../../routes";
import { createServer } from "http";
import cookieParser from "cookie-parser";
import session from "express-session";
import { storage } from "../../storage";
import { createMockPatient, createMockAlert } from "../../__tests__/utils/test-helpers";

/**
 * Property-Based Tests for Validation Middleware
 * Tests validation behavior across all routes with randomly generated inputs
 */

describe("Validation Middleware Property Tests", () => {
  let app: Express;
  let httpServer: ReturnType<typeof createServer>;

  beforeAll(async () => {
    app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use(
      session({
        secret: "test-secret",
        resave: false,
        saveUninitialized: false,
      })
    );

    httpServer = createServer(app);
    await registerRoutes(httpServer, app);
  });

  afterAll(() => {
    httpServer.close();
  });

  // Feature: production-readiness, Property 9: Invalid parameter rejection
  // Validates: Requirements 6.1, 6.3, 6.4
  describe("Property 9: Invalid parameter rejection", () => {
    it("should reject requests with invalid patient IDs", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            // Whitespace-only strings (various whitespace characters)
            fc.constantFrom("   ", "\t\t", "  \t  ", "\n\n"),
            // Too long strings (alphanumeric only to avoid URL encoding issues)
            fc.array(
              fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')),
              { minLength: 101, maxLength: 150 }
            ).map(arr => arr.join('')),
          ),
          async (invalidId) => {
            // Test GET /api/patients/:id
            // URL encode the ID to handle special characters properly
            const encodedId = encodeURIComponent(invalidId);
            const response = await request(app).get(`/api/patients/${encodedId}`);
            
            expect(response.status).toBe(400);
            expect(response.body).toHaveProperty("error");
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should reject requests with invalid alert IDs", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            // Whitespace-only strings (various whitespace characters)
            fc.constantFrom("   ", "\t\t", "  \t  ", "\n\n"),
            // Too long strings (alphanumeric only to avoid URL encoding issues)
            fc.array(
              fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'.split('')),
              { minLength: 101, maxLength: 150 }
            ).map(arr => arr.join('')),
          ),
          async (invalidId) => {
            // Test POST /api/alerts/:id/acknowledge
            // URL encode the ID to handle special characters properly
            const encodedId = encodeURIComponent(invalidId);
            const response = await request(app)
              .post(`/api/alerts/${encodedId}/acknowledge`)
              .set("X-CSRF-Token", "test-token");
            
            // Should be rejected by validation (400) or CSRF (403)
            // Both are acceptable as long as the request is rejected
            expect([400, 403]).toContain(response.status);
            expect(response.body).toHaveProperty("error");
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should reject simulation requests with invalid parameters", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            oxygenFlow: fc.oneof(
              fc.float({ min: -100, max: -1 }), // negative
              fc.float({ min: 16, max: 100 }), // too high
              fc.constant("invalid"), // wrong type
            ),
            fluidBolus: fc.oneof(
              fc.constant("not-a-boolean"), // wrong type
              fc.integer(), // wrong type
            ),
            medication: fc.string({ minLength: 101, maxLength: 200 }), // too long
          }),
          async (invalidParams) => {
            const mockPatient = createMockPatient({ id: "test-patient-1" });
            
            // Mock storage to return a patient
            const originalGetPatient = storage.getPatient;
            storage.getPatient = async () => mockPatient;

            const response = await request(app)
              .post("/api/patients/test-patient-1/simulate")
              .send(invalidParams)
              .set("X-CSRF-Token", "test-token");
            
            // Restore original method
            storage.getPatient = originalGetPatient;

            expect(response.status).toBe(400);
            expect(response.body).toHaveProperty("error");
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should reject registration with invalid username format", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant("ab"), // too short
            fc.string({ minLength: 31, maxLength: 50 }), // too long
            fc.constant("user@name"), // invalid characters
            fc.constant("user name"), // spaces
            fc.constant("user!name"), // special chars
          ),
          async (invalidUsername) => {
            const response = await request(app)
              .post("/api/register")
              .send({
                username: invalidUsername,
                password: "ValidPass123",
                name: "Test User",
              })
              .set("X-CSRF-Token", "test-token");
            
            expect(response.status).toBe(400);
            expect(response.body).toHaveProperty("error");
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should reject registration with invalid password", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant("short"), // too short
            fc.constant("nouppercase123"), // no uppercase
            fc.constant("NOLOWERCASE123"), // no lowercase
            fc.constant("NoNumbers"), // no numbers
          ),
          async (invalidPassword) => {
            const response = await request(app)
              .post("/api/register")
              .send({
                username: "validuser",
                password: invalidPassword,
                name: "Test User",
              })
              .set("X-CSRF-Token", "test-token");
            
            expect(response.status).toBe(400);
            expect(response.body).toHaveProperty("error");
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: production-readiness, Property 10: Missing field error messages
  // Validates: Requirements 6.2
  describe("Property 10: Missing field error messages", () => {
    it("should return descriptive error for missing login fields", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            username: fc.option(fc.string(), { nil: undefined }),
            password: fc.option(fc.string(), { nil: undefined }),
          }),
          async (partialData) => {
            // Only test when at least one field is missing
            if (!partialData.username || !partialData.password) {
              const response = await request(app)
                .post("/api/login")
                .send(partialData)
                .set("X-CSRF-Token", "test-token");
              
              expect(response.status).toBe(400);
              expect(response.body).toHaveProperty("error");
              expect(response.body).toHaveProperty("details");
              expect(Array.isArray(response.body.details)).toBe(true);
              
              // Check that error message describes which field is missing
              const errorMessages = response.body.details.map((d: any) => d.msg).join(" ");
              if (!partialData.username) {
                expect(errorMessages).toContain("Username");
              }
              if (!partialData.password) {
                expect(errorMessages).toContain("Password");
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should return descriptive error for missing registration fields", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            username: fc.option(fc.string(), { nil: undefined }),
            password: fc.option(fc.string(), { nil: undefined }),
            name: fc.option(fc.string(), { nil: undefined }),
          }),
          async (partialData) => {
            // Only test when at least one required field is missing
            if (!partialData.username || !partialData.password || !partialData.name) {
              const response = await request(app)
                .post("/api/register")
                .send(partialData)
                .set("X-CSRF-Token", "test-token");
              
              expect(response.status).toBe(400);
              expect(response.body).toHaveProperty("error");
              expect(response.body).toHaveProperty("details");
              expect(Array.isArray(response.body.details)).toBe(true);
              
              // Check that error messages describe which fields are missing
              const errorMessages = response.body.details.map((d: any) => d.msg).join(" ");
              if (!partialData.username) {
                expect(errorMessages).toContain("Username");
              }
              if (!partialData.password) {
                expect(errorMessages).toContain("Password");
              }
              if (!partialData.name) {
                expect(errorMessages).toContain("Name");
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: production-readiness, Property 11: Validated data passthrough
  // Validates: Requirements 6.5
  describe("Property 11: Validated data passthrough", () => {
    it("should pass validated and sanitized patient ID to route handler", async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate alphanumeric strings with hyphens/underscores (realistic patient IDs)
          fc.array(
            fc.constantFrom(...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'.split('')),
            { minLength: 1, maxLength: 100 }
          ).map(arr => arr.join('')),
          async (validId) => {
            // Mock storage to track what ID is received
            let receivedId: string | undefined;
            const originalGetPatient = storage.getPatient;
            storage.getPatient = async (id: string) => {
              receivedId = id;
              return createMockPatient({ id });
            };

            const response = await request(app).get(`/api/patients/${validId}`);
            
            // Restore original method
            storage.getPatient = originalGetPatient;

            // Validation should pass and handler should receive trimmed ID
            expect(response.status).not.toBe(400);
            expect(receivedId).toBe(validId.trim());
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should pass validated and sanitized simulation data to route handler", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            oxygenFlow: fc.option(
              fc.float({ min: 0, max: 15, noNaN: true }),
              { nil: undefined }
            ),
            fluidBolus: fc.option(fc.boolean(), { nil: undefined }),
            medication: fc.option(
              fc.string({ maxLength: 100 }).filter(s => s.trim().length <= 100),
              { nil: undefined }
            ),
          }),
          async (validParams) => {
            const mockPatient = createMockPatient({ id: "test-patient-1" });
            
            const originalGetPatient = storage.getPatient;
            storage.getPatient = async () => mockPatient;

            // Valid data should pass validation
            const response = await request(app)
              .post("/api/patients/test-patient-1/simulate")
              .send(validParams)
              .set("X-CSRF-Token", "test-token");
            
            // Restore original method
            storage.getPatient = originalGetPatient;

            // Valid data should not be rejected by validation (status 400 with validation error)
            if (response.status === 400 && response.body.error === "Validation error") {
              throw new Error(`Validation failed for valid data: ${JSON.stringify(validParams)} - ${JSON.stringify(response.body)}`);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should pass validated and sanitized registration data to route handler", async () => {
      // Use more efficient generators instead of filters
      const alphanumericChar = fc.constantFrom(...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'.split(''));
      const lowercaseChar = fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'.split(''));
      const uppercaseChar = fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
      const digitChar = fc.constantFrom(...'0123456789'.split(''));
      
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            // Generate valid username directly (3-30 alphanumeric chars)
            username: fc.array(alphanumericChar, { minLength: 3, maxLength: 30 })
              .map(arr => arr.join('')),
            // Generate valid password directly (must have lowercase, uppercase, digit)
            password: fc.tuple(
              lowercaseChar,
              uppercaseChar,
              digitChar,
              fc.array(alphanumericChar, { minLength: 5, maxLength: 47 })
            ).map(([lower, upper, digit, rest]) => lower + upper + digit + rest.join('')),
            // Generate non-empty name
            name: fc.string({ minLength: 1, maxLength: 100 })
              .map(s => s.trim() || 'DefaultName'),
            role: fc.option(fc.constantFrom("doctor", "nurse", "admin"), { nil: undefined }),
          }),
          async (validData) => {
            const response = await request(app)
              .post("/api/register")
              .send(validData)
              .set("X-CSRF-Token", "test-token");
            
            // Valid data should pass validation (may fail for other reasons
            // like duplicate username or CSRF, but not validation)
            // Status 400 with "Validation error" means validation failed
            if (response.status === 400 && response.body.error === "Validation error") {
              throw new Error(`Validation failed for valid data: ${JSON.stringify(response.body)}`);
            }
          }
        ),
        { numRuns: 100 }
      );
    }, 30000); // Increase timeout to 30 seconds
  });
});
