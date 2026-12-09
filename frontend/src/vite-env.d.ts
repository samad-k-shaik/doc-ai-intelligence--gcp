interface ImportMetaEnv {
  /** "false" to call the real backend; anything else uses mock data. */
  readonly VITE_USE_MOCK?: string
  /** FastAPI base URL without trailing slash. */
  readonly VITE_API_BASE_URL?: string
}
