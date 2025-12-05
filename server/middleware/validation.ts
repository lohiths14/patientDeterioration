import { body, param, validationResult } from "express-validator";
import type { Request, Response, NextFunction } from "express";

// Validation result middleware
export const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: "Validation error",
      details: errors.array(),
    });
  }
  next();
};

// Patient ID validation
export const validatePatientId = [
  param("id")
    .customSanitizer((value) => {
      // Ensure we trim the value
      return typeof value === "string" ? value.trim() : value;
    })
    .notEmpty()
    .withMessage("Patient ID is required")
    .isLength({ min: 1, max: 100 })
    .withMessage("Patient ID must be between 1 and 100 characters")
    .custom((value) => {
      // Additional check to ensure it's not just whitespace
      if (typeof value === "string" && value.trim().length === 0) {
        throw new Error("Patient ID cannot be empty or whitespace");
      }
      return true;
    }),
  handleValidationErrors,
];

// Alert ID validation
export const validateAlertId = [
  param("id")
    .customSanitizer((value) => {
      // Ensure we trim the value
      return typeof value === "string" ? value.trim() : value;
    })
    .notEmpty()
    .withMessage("Alert ID is required")
    .isLength({ min: 1, max: 100 })
    .withMessage("Alert ID must be between 1 and 100 characters")
    .custom((value) => {
      // Additional check to ensure it's not just whitespace
      if (typeof value === "string" && value.trim().length === 0) {
        throw new Error("Alert ID cannot be empty or whitespace");
      }
      return true;
    }),
  handleValidationErrors,
];

// Simulation request validation
export const validateSimulation = [
  body("oxygenFlow")
    .optional()
    .isFloat({ min: 0, max: 15 })
    .withMessage("Oxygen flow must be between 0 and 15 L/min"),
  body("fluidBolus").optional().isBoolean().withMessage("Fluid bolus must be a boolean"),
  body("medication")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage("Medication name must not exceed 100 characters"),
  handleValidationErrors,
];

// User registration validation
export const validateRegistration = [
  body("username")
    .trim()
    .notEmpty()
    .withMessage("Username is required")
    .isLength({ min: 3, max: 30 })
    .withMessage("Username must be between 3 and 30 characters")
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage("Username can only contain letters, numbers, underscores, and hyphens"),
  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long"),
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ max: 100 })
    .withMessage("Name must not exceed 100 characters"),
  body("role")
    .optional()
    .isIn(["doctor", "nurse", "admin"])
    .withMessage("Role must be one of: doctor, nurse, admin"),
  handleValidationErrors,
];

// User login validation
export const validateLogin = [
  body("username").trim().notEmpty().withMessage("Username is required"),
  body("password").notEmpty().withMessage("Password is required"),
  handleValidationErrors,
];
