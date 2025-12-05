# Requirements Document

## Introduction

This document specifies the requirements for implementing a machine learning-based patient deterioration prediction engine using LSTM/GRU neural networks. The system will analyze time-series vital signs data to predict patient deterioration risk, replacing the current OpenAI-based approach with a trained, explainable ML model that can run locally without external API dependencies.

## Glossary

- **LSTM**: Long Short-Term Memory - a type of recurrent neural network capable of learning long-term dependencies in sequential data
- **GRU**: Gated Recurrent Unit - a simplified variant of LSTM with similar performance but fewer parameters
- **Deterioration**: A clinically significant decline in patient condition indicated by vital sign patterns
- **Vital Signs**: Measurable physiological parameters including heart rate, blood pressure, oxygen saturation, temperature, and respiratory rate
- **Risk Score**: A numerical value (0-100) indicating the probability of patient deterioration
- **SHAP**: SHapley Additive exPlanations - a method for explaining individual predictions
- **Inference**: The process of using a trained model to make predictions on new data
- **Feature Engineering**: The process of transforming raw vital signs into meaningful input features for the model
- **Time Window**: A sliding window of historical vital signs used as model input
- **Early Warning Score (EWS)**: A clinical scoring system used to assess patient deterioration risk

## Requirements

### Requirement 1

**User Story:** As a clinical staff member, I want the system to predict patient deterioration using historical vital signs patterns, so that I can intervene before critical events occur.

#### Acceptance Criteria

1. WHEN the ML Engine receives a patient's vital signs history THEN the ML Engine SHALL generate a risk prediction within 500 milliseconds
2. WHEN generating a prediction THEN the ML Engine SHALL analyze a minimum of 6 hours of vital signs history when available
3. WHEN fewer than 6 hours of history are available THEN the ML Engine SHALL generate predictions using available data with reduced confidence score
4. WHEN the ML Engine generates a prediction THEN the ML Engine SHALL output a risk score between 0 and 100
5. WHEN the ML Engine generates a prediction THEN the ML Engine SHALL classify risk into one of four levels: low (0-24), medium (25-49), high (50-74), critical (75-100)

### Requirement 2

**User Story:** As a data scientist, I want the model to be trained on validated clinical datasets, so that predictions are clinically accurate and reliable.

#### Acceptance Criteria

1. WHEN training the model THEN the Training Pipeline SHALL use time-series vital signs data with labeled deterioration outcomes
2. WHEN preprocessing training data THEN the Training Pipeline SHALL normalize vital signs to standard clinical ranges
3. WHEN preprocessing training data THEN the Training Pipeline SHALL handle missing values using forward-fill interpolation
4. WHEN training completes THEN the Training Pipeline SHALL achieve minimum 80% sensitivity for detecting deterioration events
5. WHEN training completes THEN the Training Pipeline SHALL achieve minimum 75% specificity to minimize false alarms

### Requirement 3

**User Story:** As a clinician, I want to understand why the model made a specific prediction, so that I can make informed clinical decisions.

#### Acceptance Criteria

1. WHEN the ML Engine generates a prediction THEN the ML Engine SHALL provide SHAP-based feature importance scores
2. WHEN explaining a prediction THEN the ML Engine SHALL identify the top 3 contributing vital signs
3. WHEN explaining a prediction THEN the ML Engine SHALL indicate whether each contributing factor is trending toward or away from normal ranges
4. WHEN displaying explanations THEN the System SHALL present explanations in clinically meaningful language

### Requirement 4

**User Story:** As a system administrator, I want the ML inference service to run as a standalone microservice, so that it can scale independently and be updated without affecting the main application.

#### Acceptance Criteria

1. WHEN the Inference Service starts THEN the Inference Service SHALL load the trained model into memory
2. WHEN the Inference Service receives a prediction request THEN the Inference Service SHALL validate input data format before processing
3. WHEN the Inference Service encounters invalid input THEN the Inference Service SHALL return a descriptive error message with HTTP 400 status
4. WHEN the Inference Service is healthy THEN the Inference Service SHALL respond to health check requests within 100 milliseconds
5. WHEN the main application requests a prediction THEN the Main Application SHALL communicate with the Inference Service via REST API

### Requirement 5

**User Story:** As a developer, I want the model to be serialized and versioned, so that I can track model performance over time and rollback if needed.

#### Acceptance Criteria

1. WHEN a model is trained THEN the Training Pipeline SHALL save the model with a unique version identifier
2. WHEN a model is saved THEN the Training Pipeline SHALL store model metadata including training date, dataset version, and performance metrics
3. WHEN loading a model THEN the Inference Service SHALL verify model integrity using a checksum
4. WHEN a model fails integrity check THEN the Inference Service SHALL refuse to load and log an error

### Requirement 6

**User Story:** As a clinical staff member, I want predictions to update in real-time as new vitals arrive, so that I always see the current risk assessment.

#### Acceptance Criteria

1. WHEN new vital signs are recorded for a patient THEN the System SHALL trigger a new prediction within 5 seconds
2. WHEN a prediction changes risk level THEN the System SHALL broadcast the update via WebSocket
3. WHEN risk level increases to high or critical THEN the System SHALL generate an alert automatically

### Requirement 7

**User Story:** As a developer, I want comprehensive model evaluation metrics, so that I can assess model quality and identify areas for improvement.

#### Acceptance Criteria

1. WHEN model evaluation runs THEN the Evaluation Pipeline SHALL calculate accuracy, precision, recall, F1-score, and AUC-ROC
2. WHEN model evaluation runs THEN the Evaluation Pipeline SHALL generate a confusion matrix for each risk level
3. WHEN model evaluation completes THEN the Evaluation Pipeline SHALL produce a written report in markdown format
4. WHEN model evaluation completes THEN the Evaluation Pipeline SHALL generate calibration curves showing predicted vs actual deterioration rates

### Requirement 8

**User Story:** As a system operator, I want the inference service to handle failures gracefully, so that the system remains operational even when ML predictions are unavailable.

#### Acceptance Criteria

1. WHEN the Inference Service is unavailable THEN the Main Application SHALL fall back to threshold-based risk scoring
2. WHEN the Inference Service returns an error THEN the Main Application SHALL log the error and use fallback scoring
3. WHEN fallback scoring is used THEN the System SHALL indicate reduced confidence in the prediction
4. WHEN the Inference Service recovers THEN the Main Application SHALL automatically resume using ML predictions

