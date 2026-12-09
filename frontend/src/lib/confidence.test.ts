import { describe, expect, it } from 'vitest'
import { fieldLevel, formatPercent, isLowConfidence } from './confidence'

describe('confidence', () => {
  it('treats exactly 85% as passing', () => {
    expect(isLowConfidence(0.85)).toBe(false)
    expect(isLowConfidence(0.8499)).toBe(true)
  })

  it('rounds the label down so it never contradicts the color', () => {
    expect(formatPercent(0.849)).toBe('84%')
    expect(formatPercent(0.85)).toBe('85%')
    expect(formatPercent(0.07)).toBe('7%')
    expect(formatPercent(1)).toBe('100%')
  })

  it('a checked value is "verified" whatever its score', () => {
    expect(fieldLevel({ confidence: 0.4, corrected: true })).toBe('verified')
    expect(fieldLevel({ confidence: 0.4, corrected: false })).toBe('low')
    expect(fieldLevel({ confidence: 0.9, corrected: false })).toBe('ok')
  })
})
