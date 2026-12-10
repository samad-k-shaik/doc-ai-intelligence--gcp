import { createHttpClient } from './httpClient'
import { withDemo } from './demo/demo'
import { createMockClient } from './mock/mockClient'

export const isMockMode = import.meta.env.VITE_USE_MOCK !== 'false'

// The API shares the UI's address under /api unless VITE_API_BASE_URL says otherwise.
const base = isMockMode ? createMockClient() : createHttpClient(import.meta.env.VITE_API_BASE_URL || '/api')

/** The backend (real or mock), plus demo seed data that stays in this browser. */
export const api = withDemo(base)

export { ApiError } from './client'
export { DEMO_ID, isDemoId } from './demo/demo'
export type * from './types'
