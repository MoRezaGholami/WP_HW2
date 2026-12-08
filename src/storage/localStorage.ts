import type { AppData } from '@/types'
import { createEmptyAppData } from '@/types'
import { sanitizeAppData } from '@/storage/guards'

export const APP_STORAGE_KEY = 'leitner-box:app-data:v1'

export type LoadResult =
  | { ok: true; data: AppData; recovered: boolean }
  | { ok: false; data: AppData; reason: string }

export function loadAppData(): LoadResult {
  try {
    const raw = window.localStorage.getItem(APP_STORAGE_KEY)
    if (raw === null) {
      return { ok: true, data: createEmptyAppData(), recovered: false }
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw) as unknown
    } catch {
      return {
        ok: false,
        data: createEmptyAppData(),
        reason: 'دادهٔ ذخیره‌شده JSON معتبر نیست؛ به حالت خالی برگشتیم.',
      }
    }

    const sanitized = sanitizeAppData(parsed)
    const recovered =
      JSON.stringify(parsed) !== JSON.stringify(sanitized) &&
      (sanitized.decks.length > 0 ||
        sanitized.cards.length > 0 ||
        sanitized.activeSession !== null ||
        sanitized.lastResult !== null)

    return { ok: true, data: sanitized, recovered }
  } catch {
    return {
      ok: false,
      data: createEmptyAppData(),
      reason: 'خواندن LocalStorage ممکن نبود؛ به حالت خالی برگشتیم.',
    }
  }
}

export function saveAppData(data: AppData): { ok: true } | { ok: false; reason: string } {
  try {
    window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(data))
    return { ok: true }
  } catch {
    return {
      ok: false,
      reason: 'ذخیره در LocalStorage ممکن نبود (شاید فضای مرورگر پر است).',
    }
  }
}

export function clearAppData(): void {
  window.localStorage.removeItem(APP_STORAGE_KEY)
}
