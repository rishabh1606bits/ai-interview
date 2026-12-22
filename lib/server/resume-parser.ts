import "server-only"
import { SaxesParser } from "saxes"
import { fromBuffer, type ZipFile } from "yauzl"
import { ApiError } from "./http"

export const maxResumeBytes = 4 * 1024 * 1024
export const pdfMime = "application/pdf"
export const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
const documentNamespaces = new Set([
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  "http://purl.oclc.org/ooxml/wordprocessingml/main",
])

function openZip(data: Buffer) {
  return new Promise<ZipFile>((resolve, reject) => {
    fromBuffer(data, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true }, (error, zip) => {
      if (error) reject(error)
      else resolve(zip)
    })
  })
}

async function docxText(data: Buffer) {
  const zip = await openZip(data)
  if (zip.entryCount > 300) {
    zip.close()
    throw new Error("Too many archive entries")
  }
  const wanted = new Set(["[Content_Types].xml", "word/document.xml"])
  const files = await new Promise<Map<string, string>>((resolve, reject) => {
    const entries = new Map<string, string>()
    function fail(error: unknown) { zip.close(); reject(error) }
    zip.on("error", fail)
    zip.on("end", () => resolve(entries))
    zip.on("entry", (entry) => {
      if (!wanted.has(entry.fileName)) return zip.readEntry()
      if (entries.has(entry.fileName) || entry.uncompressedSize > 2 * 1024 * 1024) {
        fail(new Error("Invalid document part"))
        return
      }
      zip.openReadStream(entry, (error, stream) => {
        if (error || !stream) return fail(error)
        const chunks: Buffer[] = []
        stream.on("data", (chunk: Buffer) => chunks.push(chunk))
        stream.on("error", fail)
        stream.on("end", () => {
          entries.set(entry.fileName, Buffer.concat(chunks).toString("utf8"))
          zip.readEntry()
        })
      })
    })
    zip.readEntry()
  })
  const contentTypes = files.get("[Content_Types].xml")
  const document = files.get("word/document.xml")
  if (!document || !contentTypes?.includes("application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml")) {
    throw new Error("Invalid DOCX package")
  }
  const parser = new SaxesParser({ xmlns: true })
  let insideText = false
  let isDocument = false
  const parts: string[] = []
  parser.on("doctype", () => { throw new Error("Document type definitions are unsupported") })
  parser.on("opentag", ({ local, uri }) => {
    if (!documentNamespaces.has(uri)) return
    if (local === "document") isDocument = true
    if (local === "t") insideText = true
    if (local === "tab" || local === "br") parts.push(" ")
  })
  parser.on("text", (text) => { if (insideText) parts.push(text) })
  parser.on("closetag", ({ local, uri }) => {
    if (!documentNamespaces.has(uri)) return
    if (local === "t") insideText = false
    if (local === "p") parts.push("\n")
  })
  parser.write(document).close()
  if (!isDocument) throw new Error("Invalid Word document")
  return parts.join("")
}

export async function parseResume(file: File) {
  const name = file.name.normalize().replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 255)
  const extension = /\.(pdf|docx)$/i.exec(file.name)?.[1].toLowerCase()
  if (!extension || !name) throw new ApiError(415, "Choose a PDF or DOCX file.")
  if (file.size < 1) throw new ApiError(400, "The file is empty.")
  if (file.size > maxResumeBytes) throw new ApiError(413, "Choose a resume up to 4 MB.")
  const bytes = Buffer.from(await file.arrayBuffer())
  const mime = extension === "pdf" ? pdfMime : docxMime
  if (file.type && file.type !== mime && file.type !== "application/octet-stream") throw new ApiError(415, "The file type does not match its extension.")
  let extracted: string
  try {
    if (extension === "pdf") {
      if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error("Invalid PDF")
      const { PDFParse } = await import("pdf-parse")
      const parser = new PDFParse({ data: new Uint8Array(bytes), isEvalSupported: false, stopAtErrors: true })
      try { extracted = (await parser.getText({ first: 30 })).text }
      finally { await parser.destroy() }
    } else {
      extracted = await docxText(bytes)
    }
  } catch {
    throw new ApiError(422, "This document could not be read. Try an unlocked PDF or a valid DOCX file.")
  }
  const text = extracted.replace(/\0/g, "").trim().slice(0, 30000)
  if (text.length < 20) throw new ApiError(422, "No readable resume text was found. Upload a text-based PDF or DOCX.")
  return { name, mime, extension, bytes, text }
}
