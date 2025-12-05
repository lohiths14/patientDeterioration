# Design Document: ML Deterioration Prediction Engine

## Overview

This design document describes the architecture and implementation of a machine learning-based patient deterioration prediction system. The system uses LSTM/GRU neural networks to analyze time-series vital signs data and predict patient deterioration risk. It consists of three main components: a training pipeline, an inference microservice, and integration with the existing Express backend.

The solution replaces the current OpenAI-based approach with a locally-trained, explainable ML model that provides faster predictions, lower operational costs, and HIPAA-compliant data processing without external API dependencies.

## Architecture

```mermaid
graph TB
    subgraph "Training Pipeline"
        TD[Training Data] --> PP[Preprocessing]
        PP --> FE[Feature Engineering]
        FE --> MT[Model Training]
        MT --> ME[Model Evaluation]
        ME --> MS[Model Storage]
    end
    
    subgraph "Inference Service (Python/FastAPI)"
        ML[Model Loader] --> INF[Inference Engine]
        INF --> SHAP[SHAP Explainer]
        API[REST API] --> INF
        API --> SHAP
        HC[Health Check] --> ML
    end
    
    subgraph "Express Backend"
        RT[Routes] --> PC[Prediction Client]
        PC --> |HTTP| API
        PC --> FB[Fallback Scorer]
        WS[WebSocket] --> RT
        ST[Storage] --> RT
    end
    
    subgraph "Frontend"
        UI[Patient Detail] --> |fetch| RT
        UI --> RC[Risk Card]
        RC --> EX[Explanations]
    end
    
    MS --> |Load| ML
```

## Components and Interfaces

### 1. Training Pipeline (`ai-engine/training/`)

The training pipeline is a Python-based module responsible for data preprocessing, model training, and evaluation.

```python
# ai-engine/training/pipeline.py
class TrainingPipeline:
    def __init__(self, config: TrainingConfig):
        self.config = config
        self.preprocessor = VitalsPreprocessor()
        self.model = None
    
    def load_data(self, data_path: str) -> pd.DataFrame:
        """Load and validate training dataset"""
        pass
    
    def preprocess(self, df: pd.DataFrame) -> Tuple[np.ndarray, np.ndarray]:
        """Preprocess data into sequences for LSTM/GRU"""
        pass
    
    def train(self, X: np.ndarray, y: np.ndarray) -> History:
        """Train the LSTM/GRU model"""
        pass
    
    def evaluate(self, X_test: np.ndarray, y_test: np.ndarray) -> EvaluationMetrics:
        """Evaluate model performance"""
        pass
    
    def save_model(self, path: str, version: str) -> ModelMetadata:
        """Save model with metadata and checksum"""
        pass
```

### 2. Inference Service (`ai-engine/inference/`)

A FastAPI-based microservice that loads the trained model and serves predictions.

```python
# ai-engine/inference/main.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional

class VitalSignsInput(BaseModel):
    patient_id: str
    vitals_history: List[VitalReading]
    
class VitalReading(BaseModel):
    heart_rate: float
    blood_pressure_systolic: float
    blood_pressure_diastolic: float
    oxygen_saturation: float
    temperature: float
    respiratory_rate: float
    timestamp: str

class PredictionResponse(BaseModel):
    patient_id: str
    risk_score: float  # 0-100
    risk_level: str    # low, medium, high, critical
    confidence: float  # 0-1
    contributing_factors: List[ContributingFactor]
    prediction_timestamp: str
    model_version: str

class ContributingFactor(BaseModel):
    vital_sign: str
    importance: float  # SHAP value
    trend: str         # increasing, decreasing, stable
    status: str        # normal, abnormal_high, abnormal_low

app = FastAPI(title="Deterioration Prediction Service")

@app.post("/predict", response_model=PredictionResponse)
async def predict(input_data: VitalSignsInput) -> PredictionResponse:
    """Generate deterioration risk prediction"""
    pass

@app.get("/health")
async def health_check() -> dict:
    """Health check endpoint"""
    pass

@app.get("/model/info")
async def model_info() -> dict:
    """Return current model metadata"""
    pass
```

### 3. Prediction Client (`server/lib/ml-client.ts`)

TypeScript client for communicating with the inference service from the Express backend.

```typescript
// server/lib/ml-client.ts
export interface MLPredictionRequest {
  patientId: string;
  vitalsHistory: VitalSigns[];
}

export interface MLPredictionResponse {
  patientId: string;
  riskScore: number;
  riskLevel: RiskLevel;
  confidence: number;
  contributingFactors: ContributingFactor[];
  predictionTimestamp: string;
  modelVersion: string;
}

export interface ContributingFactor {
  vitalSign: string;
  importance: number;
  trend: 'increasing' | 'decreasing' | 'stable';
  status: 'normal' | 'abnormal_high' | 'abnormal_low';
}

export class MLPredictionClient {
  private baseUrl: string;
  private timeout: number;
  
  constructor(config: MLClientConfig);
  
  async predict(request: MLPredictionRequest): Promise<MLPredictionResponse>;
  async healthCheck(): Promise<boolean>;
  async getModelInfo(): Promise<ModelInfo>;
}
```

### 4. Fallback Scorer (`server/lib/fallback-scorer.ts`)

Threshold-based scoring used when ML service is unavailable.

```typescript
// server/lib/fallback-scorer.ts
export class FallbackScorer {
  calculateRiskScore(vitals: VitalSigns): RiskAssessment;
  private checkVitalRanges(vitals: VitalSigns): AbnormalVital[];
  private computeScore(abnormals: AbnormalVital[]): number;
}
```

## Data Models

### Training Data Schema

```python
# ai-engine/training/schemas.py
@dataclass
class TrainingRecord:
    patient_id: str
    timestamp: datetime
    heart_rate: float
    blood_pressure_systolic: float
    blood_pressure_diastolic: float
    oxygen_saturation: float
    temperature: float
    respiratory_rate: float
    deterioration_within_24h: bool  # Label
    deterioration_within_6h: bool   # Label
    
@dataclass
class ProcessedSequence:
    features: np.ndarray  # Shape: (sequence_length, num_features)
    label: int            # 0: no deterioration, 1: deterioration
    patient_id: str
    sequence_end_time: datetime
```

### Model Configuration

```python
# ai-engine/config.py
@dataclass
class ModelConfig:
    model_type: str = "LSTM"  # or "GRU"
    sequence_length: int = 12  # 6 hours at 30-min intervals
    num_features: int = 6
    hidden_units: List[int] = field(default_factory=lambda: [64, 32])
    dropout_rate: float = 0.3
    learning_rate: float = 0.001
    batch_size: int = 32
    epochs: int = 100
    early_stopping_patience: int = 10

@dataclass  
class TrainingConfig:
    model_config: ModelConfig
    data_path: str
    output_path: str
    validation_split: float = 0.2
    test_split: float = 0.1
    random_seed: int = 42
```

### Model Metadata Schema

```python
# ai-engine/inference/schemas.py
@dataclass
class ModelMetadata:
    version: str
    model_type: str
    training_date: str
    dataset_version: str
    checksum: str
    metrics: EvaluationMetrics
    config: ModelConfig

@dataclass
class EvaluationMetrics:
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    auc_roc: float
    sensitivity: float
    specificity: float
    confusion_matrix: List[List[int]]
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Prediction latency constraint
*For any* valid vital signs history input, the ML Engine prediction response time SHALL be less than 500 milliseconds.
**Validates: Requirements 1.1**

### Property 2: Reduced confidence for insufficient data
*For any* vital signs history with fewer than 12 data points (less than 6 hours at 30-min intervals), the prediction confidence SHALL be lower than predictions made with 12 or more data points.
**Validates: Requirements 1.3**

### Property 3: Risk score and level consistency
*For any* prediction output, the risk level SHALL be consistent with the risk score: low for scores 0-24, medium for 25-49, high for 50-74, critical for 75-100.
**Validates: Requirements 1.4, 1.5**

### Property 4: Vital signs normalization bounds
*For any* raw vital signs input to the preprocessing pipeline, the normalized output values SHALL fall within the range [0, 1].
**Validates: Requirements 2.2**

### Property 5: Missing value handling completeness
*For any* vital signs sequence with missing values, the preprocessed output SHALL contain no missing values and SHALL use forward-fill interpolation.
**Validates: Requirements 2.3**

### Property 6: SHAP explanation completeness
*For any* prediction response, the contributing_factors array SHALL contain at least 3 factors (or all available if fewer than 3 vital signs), each with valid importance scores and trend indicators.
**Validates: Requirements 3.1, 3.2, 3.3**

### Property 7: Invalid input rejection
*For any* malformed or invalid prediction request, the Inference Service SHALL return HTTP 400 status with a descriptive error message.
**Validates: Requirements 4.2, 4.3**

### Property 8: Health check responsiveness
*For any* health check request to a running Inference Service, the response time SHALL be less than 100 milliseconds.
**Validates: Requirements 4.4**

### Property 9: Model persistence completeness
*For any* saved model, the storage SHALL include a unique version identifier and metadata containing training date, dataset version, and performance metrics.
**Validates: Requirements 5.1, 5.2**

### Property 10: Real-time prediction triggering
*For any* new vital signs recorded for a patient, a new prediction SHALL be triggered within 5 seconds.
**Validates: Requirements 6.1**

### Property 11: Risk level change broadcast
*For any* prediction that changes a patient's risk level, a WebSocket message SHALL be broadcast to connected clients.
**Validates: Requirements 6.2**

### Property 12: Critical risk alert generation
*For any* prediction that increases risk level to high or critical, an alert SHALL be automatically generated.
**Validates: Requirements 6.3**

### Property 13: Evaluation metrics completeness
*For any* model evaluation run, the output SHALL include accuracy, precision, recall, F1-score, AUC-ROC, and a confusion matrix for each risk level.
**Validates: Requirements 7.1, 7.2**

### Property 14: Fallback activation on service failure
*For any* prediction request when the Inference Service is unavailable or returns an error, the Main Application SHALL use threshold-based fallback scoring.
**Validates: Requirements 8.1, 8.2**

### Property 15: Fallback confidence indication
*For any* prediction generated using fallback scoring, the response SHALL indicate reduced confidence (confidence < 0.7).
**Validates: Requirements 8.3**

### Property 16: Service recovery resumption
*For any* prediction request after the Inference Service recovers from failure, the Main Application SHALL resume using ML predictions.
**Validates: Requirements 8.4**

## Error Handling

### Inference Service Errors

| Error Type | HTTP Status | Response | Recovery Action |
|------------|-------------|----------|-----------------|
| Invalid input format | 400 | `{"error": "Invalid input", "details": [...]}` | Client fixes input |
| Model not loaded | 503 | `{"error": "Model not available"}` | Retry after delay |
| Prediction timeout | 504 | `{"error": "Prediction timeout"}` | Use fallback |
| Internal error | 500 | `{"error": "Internal server error"}` | Use fallback, log error |

### Express Backend Error Handling

```typescript
// server/lib/ml-client.ts
async predict(request: MLPredictionRequest): Promise<MLPredictionResponse> {
  try {
    const response = await fetch(`${this.baseUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.timeout)
    });
    
    if (!response.ok) {
      throw new MLServiceError(response.status, await response.text());
    }
    
    return await response.json();
  } catch (error) {
    logger.error('ML prediction failed', { error, patientId: request.patientId });
    throw error;
  }
}
```

### Fallback Strategy

```typescript
// server/lib/prediction-service.ts
async getPrediction(patientId: string, vitals: VitalSigns[]): Promise<PredictionResult> {
  try {
    const mlPrediction = await this.mlClient.predict({ patientId, vitalsHistory: vitals });
    return { ...mlPrediction, source: 'ml' };
  } catch (error) {
    logger.warn('Falling back to threshold-based scoring', { patientId, error });
    const fallbackResult = this.fallbackScorer.calculateRiskScore(vitals[vitals.length - 1]);
    return {
      ...fallbackResult,
      confidence: 0.6, // Reduced confidence for fallback
      source: 'fallback',
      contributingFactors: this.fallbackScorer.getContributingFactors(vitals[vitals.length - 1])
    };
  }
}
```

## Testing Strategy

### Property-Based Testing Library
- **Python (Training/Inference)**: `hypothesis` library
- **TypeScript (Backend)**: `fast-check` library (already in project)

### Unit Tests

1. **Preprocessing Pipeline**
   - Test normalization with edge case values
   - Test missing value interpolation
   - Test sequence generation from raw data

2. **Model Inference**
   - Test prediction output format
   - Test SHAP explanation generation
   - Test input validation

3. **ML Client**
   - Test successful prediction flow
   - Test error handling and fallback
   - Test timeout handling

4. **Fallback Scorer**
   - Test threshold-based scoring logic
   - Test risk level classification

### Property-Based Tests

Each correctness property will be implemented as a property-based test:

1. **Property 3 (Risk score/level consistency)**: Generate random risk scores, verify level mapping
2. **Property 4 (Normalization bounds)**: Generate random vital signs, verify normalized range
3. **Property 5 (Missing value handling)**: Generate sequences with random missing values, verify completeness
4. **Property 6 (SHAP completeness)**: Generate random predictions, verify explanation structure
5. **Property 7 (Invalid input rejection)**: Generate malformed inputs, verify 400 response
6. **Property 14 (Fallback activation)**: Simulate service failures, verify fallback usage
7. **Property 15 (Fallback confidence)**: Generate fallback predictions, verify confidence < 0.7

### Integration Tests

1. **End-to-end prediction flow**: Patient vitals → ML prediction → WebSocket broadcast
2. **Fallback recovery**: Service down → fallback → service up → ML resumes
3. **Alert generation**: Risk level increase → alert created

### Test Configuration

```typescript
// vitest.config.ts additions
export default defineConfig({
  test: {
    // Property tests should run more iterations
    testTimeout: 30000,
    // Configure fast-check
    setupFiles: ['./test/setup-property-tests.ts']
  }
});
```

```python
# ai-engine/tests/conftest.py
from hypothesis import settings

settings.register_profile("ci", max_examples=100)
settings.register_profile("dev", max_examples=20)
settings.load_profile("dev")
```

## Deployment Architecture

```mermaid
graph TB
    subgraph "Docker Compose"
        FE[Frontend Container<br/>:3000]
        BE[Backend Container<br/>:5000]
        ML[ML Inference Container<br/>:8000]
        DB[(PostgreSQL<br/>:5432)]
    end
    
    FE --> BE
    BE --> ML
    BE --> DB
    ML --> |Model Files| VOL[Model Volume]
```

### Docker Configuration

```yaml
# docker-compose.yml additions
services:
  ml-inference:
    build:
      context: ./ai-engine
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    volumes:
      - ./models:/app/models:ro
    environment:
      - MODEL_PATH=/app/models/latest
      - LOG_LEVEL=INFO
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    deploy:
      resources:
        limits:
          memory: 2G
```

