import type { ApiClient } from './client'
import { createHttpClient } from './httpClient'
import { createMockClient } from './mock/mockClient'

export const isMockMode = import.meta.env.VITE_USE_MOCK !== 'false'

export const api: ApiClient = isMockMode
  ? createMockClient()
  : createHttpClient(import.meta.env.VITE_API_BASE_URL ?? '')

export { ApiError } from './client'
export type * from './types'
