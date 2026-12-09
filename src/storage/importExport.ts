import { sanitizeAppData } from '@/storage/guards'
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
    parsed = JSON.parse(text) as unknown
  } catch {
    return { ok: false, message: 'فایل JSON معتبر نیست.' }
  }

  if (!isRecord(parsed)) {
    return { ok: false, message: 'ساختار فایل نامعتبر است.' }
  }

  const candidate = {
    version: 1,
    decks: parsed.decks,
    cards: parsed.cards,
    clozeSources: Array.isArray(parsed.clozeSources) ? parsed.clozeSources : [],
    settings: { useMinuteIntervals: false, defaultTimedMode: false },
    activeSession: null,
    lastResult: null,
  }

  if (!Array.isArray(parsed.decks) || !Array.isArray(parsed.cards)) {
    return { ok: false, message: 'فایل باید آرایهٔ decks و cards داشته باشد.' }
  }

  if (parsed.decks.length === 0 && parsed.cards.length === 0) {
    return { ok: false, message: 'فایل خالی است؛ ورودی رد شد.' }
  }

  const sanitized = sanitizeAppData(candidate)

  if (sanitized.decks.length === 0) {
    return { ok: false, message: 'هیچ مجموعه معتبری در فایل پیدا نشد.' }
  }

  // If every card was dropped as invalid/orphan, still allow decks-only import.
  if (parsed.cards.length > 0 && sanitized.cards.length === 0) {
    return { ok: false, message: 'کارت‌های فایل نامعتبر بودند؛ داده فعلی تغییر نکرد.' }
  }

  return {
    ok: true,
    decks: sanitized.decks,
    cards: sanitized.cards,
    clozeSources: sanitized.clozeSources,
  }
}
