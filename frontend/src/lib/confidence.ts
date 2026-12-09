import type { ExtractedField } from '../api/types'

/** Values below this score need a person to check them (architecture: ~85%). */
export const CONFIDENCE_THRESHOLD = 0.85

export type ConfidenceLevel = 'ok' | 'low' | 'verified'

export function isLowConfidence(confidence: number): boolean {
  return confidence < CONFIDENCE_THRESHOLD
}

export function fieldLevel(field: Pick<ExtractedField, 'confidence' | 'corrected'>): ConfidenceLevel {
  if (field.corrected) return 'verified'
  return isLowConfidence(field.confidence) ? 'low' : 'ok'
}

/**
 * Rounds DOWN so the label never contradicts the color:
 * 0.849 shows "84%" (amber), never "85%".
 */
export function formatPercent(confidence: number): string {
  return `${Math.floor(confidence * 100 + 1e-9)}%`
}
