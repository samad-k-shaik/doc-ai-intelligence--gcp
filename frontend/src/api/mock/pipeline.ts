import type { DocumentStatus } from '../types'

export type PipelineKind = 'upload' | 'reclassify' | 'reextract'

/** Stage durations (ms) for the simulated pipeline. */
export const PIPELINE_PLANS: Record<PipelineKind, ReadonlyArray<readonly [DocumentStatus, number]>> = {
  upload: [
    ['uploaded', 800],
    ['splitting', 1200],
    ['classifying', 1800],
    ['extracting', 2500],
    ['scoring', 900],
  ],
  reclassify: [
    ['classifying', 1800],
    ['extracting', 2200],
    ['scoring', 800],
  ],
  reextract: [
    ['extracting', 2500],
    ['scoring', 800],
  ],
}

/** Stage running after `elapsedMs`, or `null` once the run is finished. */
export function stageAt(
  plan: ReadonlyArray<readonly [DocumentStatus, number]>,
  elapsedMs: number,
): DocumentStatus | null {
  let end = 0
  for (const [status, duration] of plan) {
    end += duration
    if (elapsedMs < end) return status
  }
  return null
}
