export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024

/** Returns an error message, or `null` if the file can be uploaded. */
export function validatePdf(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  const looksLikePdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!looksLikePdf) return 'Only PDF files are supported.'
  if (file.size === 0) return 'This file is empty.'
  if (file.size > MAX_UPLOAD_BYTES) return 'File is larger than 20 MB.'
  return null
}
