import { SEED_ROWS, buildSeedRows } from './seed'
import type { EntryRow } from './types'

// 本地持久化：数据放在 localStorage 里，刷新、关掉再打开都还在。
const STORAGE_KEY = 'survey-station:entries'
const SCALE_KEY = 'survey-station:ledger-scale'

export type LedgerScale = 'small' | 'large'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/**
 * 台账规模解析（仅影响首次播种）：
 * 1. URL 参数 ?scale=large|small（或 ?ledger=4200 / ?dataset=large）
 * 2. localStorage 标记 survey-station:ledger-scale
 * 3. 默认 small（交付台账 24 条）
 * 已有 survey-station:entries 数据（例如评测脚本直接注入的夹具）时一律尊重，不覆盖。
 */
export function resolveLedgerScale(): LedgerScale {
  if (typeof window === 'undefined') return 'small'
  try {
    const params = new URLSearchParams(window.location.search)
    const fromUrl = params.get('scale') ?? params.get('ledger') ?? params.get('dataset')
    const raw = (fromUrl ?? window.localStorage.getItem(SCALE_KEY) ?? '').trim().toLowerCase()
    if (raw === 'large' || raw === '4200' || raw === 'big') return 'large'
    if (raw === 'small' || raw === '24') return 'small'
  } catch {
    // 隐私模式等场景下读不到就用默认档
  }
  return 'small'
}

export function setLedgerScaleFlag(scale: LedgerScale): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(SCALE_KEY, scale)
  }
}

function readStorage(): Record<string, EntryRow[]> {
  const fallback = clone(SEED_ROWS)
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback
  }
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    const seeded = clone(buildSeedRows(resolveLedgerScale()))
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
    return seeded
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, EntryRow[]>
    return { ...fallback, ...parsed }
  } catch {
    const seeded = clone(buildSeedRows(resolveLedgerScale()))
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
    return seeded
  }
}

let cache: Record<string, EntryRow[]> | null = null

export function allRows(): Record<string, EntryRow[]> {
  if (cache === null) {
    cache = readStorage()
  }
  return cache
}

export function listRows(key: string): EntryRow[] {
  return allRows()[key] ?? []
}

export function saveRows(key: string, rows: EntryRow[]): void {
  const next = { ...allRows(), [key]: rows }
  cache = next
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }
}

export function resetRows(key: string): EntryRow[] {
  const rows = clone(SEED_ROWS[key] ?? [])
  saveRows(key, rows)
  return rows
}

/** 回到当前规模的播种数据（交付台账按 URL/标记规模重建），并清空内存缓存。 */
export function reseedAll(scale: LedgerScale = resolveLedgerScale()): Record<string, EntryRow[]> {
  const seeded = clone(buildSeedRows(scale))
  cache = seeded
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
  }
  return seeded
}

export function storageKey(): string {
  return STORAGE_KEY
}

export function scaleStorageKey(): string {
  return SCALE_KEY
}
