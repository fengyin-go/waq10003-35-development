<template>
  <section class="qa-panel" data-testid="qa-r35-panel">
    <header class="qa-panel-head">
      <div>
        <h3>东岸 R35 复核与现场销项台账</h3>
        <p>
          同一交付原号 <code>DP-R35</code> 的两版交付（东17 / 东41）与已签点位对照
          <code>MAP-R35-01</code> 在此汇账；签认范围、采用测次与销项结果全部留痕，重开可查。
        </p>
      </div>
    </header>

    <div class="qa-ticket-grid">
      <article
        v-for="code in ticketCodes"
        :key="code"
        class="qa-ticket-card"
        :data-testid="`qa-ticket-${code}`"
        :data-status="stateMap[code]?.row?.status ?? 'missing'"
        :data-closed="code === 'QA-R35-C' ? String(Boolean(stateMap[code]?.closure)) : String(Boolean(stateMap[code]?.review))"
      >
        <header class="qa-ticket-head">
          <div>
            <span class="qa-code" data-testid="qa-ticket-code">{{ code }}</span>
            <span class="qa-ticket-kind">{{ code === 'QA-R35' ? '原资料复核' : '现场复测销项' }}</span>
          </div>
          <span class="qa-row-status" :data-status="stateMap[code]?.row?.status">
            {{ stateMap[code]?.row?.status ?? '台账缺失' }}
          </span>
        </header>

        <p class="qa-ticket-title">{{ stateMap[code]?.spec.title }}</p>
        <p class="qa-conclusion">
          检查结论：<strong :data-testid="`qa-conclusion-${code}`">{{ stateMap[code]?.row?.['检查结论'] ?? '—' }}</strong>
        </p>

        <div class="qa-scope-current" :data-testid="`qa-scope-current-${code}`">
          <template v-if="code === 'QA-R35' && stateMap[code]?.review">
            最近签认 {{ stateMap[code].review!.signId }}：
            <span v-for="scope in stateMap[code].review!.scope" :key="scope" class="qa-scope-tag" :data-scope="scope">
              {{ scopeLabel(scope) }}
            </span>
            <span class="qa-sessions-line">采用测次：
              <code v-for="s in stateMap[code].review!.sessions" :key="s">{{ s }} </code>
            </span>
          </template>
          <template v-else-if="code === 'QA-R35-C' && stateMap[code]?.closure">
            销项签认 {{ stateMap[code].closure!.signId }} 已办成；依据 {{ stateMap[code].closure!.basedOnSignId }}；
            采用测次：
            <code v-for="s in stateMap[code].closure!.sessions" :key="s">{{ s }} </code>
          </template>
          <template v-else-if="code === 'QA-R35-C'">
            <span class="qa-blocked" data-testid="qa-closure-todo">
              待办保留：{{ stateMap[code]?.closureBlockedReason ?? '尚未办理销项' }}
            </span>
          </template>
          <template v-else>
            <span class="qa-pending-hint">尚未点确认记录；从数据交付并列视图定位本单后办理。</span>
          </template>
        </div>

        <footer class="qa-ticket-actions">
          <button class="btn" type="button" :data-testid="`qa-detail-${code}`" @click="openDetail(code)">
            查看签认实际范围
          </button>
          <RouterLink class="btn ghost qa-back-link" :to="{ path: '/datapack', query: { section: '东岸断面 R35' } }">
            回到并列视图
          </RouterLink>
        </footer>
      </article>
    </div>

    <QaSignoffDetail v-if="detailCode" :qa-code="detailCode" @close="detailCode = null" />
  </section>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import QaSignoffDetail from './QaSignoffDetail.vue'
import { getQaTicketState, scopeLabel, type QaTicketState } from '@/domain/section-review'

const ticketCodes = ['QA-R35', 'QA-R35-C'] as const
const stateMap = ref<Record<string, QaTicketState>>({})
const detailCode = ref<'QA-R35' | 'QA-R35-C' | null>(null)

function refresh(): void {
  stateMap.value = {
    'QA-R35': getQaTicketState('QA-R35'),
    'QA-R35-C': getQaTicketState('QA-R35-C'),
  }
}

function openDetail(code: 'QA-R35' | 'QA-R35-C'): void {
  detailCode.value = code
}

function onLedgerChanged(): void {
  refresh()
}

onMounted(() => {
  refresh()
  window.addEventListener('qa-ledger-changed', onLedgerChanged)
})
onUnmounted(() => {
  window.removeEventListener('qa-ledger-changed', onLedgerChanged)
})

defineExpose({ refresh })
</script>

<style scoped>
.qa-panel {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 18px;
  margin: 8px 0 16px;
}
.qa-panel-head h3 { margin: 0 0 4px; font-size: 18px; color: #163e32; }
.qa-panel-head p { margin: 0; font-size: 12.5px; color: var(--muted); line-height: 1.7; }
.qa-panel-head code { font-family: 'IBM Plex Mono', monospace; background: #e6ede7; border-radius: 4px; padding: 0 5px; color: #175849; }
.qa-ticket-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 12px; }
@media (max-width: 900px) { .qa-ticket-grid { grid-template-columns: 1fr; } }
.qa-ticket-card { border: 1px solid #cdd9d1; border-radius: 10px; padding: 14px; background: #fbfdfb; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.qa-ticket-card[data-status='已确认'] { border-color: #9fc7ae; background: linear-gradient(180deg, #f6fbf7, #eef6f0); }
.qa-ticket-card[data-status='待确认'] { border-color: #e0c391; }
.qa-ticket-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.qa-code { font-family: 'IBM Plex Mono', monospace; font-weight: 800; font-size: 16px; color: #163e32; }
.qa-ticket-kind { font-size: 12px; color: var(--muted); margin-left: 8px; }
.qa-row-status { font-size: 12px; border-radius: 999px; padding: 2px 10px; border: 1px solid #cfd6dd; background: #eef0f2; color: #50665e; white-space: nowrap; }
.qa-row-status[data-status='已确认'] { background: #e3f3ea; border-color: #b7d4c2; color: #175849; font-weight: 700; }
.qa-row-status[data-status='待确认'] { background: #fff4e0; border-color: #e6c98f; color: #8a5a12; font-weight: 700; }
.qa-row-status[data-status='草稿'] { background: #eef0f2; }
.qa-ticket-title { margin: 0; font-size: 13.5px; font-weight: 700; color: #1f2937; line-height: 1.5; }
.qa-conclusion { margin: 0; font-size: 13px; line-height: 1.7; color: #33473e; }
.qa-scope-current { font-size: 12.5px; line-height: 1.7; background: #f4f8f5; border: 1px dashed #c4d4c9; border-radius: 8px; padding: 8px 10px; min-height: 42px; }
.qa-scope-tag { display: inline-block; background: #175849; color: #fff; border-radius: 999px; padding: 1px 9px; font-size: 11.5px; margin: 2px 4px 2px 0; }
.qa-scope-tag[data-scope='field-resurvey'] { background: #ab6e29; }
.qa-sessions-line code { font-family: 'IBM Plex Mono', monospace; color: #0f4c81; background: #e8f1fb; border-radius: 4px; padding: 0 5px; margin-right: 4px; }
.qa-blocked { color: #9b1c12; font-weight: 700; }
.qa-pending-hint { color: var(--muted); }
.qa-ticket-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: auto; }
.qa-back-link { text-decoration: none; display: inline-flex; align-items: center; }
</style>
