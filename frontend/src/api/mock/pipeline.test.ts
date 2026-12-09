import { describe, expect, it } from 'vitest'
import { PIPELINE_PLANS, stageAt } from './pipeline'

describe('stageAt', () => {
  const plan = PIPELINE_PLANS.reextract // extracting 2500ms, scoring 800ms

  it('walks through the stages in order', () => {
    expect(stageAt(plan, 0)).toBe('extracting')
    expect(stageAt(plan, 2499)).toBe('extracting')
    expect(stageAt(plan, 2500)).toBe('scoring')
  })

  it('returns null once the run is over', () => {
    expect(stageAt(plan, 3300)).toBeNull()
  })

  it('upload runs every pipeline step', () => {
    expect(PIPELINE_PLANS.upload.map(([s]) => s)).toEqual(['uploaded', 'splitting', 'classifying', 'extracting', 'scoring'])
  })
})
