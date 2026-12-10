import type { EntryRow } from './types'

/**
 * 断面版本并列（东岸 R35）业务场景的权威资料。
 *
 * 关键约定：
 * - 同一交付原号 DP-R35 下有两条已确认版本：V1 点位「东17」引用 OBS-R35-1；
 *   V2 点位「东41」引用相互独立的 OBS-R35-2。
 * - 已签点位对照 MAP-R35-01 认定东17 与东41 是同一实体标记 M-R35-01。
 * - 西岸其他断面（R31~R34）存在同名点位「东17/东41」，但岸别、断面、交付原号
 *   均不同，并列归集时必须按岸别 + 断面严格隔离。
 * - 台账规模：small = 24 条交付；large = 4200 条（前 24 条与 small 完全一致，
 *   仅在尾部追加无关历史）。两个规模使用同一对 DP-R35 原件办理复核。
 */

export type BankName = '东岸' | '西岸' | '北岸' | '南岸'

export interface ObservationSession {
  id: string
  title: string
  date: string
  observer: string
  instrument: string
  fieldVerified: boolean
  note: string
}

export interface PointCorrespondence {
  id: string
  originNo: string
  bank: BankName
  section: string
  markerId: string
  oldPoint: string
  newPoint: string
  oldVersion: string
  newVersion: string
  signed: boolean
  signer: string
  signerRole: string
  signedAt: string
  scope: string
  conclusion: string
  note: string
}

export interface QaTicketSpec {
  code: 'QA-R35' | 'QA-R35-C'
  query: string
  kind: 'data-review' | 'field-closure'
  title: string
  signerDefault: string
}

export const R35_QUERY = '东岸断面 R35'
export const R35_ORIGIN = 'DP-R35'
export const R35_MARKER = 'M-R35-01'
export const R35_MAP = 'MAP-R35-01'
export const R35_SESSIONS = ['OBS-R35-1', 'OBS-R35-2'] as const

export const QA_TICKETS: Record<'QA-R35' | 'QA-R35-C', QaTicketSpec> = {
  'QA-R35': {
    code: 'QA-R35',
    query: R35_QUERY,
    kind: 'data-review',
    title: '东岸断面 R35（DP-R35）两版交付资料复核',
    signerDefault: '复核员 顾青',
  },
  'QA-R35-C': {
    code: 'QA-R35-C',
    query: R35_QUERY,
    kind: 'field-closure',
    title: '东岸断面 R35 东17/东41 同标记现场复测销项',
    signerDefault: '接班人 韩砺',
  },
}

export const OBSERVATION_SESSIONS: Record<string, ObservationSession> = {
  'OBS-R35-1': {
    id: 'OBS-R35-1',
    title: '东岸 R35 · 东17 首次断面观测',
    date: '2026-10-18',
    observer: '观测员 陆峥',
    instrument: '全站仪 TS-06',
    fieldVerified: true,
    note: '闭合差合格，观测手簿与现场核验记录已签。',
  },
  'OBS-R35-2': {
    id: 'OBS-R35-2',
    title: '东岸 R35 · 东41（标记 M-R35-01）独立复测',
    date: '2026-10-26',
    observer: '观测员 陆峥',
    instrument: '全站仪 TS-12',
    fieldVerified: true,
    note: '独立设站、独立手簿重测，现场核验完成；非 OBS-R35-1 重发。',
  },
  'OBS-WR31-04': {
    id: 'OBS-WR31-04', title: '西岸 R31 · 同名点东17 观测', date: '2026-10-12',
    observer: '观测员 秦朗', instrument: '全站仪 TS-03', fieldVerified: true, note: '西岸别段观测，与东岸 R35 无关。',
  },
  'OBS-WR32-09': {
    id: 'OBS-WR32-09', title: '西岸 R32 · 同名点东41 观测', date: '2026-10-15',
    observer: '观测员 秦朗', instrument: '全站仪 TS-03', fieldVerified: true, note: '西岸别段观测，与东岸 R35 无关。',
  },
  'OBS-WR33-02': {
    id: 'OBS-WR33-02', title: '西岸 R33 · 同名点东17 观测', date: '2026-10-19',
    observer: '观测员 许禾', instrument: '全站仪 TS-09', fieldVerified: true, note: '西岸别段观测，与东岸 R35 无关。',
  },
  'OBS-WR34-06': {
    id: 'OBS-WR34-06', title: '西岸 R34 · 同名点东41 观测', date: '2026-10-22',
    observer: '观测员 许禾', instrument: '全站仪 TS-09', fieldVerified: true, note: '西岸别段观测，与东岸 R35 无关。',
  },
}

export const POINT_CORRESPONDENCES: PointCorrespondence[] = [
  {
    id: R35_MAP,
    originNo: R35_ORIGIN,
    bank: '东岸',
    section: 'R35',
    markerId: R35_MARKER,
    oldPoint: '东17',
    newPoint: '东41',
    oldVersion: 'V1',
    newVersion: 'V2',
    signed: true,
    signer: '档案员 沈知衡',
    signerRole: '档案员 · 新旧点号互查',
    signedAt: '2026-11-08 10:30',
    scope: '新旧点号资料勘对',
    conclusion: '东17 与 东41 为同一实体标记 M-R35-01',
    note: '依据两版点之记、断面草图与现场标志照片互查后签认；点号变更不改变物理标记。',
  },
  {
    id: 'MAP-WR32-01',
    originNo: 'DP-WR32',
    bank: '西岸',
    section: 'R32',
    markerId: 'M-WR32-07',
    oldPoint: '东41',
    newPoint: '西32-07',
    oldVersion: 'V1',
    newVersion: 'V2',
    signed: true,
    signer: '档案员 沈知衡',
    signerRole: '档案员 · 新旧点号互查',
    signedAt: '2026-11-06 15:10',
    scope: '新旧点号资料勘对',
    conclusion: '西岸 R32 旧称东41 与西32-07 为同一标记 M-WR32-07',
    note: '西岸别段的同名历史点，禁止与东岸 R35 的东41 混淆。',
  },
]

type DpInit = Record<string, string | number | boolean> & { id: number }

function dpRow(init: DpInit): EntryRow {
  return { status: '已确认', pending: false, abnormal: false, ...init } as EntryRow
}

/** DP-R35 两条东岸版本原件 + 西岸别段同名干扰件（台账前 6 条，两个规模保持不变）。 */
function canonicalDatapackRows(): EntryRow[] {
  return [
    dpRow({
      id: 1,
      status: '已确认',
      交付内容:
        '东岸断面 R35｜交付原号 DP-R35｜版次 V1｜点位 东17（物理标记 M-R35-01）｜原始测次 OBS-R35-1（2026-10-18 全站仪观测，现场核验完成）｜本包含观测手簿、断面点之记、标志照片与坐标成果。',
      接收单位: '东岸测绘分院资料室',
      交付日期: '2026-11-02',
      登记编号: 'DP-R35-V1',
      负责人: '经办 林砚',
      生效版本: 'V1',
      附注: '东岸 R35 首版交付；点号沿用旧编号东17。',
      交付原号: R35_ORIGIN,
      岸别: '东岸',
      断面号: 'R35',
      断面名称: R35_QUERY,
      版次: 'V1',
      点位: '东17',
      物理标记: R35_MARKER,
      原始测次: 'OBS-R35-1',
      点位对照: R35_MAP,
      测次独立性: '独立测次 A',
      现场核验: '已完成',
    }),
    dpRow({
      id: 2,
      status: '已确认',
      交付内容:
        '东岸断面 R35｜交付原号 DP-R35｜版次 V2（点号更正版）｜点位 东41（物理标记 M-R35-01，与 V1 东17 为同一实体标记，见已签点位对照 MAP-R35-01）｜原始测次 OBS-R35-2（2026-10-26 独立复测，现场核验完成）｜本包含独立观测手簿、复测成果、新旧点号对照表与重发说明。',
      接收单位: '东岸测绘分院资料室',
      交付日期: '2026-11-05',
      登记编号: 'DP-R35-V2',
      负责人: '经办 林砚',
      生效版本: 'V2',
      附注: '东岸 R35 点号更正后重发；东17 更名为东41，所用为独立测次 OBS-R35-2。',
      交付原号: R35_ORIGIN,
      岸别: '东岸',
      断面号: 'R35',
      断面名称: R35_QUERY,
      版次: 'V2',
      点位: '东41',
      物理标记: R35_MARKER,
      原始测次: 'OBS-R35-2',
      点位对照: R35_MAP,
      测次独立性: '独立测次 B（不同于 OBS-R35-1）',
      现场核验: '已完成',
    }),
    // —— 西岸别段同名点：岸别/断面/原号均不同，是并列视图必须排除的干扰件 ——
    dpRow({
      id: 3,
      交付内容: '西岸断面 R31｜交付原号 DP-WR31｜版次 V1｜点位 东17（西岸 R31 历史同名点，标记 M-WR31-03）｜原始测次 OBS-WR31-04｜西岸 R31 交付包。',
      接收单位: '西岸测绘分院资料室', 交付日期: '2026-10-20', 登记编号: 'DP-WR31-01',
      负责人: '经办 祁川', 生效版本: 'V1', 附注: '西岸别段同名点，勿与东岸 R35 东17 混列。',
      交付原号: 'DP-WR31', 岸别: '西岸', 断面号: 'R31', 断面名称: '西岸断面 R31',
      版次: 'V1', 点位: '东17', 物理标记: 'M-WR31-03', 原始测次: 'OBS-WR31-04', 现场核验: '已完成',
    }),
    dpRow({
      id: 4,
      交付内容: '西岸断面 R32｜交付原号 DP-WR32｜版次 V1｜点位 东41（西岸 R32 历史同名点，标记 M-WR32-07，已签对照 MAP-WR32-01）｜原始测次 OBS-WR32-09｜西岸 R32 交付包。',
      接收单位: '西岸测绘分院资料室', 交付日期: '2026-10-23', 登记编号: 'DP-WR32-01',
      负责人: '经办 祁川', 生效版本: 'V1', 附注: '西岸别段同名点，勿与东岸 R35 东41 混列。',
      交付原号: 'DP-WR32', 岸别: '西岸', 断面号: 'R32', 断面名称: '西岸断面 R32',
      版次: 'V1', 点位: '东41', 物理标记: 'M-WR32-07', 原始测次: 'OBS-WR32-09', 点位对照: 'MAP-WR32-01', 现场核验: '已完成',
    }),
    dpRow({
      id: 5,
      交付内容: '西岸断面 R33｜交付原号 DP-WR33｜版次 V1｜点位 东17（西岸 R33 历史同名点，标记 M-WR33-05）｜原始测次 OBS-WR33-02｜西岸 R33 交付包。',
      接收单位: '西岸测绘分院资料室', 交付日期: '2026-10-25', 登记编号: 'DP-WR33-01',
      负责人: '经办 白桦', 生效版本: 'V1', 附注: '西岸别段同名点，勿与东岸 R35 东17 混列。',
      交付原号: 'DP-WR33', 岸别: '西岸', 断面号: 'R33', 断面名称: '西岸断面 R33',
      版次: 'V1', 点位: '东17', 物理标记: 'M-WR33-05', 原始测次: 'OBS-WR33-02', 现场核验: '已完成',
    }),
    dpRow({
      id: 6,
      交付内容: '西岸断面 R34｜交付原号 DP-WR34｜版次 V1｜点位 东41（西岸 R34 历史同名点，标记 M-WR34-02）｜原始测次 OBS-WR34-06｜西岸 R34 交付包。',
      接收单位: '西岸测绘分院资料室', 交付日期: '2026-10-28', 登记编号: 'DP-WR34-01',
      负责人: '经办 白桦', 生效版本: 'V1', 附注: '西岸别段同名点，勿与东岸 R35 东41 混列。',
      交付原号: 'DP-WR34', 岸别: '西岸', 断面号: 'R34', 断面名称: '西岸断面 R34',
      版次: 'V1', 点位: '东41', 物理标记: 'M-WR34-02', 原始测次: 'OBS-WR34-06', 现场核验: '已完成',
    }),
  ]
}

const HISTORY_OWNERS = ['经办 林砚', '经办 祁川', '经办 白桦', '经办 方舟', '经办 季禾']
const HISTORY_RECEIVERS = ['队资料室', '北岸项目部资料组', '南岸指挥部资料组', '东岸测绘分院资料室', '西岸测绘分院资料室']
const HISTORY_STATUSES: EntryRow['status'][] = ['已确认', '已确认', '已确认', '待确认', '草稿']

/** 与 R35 无关的历史交付行；紧凑字段，保证 4200 条仍在 localStorage 配额内。 */
function historyRow(id: number, seq: number, compact: boolean): EntryRow {
  const bank = (['北岸', '南岸', '西岸', '东岸'] as BankName[])[seq % 4]
  const code = `H${String(seq % 30 + 1).padStart(2, '0')}`
  const month = String(8 + (seq % 3)).padStart(2, '0')
  const day = String((seq % 27) + 1).padStart(2, '0')
  const status = HISTORY_STATUSES[seq % HISTORY_STATUSES.length]
  if (compact) {
    const n = String(seq).padStart(4, '0')
    return {
      id,
      status,
      pending: status !== '已确认',
      abnormal: false,
      交付内容: `无关历史交付 ${n}（${bank}历史断面 ${code}）：成果与手簿归档，原始测次 OBS-H-${n}。`,
      接收单位: '队资料室',
      交付日期: `2026-${month}-${day}`,
      登记编号: `DP-HIST-${n}`,
      负责人: HISTORY_OWNERS[seq % HISTORY_OWNERS.length],
      生效版本: `V${(seq % 3) + 1}`,
      附注: '无关历史台账',
    }
  }
  return {
    id,
    status,
    pending: status !== '已确认',
    abnormal: false,
    交付内容: `${bank}历史断面 ${code} 交付包 ${seq}：含控制成果、断面测量记录、观测手簿与归档说明；原始测次 OBS-H-${String(seq).padStart(4, '0')}。`,
    接收单位: HISTORY_RECEIVERS[seq % HISTORY_RECEIVERS.length],
    交付日期: `2026-${month}-${day}`,
    登记编号: `DP-H-${String(seq).padStart(4, '0')}`,
    负责人: HISTORY_OWNERS[seq % HISTORY_OWNERS.length],
    生效版本: `V${(seq % 3) + 1}`,
    附注: `历史归档第 ${seq} 件，与东岸 R35 版本并列复核无关。`,
    交付原号: `DP-H-${String(seq).padStart(4, '0')}`,
    岸别: bank,
    断面号: code,
    断面名称: `${bank}历史断面 ${code}`,
  }
}

/**
 * 构造数据交付台账。
 * small：24 条（6 条 R35/西岸对照原件 + 18 条常规历史）。
 * large：4200 条（前 24 条与 small 逐字一致，尾部追加 4176 条无关历史）。
 */
export function buildDatapackRows(scale: 'small' | 'large' = 'small'): EntryRow[] {
  const canonical = canonicalDatapackRows()
  const baseHistory: EntryRow[] = []
  for (let i = 1; i <= 18; i += 1) {
    baseHistory.push(historyRow(6 + i, i, false))
  }
  const base24 = [...canonical, ...baseHistory]
  if (scale === 'small') return base24
  const extra: EntryRow[] = []
  for (let i = 19; i <= 4194; i += 1) {
    extra.push(historyRow(6 + i, i, true))
  }
  return [...base24, ...extra]
}

/** 质量检查台账中的 R35 两张检查单 + 常规历史检查记录。 */
export function buildQaRows(): EntryRow[] {
  return [
    {
      id: 1,
      status: '待确认',
      pending: true,
      abnormal: false,
      检查项: QA_TICKETS['QA-R35'].title,
      检查结论: '待核',
      检查日期: '2026-11-09',
      登记编号: 'QA-R35',
      负责人: QA_TICKETS['QA-R35'].signerDefault,
      生效版本: 'DP-R35 V1/V2',
      附注: '关联交付原号 DP-R35；关联已签点位对照 MAP-R35-01；须实际比对两份交付及所用测次后登记签认范围。',
      业务环节: 'data-review',
      关联交付原号: R35_ORIGIN,
      断面查询词: R35_QUERY,
      物理标记: R35_MARKER,
    },
    {
      id: 2,
      status: '待确认',
      pending: true,
      abnormal: false,
      检查项: QA_TICKETS['QA-R35-C'].title,
      检查结论: '待核',
      检查日期: '2026-11-10',
      登记编号: 'QA-R35-C',
      负责人: QA_TICKETS['QA-R35-C'].signerDefault,
      生效版本: '—',
      附注: '现场复测销项单；销项对象为物理标记 M-R35-01（东17=东41）。仅当 QA-R35 签认范围包含独立现场复测时方可办成。',
      业务环节: 'field-closure',
      关联检查单: 'QA-R35',
      关联交付原号: R35_ORIGIN,
      断面查询词: R35_QUERY,
      物理标记: R35_MARKER,
    },
    { id: 3, status: '已确认', pending: false, abnormal: false, 检查项: '常规断面检查 R20', 检查结论: '合格', 检查日期: '2026-10-08', 登记编号: 'QACH-0001', 负责人: '质检 闻笛', 生效版本: 'V1', 附注: '常规检查记录。' },
    { id: 4, status: '待确认', pending: true, abnormal: false, 检查项: '水准路线检查 LEVE-0002', 检查结论: '待核', 检查日期: '2026-10-12', 登记编号: 'QACH-0002', 负责人: '质检 闻笛', 生效版本: 'V1', 附注: '等待负责人确认。' },
    { id: 5, status: '已确认', pending: false, abnormal: false, 检查项: '导线测站检查 TRAV-0003', 检查结论: '合格', 检查日期: '2026-10-15', 登记编号: 'QACH-0003', 负责人: '质检 白麓', 生效版本: 'V2', 附注: '常规检查记录。' },
    { id: 6, status: '草稿', pending: true, abnormal: false, 检查项: 'GNSS 基线检查 GNSS-0001', 检查结论: '草稿', 检查日期: '2026-10-18', 登记编号: 'QACH-0004', 负责人: '质检 白麓', 生效版本: 'V1', 附注: '草稿。' },
    { id: 7, status: '已确认', pending: false, abnormal: true, 检查项: '仪器校准复核 CALI-0002', 检查结论: '需复测', 检查日期: '2026-10-22', 登记编号: 'QACH-0005', 负责人: '质检 闻笛', 生效版本: 'V1', 附注: '异常待跟踪。' },
    { id: 8, status: '待确认', pending: true, abnormal: false, 检查项: '控制点普查 CPOI-0003', 检查结论: '待核', 检查日期: '2026-10-28', 登记编号: 'QACH-0006', 负责人: '质检 沈砚', 生效版本: 'V1', 附注: '常规检查记录。' },
  ]
}
