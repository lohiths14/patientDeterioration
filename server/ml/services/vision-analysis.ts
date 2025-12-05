/**
 * Computer Vision Service for Medical Report Analysis
 *
 * Integrates OpenAI Vision API to analyze medical images including:
 * - X-rays
 * - ECG reports
 * - Lab reports
 * - Medical charts
 *
 * Features:
 * - Automated report interpretation
 * - Finding extraction and categorization
 * - Critical finding detection
 * - Comparative analysis
 */

import OpenAI from 'openai';
import type { VitalSigns } from '../../../shared/schema';

export interface MedicalImageAnalysis {
  reportId: string;
  reportType: 'x-ray' | 'ecg' | 'lab' | 'ct-scan' | 'mri' | 'ultrasound' | 'other';
  timestamp: string;
  findings: {
    primary: Array<{
      finding: string;
      severity: 'normal' | 'mild' | 'moderate' | 'severe' | 'critical';
      confidence: number;
      location?: string;
      description: string;
    }>;
    secondary: Array<{
      finding: string;
      description: string;
    }>;
  };
  impression: string;
  criticalFindings: Array<{
    finding: string;
    urgency: 'immediate' | 'urgent' | 'routine';
    recommendation: string;
  }>;
  comparison?: {
    previousReport?: string;
    changes: 'improved' | 'stable' | 'worsened' | 'new-findings';
    details: string;
  };
  recommendations: string[];
  structuredData: {
    measurements?: Record<string, { value: number; unit: string; normal: boolean }>;
    abnormalities: string[];
    normalFindings: string[];
  };
  rawAnalysis: string;
  confidence: number;
}

export interface ECGAnalysis extends MedicalImageAnalysis {
  reportType: 'ecg';
  ecgFindings: {
    rhythm: string;
    rate: number;
    intervals: {
      pr?: number;
      qrs?: number;
      qt?: number;
      qtc?: number;
    };
    axis: string;
    stSegment: 'normal' | 'elevated' | 'depressed';
    tWave: 'normal' | 'inverted' | 'peaked' | 'flattened';
    abnormalities: string[];
  };
}

export interface XRayAnalysis extends MedicalImageAnalysis {
  reportType: 'x-ray';
  xrayFindings: {
    anatomicalArea: string;
    quality: 'excellent' | 'good' | 'adequate' | 'limited';
    abnormalities: Array<{
      finding: string;
      location: string;
      size?: string;
      characteristics: string[];
    }>;
    impressions: {
      lungs?: string;
      heart?: string;
      bones?: string;
      softTissue?: string;
    };
  };
}

export interface VisionAnalysisOptions {
  patientId: string;
  reportType: MedicalImageAnalysis['reportType'];
  imageUrl?: string;
  imageBase64?: string;
  context?: {
    patientAge?: number;
    patientGender?: string;
    clinicalHistory?: string;
    currentVitals?: VitalSigns;
    symptoms?: string[];
    previousReports?: string[];
  };
  detailLevel?: 'basic' | 'detailed' | 'comprehensive';
}

/**
 * Medical Vision Analysis Service
 */
export class MedicalVisionAnalyzer {
  private openai: OpenAI | null = null;
  private isConfigured: boolean = false;

  constructor() {
    this.initializeOpenAI();
  }

  /**
   * Initialize OpenAI client
   */
  private initializeOpenAI(): void {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      console.warn('OpenAI API key not configured. Vision analysis will use fallback mode.');
      this.isConfigured = false;
      return;
    }

    try {
      this.openai = new OpenAI({ apiKey });
      this.isConfigured = true;
      console.log('OpenAI Vision API initialized successfully');
    } catch (error) {
      console.error('Failed to initialize OpenAI:', error);
      this.isConfigured = false;
    }
  }

  /**
   * Analyze medical image using OpenAI Vision API
   */
  async analyzeImage(options: VisionAnalysisOptions): Promise<MedicalImageAnalysis> {
    if (!this.isConfigured || !this.openai) {
      return this.generateFallbackAnalysis(options);
    }

    try {
      const prompt = this.buildAnalysisPrompt(options);
      const imageInput = options.imageUrl || `data:image/jpeg;base64,${options.imageBase64}`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: this.getSystemPrompt(options.reportType),
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageInput } },
            ],
          },
        ],
        max_tokens: 2000,
        temperature: 0.3, // Lower temperature for more consistent medical analysis
      });

      const analysis = response.choices[0]?.message?.content || '';
      return this.parseAnalysisResponse(analysis, options);
    } catch (error) {
      console.error('Vision analysis error:', error);
      return this.generateFallbackAnalysis(options);
    }
  }

  /**
   * Analyze ECG specifically
   */
  async analyzeECG(options: Omit<VisionAnalysisOptions, 'reportType'>): Promise<ECGAnalysis> {
    const baseAnalysis = await this.analyzeImage({
      ...options,
      reportType: 'ecg',
    });

    // Extract ECG-specific findings
    const ecgFindings = this.extractECGFindings(baseAnalysis.rawAnalysis);

    return {
      ...baseAnalysis,
      reportType: 'ecg',
      ecgFindings,
    } as ECGAnalysis;
  }

  /**
   * Analyze X-Ray specifically
   */
  async analyzeXRay(options: Omit<VisionAnalysisOptions, 'reportType'>): Promise<XRayAnalysis> {
    const baseAnalysis = await this.analyzeImage({
      ...options,
      reportType: 'x-ray',
    });

    // Extract X-Ray-specific findings
    const xrayFindings = this.extractXRayFindings(baseAnalysis.rawAnalysis);

    return {
      ...baseAnalysis,
      reportType: 'x-ray',
      xrayFindings,
    } as XRayAnalysis;
  }

  /**
   * Compare with previous report
   */
  async compareReports(
    currentOptions: VisionAnalysisOptions,
    previousAnalysis: MedicalImageAnalysis
  ): Promise<MedicalImageAnalysis> {
    const currentAnalysis = await this.analyzeImage(currentOptions);

    // Perform comparison
    const comparison = {
      previousReport: previousAnalysis.reportId,
      changes: this.determineChanges(currentAnalysis, previousAnalysis),
      details: this.generateComparisonDetails(currentAnalysis, previousAnalysis),
    };

    return {
      ...currentAnalysis,
      comparison,
    };
  }

  /**
   * Build analysis prompt based on report type and context
   */
  private buildAnalysisPrompt(options: VisionAnalysisOptions): string {
    const { reportType, context, detailLevel = 'detailed' } = options;

    let prompt = `Analyze this ${reportType.toUpperCase()} medical report image. `;

    // Add context
    if (context?.patientAge) {
      prompt += `Patient age: ${context.patientAge}. `;
    }
    if (context?.patientGender) {
      prompt += `Gender: ${context.patientGender}. `;
    }
    if (context?.clinicalHistory) {
      prompt += `Clinical history: ${context.clinicalHistory}. `;
    }
    if (context?.symptoms && context.symptoms.length > 0) {
      prompt += `Current symptoms: ${context.symptoms.join(', ')}. `;
    }

    // Add detail level instructions
    prompt += `\n\nProvide a ${detailLevel} analysis including:\n`;
    prompt += '1. Primary findings with severity and confidence levels\n';
    prompt += '2. Secondary or incidental findings\n';
    prompt += '3. Overall impression and interpretation\n';
    prompt += '4. Any critical or urgent findings that require immediate attention\n';
    prompt += '5. Clinical recommendations\n';
    prompt += '6. Structured measurements and abnormalities\n';

    // Report-specific instructions
    if (reportType === 'ecg') {
      prompt += '\nFor ECG analysis, include:\n';
      prompt += '- Heart rhythm and rate\n';
      prompt += '- PR, QRS, QT intervals\n';
      prompt += '- Axis determination\n';
      prompt += '- ST segment and T wave analysis\n';
      prompt += '- Any arrhythmias or conduction abnormalities\n';
    } else if (reportType === 'x-ray') {
      prompt += '\nFor X-Ray analysis, include:\n';
      prompt += '- Anatomical area and image quality\n';
      prompt += '- Bone and soft tissue evaluation\n';
      prompt += '- Specific abnormalities with location and characteristics\n';
      prompt += '- Comparison with normal anatomy\n';
    }

    prompt += '\n\nFormat your response as structured JSON with clear sections.';

    return prompt;
  }

  /**
   * Get system prompt based on report type
   */
  private getSystemPrompt(reportType: string): string {
    const basePrompt = `You are an expert radiologist and medical imaging specialist with extensive experience in interpreting medical reports.
Your analysis should be:
- Clinically accurate and evidence-based
- Clear and precise in terminology
- Focused on actionable findings
- Mindful of critical findings requiring immediate attention
- Structured and easy to parse

IMPORTANT: This is a clinical decision support tool. Always recommend that findings be confirmed by a qualified healthcare professional.`;

    const specificPrompts: Record<string, string> = {
      'ecg': '\n\nYou specialize in ECG interpretation and cardiac electrophysiology.',
      'x-ray': '\n\nYou specialize in radiographic interpretation across all body systems.',
      'ct-scan': '\n\nYou specialize in CT scan interpretation and cross-sectional imaging.',
      'mri': '\n\nYou specialize in MRI interpretation and advanced imaging techniques.',
      'lab': '\n\nYou specialize in laboratory medicine and test result interpretation.',
    };

    return basePrompt + (specificPrompts[reportType] || '');
  }

  /**
   * Parse AI response into structured analysis
   */
  private parseAnalysisResponse(
    response: string,
    options: VisionAnalysisOptions
  ): MedicalImageAnalysis {
    try {
      // Try to parse as JSON first
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return this.structureAnalysis(parsed, options, response);
      }
    } catch (error) {
      // Fall back to text parsing
    }

    // Text-based parsing
    return this.parseTextResponse(response, options);
  }

  /**
   * Structure analysis from parsed JSON
   */
  private structureAnalysis(
    parsed: any,
    options: VisionAnalysisOptions,
    rawAnalysis: string
  ): MedicalImageAnalysis {
    return {
      reportId: `${options.patientId}-${Date.now()}`,
      reportType: options.reportType,
      timestamp: new Date().toISOString(),
      findings: {
        primary: parsed.primaryFindings || parsed.findings?.primary || [],
        secondary: parsed.secondaryFindings || parsed.findings?.secondary || [],
      },
      impression: parsed.impression || parsed.interpretation || 'Analysis completed',
      criticalFindings: parsed.criticalFindings || [],
      recommendations: parsed.recommendations || [],
      structuredData: {
        measurements: parsed.measurements || {},
        abnormalities: parsed.abnormalities || [],
        normalFindings: parsed.normalFindings || [],
      },
      rawAnalysis,
      confidence: parsed.confidence || 0.85,
    };
  }

  /**
   * Parse text response when JSON parsing fails
   */
  private parseTextResponse(
    response: string,
    options: VisionAnalysisOptions
  ): MedicalImageAnalysis {
    const lines = response.split('\n').filter(l => l.trim());

    // Extract sections
    const findings = this.extractSection(response, ['findings', 'primary findings']);
    const impression = this.extractSection(response, ['impression', 'interpretation', 'summary']);
    const recommendations = this.extractSection(response, ['recommendations', 'suggested actions']);

    return {
      reportId: `${options.patientId}-${Date.now()}`,
      reportType: options.reportType,
      timestamp: new Date().toISOString(),
      findings: {
        primary: findings.split('\n').filter(f => f.trim()).map(f => ({
          finding: f.replace(/^[-*]\s*/, ''),
          severity: this.detectSeverity(f),
          confidence: 0.8,
          description: f,
        })),
        secondary: [],
      },
      impression: impression || 'Analysis completed',
      criticalFindings: this.extractCriticalFindings(response),
      recommendations: recommendations.split('\n').filter(r => r.trim()).map(r => r.replace(/^[-*]\s*/, '')),
      structuredData: {
        abnormalities: [],
        normalFindings: [],
      },
      rawAnalysis: response,
      confidence: 0.75,
    };
  }

  /**
   * Extract specific section from text
   */
  private extractSection(text: string, headers: string[]): string {
    for (const header of headers) {
      const regex = new RegExp(`${header}[:\\s]+(.*?)(?=\\n\\n|$)`, 'is');
      const match = text.match(regex);
      if (match) return match[1].trim();
    }
    return '';
  }

  /**
   * Detect severity from text
   */
  private detectSeverity(text: string): 'normal' | 'mild' | 'moderate' | 'severe' | 'critical' {
    const lowerText = text.toLowerCase();
    if (lowerText.includes('critical') || lowerText.includes('emergency')) return 'critical';
    if (lowerText.includes('severe') || lowerText.includes('significant')) return 'severe';
    if (lowerText.includes('moderate')) return 'moderate';
    if (lowerText.includes('mild') || lowerText.includes('minor')) return 'mild';
    return 'normal';
  }

  /**
   * Extract critical findings
   */
  private extractCriticalFindings(text: string): MedicalImageAnalysis['criticalFindings'] {
    const criticalKeywords = ['critical', 'urgent', 'immediate', 'emergency', 'acute'];
    const findings: MedicalImageAnalysis['criticalFindings'] = [];

    const lines = text.split('\n');
    for (const line of lines) {
      const lowerLine = line.toLowerCase();
      if (criticalKeywords.some(keyword => lowerLine.includes(keyword))) {
        findings.push({
          finding: line.trim(),
          urgency: lowerLine.includes('immediate') || lowerLine.includes('emergency') ? 'immediate' : 'urgent',
          recommendation: 'Immediate clinical evaluation required',
        });
      }
    }

    return findings;
  }

  /**
   * Extract ECG-specific findings
   */
  private extractECGFindings(analysis: string): ECGAnalysis['ecgFindings'] {
    return {
      rhythm: this.extractPattern(analysis, /rhythm[:\s]+([^.\n]+)/i) || 'Normal sinus rhythm',
      rate: parseInt(this.extractPattern(analysis, /rate[:\s]+(\d+)/i) || '75'),
      intervals: {
        pr: parseFloat(this.extractPattern(analysis, /pr[:\s]+(\d+\.?\d*)/i) || '0'),
        qrs: parseFloat(this.extractPattern(analysis, /qrs[:\s]+(\d+\.?\d*)/i) || '0'),
        qt: parseFloat(this.extractPattern(analysis, /qt[:\s]+(\d+\.?\d*)/i) || '0'),
      },
      axis: this.extractPattern(analysis, /axis[:\s]+([^.\n]+)/i) || 'Normal',
      stSegment: analysis.toLowerCase().includes('st elevation') ? 'elevated' :
                 analysis.toLowerCase().includes('st depression') ? 'depressed' : 'normal',
      tWave: analysis.toLowerCase().includes('t wave inversion') ? 'inverted' : 'normal',
      abnormalities: [],
    };
  }

  /**
   * Extract X-Ray-specific findings
   */
  private extractXRayFindings(analysis: string): XRayAnalysis['xrayFindings'] {
    return {
      anatomicalArea: this.extractPattern(analysis, /area[:\s]+([^.\n]+)/i) || 'Chest',
      quality: 'adequate',
      abnormalities: [],
      impressions: {},
    };
  }

  /**
   * Extract pattern from text
   */
  private extractPattern(text: string, pattern: RegExp): string | null {
    const match = text.match(pattern);
    return match ? match[1].trim() : null;
  }

  /**
   * Determine changes between reports
   */
  private determineChanges(
    current: MedicalImageAnalysis,
    previous: MedicalImageAnalysis
  ): 'improved' | 'stable' | 'worsened' | 'new-findings' {
    const currentSeverities = current.findings.primary.map(f => f.severity);
    const previousSeverities = previous.findings.primary.map(f => f.severity);

    const severityScore = {
      normal: 0,
      mild: 1,
      moderate: 2,
      severe: 3,
      critical: 4,
    };

    const currentScore = currentSeverities.reduce((sum, s) => sum + severityScore[s], 0);
    const previousScore = previousSeverities.reduce((sum, s) => sum + severityScore[s], 0);

    if (current.findings.primary.length > previous.findings.primary.length) {
      return 'new-findings';
    } else if (currentScore < previousScore * 0.8) {
      return 'improved';
    } else if (currentScore > previousScore * 1.2) {
      return 'worsened';
    }
    return 'stable';
  }

  /**
   * Generate comparison details
   */
  private generateComparisonDetails(
    current: MedicalImageAnalysis,
    previous: MedicalImageAnalysis
  ): string {
    return `Comparison with previous ${previous.reportType} from ${previous.timestamp}: ${
      current.findings.primary.length > previous.findings.primary.length
        ? 'New findings detected.'
        : 'Findings are consistent with previous report.'
    }`;
  }

  /**
   * Generate fallback analysis when API is not available
   */
  private generateFallbackAnalysis(options: VisionAnalysisOptions): MedicalImageAnalysis {
    return {
      reportId: `${options.patientId}-${Date.now()}`,
      reportType: options.reportType,
      timestamp: new Date().toISOString(),
      findings: {
        primary: [
          {
            finding: 'Automated analysis unavailable',
            severity: 'normal',
            confidence: 0.5,
            description: 'Please review manually - Vision API not configured',
          },
        ],
        secondary: [],
      },
      impression: 'Manual review required - Automated analysis service unavailable',
      criticalFindings: [],
      recommendations: [
        'Upload to PACS system for radiologist review',
        'Manual interpretation required',
      ],
      structuredData: {
        abnormalities: [],
        normalFindings: [],
      },
      rawAnalysis: 'Vision analysis service not configured. OpenAI API key required.',
      confidence: 0.5,
    };
  }
}

// Export singleton instance
export const medicalVisionAnalyzer = new MedicalVisionAnalyzer();
