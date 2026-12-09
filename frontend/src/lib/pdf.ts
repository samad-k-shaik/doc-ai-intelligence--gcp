/**
 * Single entry point for react-pdf. The PDF.js worker has to be configured in the
 * module that loads react-pdf, so every component imports Document/Page from here.
 */
import { pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

export { Document, Page } from 'react-pdf'
export { pdfjs }

/** Reads the page count of a local file. Throws if the file isn't a readable PDF. */
export async function countPdfPages(file: Blob): Promise<number> {
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    const pdf = await task.promise
    return pdf.numPages
  } finally {
    await task.destroy()
  }
}
