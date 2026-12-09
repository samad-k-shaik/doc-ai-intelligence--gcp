import { describe, expect, it } from 'vitest'
import { currentStepIndex, isProcessing, matchesFilter, PIPELINE_STEPS } from './status'

describe('status', () => {
  it('knows which states are still processing', () => {
    expect(isProcessing('extracting')).toBe(true)
    expect(isProcessing('needs_review')).toBe(false)
    expect(isProcessing('failed')).toBe(false)
  })

  it('marks every step done once a final state is reached', () => {
    expect(currentStepIndex('uploaded')).toBe(0)
    expect(currentStepIndex('scoring')).toBe(PIPELINE_STEPS.length - 1)
    expect(currentStepIndex('completed')).toBe(PIPELINE_STEPS.length)
  })

  it('groups the pipeline stages under the "processing" filter', () => {
    expect(matchesFilter('classifying', 'processing')).toBe(true)
    expect(matchesFilter('completed', 'processing')).toBe(false)
    expect(matchesFilter('needs_review', 'needs_review')).toBe(true)
    expect(matchesFilter('failed', 'all')).toBe(true)
  })
})
