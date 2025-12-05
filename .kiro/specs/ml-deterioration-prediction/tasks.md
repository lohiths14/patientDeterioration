# Implementation Plan

- [ ] 1. Set up AI Engine project structure
  - [ ] 1.1 Create ai-engine directory with Python project structure
    - Create `ai-engine/` folder with `training/`, `inference/`, `tests/`, `models/` subdirectories
    - Initialize `pyproject.toml` with dependencies (tensorflow, fastapi, uvicorn, shap, hypothesis, pandas, numpy, scikit-learn)
    - Create `requirements.txt` for pip installation
    - _Requirements: 4.1, 4.5_

  - [ ] 1.2 Create Dockerfile for ML inference service
    - Write multi-stage Dockerfile for Python FastAPI service
    - Configure health check and model volume mount
    - _Requirements: 4.1, 4.4_

  - [ ] 1.3 Update docker-compose.yml with ML service
    - Add ml-inference service configuration
    - Configure networking between backend and ML service
    - Add model volume mount
    - _Requirements: 4.5_

- [ ] 2. Implement data preprocessing pipeline
  - [ ] 2.1 Create vital signs preprocessor module
    - Implement `VitalsPreprocessor` class in `ai-engine/training/preprocessor.py`
    - Implement normalization to [0, 1] range using clinical vital sign ranges
    - Implement forward-fill interpolation for missing values
    - Implement sequence generation for LSTM input (sliding window)
    - _Requirements: 2.2, 2.3_

  - [ ] 2.2 Write property tests for preprocessing
    - **Property 4: Vital signs normalization bounds**
    - **Property 5: Missing value handling completeness**
    - **Validates: Requirements 2.2, 2.3**

- [ ] 3. Implement LSTM/GRU model architecture
  - [ ] 3.1 Create model builder module
    - Implement `ModelBuilder` class in `ai-engine/training/model.py`
    - Create LSTM model architecture with configurable layers
    - Create GRU model architecture as alternative
    - Implement model compilation with appropriate loss and metrics
    - _Requirements: 2.1, 2.4, 2.5_

  - [ ] 3.2 Implement training pipeline
    - Create `TrainingPipeline` class in `ai-engine/training/pipeline.py`
    - Implement data loading and validation
    - Implement train/validation/test split
    - Implement early stopping and model checkpointing
    - _Requirements: 2.1, 2.4, 2.5_

  - [ ] 3.3 Implement model evaluation module
    - Create `ModelEvaluator` class in `ai-engine/training/evaluator.py`
    - Calculate accuracy, precision, recall, F1-score, AUC-ROC
    - Generate confusion matrix for each risk level
    - Generate markdown evaluation report
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [ ] 3.4 Write property tests for evaluation metrics
    - **Property 13: Evaluation metrics completeness**
    - **Validates: Requirements 7.1, 7.2**

- [ ] 4. Implement model persistence
  - [ ] 4.1 Create model storage module
    - Implement `ModelStorage` class in `ai-engine/training/storage.py`
    - Implement model saving with version identifier and checksum
    - Implement metadata storage (training date, dataset version, metrics)
    - Implement model loading with integrity verification
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [ ] 4.2 Write property tests for model persistence
    - **Property 9: Model persistence completeness**
    - **Validates: Requirements 5.1, 5.2**

- [ ] 5. Checkpoint - Ensure all training pipeline tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 6. Implement SHAP explainability
  - [ ] 6.1 Create SHAP explainer module
    - Implement `SHAPExplainer` class in `ai-engine/inference/explainer.py`
    - Integrate SHAP DeepExplainer for LSTM/GRU models
    - Implement feature importance extraction
    - Implement trend analysis for contributing factors
    - _Requirements: 3.1, 3.2, 3.3_

  - [ ] 6.2 Write property tests for SHAP explanations
    - **Property 6: SHAP explanation completeness**
    - **Validates: Requirements 3.1, 3.2, 3.3**

- [ ] 7. Implement FastAPI inference service
  - [ ] 7.1 Create inference engine
    - Implement `InferenceEngine` class in `ai-engine/inference/engine.py`
    - Implement model loading with checksum verification
    - Implement prediction method with preprocessing
    - Implement risk score to risk level mapping
    - _Requirements: 1.1, 1.4, 1.5, 4.1_

  - [ ] 7.2 Create FastAPI application
    - Implement `/predict` endpoint in `ai-engine/inference/main.py`
    - Implement `/health` endpoint
    - Implement `/model/info` endpoint
    - Add request validation with Pydantic models
    - _Requirements: 4.2, 4.3, 4.4_

  - [ ] 7.3 Write property tests for inference service
    - **Property 1: Prediction latency constraint**
    - **Property 3: Risk score and level consistency**
    - **Property 7: Invalid input rejection**
    - **Property 8: Health check responsiveness**
    - **Validates: Requirements 1.1, 1.4, 1.5, 4.2, 4.3, 4.4**

  - [ ] 7.4 Write property test for confidence reduction
    - **Property 2: Reduced confidence for insufficient data**
    - **Validates: Requirements 1.3**

- [ ] 8. Checkpoint - Ensure all inference service tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Implement TypeScript ML client
  - [ ] 9.1 Create ML prediction client
    - Implement `MLPredictionClient` class in `server/lib/ml-client.ts`
    - Implement predict method with timeout handling
    - Implement health check method
    - Implement error handling and logging
    - _Requirements: 4.5, 8.1, 8.2_

  - [ ] 9.2 Create fallback scorer
    - Implement `FallbackScorer` class in `server/lib/fallback-scorer.ts`
    - Implement threshold-based risk scoring (port existing logic)
    - Implement contributing factors extraction
    - _Requirements: 8.1, 8.2, 8.3_

  - [ ] 9.3 Create prediction service
    - Implement `PredictionService` class in `server/lib/prediction-service.ts`
    - Implement prediction with automatic fallback
    - Implement service health monitoring
    - Implement automatic recovery detection
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

  - [ ] 9.4 Write property tests for fallback behavior
    - **Property 14: Fallback activation on service failure**
    - **Property 15: Fallback confidence indication**
    - **Property 16: Service recovery resumption**
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4**

- [ ] 10. Integrate ML predictions with existing routes
  - [ ] 10.1 Update patient routes to use ML predictions
    - Modify `/api/patients/:id/insights` to use PredictionService
    - Add ML prediction data to patient response
    - Update WebSocket broadcasts to include ML predictions
    - _Requirements: 6.1, 6.2_

  - [ ] 10.2 Implement real-time prediction updates
    - Add prediction trigger on vital signs update
    - Implement WebSocket broadcast for risk level changes
    - Implement automatic alert generation for high/critical risk
    - _Requirements: 6.1, 6.2, 6.3_

  - [ ] 10.3 Write property tests for real-time updates
    - **Property 10: Real-time prediction triggering**
    - **Property 11: Risk level change broadcast**
    - **Property 12: Critical risk alert generation**
    - **Validates: Requirements 6.1, 6.2, 6.3**

- [ ] 11. Checkpoint - Ensure all integration tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 12. Create sample training data and train initial model
  - [ ] 12.1 Create synthetic training dataset
    - Generate synthetic vital signs sequences with deterioration labels
    - Create dataset with realistic distributions
    - Save as CSV for training pipeline
    - _Requirements: 2.1_

  - [ ] 12.2 Train and save initial model
    - Run training pipeline with synthetic data
    - Generate evaluation report
    - Save model with version v1.0.0
    - _Requirements: 2.4, 2.5, 5.1, 5.2_

- [ ] 13. Update frontend to display ML predictions
  - [ ] 13.1 Update AI copilot panel component
    - Modify `client/src/components/ai-copilot-panel.tsx` to display ML predictions
    - Add contributing factors visualization
    - Add confidence indicator
    - Add fallback mode indicator
    - _Requirements: 3.4_

  - [ ] 13.2 Update risk badge component
    - Modify `client/src/components/risk-badge.tsx` to show ML vs fallback source
    - Add tooltip with prediction details
    - _Requirements: 8.3_

- [ ] 14. Final Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

