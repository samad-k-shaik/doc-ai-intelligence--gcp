import { describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES, validatePdf } from './upload'

describe('validatePdf', () => {
  it('accepts PDFs by MIME type or extension', () => {
    expect(validatePdf({ name: 'a.pdf', type: '', size: 10 })).toBeNull()
    expect(validatePdf({ name: 'scan', type: 'application/pdf', size: 10 })).toBeNull()
    expect(validatePdf({ name: 'SCAN.PDF', type: '', size: 10 })).toBeNull()
  })

  it('rejects other files, empty files and large files', () => {
    expect(validatePdf({ name: 'photo.png', type: 'image/png', size: 10 })).toMatch(/Only PDF/)
    expect(validatePdf({ name: 'a.pdf', type: 'application/pdf', size: 0 })).toMatch(/empty/)
    expect(validatePdf({ name: 'a.pdf', type: 'application/pdf', size: MAX_UPLOAD_BYTES + 1 })).toMatch(/20 MB/)
  })
})
