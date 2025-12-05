/**
 * ML API Routes
 *
 * Endpoints for machine learning services:
 * - Vital signs prediction (LSTM)
 * - Sepsis risk assessment
 * - Medical image analysis
 * - Comprehensive patient assessment
 */

import { Router, type Request, type Response } from 'express';
import { mlService } from '../ml';
import type { VitalSigns } from '../../shared/schema';
import { body, param, query, validationResult } from 'express-validator';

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
 * POST /api/ml/predict-vitals
 * Predict future vital signs using LSTM
 */
router.post(
  '/predict-vitals',
  [
    body('patientId').isString().notEmpty(),
    body('currentVitals').isObject(),
    body('vitalsHistory').isArray(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patientId, currentVitals, vitalsHistory } = req.body;

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const prediction = await mlService.predictVitals(
        patientId,
        vitalsHistory,
        currentVitals
      );

      res.json({
        success: true,
        data: prediction,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Vitals prediction error:', error);
      res.status(500).json({
        error: 'Prediction failed',
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/ml/assess-sepsis
 * Assess sepsis risk using qSOFA and SIRS scoring
 */
router.post(
  '/assess-sepsis',
  [
    body('patientId').isString().notEmpty(),
    body('vitals').isObject(),
    body('clinicalData').optional().isObject(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patientId, vitals, clinicalData } = req.body;

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const assessment = await mlService.assessSepsis(
        patientId,
        vitals,
        clinicalData
      );

      res.json({
        success: true,
        data: assessment,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Sepsis assessment error:', error);
      res.status(500).json({
        error: 'Assessment failed',
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/ml/track-sepsis
 * Track sepsis progression over time
 */
router.post(
  '/track-sepsis',
  [
    body('patientId').isString().notEmpty(),
    body('assessments').isArray(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patientId, assessments } = req.body;

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const trend = await mlService.trackSepsisProgression(patientId, assessments);

      res.json({
        success: true,
        data: trend,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Sepsis tracking error:', error);
      res.status(500).json({
        error: 'Tracking failed',
        message: error.message,
      });
    }
  }
);

/**
 * GET /api/ml/sepsis-bundle
 * Get sepsis bundle checklist
 */
router.get('/sepsis-bundle', async (req: Request, res: Response) => {
  try {
    const checklist = mlService.getSepsisBundleChecklist();

    res.json({
      success: true,
      data: checklist,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Sepsis bundle error:', error);
    res.status(500).json({
      error: 'Failed to retrieve checklist',
      message: error.message,
    });
  }
});

/**
 * POST /api/ml/analyze-image
 * Analyze medical image using computer vision
 */
router.post(
  '/analyze-image',
  [
    body('patientId').isString().notEmpty(),
    body('reportType').isIn(['x-ray', 'ecg', 'lab', 'ct-scan', 'mri', 'ultrasound', 'other']),
    body('imageUrl').optional().isString(),
    body('imageBase64').optional().isString(),
    body('context').optional().isObject(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patientId, reportType, imageUrl, imageBase64, context, detailLevel } = req.body;

      if (!imageUrl && !imageBase64) {
        return res.status(400).json({
          error: 'Invalid input',
          message: 'Either imageUrl or imageBase64 must be provided',
        });
      }

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const analysis = await mlService.analyzeImage({
        patientId,
        reportType,
        imageUrl,
        imageBase64,
        context,
        detailLevel: detailLevel || 'detailed',
      });

      res.json({
        success: true,
        data: analysis,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Image analysis error:', error);
      res.status(500).json({
        error: 'Analysis failed',
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/ml/analyze-ecg
 * Analyze ECG specifically
 */
router.post(
  '/analyze-ecg',
  [
    body('patientId').isString().notEmpty(),
    body('imageUrl').optional().isString(),
    body('imageBase64').optional().isString(),
    body('context').optional().isObject(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patientId, imageUrl, imageBase64, context, detailLevel } = req.body;

      if (!imageUrl && !imageBase64) {
        return res.status(400).json({
          error: 'Invalid input',
          message: 'Either imageUrl or imageBase64 must be provided',
        });
      }

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const analysis = await mlService.analyzeECG({
        patientId,
        imageUrl,
        imageBase64,
        context,
        detailLevel: detailLevel || 'detailed',
      });

      res.json({
        success: true,
        data: analysis,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('ECG analysis error:', error);
      res.status(500).json({
        error: 'Analysis failed',
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/ml/analyze-xray
 * Analyze X-Ray specifically
 */
router.post(
  '/analyze-xray',
  [
    body('patientId').isString().notEmpty(),
    body('imageUrl').optional().isString(),
    body('imageBase64').optional().isString(),
    body('context').optional().isObject(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patientId, imageUrl, imageBase64, context, detailLevel } = req.body;

      if (!imageUrl && !imageBase64) {
        return res.status(400).json({
          error: 'Invalid input',
          message: 'Either imageUrl or imageBase64 must be provided',
        });
      }

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const analysis = await mlService.analyzeXRay({
        patientId,
        imageUrl,
        imageBase64,
        context,
        detailLevel: detailLevel || 'detailed',
      });

      res.json({
        success: true,
        data: analysis,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('X-Ray analysis error:', error);
      res.status(500).json({
        error: 'Analysis failed',
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/ml/compare-reports
 * Compare current report with previous one
 */
router.post(
  '/compare-reports',
  [
    body('patientId').isString().notEmpty(),
    body('reportType').isIn(['x-ray', 'ecg', 'lab', 'ct-scan', 'mri', 'ultrasound', 'other']),
    body('currentImage').isObject(),
    body('previousAnalysis').isObject(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patientId, reportType, currentImage, previousAnalysis } = req.body;

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const comparison = await mlService.compareReports(
        {
          patientId,
          reportType,
          ...currentImage,
        },
        previousAnalysis
      );

      res.json({
        success: true,
        data: comparison,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Report comparison error:', error);
      res.status(500).json({
        error: 'Comparison failed',
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/ml/comprehensive-assessment
 * Perform comprehensive patient assessment
 */
router.post(
  '/comprehensive-assessment',
  [
    body('patientId').isString().notEmpty(),
    body('currentVitals').isObject(),
    body('vitalsHistory').isArray(),
    body('options').optional().isObject(),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patientId, currentVitals, vitalsHistory, options } = req.body;

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const assessment = await mlService.comprehensiveAssessment(
        patientId,
        vitalsHistory,
        currentVitals,
        options
      );

      res.json({
        success: true,
        data: assessment,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Comprehensive assessment error:', error);
      res.status(500).json({
        error: 'Assessment failed',
        message: error.message,
      });
    }
  }
);

/**
 * GET /api/ml/status
 * Check ML service status
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const isReady = mlService.isReady();

    res.json({
      success: true,
      data: {
        ready: isReady,
        services: {
          lstmPredictor: isReady,
          sepsisPredictor: isReady,
          visionAnalyzer: isReady,
        },
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('ML status check error:', error);
    res.status(500).json({
      error: 'Status check failed',
      message: error.message,
    });
  }
});

/**
 * POST /api/ml/batch-predict
 * Batch prediction for multiple patients
 */
router.post(
  '/batch-predict',
  [
    body('patients').isArray(),
    body('predictionType').isIn(['vitals', 'sepsis', 'comprehensive']),
    handleValidationErrors,
  ],
  async (req: Request, res: Response) => {
    try {
      const { patients, predictionType } = req.body;

      if (!mlService.isReady()) {
        return res.status(503).json({
          error: 'ML services not ready',
          message: 'Please try again in a moment',
        });
      }

      const results = await Promise.all(
        patients.map(async (patient: any) => {
          try {
            if (predictionType === 'vitals') {
              return await mlService.predictVitals(
                patient.patientId,
                patient.vitalsHistory || [],
                patient.currentVitals
              );
            } else if (predictionType === 'sepsis') {
              return await mlService.assessSepsis(
                patient.patientId,
                patient.currentVitals,
                patient.clinicalData
              );
            } else {
              return await mlService.comprehensiveAssessment(
                patient.patientId,
                patient.vitalsHistory || [],
                patient.currentVitals,
                patient.options
              );
            }
          } catch (error: any) {
            return {
              patientId: patient.patientId,
              error: error.message,
            };
          }
        })
      );

      res.json({
        success: true,
        data: {
          results,
          total: patients.length,
          successful: results.filter((r: any) => !r.error).length,
          failed: results.filter((r: any) => r.error).length,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Batch prediction error:', error);
      res.status(500).json({
        error: 'Batch prediction failed',
        message: error.message,
      });
    }
  }
);

export default router;
