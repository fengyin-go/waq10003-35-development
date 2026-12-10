import { describe, it, expect, beforeEach } from 'vitest'
import {
  querySectionParallel,
  confirmDataReview,
  confirmFieldClosure,
  listSignoffs,
  getQaTicketState,
} from '@/domain/section-review'
import { listRows, resetRows, saveRows } from '@/data/local-store'
import { buildDatapackRows } from '@/data/section-scenario'
import type { EntryRow } from '@/data/types'

// R35 断面版本并列与签认范围业务规则
describe('东岸 R35 断面版本并列', () => {
  beforeEach(() => {
    resetRows('datapack')
    resetRows('qacheck')
    resetRows('qa_signoff')
  })

  it('small 台账 24 条、large 台账 4200 条，且前 24 条原件一致', () => {
    const small = buildDatapackRows('small')
    const large = buildDatapackRows('large')
    expect(small).toHaveLength(24)
    expect(large).toHaveLength(4200)
    expect(JSON.stringify(large.slice(0, 24))).toBe(JSON.stringify(small))
    // 同一对原件在两个规模里都是 id 1 / id 2
    expect(large[0]['登记编号']).toBe('DP-R35-V1')
    expect(large[1]['登记编号']).toBe('DP-R35-V2')
  })

  it('按东岸断面 R35 归集 DP-R35 两版：版次/点位/测次/对照齐全', () => {
    const group = querySectionParallel('东岸断面 R35', listRows('datapack'))
    expect(group.empty).toBe(false)
    expect(group.originNo).toBe('DP-R35')
    expect(group.bank).toBe('东岸')
    expect(group.section).toBe('R35')
    expect(group.versions).toHaveLength(2)
    expect(group.versions.map((v) => v.version)).toEqual(['V1', 'V2'])
    expect(group.versions.map((v) => v.point)).toEqual(['东17', '东41'])
    expect(group.versions.map((v) => v.sessionId)).toEqual(['OBS-R35-1', 'OBS-R35-2'])
    expect(group.versions.every((v) => v.confirmed)).toBe(true)
    expect(group.correspondence?.id).toBe('MAP-R35-01')
    expect(group.correspondence?.signed).toBe(true)
    expect(group.sameMarker).toBe(true)
    expect(group.independentSessions).toBe(true)
    expect(group.fieldResurveyEligible).toBe(true)
  })

  it('西岸别段同名点（东17/东41）被严格隔离，不计入东岸两版', () => {
    const group = querySectionParallel('东岸断面 R35', listRows('datapack'))
    // DP-WR31/32/33/34 四条同名干扰件
    expect(group.excludedSameNameCount).toBe(4)
    const cardsText = group.versions.map((v) => `${v.originNo}:${v.point}`)
    expect(cardsText).toEqual(['DP-R35:东17', 'DP-R35:东41'])
    expect(group.versions.some((v) => v.bank === '西岸')).toBe(false)

    // 反向：西岸 R32 自己的同名点仍能按西岸断面查到
    const west = querySectionParallel('西岸断面 R32', listRows('datapack'))
    expect(west.originNo).toBe('DP-WR32')
    expect(west.versions).toHaveLength(1)
    expect(west.versions[0].point).toBe('东41')
  })

  it('兼容只有交付内容文本、没有结构化字段的夹具', () => {
    const rows: EntryRow[] = [
      {
        id: 1, status: '已确认', pending: false, abnormal: false,
        交付内容: '东岸断面 R35｜交付原号 DP-R35｜版次 V1｜点位 东17｜原始测次 OBS-TEXT-1',
        接收单位: '资料室', 交付日期: '2026-11-02', 登记编号: 'X1', 负责人: '经办', 生效版本: 'V1', 附注: '',
      },
      {
        id: 2, status: '已确认', pending: false, abnormal: false,
        交付内容: '东岸断面 R35｜交付原号 DP-R35｜版次 V2｜点位 东41｜原始测次 OBS-TEXT-2',
        接收单位: '资料室', 交付日期: '2026-11-05', 登记编号: 'X2', 负责人: '经办', 生效版本: 'V2', 附注: '',
      },
      {
        id: 3, status: '已确认', pending: false, abnormal: false,
        交付内容: '西岸断面 R31｜交付原号 DP-WR31｜版次 V1｜点位 东17｜原始测次 OBS-WTEXT',
        接收单位: '资料室', 交付日期: '2026-10-20', 登记编号: 'X3', 负责人: '经办', 生效版本: 'V1', 附注: '',
      },
    ]
    const group = querySectionParallel('东岸断面 R35', rows)
    expect(group.versions.map((v) => v.sessionId)).toEqual(['OBS-TEXT-1', 'OBS-TEXT-2'])
    expect(group.excludedSameNameCount).toBe(1)
    expect(group.fieldResurveyEligible).toBe(false) // 无已签对照
  })

  it('安排一：仅资料勘对 → QA-R35 办成，QA-R35-C 销项失败并保留待办', () => {
    const review = confirmDataReview({ fieldResurvey: false, signer: '复核员 顾青', at: '2026-11-11 09:00' })
    expect(review.ok).toBe(true)
    expect(review.data?.signoff.scope).toEqual(['data-crosscheck'])
    expect(review.data?.signoff.sessions).toEqual(['OBS-R35-1', 'OBS-R35-2'])
    expect(review.data?.signoff.deliveryRefs.map((d) => d.registerNo)).toEqual(['DP-R35-V1', 'DP-R35-V2'])

    const qa35 = listRows('qacheck').find((r) => r['登记编号'] === 'QA-R35')!
    expect(qa35.status).toBe('已确认')
    expect(String(qa35['检查结论'])).toContain('资料复核已办成')
    expect(String(qa35['签认范围'])).toContain('资料勘对')

    const closure = confirmFieldClosure({ signer: '接班人 韩砺', at: '2026-11-11 10:00' })
    expect(closure.ok).toBe(false)
    expect(closure.message).toContain('QA-R35-C 保留待办')
    expect(closure.message).toContain('独立现场复测')

    const qa35c = listRows('qacheck').find((r) => r['登记编号'] === 'QA-R35-C')!
    expect(qa35c.status).toBe('待确认')
    expect(String(qa35c['检查结论'])).toBe('待核')
    expect(qa35c.pending).toBe(true)
    // 只有一笔资料签认，没有销项签认
    expect(listSignoffs('QA-R35')).toHaveLength(1)
    expect(listSignoffs('QA-R35-C')).toHaveLength(0)

    const state = getQaTicketState('QA-R35-C')
    expect(state.canClose).toBe(false)
    expect(state.closureBlockedReason).toContain('仅含资料勘对')
  })

  it('安排二：签认独立现场复测 → QA-R35-C 办成并查到两份测次', () => {
    const review = confirmDataReview({ fieldResurvey: true, signer: '复核员 顾青', at: '2026-11-11 09:00' })
    expect(review.ok).toBe(true)
    expect(review.data?.signoff.scope).toEqual(['data-crosscheck', 'field-resurvey'])

    const closure = confirmFieldClosure({ signer: '接班人 韩砺', at: '2026-11-11 10:00' })
    expect(closure.ok).toBe(true)
    expect(closure.data?.signoff.kind).toBe('field-closure')
    expect(closure.data?.signoff.sessions).toEqual(['OBS-R35-1', 'OBS-R35-2'])
    expect(closure.data?.signoff.basedOnSignId).toBe(review.data?.signoff.signId)

    const qa35c = listRows('qacheck').find((r) => r['登记编号'] === 'QA-R35-C')!
    expect(qa35c.status).toBe('已确认')
    expect(String(qa35c['检查结论'])).toContain('现场复测销项已办成')
    expect(String(qa35c['检查结论'])).toContain('OBS-R35-1')
    expect(String(qa35c['检查结论'])).toContain('OBS-R35-2')

    const detail = listSignoffs('QA-R35-C')[0]
    expect(detail.deliveryRefs).toHaveLength(2)
    expect(getQaTicketState('QA-R35-C').canClose).toBe(true)
  })

  it('两种安排都不改写 DP-R35 已交付原件', () => {
    const before = JSON.stringify(listRows('datapack').filter((r) => r['交付原号'] === 'DP-R35'))
    confirmDataReview({ fieldResurvey: true, signer: '复核员' })
    confirmFieldClosure({ signer: '接班人' })
    const after = JSON.stringify(listRows('datapack').filter((r) => r['交付原号'] === 'DP-R35'))
    expect(after).toBe(before)
    // 交付行仍为两条已确认
    const packs = listRows('datapack').filter((r) => r['交付原号'] === 'DP-R35')
    expect(packs).toHaveLength(2)
    expect(packs.every((r) => r.status === '已确认')).toBe(true)
  })

  it('同一测次重发（改点号/重发文件）不构成独立复测：只能资料勘对', () => {
    const rows = buildDatapackRows('small').map((row) =>
      Number(row.id) === 2 ? { ...row, 原始测次: 'OBS-R35-1', 交付内容: String(row['交付内容']).replace('OBS-R35-2', 'OBS-R35-1') } : row,
    )
    saveRows('datapack', rows)

    const group = querySectionParallel('东岸断面 R35', listRows('datapack'))
    expect(group.independentSessions).toBe(false)
    expect(group.fieldResurveyEligible).toBe(false)
    expect(group.eligibilityReasons.some((r) => r.includes('同一原始测次'))).toBe(true)

    // 强行勾选独立复测也被领域层拒绝
    const blocked = confirmDataReview({ fieldResurvey: true, signer: '复核员' })
    expect(blocked.ok).toBe(false)
    expect(blocked.message).toContain('独立现场复测')

    // 仅资料勘对仍可办成
    const review = confirmDataReview({ fieldResurvey: false, signer: '复核员' })
    expect(review.ok).toBe(true)
    const closure = confirmFieldClosure({ signer: '接班人' })
    expect(closure.ok).toBe(false)
  })

  it('4200 条大档查询仍只返回 R35 一对原件且计算很快', () => {
    const large = buildDatapackRows('large')
    saveRows('datapack', large)
    const started = performance.now()
    const group = querySectionParallel('东岸断面 R35', listRows('datapack'))
    const elapsed = performance.now() - started
    expect(group.versions).toHaveLength(2)
    expect(group.versions.map((v) => v.point)).toEqual(['东17', '东41'])
    expect(group.excludedSameNameCount).toBe(4)
    expect(elapsed).toBeLessThan(100)
  })

  it('大档下同一对原件仍可实际办完安排二复核', () => {
    saveRows('datapack', buildDatapackRows('large'))
    const review = confirmDataReview({ fieldResurvey: true, signer: '复核员' })
    expect(review.ok).toBe(true)
    const closure = confirmFieldClosure({ signer: '接班人' })
    expect(closure.ok).toBe(true)
    expect(closure.data?.signoff.sessions).toEqual(['OBS-R35-1', 'OBS-R35-2'])
  })
})
