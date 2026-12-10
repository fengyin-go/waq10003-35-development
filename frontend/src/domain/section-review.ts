import { listRows, saveRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'
import {
  OBSERVATION_SESSIONS,
  POINT_CORRESPONDENCES,
  QA_TICKETS,
  R35_MARKER,
  R35_ORIGIN,
  type BankName,
  type ObservationSession,
  type PointCorrespondence,
  type QaTicketSpec,
} from '@/data/section-scenario'

/**
 * 断面版本并列 + R35 复核/销项领域逻辑。
 * 纯数据计算与统一落盘都在这里，共享页面不写业务判断。
 */

export type ScopeKey = 'data-crosscheck' | 'field-resurvey'

export const SCOPE_LABELS: Record<ScopeKey, string> = {
  'data-crosscheck': '资料勘对（新旧点号互查、两份交付比对）',
  'field-resurvey': '独立现场复测签认',
}

export function scopeLabel(key: ScopeKey): string {
  return SCOPE_LABELS[key] ?? key
}

// ---------------------------------------------------------------------------
// 查询词与行内信息提取
// ---------------------------------------------------------------------------

export interface SectionQuery {
  raw: string
  bank: BankName | null
  section: string | null // 规范化为 R35
  originNo: string | null // 规范化为 DP-R35 / DP-WR31
  parseable: boolean
}

const BANK_RE: Array<{ re: RegExp; bank: BankName }> = [
  { re: /东岸/, bank: '东岸' },
  { re: /西岸/, bank: '西岸' },
  { re: /北岸/, bank: '北岸' },
  { re: /南岸/, bank: '南岸' },
]

const ORIGIN_RE = /DP-([A-Za-z]{0,3})-?0*(\d{1,4})/i
const SESSION_RE = /OBS-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/
const MAP_RE = /MAP-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/
const MARKER_RE = /M-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/
const VERSION_RE = /版次\s*[:：]?\s*(V\s?\d+)/i
const POINT_RE = /点位\s*[:：]?\s*([东南西北][一-龥]{0,2}\d{1,3})/

function firstMatch(text: string, re: RegExp): string {
  return text.match(re)?.[0]?.replace(/\s+/g, '').toUpperCase() ?? ''
}

export function normalizeOrigin(raw: string): string | null {
  if (!raw) return null
  const m = raw.match(ORIGIN_RE)
  if (!m) return null
  const prefix = m[1].toUpperCase()
  const num = String(Number(m[2]))
  return prefix ? `DP-${prefix}${num}` : `DP-R${num}`
}

export function normalizeSectionCode(raw: string): string | null {
  if (!raw) return null
  const m = raw.match(/R\s?0*(\d{1,3})/i)
  return m ? `R${Number(m[1])}` : null
}

export function normalizeSectionQuery(raw: string): SectionQuery {
  const q = (raw ?? '').trim()
  let bank: BankName | null = null
  for (const item of BANK_RE) {
    if (item.re.test(q)) {
      bank = item.bank
      break
    }
  }
  const section = normalizeSectionCode(q)
  let originNo = normalizeOrigin(q)
  // 只给交付原号（如 DP-R35）时，用权威场景补岸别。
  if (!bank && originNo) {
    const canonical = POINT_CORRESPONDENCES.find((m) => m.originNo === originNo)
    if (canonical) bank = canonical.bank
  }
  const resolvedSection = section ?? (originNo ? `R${(originNo.match(/(\d+)$/)?.[1] ?? '')}` : null)
  return {
    raw: q,
    bank,
    section: resolvedSection && resolvedSection !== 'R' ? resolvedSection : null,
    originNo,
    parseable: Boolean(bank || resolvedSection || originNo),
  }
}

export function looksLikeSectionQuery(keyword: string): boolean {
  return normalizeSectionQuery(keyword).parseable
}

function cell(row: EntryRow, key: string): string {
  const value = row[key]
  return value === undefined || value === null ? '' : String(value).trim()
}

function bankFromText(text: string): BankName | null {
  for (const item of BANK_RE) if (item.re.test(text)) return item.bank
  return null
}

export interface RowSectionInfo {
  rowId: number
  originNo: string | null
  bank: BankName | null
  section: string | null
  version: string
  versionRank: number
  point: string
  markerId: string
  sessionId: string
  correspondenceId: string
  registerNo: string
  content: string
  status: string
  confirmed: boolean
  deliveredAt: string
  owner: string
  receiver: string
  raw: EntryRow
}

export function extractRowSection(row: EntryRow): RowSectionInfo {
  const content = cell(row, '交付内容')
  const note = cell(row, '附注')
  const registerNo = cell(row, '登记编号')
  const text = `${content}\n${note}\n${registerNo}`

  const originNo = normalizeOrigin(cell(row, '交付原号')) ?? normalizeOrigin(firstMatch(text, ORIGIN_RE))
  const bankText = cell(row, '岸别') || cell(row, '断面岸别')
  const bank = (BANK_RE.find((b) => bankText.includes(b.bank))?.bank ?? bankFromText(text)) as BankName | null
  const section = normalizeSectionCode(cell(row, '断面号')) ?? normalizeSectionCode(text)
  const versionRaw = cell(row, '版次') || (content.match(VERSION_RE)?.[1] ?? '')
  const version = versionRaw.replace(/\s+/g, '').toUpperCase()
  const versionRank = Number(version.match(/(\d+)/)?.[1] ?? 0)
  const point = (cell(row, '点位') || content.match(POINT_RE)?.[1]) ?? ''
  const markerId = cell(row, '物理标记') || firstMatch(text, MARKER_RE)
  const sessionId = cell(row, '原始测次') || firstMatch(text, SESSION_RE)
  const correspondenceId = cell(row, '点位对照') || firstMatch(text, MAP_RE)
  const status = cell(row, 'status') || String(row.status ?? '')

  return {
    rowId: Number(row.id),
    originNo,
    bank,
    section,
    version,
    versionRank,
    point,
    markerId,
    sessionId,
    correspondenceId,
    registerNo,
    content,
    status,
    confirmed: status === '已确认',
    deliveredAt: cell(row, '交付日期'),
    owner: cell(row, '负责人'),
    receiver: cell(row, '接收单位'),
    raw: row,
  }
}

function rowText(row: EntryRow): string {
  return `${cell(row, '交付内容')}\n${cell(row, '附注')}\n${cell(row, '登记编号')}`
}

/** 轻量点位提取：结构化字段优先；正文先用 includes 闸门，避免对大档每行跑正则。 */
function cheapPoint(row: EntryRow): string {
  const structured = cell(row, '点位')
  if (structured) return structured
  const content = cell(row, '交付内容')
  return content.includes('点位') ? (content.match(POINT_RE)?.[1] ?? '') : ''
}

function bankOfRow(row: EntryRow, text: string): BankName | null {
  const bankText = cell(row, '岸别') || cell(row, '断面岸别')
  return (BANK_RE.find((b) => bankText.includes(b.bank))?.bank ?? bankFromText(text)) as BankName | null
}

function textHasSectionToken(text: string, section: string): boolean {
  // 缓存的轻量令牌正则：避免每行 toLowerCase 分配与重复编译。
  const digits = section.replace(/\D/g, '')
  let re = tokenRegexCache.get(digits)
  if (!re) {
    re = new RegExp(`R\\s?0*${digits}(?!\\d)`, 'i')
    tokenRegexCache.set(digits, re)
  }
  return re.test(text)
}
const tokenRegexCache = new Map<string, RegExp>()

/**
 * 廉价命中闸门：对 4200 行只做字段直读与 includes/单条正则，
 * 全套 extractRowSection（十余条正则 + 大对象）只对真正命中的少数行执行。
 */
function rowMatchesQueryCheap(row: EntryRow, q: SectionQuery): boolean {
  if (!q.parseable) {
    const kw = q.raw
    return [cell(row, '交付内容'), cell(row, '登记编号'), cell(row, '点位'), cell(row, '原始测次')].some((text) =>
      text.includes(kw),
    )
  }
  let text: string | null = null
  const getText = () => (text ??= rowText(row))
  if (q.originNo) {
    if (normalizeOrigin(cell(row, '交付原号')) === q.originNo) return true
    if (normalizeOrigin(firstMatch(getText(), ORIGIN_RE)) === q.originNo) return true
  }
  if (q.section) {
    if (normalizeSectionCode(cell(row, '断面号')) === q.section) {
      return !q.bank || bankOfRow(row, getText()) === q.bank
    }
    const haystack = getText()
    if (textHasSectionToken(haystack, q.section) && normalizeSectionCode(haystack) === q.section) {
      return !q.bank || bankFromText(haystack) === q.bank
    }
  }
  return false
}

// ---------------------------------------------------------------------------
// 并列视图聚合
// ---------------------------------------------------------------------------

export interface VersionView extends RowSectionInfo {
  session: ObservationSession
  correspondence: PointCorrespondence | null
  fieldVerified: boolean
}

export interface SectionGroupView {
  keyword: string
  query: SectionQuery
  originNo: string | null
  bank: BankName | null
  section: string | null
  versions: VersionView[]
  correspondence: PointCorrespondence | null
  sessions: ObservationSession[]
  sameMarker: boolean
  independentSessions: boolean
  fieldResurveyEligible: boolean
  eligibilityReasons: string[]
  excludedSameNameCount: number
  matchedRowCount: number
  totalLedger: number
  empty: boolean
}

function sessionView(id: string, info: RowSectionInfo): ObservationSession {
  const known = OBSERVATION_SESSIONS[id]
  if (known) return known
  return {
    id,
    title: '交付行内载明的原始测次',
    date: info.deliveredAt,
    observer: info.owner,
    instrument: '',
    fieldVerified: cell(info.raw, '现场核验') === '已完成',
    note: '测次信息来自交付内容/行内字段，未见独立观测登记。',
  }
}

function correspondenceFor(info: RowSectionInfo, originNo: string | null): PointCorrespondence | null {
  if (info.correspondenceId) {
    const byId = POINT_CORRESPONDENCES.find((m) => m.id === info.correspondenceId)
    if (byId) return byId
  }
  if (originNo) {
    const byOrigin = POINT_CORRESPONDENCES.find((m) => m.originNo === originNo && m.signed)
    if (byOrigin) return byOrigin
  }
  return null
}

/**
 * 断面轻量索引：把 4200 行的解析结果按原号/岸别断面/点位建图。
 * 索引按 rows 数组引用缓存——数据交付行只在登记/重置/重建时整体替换，
 * 复核签认只写 qacheck/qa_signoff，不会使 datapack 索引失效。
 * 页面挂载后的空闲预热会先建好索引，点击查询即退化为 Map 查找 + 2 行完整提取。
 */
interface LiteRow {
  row: EntryRow
  originNo: string | null
  bank: BankName | null
  section: string | null
  point: string
}

interface SectionIndex {
  rows: EntryRow[]
  lite: LiteRow[]
  byOrigin: Map<string, LiteRow[]>
  bySection: Map<string, LiteRow[]>
  byPoint: Map<string, LiteRow[]>
}

let indexCache: SectionIndex | null = null

function pushIndex(map: Map<string, LiteRow[]>, key: string, item: LiteRow): void {
  const list = map.get(key)
  if (list) list.push(item)
  else map.set(key, [item])
}

function buildSectionIndex(rows: EntryRow[]): SectionIndex {
  const lite: LiteRow[] = rows.map((row) => {
    const content = cell(row, '交付内容')
    const note = cell(row, '附注')
    const registerNo = cell(row, '登记编号')
    const text = `${content}\n${note}\n${registerNo}`
    const originNo = normalizeOrigin(cell(row, '交付原号')) ?? normalizeOrigin(firstMatch(text, ORIGIN_RE))
    const bankText = cell(row, '岸别') || cell(row, '断面岸别')
    const bank = (BANK_RE.find((b) => bankText.includes(b.bank))?.bank ?? bankFromText(text)) as BankName | null
    const section = normalizeSectionCode(cell(row, '断面号')) ?? normalizeSectionCode(text)
    return { row, originNo, bank, section, point: cheapPoint(row) }
  })
  const byOrigin = new Map<string, LiteRow[]>()
  const bySection = new Map<string, LiteRow[]>()
  const byPoint = new Map<string, LiteRow[]>()
  for (const item of lite) {
    if (item.originNo) pushIndex(byOrigin, item.originNo, item)
    if (item.section) pushIndex(bySection, `${item.bank ?? ''}||${item.section}`, item)
    if (item.point) pushIndex(byPoint, item.point, item)
  }
  return { rows, lite, byOrigin, bySection, byPoint }
}

function getSectionIndex(rows: EntryRow[]): SectionIndex {
  if (indexCache && indexCache.rows === rows) return indexCache
  indexCache = buildSectionIndex(rows)
  return indexCache
}

/** 数据整体替换后可显式清索引。 */
export function clearSectionIndex(): void {
  indexCache = null
}

/**
 * 按查询词归集同一交付原号下的版次。
 * 严格以「岸别 + 断面号 / 交付原号」为边界：西岸别段同名点即使点位文字相同也不进入组内。
 */
export function querySectionParallel(keyword: string, rows: EntryRow[]): SectionGroupView {
  const q = normalizeSectionQuery(keyword)
  const index = getSectionIndex(rows)

  // 候选行：优先走索引 Map；不可解析的自由词退回全量子串匹配。
  const candidates: LiteRow[] = []
  const seenRows = new Set<EntryRow>()
  const addCandidates = (list: LiteRow[] | undefined) => {
    for (const item of list ?? []) {
      if (!seenRows.has(item.row)) {
        seenRows.add(item.row)
        candidates.push(item)
      }
    }
  }
  if (!q.parseable) {
    for (const item of index.lite) {
      const row = item.row
      const haystack = [cell(row, '交付内容'), cell(row, '登记编号'), item.point, cell(row, '原始测次')]
      if (haystack.some((text) => text.includes(q.raw))) addCandidates([item])
    }
  } else {
    if (q.originNo) addCandidates(index.byOrigin.get(q.originNo))
    if (q.section) {
      if (q.bank) {
        addCandidates(index.bySection.get(`${q.bank}||${q.section}`))
      } else {
        for (const [key, list] of index.bySection) {
          if (key.endsWith(`||${q.section}`)) addCandidates(list)
        }
      }
    }
    // 索引解析未命中时，用廉价闸门对原始行兜底一遍，保证任意夹具都能工作。
    if (candidates.length === 0) {
      for (const item of index.lite) {
        if (rowMatchesQueryCheap(item.row, q)) addCandidates([item])
      }
    }
  }

  // 完整提取只对命中的少数行执行。
  const matched = candidates.map((item) => extractRowSection(item.row))

  // 同一查询可能命中多个原号时，优先查询指定原号；否则取行数最多的原号组。
  const groups = new Map<string, RowSectionInfo[]>()
  for (const info of matched) {
    const key = info.originNo ?? `__section__${info.bank ?? ''}${info.section ?? ''}`
    const list = groups.get(key) ?? []
    list.push(info)
    groups.set(key, list)
  }
  let groupKey: string | null = null
  if (q.originNo && groups.has(q.originNo)) groupKey = q.originNo
  if (!groupKey) {
    let best: string | null = null
    let bestSize = -1
    for (const [key, list] of groups) {
      if (list.length > bestSize) {
        best = key
        bestSize = list.length
      }
    }
    groupKey = best
  }
  const groupInfos = groupKey ? (groups.get(groupKey) ?? []) : []
  groupInfos.sort((a, b) => a.versionRank - b.versionRank || a.rowId - b.rowId)

  const originNo = groupInfos[0]?.originNo ?? q.originNo
  const bank = groupInfos[0]?.bank ?? q.bank
  const section = groupInfos[0]?.section ?? q.section

  const correspondence =
    correspondenceFor(groupInfos[0] ?? ({} as RowSectionInfo), originNo) ??
    POINT_CORRESPONDENCES.find((m) => m.originNo === originNo && m.signed) ??
    null

  const versions: VersionView[] = groupInfos.map((info) => {
    const session = info.sessionId ? sessionView(info.sessionId, info) : null
    return {
      ...info,
      session: session ?? {
        id: '', title: '未载明原始测次', date: '', observer: '', instrument: '',
        fieldVerified: false, note: '',
      },
      correspondence: correspondenceFor(info, originNo),
      fieldVerified: session?.fieldVerified ?? cell(info.raw, '现场核验') === '已完成',
    }
  })

  const sessionIds = Array.from(new Set(versions.map((v) => v.sessionId).filter(Boolean)))
  const sessions = sessionIds.map((id) => OBSERVATION_SESSIONS[id] ?? versions.find((v) => v.sessionId === id)?.session ?? null).filter((s): s is ObservationSession => Boolean(s))

  // 标记同一性：有已签点位对照，且各版物理标记与对照一致（缺结构化标记时以对照为准）。
  const markerConsistent =
    !correspondence ||
    versions.every((v) => !v.markerId || v.markerId === correspondence.markerId)
  const sameMarker = Boolean(correspondence?.signed && versions.length >= 2 && markerConsistent)

  // 测次独立性：各版引用的测次互不相同；同测次重发（含改点号/重发文件）不独立。
  const distinctSessionCount = new Set(versions.map((v) => v.sessionId).filter(Boolean)).size
  const independentSessions = versions.length >= 2 && sessionIds.length >= 2 && distinctSessionCount === sessionIds.length

  const eligibilityReasons: string[] = []
  if (!correspondence?.signed) {
    eligibilityReasons.push('缺少已签点位对照，不能确认各版点位属于同一实体标记。')
  }
  if (!sameMarker) {
    eligibilityReasons.push('两版点位的物理标记不一致或对照未签署。')
  }
  if (!independentSessions) {
    const same = versions.find((v) => v.sessionId)?.sessionId ?? ''
    eligibilityReasons.push(
      same
        ? `两版引用同一原始测次（${same}）或缺少独立测次；改点号、重发文件不算独立复测，只能办理资料勘对。`
        : '版本未载明可比对的原始测次，不能认定独立复测。',
    )
  }
  const unverified = versions.filter((v) => v.sessionId && !v.fieldVerified)
  if (unverified.length > 0) {
    eligibilityReasons.push(`测次 ${unverified.map((v) => v.sessionId).join('、')} 的现场核验未完成。`)
  }
  const fieldResurveyEligible = eligibilityReasons.length === 0

  // 西岸/其他断面同名点计数：点位文字与本组相同、但不在本组内的交付行（走点位索引）。
  const groupPoints = new Set(versions.map((v) => v.point).filter(Boolean))
  const groupRowObjects = new Set(groupInfos.map((info) => info.raw))
  let excludedSameNameCount = 0
  for (const point of groupPoints) {
    for (const item of index.byPoint.get(point) ?? []) {
      if (!groupRowObjects.has(item.row)) excludedSameNameCount += 1
    }
  }

  return {
    keyword: q.raw,
    query: q,
    originNo,
    bank,
    section,
    versions,
    correspondence,
    sessions,
    sameMarker,
    independentSessions,
    fieldResurveyEligible,
    eligibilityReasons,
    excludedSameNameCount,
    matchedRowCount: candidates.length,
    totalLedger: rows.length,
    empty: versions.length === 0,
  }
}

// ---------------------------------------------------------------------------
// 签认台账（与交付原档同库的 qa_signoff 集合，独立于 qacheck 行状态）
// ---------------------------------------------------------------------------

export const SIGNOFF_KEY = 'qa_signoff'

export interface DeliveryRef {
  rowId: number
  registerNo: string
  originNo: string
  version: string
  point: string
  sessionId: string
}

export interface QaSignoff {
  signId: string
  qaCode: 'QA-R35' | 'QA-R35-C'
  kind: 'data-review' | 'field-closure'
  scope: ScopeKey[]
  originNo: string
  deliveryRefs: DeliveryRef[]
  sessions: string[]
  correspondenceId?: string
  markerId?: string
  signer: string
  signerRole: string
  note?: string
  at: string
  basedOnSignId?: string
  result: 'recorded' | 'closed'
}

export interface ActionOutcome<T> {
  ok: boolean
  message: string
  data?: T
}

export function nowText(date: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`
}

export function listSignoffs(qaCode?: string): QaSignoff[] {
  return listRows(SIGNOFF_KEY)
    .map((row) => {
      try {
        return JSON.parse(String(row.payload ?? '{}')) as QaSignoff
      } catch {
        return null
      }
    })
    .filter((s): s is QaSignoff => Boolean(s))
    .filter((s) => !qaCode || s.qaCode === qaCode)
    .sort((a, b) => a.at.localeCompare(b.at) || a.signId.localeCompare(b.signId))
}

function emitLedgerChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('qa-ledger-changed'))
  }
}

function appendSignoff(signoff: QaSignoff): void {
  const rows = listRows(SIGNOFF_KEY)
  const id = rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1
  const row: EntryRow = {
    id,
    status: '已确认',
    pending: false,
    abnormal: false,
    签认编号: signoff.signId,
    关联检查单: signoff.qaCode,
    环节: signoff.kind === 'data-review' ? '资料复核签认' : '现场销项签认',
    签认范围: signoff.scope.map(scopeLabel).join('、'),
    交付原号: signoff.originNo,
    交付记录: signoff.deliveryRefs.map((d) => `${d.registerNo}(${d.version}/${d.point}/${d.sessionId})`).join('；'),
    采用测次: signoff.sessions.join('、'),
    点位对照: signoff.correspondenceId ?? '',
    物理标记: signoff.markerId ?? '',
    签字人: signoff.signer,
    角色: signoff.signerRole,
    签认时间: signoff.at,
    备注: signoff.note ?? '',
    payload: JSON.stringify(signoff),
  }
  saveRows(SIGNOFF_KEY, [...rows, row])
  emitLedgerChanged()
}

export function findQaRow(qaCode: string): EntryRow | undefined {
  return listRows('qacheck').find((row) => String(row['登记编号'] ?? '') === qaCode)
}

function updateQaRow(qaCode: string, patch: Record<string, string | boolean>): EntryRow {
  const rows = listRows('qacheck')
  const index = rows.findIndex((row) => String(row['登记编号'] ?? '') === qaCode)
  if (index < 0) throw new Error(`质量检查台账中找不到 ${qaCode}`)
  const updated: EntryRow = { ...rows[index], ...patch }
  const next = [...rows]
  next[index] = updated
  saveRows('qacheck', next)
  return updated
}

export interface DataReviewInput {
  fieldResurvey: boolean
  signer: string
  note?: string
  at?: string
}

/**
 * QA-R35「确认记录」：实际比对并列两份交付与所用测次，登记本次签认的实际范围。
 * 不勾选独立现场复测时，范围只有资料勘对（对应安排一）。
 */
export function confirmDataReview(input: DataReviewInput): ActionOutcome<{ signoff: QaSignoff; group: SectionGroupView; qaRow: EntryRow }> {
  const spec: QaTicketSpec = QA_TICKETS['QA-R35']
  const qaRow = findQaRow('QA-R35')
  if (!qaRow) return { ok: false, message: '质量检查台账中找不到 QA-R35 检查单。' }

  const group = querySectionParallel(spec.query, listRows('datapack'))
  if (group.empty || group.versions.length < 2) {
    return { ok: false, message: '东岸 R35 并列资料不足两条版本，无法完成 QA-R35 复核。' }
  }
  const unconfirmed = group.versions.filter((v) => !v.confirmed)
  if (unconfirmed.length > 0) {
    return { ok: false, message: `存在未确认的交付版本：${unconfirmed.map((v) => `${v.version} ${v.point}`).join('、')}，请先完成交付确认。` }
  }

  const scope: ScopeKey[] = ['data-crosscheck']
  if (input.fieldResurvey) {
    if (!group.fieldResurveyEligible) {
      return { ok: false, message: `不能签认独立现场复测：${group.eligibilityReasons.join('；')}` }
    }
    scope.push('field-resurvey')
  }

  const at = input.at ?? nowText()
  const existing = listSignoffs('QA-R35').length
  const signoff: QaSignoff = {
    signId: `SGN-R35-${String(existing + 1).padStart(3, '0')}`,
    qaCode: 'QA-R35',
    kind: 'data-review',
    scope,
    originNo: group.originNo ?? R35_ORIGIN,
    deliveryRefs: group.versions.map((v) => ({
      rowId: v.rowId,
      registerNo: v.registerNo,
      originNo: v.originNo ?? group.originNo ?? R35_ORIGIN,
      version: v.version,
      point: v.point,
      sessionId: v.sessionId,
    })),
    sessions: Array.from(new Set(group.versions.map((v) => v.sessionId).filter(Boolean))),
    correspondenceId: group.correspondence?.id,
    markerId: group.correspondence?.markerId ?? group.versions[0]?.markerId,
    signer: input.signer.trim() || spec.signerDefault,
    signerRole: '复核员',
    note: input.note?.trim() || undefined,
    at,
    result: 'recorded',
  }
  appendSignoff(signoff)

  const scopeText = scope.map(scopeLabel).join('、')
  const conclusion = scope.includes('field-resurvey')
    ? `资料复核完成并一并签认独立现场复测：${group.correspondence?.conclusion ?? '东17 与东41 为同一实体标记'}；实际比对两份交付，采用测次 ${signoff.sessions.join('、')}；QA-R35-C 可据此办理销项。`
    : `资料复核已办成（签认范围：仅资料勘对）：${group.correspondence?.conclusion ?? '东17 与东41 为同一实体标记'}；已实际比对两份交付及测次 ${signoff.sessions.join('、')}；未签认独立现场复测，QA-R35-C 现场销项仍须等待真正独立复测。`

  const updatedQa = updateQaRow('QA-R35', {
    status: '已确认',
    pending: false,
    abnormal: false,
    检查结论: conclusion,
    签认范围: scopeText,
    最近签认编号: signoff.signId,
    签认时间: at,
  })

  return {
    ok: true,
    message: `QA-R35 确认记录已登记，本次签认范围：${scopeText}`,
    data: { signoff, group, qaRow: updatedQa },
  }
}

export interface ClosureInput {
  signer: string
  note?: string
  at?: string
}

/**
 * QA-R35-C「确认记录」（现场复测销项）：
 * 必须读到 QA-R35 含「独立现场复测签认」的最近一次签认，且并列资料仍满足
 * 独立测次规则；否则失败并保留待办，不改动 QA-R35-C 行。
 */
export function confirmFieldClosure(input: ClosureInput): ActionOutcome<{ signoff: QaSignoff; qaRow: EntryRow }> {
  const spec = QA_TICKETS['QA-R35-C']
  const qaRow = findQaRow('QA-R35-C')
  if (!qaRow) return { ok: false, message: '质量检查台账中找不到 QA-R35-C 现场复测销项单。' }

  const reviews = listSignoffs('QA-R35')
  const review = reviews[reviews.length - 1]
  if (!review) {
    return { ok: false, message: 'QA-R35 尚未完成资料复核签认：请复核员先从并列视图进入 QA-R35 确认记录，比对两份交付与所用测次。' }
  }
  if (!review.scope.includes('field-resurvey')) {
    return {
      ok: false,
      message: `现场复测销项确认失败，QA-R35-C 保留待办：QA-R35 最近签认 ${review.signId} 的实际范围仅为「${review.scope.map(scopeLabel).join('、')}」，未包含独立现场复测签认。改点号或重发同一测次不算独立复测；请在 QA-R35 重新确认并勾选独立现场复测（OBS-R35-2 已完成现场核验）后，再由接班人办理销项。`,
    }
  }

  const group = querySectionParallel(spec.query, listRows('datapack'))
  if (!group.fieldResurveyEligible) {
    return { ok: false, message: `现场复测销项确认失败：并列资料不再满足独立复测条件——${group.eligibilityReasons.join('；')}` }
  }

  const at = input.at ?? nowText()
  const existingClosures = listSignoffs('QA-R35-C').length
  const sessions = review.sessions.length ? review.sessions : Array.from(new Set(group.versions.map((v) => v.sessionId).filter(Boolean)))
  const signoff: QaSignoff = {
    signId: `SGN-R35C-${String(existingClosures + 1).padStart(3, '0')}`,
    qaCode: 'QA-R35-C',
    kind: 'field-closure',
    scope: ['field-resurvey'],
    originNo: review.originNo || group.originNo || R35_ORIGIN,
    deliveryRefs: review.deliveryRefs.length ? review.deliveryRefs : group.versions.map((v) => ({
      rowId: v.rowId, registerNo: v.registerNo, originNo: v.originNo ?? '', version: v.version, point: v.point, sessionId: v.sessionId,
    })),
    sessions,
    correspondenceId: review.correspondenceId ?? group.correspondence?.id,
    markerId: review.markerId ?? group.correspondence?.markerId,
    signer: input.signer.trim() || spec.signerDefault,
    signerRole: '接班人 · 现场销项',
    note: input.note?.trim() || undefined,
    at,
    basedOnSignId: review.signId,
    result: 'closed',
  }
  appendSignoff(signoff)

  const conclusion = `现场复测销项已办成：物理标记 ${signoff.markerId ?? R35_MARKER}（东17＝东41 同一实体标记）；依据 QA-R35 签认 ${review.signId}，查到采用的两份测次 ${sessions.join('、')}；QA-R35-C 已确认销项。`
  const updatedQa = updateQaRow('QA-R35-C', {
    status: '已确认',
    pending: false,
    abnormal: false,
    检查结论: conclusion,
    签认范围: scopeLabel('field-resurvey'),
    最近签认编号: signoff.signId,
    签认时间: at,
    销项状态: '已办成',
  })

  return {
    ok: true,
    message: `QA-R35-C 现场复测销项已办成，采用测次：${sessions.join('、')}`,
    data: { signoff, qaRow: updatedQa },
  }
}

export interface QaTicketState {
  spec: QaTicketSpec
  row?: EntryRow
  review?: QaSignoff
  closure?: QaSignoff
  closureBlockedReason?: string
  canClose: boolean
}

/** 质量检查台账面板使用：汇总两张 R35 检查单的行状态与最近签认实际范围。 */
export function getQaTicketState(code: 'QA-R35' | 'QA-R35-C'): QaTicketState {
  const spec = QA_TICKETS[code]
  const row = findQaRow(code)
  const reviews = listSignoffs('QA-R35')
  const closures = listSignoffs('QA-R35-C')
  const review = reviews[reviews.length - 1]
  const closure = closures[closures.length - 1]
  let closureBlockedReason: string | undefined
  let canClose = false
  if (code === 'QA-R35-C') {
    if (!review) {
      closureBlockedReason = 'QA-R35 尚未签认资料复核，现场销项缺少前置。'
    } else if (!review.scope.includes('field-resurvey')) {
      closureBlockedReason = `最近签认 ${review.signId} 仅含资料勘对，未签认独立现场复测；销项确认会失败并保留待办。`
    } else {
      canClose = true
    }
  } else {
    canClose = Boolean(review)
  }
  return { spec, row, review, closure, closureBlockedReason, canClose }
}

export function resetSignoffLedger(): void {
  saveRows(SIGNOFF_KEY, [])
  emitLedgerChanged()
}
