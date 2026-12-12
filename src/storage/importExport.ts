import { parseImportCollections } from '@/storage/guards'
import type { AppData, ClozeSource, Deck, Flashcard } from '@/types'

export const EXPORT_FORMAT_VERSION = 1 as const

export interface ExportPayload {
  format: 'leitner-box-export'
  version: typeof EXPORT_FORMAT_VERSION
  exportedAt: string
  decks: Deck[]
  cards: Flashcard[]
  clozeSources: ClozeSource[]
}

export type ImportResult =
  | {
      ok: true
      decks: Deck[]
      cards: Flashcard[]
      clozeSources: ClozeSource[]
    }
  | { ok: false; message: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function buildExportPayload(data: AppData): ExportPayload {
  return {
    format: 'leitner-box-export',
    version: EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    decks: data.decks,
    cards: data.cards,
    clozeSources: data.clozeSources,
  }
}

export function serializeExport(data: AppData): string {
  return `${JSON.stringify(buildExportPayload(data), null, 2)}\n`
}

/**
 * Validate import JSON. On failure, current app data must stay untouched.
 * Accepts either our export shape or a bare AppData-like object with decks/cards.
 */
export function parseImportJson(text: string): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, message: 'فایل JSON معتبر نیست.' }
  }

  if (!isRecord(parsed)) {
    return { ok: false, message: 'ساختار فایل نامعتبر است.' }
  }

  if (
    (parsed.version !== undefined && parsed.version !== EXPORT_FORMAT_VERSION) ||
    (parsed.format !== undefined && parsed.format !== 'leitner-box-export')
  ) {
    return { ok: false, message: 'قالب یا نسخهٔ فایل پشتیبانی نمی‌شود.' }
  }

  if (!Array.isArray(parsed.decks) || !Array.isArray(parsed.cards)) {
    return { ok: false, message: 'فایل باید آرایهٔ decks و cards داشته باشد.' }
  }

  const sources = parsed.clozeSources
  if (sources !== undefined && !Array.isArray(sources)) {
    return { ok: false, message: 'clozeSources باید آرایه باشد.' }
  }

  const collections = parseImportCollections(parsed.decks, parsed.cards, sources ?? [])
  if (!collections) {
    return { ok: false, message: 'مجموعه‌ها، کارت‌ها یا جای‌خالی‌های فایل نامعتبرند؛ دادهٔ فعلی تغییر نکرد.' }
  }
  return { ok: true, ...collections }
}
