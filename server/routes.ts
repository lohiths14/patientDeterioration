import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { generatePatientInsights, simulateScenario } from "./ai-copilot";
import {
  detectEmergencyFromVitals,
  calculateTriageLevel,
  generateEmergencyPrediction,
  getEmergencyChatResponse,
  analyzeReport,
  EMERGENCY_PROTOCOLS,
} from "./emergency-ai";
import { csrfProtection } from "./middleware/security";
import { validatePatientId, validateAlertId, validateSimulation } from "./middleware/validation";
import {
  requireAuth,
  requireRole,
  requireAdmin,
  requireDoctor,
  requireNurseOrHigher,
} from "./middleware/auth";

import { setupAuth } from "./auth";
import type { EmergencyCondition, TriageLevel } from "@shared/schema";
import {
  initiateEmergencyCall,
  sendEmergencySMS,
  getCallStatus,
  isTwilioConfigured,
  escalateEmergencyCall,
} from "./twilio-service";
import mlRoutes from "./routes/ml-routes";

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  setupAuth(app);

  // =====================================================
  // PUBLIC ROUTES (No authentication required)
  // =====================================================

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      database: process.env.DATABASE_URL ? "connected" : "in-memory",
      version: "1.0.0",
    });
  });

  // =====================================================
  // ML SERVICE ROUTES (Authenticated)
  // =====================================================
  app.use("/api/ml", requireAuth, mlRoutes);

  // =====================================================
  // SETTINGS ROUTES (Authenticated)
  // =====================================================

  // Get current vital thresholds
  app.get("/api/settings/vital-thresholds", requireAuth, async (req, res) => {
    try {
      const { getVitalRanges } = await import("@shared/schema");
      const ranges = getVitalRanges();
      res.json({
        heartRateMin: ranges.heartRate.min,
        heartRateMax: ranges.heartRate.max,
        systolicMin: ranges.bloodPressureSystolic.min,
        systolicMax: ranges.bloodPressureSystolic.max,
        diastolicMin: ranges.bloodPressureDiastolic.min,
        diastolicMax: ranges.bloodPressureDiastolic.max,
        spo2Min: ranges.oxygenSaturation.min,
        temperatureMin: ranges.temperature.min,
        temperatureMax: ranges.temperature.max,
        respiratoryRateMin: ranges.respiratoryRate.min,
        respiratoryRateMax: ranges.respiratoryRate.max,
      });
    } catch (error) {
      console.error("Error fetching vital thresholds:", error);
      res.status(500).json({ error: "Failed to fetch vital thresholds" });
    }
  });

  // Update vital thresholds - Admin only
  app.post(
    "/api/settings/vital-thresholds",
    requireAuth,
    requireAdmin,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const { updateVitalRanges, getVitalRanges } = await import("@shared/schema");
        const {
          heartRateMin,
          heartRateMax,
          systolicMin,
          systolicMax,
          diastolicMin,
          diastolicMax,
          spo2Min,
          temperatureMin,
          temperatureMax,
          respiratoryRateMin,
          respiratoryRateMax,
        } = req.body;

        updateVitalRanges({
          heartRate: { min: heartRateMin, max: heartRateMax },
          bloodPressureSystolic: { min: systolicMin, max: systolicMax },
          bloodPressureDiastolic: { min: diastolicMin, max: diastolicMax },
          oxygenSaturation: { min: spo2Min, max: 100 },
          temperature: { min: temperatureMin, max: temperatureMax },
          respiratoryRate: { min: respiratoryRateMin, max: respiratoryRateMax },
        });

        const updatedRanges = getVitalRanges();
        console.log("✅ Vital thresholds updated:", updatedRanges);

        res.json({
          message: "Vital thresholds updated successfully",
          thresholds: {
            heartRateMin: updatedRanges.heartRate.min,
            heartRateMax: updatedRanges.heartRate.max,
            systolicMin: updatedRanges.bloodPressureSystolic.min,
            systolicMax: updatedRanges.bloodPressureSystolic.max,
            diastolicMin: updatedRanges.bloodPressureDiastolic.min,
            diastolicMax: updatedRanges.bloodPressureDiastolic.max,
            spo2Min: updatedRanges.oxygenSaturation.min,
            temperatureMin: updatedRanges.temperature.min,
            temperatureMax: updatedRanges.temperature.max,
            respiratoryRateMin: updatedRanges.respiratoryRate.min,
            respiratoryRateMax: updatedRanges.respiratoryRate.max,
          },
        });
      } catch (error) {
        console.error("Error updating vital thresholds:", error);
        res.status(500).json({ error: "Failed to update vital thresholds" });
      }
    }
  );

  // =====================================================
  // ADMIN-ONLY ROUTES
  // =====================================================

  // User management - Admin only
  app.get("/api/users", requireAuth, requireAdmin, async (req, res) => {
    try {
      const users = await storage.getUsers();
      // Remove sensitive information before sending
      const sanitizedUsers = users.map(({ password, ...user }) => user);
      res.json(sanitizedUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  // Staff assignments - Admin only
  app.post(
    "/api/assignments",
    requireAuth,
    requireAdmin,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const assignment = await storage.assignPatient(req.body);
        res.status(201).json(assignment);
      } catch (error) {
        console.error("Error creating assignment:", error);
        res.status(500).json({ error: "Failed to create assignment" });
      }
    }
  );

  // Device management - Admin only
  app.post(
    "/api/devices",
    requireAuth,
    requireAdmin,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const device = await storage.addDevice(req.body);
        res.status(201).json(device);
      } catch (error) {
        console.error("Error adding device:", error);
        res.status(500).json({ error: "Failed to add device" });
      }
    }
  );

  app.patch(
    "/api/devices/:id/status",
    requireAuth,
    requireAdmin,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const device = await storage.updateDeviceStatus(req.params.id, req.body.status);
        if (!device) return res.status(404).json({ error: "Device not found" });
        res.json(device);
      } catch (error) {
        console.error("Error updating device status:", error);
        res.status(500).json({ error: "Failed to update device status" });
      }
    }
  );

  // =====================================================
  // DOCTOR (AND ADMIN) ROUTES
  // =====================================================

  // Create new patient - Doctor or Admin only
  app.post(
    "/api/patients",
    requireAuth,
    requireDoctor,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const patient = await storage.createPatient(req.body);
        res.status(201).json(patient);
      } catch (error) {
        console.error("Error creating patient:", error);
        res.status(500).json({
          error: "Failed to create patient",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  );

  // Mark patient as normal/stable - Doctor or Admin only
  app.post(
    "/api/patients/:id/mark-normal",
    requireAuth,
    requireDoctor,
    validatePatientId,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const { id } = req.params;
        const patient = await storage.markPatientNormal(id);
        if (!patient) {
          return res.status(404).json({ error: "Patient not found" });
        }
        res.json(patient);
      } catch (error) {
        console.error("Error marking patient normal:", error);
        res.status(500).json({
          error: "Failed to mark patient as normal",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  );

  app.post(
    "/api/patients/:id/mark-critical",
    requireAuth,
    requireDoctor,
    validatePatientId,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const { id } = req.params;
        const patient = await storage.markPatientCritical(id);
        if (!patient) {
          return res.status(404).json({ error: "Patient not found" });
        }
        res.json(patient);
      } catch (error) {
        console.error("Error marking patient critical:", error);
        res.status(500).json({
          error: "Failed to mark patient as critical",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  );

  app.post(
    "/api/patients/:id/mark-high-risk",
    requireAuth,
    requireDoctor,
    validatePatientId,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const { id } = req.params;
        const patient = await storage.markPatientHighRisk(id);
        if (!patient) {
          return res.status(404).json({ error: "Patient not found" });
        }
        res.json(patient);
      } catch (error) {
        console.error("Error marking patient high risk:", error);
        res.status(500).json({
          error: "Failed to mark patient as high risk",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  );

  // Create prescription - Doctor or Admin only
  app.post(
    "/api/prescriptions",
    requireAuth,
    requireDoctor,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        // Add prescribing doctor info
        const prescriptionData = {
          ...req.body,
          doctorId: req.user?.id,
          doctorName: req.user?.name || req.body.doctorName,
        };
        const prescription = await storage.addPrescription(prescriptionData);
        res.status(201).json(prescription);
      } catch (error) {
        console.error("Error adding prescription:", error);
        res.status(500).json({ error: "Failed to add prescription" });
      }
    }
  );

  // Add medication - Doctor or Admin only
  app.post(
    "/api/medications",
    requireAuth,
    requireDoctor,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const medication = await storage.addMedication(req.body);
        res.status(201).json(medication);
      } catch (error) {
        console.error("Error adding medication:", error);
        res.status(500).json({ error: "Failed to add medication" });
      }
    }
  );

  // Add patient report - Doctor or Admin only
  app.post(
    "/api/reports",
    requireAuth,
    requireDoctor,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const reportData = {
          ...req.body,
          uploadedBy: req.user?.id,
        };
        const report = await storage.addPatientReport(reportData);
        res.status(201).json(report);
      } catch (error) {
        console.error("Error adding report:", error);
        res.status(500).json({ error: "Failed to add report" });
      }
    }
  );

  // AI-powered scenario simulation - Doctor or Admin only
  app.post(
    "/api/patients/:id/simulate",
    requireAuth,
    requireDoctor,
    validatePatientId,
    validateSimulation,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const { id } = req.params;

        const patient = await storage.getPatient(id);
        if (!patient) {
          return res.status(404).json({ error: "Patient not found" });
        }

        const { oxygenFlow, fluidBolus, medication } = req.body;
        const result = await simulateScenario(patient, { oxygenFlow, fluidBolus, medication });
        res.json(result);
      } catch (error) {
        console.error("Error running simulation:", error);
        res.status(500).json({
          error: "Failed to run simulation",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  );

  // =====================================================
  // NURSE OR HIGHER ROUTES (Nurse, Doctor, Admin)
  // =====================================================

  // Log medication administration - Nurse or higher
  app.post(
    "/api/medication-logs",
    requireAuth,
    requireNurseOrHigher,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const logData = {
          ...req.body,
          givenBy: req.user?.name || req.body.givenBy,
          administeredBy: req.user?.id,
        };
        const log = await storage.logMedication(logData);
        res.status(201).json(log);
      } catch (error) {
        console.error("Error logging medication:", error);
        res.status(500).json({ error: "Failed to log medication" });
      }
    }
  );

  // Add daily check - Nurse or higher
  app.post(
    "/api/daily-checks",
    requireAuth,
    requireNurseOrHigher,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const checkData = {
          ...req.body,
          performedBy: req.user?.id,
        };
        const check = await storage.addDailyCheck(checkData);
        res.status(201).json(check);
      } catch (error) {
        console.error("Error adding daily check:", error);
        res.status(500).json({ error: "Failed to add daily check" });
      }
    }
  );

  // Add vital annotation - Nurse or higher
  app.post(
    "/api/patients/:id/annotations",
    requireAuth,
    requireNurseOrHigher,
    validatePatientId,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const annotationData = {
          ...req.body,
          patientId: req.params.id,
          createdBy: req.user?.id,
        };
        const annotation = await storage.addVitalAnnotation(annotationData);
        res.status(201).json(annotation);
      } catch (error) {
        console.error("Error adding annotation:", error);
        res.status(500).json({ error: "Failed to add annotation" });
      }
    }
  );

  // Acknowledge alert - Nurse or higher
  app.post(
    "/api/alerts/:id/acknowledge",
    requireAuth,
    requireNurseOrHigher,
    validateAlertId,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const { id } = req.params;

        const alert = await storage.acknowledgeAlert(id);
        if (!alert) {
          return res.status(404).json({ error: "Alert not found" });
        }
        res.json(alert);
      } catch (error) {
        console.error("Error acknowledging alert:", error);
        res.status(500).json({
          error: "Failed to acknowledge alert",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  );

  // =====================================================
  // AUTHENTICATED ROUTES (Any authenticated user)
  // =====================================================

  // Get all patients - Any authenticated user
  app.get("/api/patients", requireAuth, async (req, res) => {
    try {
      const patients = await storage.getPatients();
      res.json(patients);
    } catch (error) {
      console.error("Error fetching patients:", error);
      res.status(500).json({
        error: "Failed to fetch patients",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Get single patient - Any authenticated user
  app.get("/api/patients/:id", requireAuth, validatePatientId, async (req: any, res: any) => {
    try {
      const { id } = req.params;

      const patient = await storage.getPatient(id);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      res.json(patient);
    } catch (error) {
      console.error("Error fetching patient:", error);
      res.status(500).json({
        error: "Failed to fetch patient",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Get AI insights for patient - Any authenticated user
  app.get(
    "/api/patients/:id/insights",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const { id } = req.params;

        const patient = await storage.getPatient(id);
        if (!patient) {
          return res.status(404).json({ error: "Patient not found" });
        }

        const insights = await generatePatientInsights(patient);
        res.json(insights);
      } catch (error) {
        console.error("Error generating insights:", error);
        res.status(500).json({
          error: "Failed to generate AI insights",
          message: error instanceof Error ? error.message : "Unknown error",
          fallback: "AI service temporarily unavailable. Using fallback analysis.",
        });
      }
    }
  );

  // Get alerts - Any authenticated user
  app.get("/api/alerts", requireAuth, async (req, res) => {
    try {
      const alerts = await storage.getAlerts();
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching alerts:", error);
      res.status(500).json({
        error: "Failed to fetch alerts",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Get ward summary - Any authenticated user
  app.get("/api/summary", requireAuth, async (req, res) => {
    try {
      const summary = await storage.getWardSummary();
      res.json(summary);
    } catch (error) {
      console.error("Error fetching summary:", error);
      res.status(500).json({
        error: "Failed to fetch summary",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Get patient medications - Any authenticated user
  app.get(
    "/api/patients/:id/medications",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const medications = await storage.getMedications(req.params.id);
        res.json(medications);
      } catch (error) {
        console.error("Error fetching medications:", error);
        res.status(500).json({ error: "Failed to fetch medications" });
      }
    }
  );

  // Get medication logs - Any authenticated user
  app.get(
    "/api/patients/:id/medication-logs",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const logs = await storage.getMedicationLogs(req.params.id);
        res.json(logs);
      } catch (error) {
        console.error("Error fetching medication logs:", error);
        res.status(500).json({ error: "Failed to fetch medication logs" });
      }
    }
  );

  // Get prescriptions - Any authenticated user
  app.get(
    "/api/patients/:id/prescriptions",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const prescriptions = await storage.getPrescriptions(req.params.id);
        res.json(prescriptions);
      } catch (error) {
        console.error("Error fetching prescriptions:", error);
        res.status(500).json({ error: "Failed to fetch prescriptions" });
      }
    }
  );

  // Get patient reports - Any authenticated user
  app.get(
    "/api/patients/:id/reports",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const reports = await storage.getPatientReports(req.params.id);
        res.json(reports);
      } catch (error) {
        console.error("Error fetching reports:", error);
        res.status(500).json({ error: "Failed to fetch reports" });
      }
    }
  );

  // Get daily checks - Any authenticated user
  app.get(
    "/api/patients/:id/daily-checks",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const checks = await storage.getDailyChecks(req.params.id);
        res.json(checks);
      } catch (error) {
        console.error("Error fetching daily checks:", error);
        res.status(500).json({ error: "Failed to fetch daily checks" });
      }
    }
  );

  // Get vital annotations - Any authenticated user
  app.get(
    "/api/patients/:id/annotations",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const annotations = await storage.getVitalAnnotations(req.params.id);
        res.json(annotations);
      } catch (error) {
        console.error("Error fetching annotations:", error);
        res.status(500).json({ error: "Failed to fetch annotations" });
      }
    }
  );

  // Get user's assignments - Authenticated user (own assignments)
  app.get("/api/assignments", requireAuth, async (req: any, res: any) => {
    try {
      const assignments = await storage.getAssignments(req.user.id);
      res.json(assignments);
    } catch (error) {
      console.error("Error fetching assignments:", error);
      res.status(500).json({ error: "Failed to fetch assignments" });
    }
  });

  // Get devices - Any authenticated user
  app.get("/api/devices", requireAuth, async (req: any, res: any) => {
    try {
      const devices = await storage.getDevices();
      res.json(devices);
    } catch (error) {
      console.error("Error fetching devices:", error);
      res.status(500).json({ error: "Failed to fetch devices" });
    }
  });

  // Get user's messages - Authenticated user (own messages)
  app.get("/api/messages", requireAuth, async (req: any, res: any) => {
    try {
      const messages = await storage.getMessages(req.user.id);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  // Send message - Any authenticated user
  app.post("/api/messages", requireAuth, csrfProtection, async (req: any, res: any) => {
    try {
      const message = await storage.sendMessage({ ...req.body, senderId: req.user.id });
      res.status(201).json(message);
    } catch (error) {
      console.error("Error sending message:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  // =====================================================
  // EMERGENCY SYSTEM ROUTES
  // =====================================================

  // Get emergency detection for a patient - instant vital analysis
  app.get(
    "/api/patients/:id/emergency-status",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const patient = await storage.getPatient(req.params.id);
        if (!patient) {
          return res.status(404).json({ error: "Patient not found" });
        }

        const emergencyDetection = detectEmergencyFromVitals(patient.currentVitals);
        const triageResult = calculateTriageLevel(patient.currentVitals, patient.age, []);

        res.json({
          patientId: patient.id,
          patientName: patient.name,
          roomNumber: patient.roomNumber,
          timestamp: new Date().toISOString(),
          emergency: emergencyDetection,
          triage: triageResult,
          currentVitals: patient.currentVitals,
        });
      } catch (error) {
        console.error("Error detecting emergency:", error);
        res.status(500).json({ error: "Failed to analyze emergency status" });
      }
    }
  );

  // Get full emergency prediction with AI analysis
  app.get(
    "/api/patients/:id/emergency-prediction",
    requireAuth,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const patient = await storage.getPatient(req.params.id);
        if (!patient) {
          return res.status(404).json({ error: "Patient not found" });
        }

        const prediction = await generateEmergencyPrediction(patient);

        res.json(prediction);
      } catch (error) {
        console.error("Error generating emergency prediction:", error);
        res.status(500).json({ error: "Failed to generate emergency prediction" });
      }
    }
  );

  // Get triage queue for all patients - sorted by urgency
  app.get("/api/emergency/triage-queue", requireAuth, async (req: any, res: any) => {
    try {
      const patients = await storage.getPatients();

      const triageQueue = patients.map((patient) => {
        const emergencyDetection = detectEmergencyFromVitals(patient.currentVitals);
        const triageResult = calculateTriageLevel(patient.currentVitals, patient.age, []);

        return {
          patientId: patient.id,
          patientName: patient.name,
          roomNumber: patient.roomNumber,
          ward: patient.ward,
          age: patient.age,
          diagnosis: patient.diagnosis,
          triageLevel: triageResult.triageLevel,
          triageScore: triageResult.triageScore,
          isEmergency: emergencyDetection.isEmergency,
          emergencyType: emergencyDetection.emergencyType,
          severity: emergencyDetection.severity,
          immediateActions: emergencyDetection.immediateActions,
          riskFactors: emergencyDetection.riskFactors,
          currentVitals: patient.currentVitals,
          timestamp: new Date().toISOString(),
        };
      });

      // Sort by triage priority: immediate > urgent > delayed > minor
      const triagePriority: Record<TriageLevel, number> = {
        immediate: 0,
        urgent: 1,
        delayed: 2,
        minor: 3,
        deceased: 4,
      };

      triageQueue.sort((a, b) => {
        const priorityDiff =
          triagePriority[a.triageLevel as TriageLevel] -
          triagePriority[b.triageLevel as TriageLevel];
        if (priorityDiff !== 0) return priorityDiff;
        return b.triageScore - a.triageScore;
      });

      res.json({
        timestamp: new Date().toISOString(),
        totalPatients: triageQueue.length,
        immediate: triageQueue.filter((p) => p.triageLevel === "immediate").length,
        urgent: triageQueue.filter((p) => p.triageLevel === "urgent").length,
        delayed: triageQueue.filter((p) => p.triageLevel === "delayed").length,
        minor: triageQueue.filter((p) => p.triageLevel === "minor").length,
        emergencyCount: triageQueue.filter((p) => p.isEmergency).length,
        patients: triageQueue,
      });
    } catch (error) {
      console.error("Error generating triage queue:", error);
      res.status(500).json({ error: "Failed to generate triage queue" });
    }
  });

  // Emergency chatbot endpoint - Doctor can ask questions
  app.post("/api/emergency/chat", requireAuth, csrfProtection, async (req: any, res: any) => {
    try {
      const { query, patientId, context = "general" } = req.body;

      if (!query) {
        return res.status(400).json({ error: "Query is required" });
      }

      let patient;
      if (patientId) {
        patient = await storage.getPatient(patientId);
      }

      const response = await getEmergencyChatResponse(
        { query, patientId, context },
        patient || undefined
      );

      res.json(response);
    } catch (error) {
      console.error("Error in emergency chat:", error);
      res.status(500).json({ error: "Failed to process emergency chat query" });
    }
  });

  // Get emergency protocol for a specific condition
  app.get("/api/emergency/protocols/:condition", requireAuth, async (req: any, res: any) => {
    try {
      const condition = req.params.condition as EmergencyCondition;
      const protocol = EMERGENCY_PROTOCOLS[condition];

      if (!protocol) {
        return res.status(404).json({
          error: "Protocol not found",
          availableConditions: Object.keys(EMERGENCY_PROTOCOLS),
        });
      }

      res.json({
        condition,
        ...protocol,
        retrievedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error fetching protocol:", error);
      res.status(500).json({ error: "Failed to fetch emergency protocol" });
    }
  });

  // Get all available emergency protocols
  app.get("/api/emergency/protocols", requireAuth, async (req: any, res: any) => {
    try {
      const protocols = Object.entries(EMERGENCY_PROTOCOLS).map(([condition, protocol]) => ({
        condition,
        name: protocol.name,
        source: protocol.source,
        actionCount: protocol.immediateActions.length,
        medicationCount: protocol.medications.length,
        teamRequired: protocol.teamRequired,
      }));

      res.json({
        totalProtocols: protocols.length,
        protocols,
      });
    } catch (error) {
      console.error("Error fetching protocols:", error);
      res.status(500).json({ error: "Failed to fetch emergency protocols" });
    }
  });

  // Instant report analysis endpoint
  app.post(
    "/api/emergency/analyze-report",
    requireAuth,
    csrfProtection,
    async (req: any, res: any) => {
      try {
        const { patientId, reportType, urgency = "routine" } = req.body;

        if (!patientId || !reportType) {
          return res.status(400).json({ error: "patientId and reportType are required" });
        }

        const validReportTypes = ["ecg", "xray", "ct_scan", "blood_test", "mri"];
        if (!validReportTypes.includes(reportType)) {
          return res.status(400).json({
            error: "Invalid report type",
            validTypes: validReportTypes,
          });
        }

        const patient = await storage.getPatient(patientId);
        const vitals = patient?.currentVitals;

        const analysis = await analyzeReport(reportType, patientId, vitals);

        res.json({
          patientId,
          patientName: patient?.name,
          urgency,
          ...analysis,
        });
      } catch (error) {
        console.error("Error analyzing report:", error);
        res.status(500).json({ error: "Failed to analyze report" });
      }
    }
  );

  // Get real-time risk predictions for all monitored patients
  app.get("/api/emergency/risk-overview", requireAuth, async (req: any, res: any) => {
    try {
      const patients = await storage.getPatients();

      const riskOverview = await Promise.all(
        patients.map(async (patient) => {
          const prediction = await generateEmergencyPrediction(patient);
          return {
            patientId: patient.id,
            patientName: patient.name,
            roomNumber: patient.roomNumber,
            ward: patient.ward,
            predictions: prediction.predictions,
            triageLevel: prediction.triageLevel,
            requiresImmediate: prediction.requiresImmediate,
            predictedCondition: prediction.predictedCondition,
          };
        })
      );

      // Sort by overall deterioration risk
      riskOverview.sort(
        (a, b) => b.predictions.overallDeteriorationRisk - a.predictions.overallDeteriorationRisk
      );

      // Calculate summary statistics
      const criticalCount = riskOverview.filter(
        (p) => p.predictions.overallDeteriorationRisk >= 70
      ).length;
      const highRiskCount = riskOverview.filter(
        (p) =>
          p.predictions.overallDeteriorationRisk >= 50 &&
          p.predictions.overallDeteriorationRisk < 70
      ).length;
      const moderateCount = riskOverview.filter(
        (p) =>
          p.predictions.overallDeteriorationRisk >= 30 &&
          p.predictions.overallDeteriorationRisk < 50
      ).length;
      const lowRiskCount = riskOverview.filter(
        (p) => p.predictions.overallDeteriorationRisk < 30
      ).length;

      res.json({
        timestamp: new Date().toISOString(),
        summary: {
          totalPatients: riskOverview.length,
          criticalRisk: criticalCount,
          highRisk: highRiskCount,
          moderateRisk: moderateCount,
          lowRisk: lowRiskCount,
          immediateAttentionNeeded: riskOverview.filter((p) => p.requiresImmediate).length,
        },
        patients: riskOverview,
      });
    } catch (error) {
      console.error("Error generating risk overview:", error);
      res.status(500).json({ error: "Failed to generate risk overview" });
    }
  });

  // Trigger emergency alert for a patient
  app.post(
    "/api/patients/:id/emergency-alert",
    requireAuth,
    csrfProtection,
    validatePatientId,
    async (req: any, res: any) => {
      try {
        const patient = await storage.getPatient(req.params.id);
        if (!patient) {
          return res.status(404).json({ error: "Patient not found" });
        }

        const { alertType = "manual", notes } = req.body;
        const emergencyDetection = detectEmergencyFromVitals(patient.currentVitals);
        const protocol = EMERGENCY_PROTOCOLS[emergencyDetection.emergencyType];

        // Log the emergency event
        const emergencyEvent = {
          patientId: patient.id,
          patientName: patient.name,
          roomNumber: patient.roomNumber,
          ward: patient.ward,
          alertType,
          triggeredAt: new Date().toISOString(),
          triggeredBy: req.user?.name || "System",
          emergency: emergencyDetection,
          protocol: {
            name: protocol.name,
            source: protocol.source,
            immediateActions: protocol.immediateActions.filter((a) => a.priority === "critical"),
            medications: protocol.medications.slice(0, 3),
            teamRequired: protocol.teamRequired,
          },
          notes,
        };

        res.json({
          success: true,
          message: "Emergency alert triggered",
          event: emergencyEvent,
        });
      } catch (error) {
        console.error("Error triggering emergency alert:", error);
        res.status(500).json({ error: "Failed to trigger emergency alert" });
      }
    }
  );

  // ============================================================
  // TWILIO EMERGENCY COMMUNICATION ROUTES
  // ============================================================

  // Check Twilio configuration status
  app.get("/api/emergency/twilio/config", requireAuth, (req, res) => {
    res.json({
      configured: isTwilioConfigured(),
      hasPhoneNumber: !!process.env.TWILIO_PHONE_NUMBER,
    });
  });

  // Initiate emergency voice call via Twilio
  app.post("/api/emergency/twilio/call", requireAuth, async (req: any, res: any) => {
    try {
      const { doctorPhone, emergencyData } = req.body;

      if (!doctorPhone || !emergencyData) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const result = await initiateEmergencyCall(doctorPhone, emergencyData);

      res.json(result);
    } catch (error) {
      console.error("Error initiating Twilio call:", error);
      res.status(500).json({ error: "Failed to initiate call" });
    }
  });

  // Send emergency SMS via Twilio
  app.post("/api/emergency/twilio/sms", requireAuth, async (req: any, res: any) => {
    try {
      const { doctorPhone, emergencyData, patientUrl } = req.body;

      if (!doctorPhone || !emergencyData) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const result = await sendEmergencySMS(doctorPhone, emergencyData, patientUrl);

      res.json(result);
    } catch (error) {
      console.error("Error sending Twilio SMS:", error);
      res.status(500).json({ error: "Failed to send SMS" });
    }
  });

  // Auto-escalate with fallback logic
  app.post("/api/emergency/twilio/escalate", requireAuth, async (req: any, res: any) => {
    try {
      const { primaryDoctorPhone, backupDoctorPhone, emergencyData, patientUrl } = req.body;

      if (!primaryDoctorPhone || !emergencyData) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const result = await escalateEmergencyCall(
        primaryDoctorPhone,
        backupDoctorPhone,
        emergencyData,
        patientUrl
      );

      res.json(result);
    } catch (error) {
      console.error("Error escalating emergency:", error);
      res.status(500).json({ error: "Failed to escalate" });
    }
  });

  // Get call or SMS status from Twilio
  app.get("/api/emergency/twilio/status/:sid", requireAuth, async (req: any, res: any) => {
    try {
      const { sid } = req.params;
      const status = await getCallStatus(sid);
      res.json(status);
    } catch (error) {
      console.error("Error getting Twilio status:", error);
      res.status(500).json({ error: "Failed to get status" });
    }
  });

  // Twilio status callback webhook (no auth required - called by Twilio)
  app.post("/api/emergency/twilio/callback", async (req: any, res: any) => {
    try {
      const callStatus = req.body;
      console.log("📞 Twilio status callback:", callStatus);

      // Log the call status update (could be stored in database)
      // For now, just acknowledge receipt
      res.status(200).send("OK");
    } catch (error) {
      console.error("Error handling Twilio callback:", error);
      res.status(500).send("Error");
    }
  });

  // Twilio acknowledgment webhook (doctor pressed 1)
  app.post("/api/emergency/twilio/acknowledge", async (req: any, res: any) => {
    try {
      const { CallSid, Digits } = req.body;

      console.log(`✅ Doctor acknowledged emergency call ${CallSid}, pressed: ${Digits}`);

      // Return TwiML to thank the doctor
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="alice">
        Thank you for acknowledging this emergency alert. Please proceed to the patient immediately.
    </Say>
</Response>`;

      res.type("text/xml");
      res.send(twiml);
    } catch (error) {
      console.error("Error handling acknowledgment:", error);
      res.status(500).send("Error");
    }
  });

  // ============================================================
  // END OF ROUTES - Return HTTP Server
  // ============================================================

  return httpServer;
}
