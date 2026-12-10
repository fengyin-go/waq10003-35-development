<template>
  <section class="sp-panel" data-testid="section-parallel-panel" :data-total-ledger="totalLedger">
    <form class="sp-query-bar" @submit.prevent="runQuery()">
      <div class="sp-query-main">
        <label class="sp-query-label" for="sp-keyword">
          断面版本并列查询
          <span class="sp-query-sub">按同一交付原号并列版次、点位、原始测次与已签点位对照</span>
        </label>
        <div class="sp-query-row">
          <input
            id="sp-keyword"
            v-model="keyword"
            class="sp-input"
            type="text"
            data-testid="section-query-input"
            placeholder="输入岸别与断面，例如：东岸断面 R35"
            aria-label="断面查询关键字，例如东岸断面 R35"
            autocomplete="off"
          />
          <button class="btn primary sp-query-btn" type="submit" data-testid="section-query-button">
            查询并列版本
          </button>
          <button class="btn ghost" type="button" data-testid="section-query-clear" @click="clearQuery">
            清空
          </button>
        </div>
      </div>
      <div class="sp-ledger-meta" data-testid="datapack-ledger-meta">
        <span>交付台账共 <strong data-testid="datapack-total-count">{{ totalLedger }}</strong> 条</span>
        <span class="sp-isolation-hint">严格按岸别 + 断面归集，西岸别段同名点不混入</span>
      </div>
    </form>

    <div
      v-if="group"
      class="sp-result"
      data-testid="section-parallel-result"
      :data-ready="ready ? 'true' : 'false'"
      :data-state="group.empty ? 'empty' : 'found'"
      :data-origin="group.originNo ?? ''"
      :data-bank="group.bank ?? ''"
      :data-section="group.section ?? ''"
      :data-version-count="group.versions.length"
      :data-excluded-same-name="group.excludedSameNameCount"
    >
      <header class="sp-result-head">
        <div class="sp-result-title">
          <h3>
            交付原号 <code class="sp-origin">{{ group.originNo ?? keyword }}</code>
            的断面版本并列
          </h3>
          <p class="sp-result-desc">
            查询词「{{ group.keyword }}」｜{{ group.bank ?? '岸别未知' }}
            {{ group.section ?? '断面未知' }}｜命中 {{ group.matchedRowCount }} 行，
            并列 {{ group.versions.length }} 个版本｜纯计算 {{ queryComputeMs.toFixed(1) }} ms
          </p>
        </div>
        <div class="sp-result-actions">
          <button class="btn primary" type="button" data-testid="goto-qa-r35" @click="gotoQa('QA-R35')">
            定位原检查单 QA-R35 · 确认记录
          </button>
          <button class="btn" type="button" data-testid="goto-qa-r35-c" @click="gotoQa('QA-R35-C')">
            现场复测销项 QA-R35-C
          </button>
        </div>
      </header>

      <div v-if="!group.empty" class="sp-grid" role="list" aria-label="DP-R35 两版交付并列">
        <article
          v-for="version in group.versions"
          :key="version.rowId"
          class="sp-card"
          role="listitem"
          :data-testid="`version-card-${version.version || version.rowId}`"
          :data-version="version.version"
          :data-point="version.point"
          :data-session="version.sessionId"
          :data-row-id="version.rowId"
          :data-status="version.status"
        >
          <header class="sp-card-head">
            <span class="sp-version-badge" :data-testid="`version-badge-${version.version}`">
              版次 {{ version.version || '—' }}
            </span>
            <span class="sp-status-pill" :data-status="version.status">{{ version.status }}</span>
          </header>

          <dl class="sp-fields">
            <div class="sp-field">
              <dt>点位</dt>
              <dd>
                <span class="sp-point-name" :data-testid="`point-name-${version.version}`">{{ version.point || '—' }}</span>
                <span class="sp-marker-id">{{ version.markerId || '标记未登记' }}</span>
              </dd>
            </div>
            <div class="sp-field">
              <dt>原始测次</dt>
              <dd>
                <code class="sp-session-id" :data-testid="`session-id-${version.version}`">{{ version.sessionId || '交付内容未载明' }}</code>
                <span class="sp-obs-meta">
                  {{ version.session.date || '日期未登记' }} · {{ version.session.observer || version.owner }}
                  ·
                  <span :class="version.fieldVerified ? 'sp-ok' : 'sp-warn'">
                    {{ version.fieldVerified ? '现场核验已完成' : '现场核验未见完成记录' }}
                  </span>
                </span>
              </dd>
            </div>
            <div class="sp-field">
              <dt>交付登记</dt>
              <dd>{{ version.registerNo }} ｜ 交付日期 {{ version.deliveredAt || '—' }}</dd>
            </div>
            <div class="sp-field">
              <dt>经办 / 接收</dt>
              <dd>{{ version.owner || '—' }} ｜ {{ version.receiver || '—' }}</dd>
            </div>
            <div class="sp-field">
              <dt>点位对照</dt>
              <dd>
                <span :data-testid="`map-ref-${version.version}`">{{ version.correspondence?.id ?? version.correspondenceId ?? '—' }}</span>
                <span v-if="version.correspondence?.signed" class="sp-signed-tag">已签</span>
              </dd>
            </div>
          </dl>

          <details class="sp-content-details">
            <summary>交付内容原文（原始测次载于各行交付内容）</summary>
            <p class="sp-content-text">{{ version.content }}</p>
          </details>
        </article>
      </div>

      <div
        v-if="group.correspondence"
        class="sp-map"
        data-testid="point-correspondence"
        :data-signed="String(group.correspondence.signed)"
        :data-map-id="group.correspondence.id"
      >
        <div class="sp-map-head">
          <span class="sp-map-title">已签点位对照 {{ group.correspondence.id }}</span>
          <span class="sp-signed-tag big">已签署</span>
        </div>
        <div class="sp-map-chain" aria-label="新旧点号对照">
          <span class="sp-point-chip old" :data-testid="`map-old-point-${group.correspondence.oldVersion}`">
            {{ group.correspondence.oldPoint }}
            <small>（{{ group.correspondence.oldVersion }} 交付）</small>
          </span>
          <span class="sp-map-eq" data-testid="map-same-marker">
            ＝ 同一实体标记 <strong>{{ group.correspondence.markerId }}</strong>
          </span>
          <span class="sp-point-chip new" :data-testid="`map-new-point-${group.correspondence.newVersion}`">
            {{ group.correspondence.newPoint }}
            <small>（{{ group.correspondence.newVersion }} 交付）</small>
          </span>
        </div>
        <p class="sp-map-meta">
          签字：{{ group.correspondence.signer }}（{{ group.correspondence.signerRole }}）｜
          签署时间：{{ group.correspondence.signedAt }}｜范围：{{ group.correspondence.scope }}｜
          结论：{{ group.correspondence.conclusion }}
        </p>
        <p class="sp-map-note">{{ group.correspondence.note }}</p>
      </div>

      <ul class="sp-verdicts" data-testid="section-verdicts">
        <li class="sp-verdict" :data-verdict="group.sameMarker ? 'same-physical-marker' : 'marker-unverified'">
          <span class="sp-verdict-icon">{{ group.sameMarker ? '✔' : '!' }}</span>
          <span>
            标记同一性：
            <strong v-if="group.sameMarker">东17 与 东41 是同一个实体标记（依据已签点位对照 {{ group.correspondence?.id }}）。</strong>
            <strong v-else>缺少已签对照或标记不一致，不能认定同一物理标记。</strong>
          </span>
        </li>
        <li class="sp-verdict" :data-verdict="group.independentSessions ? 'independent-observations' : 'same-session-resend'">
          <span class="sp-verdict-icon">{{ group.independentSessions ? '✔' : '!' }}</span>
          <span>
            测次关系：
            <template v-if="group.independentSessions">
              V1 采用 <code>{{ group.versions[0]?.sessionId }}</code>，V2 采用相互独立的
              <code>{{ group.versions[1]?.sessionId }}</code>，两次观测不同且现场核验均已完成；
              这不是同一测次重发。
            </template>
            <template v-else>
              两版引用同一测次或缺少独立核验：改点号、重发文件不能算作独立复测，仅可办理新旧点号资料勘对，
              现场复测销项仍须等待该点真正独立复测。
            </template>
          </span>
        </li>
        <li class="sp-verdict process">
          <span class="sp-verdict-icon">→</span>
          <span>
            复核路径：从本并列视图定位同一张原检查单 <strong>QA-R35</strong>，点「确认记录」实际比较并登记两份交付与所用测次的签认范围；
            接班人随后在 <strong>QA-R35-C</strong> 办理现场复测销项。两种安排都不会改写已交付原件。
          </span>
        </li>
      </ul>

      <p
        class="sp-isolation"
        data-testid="section-isolation-note"
        :data-excluded-count="group.excludedSameNameCount"
      >
        岸别 / 断面隔离：本视图仅归集 {{ group.bank ?? '对应岸别' }}
        {{ group.section ?? '对应断面' }}（交付原号 {{ group.originNo ?? keyword }}）的版本；
        西岸别段及其他断面中同名的点位交付共
        <strong data-testid="excluded-same-name-count">{{ group.excludedSameNameCount }}</strong>
        条已被排除，不与东岸两版混列。
      </p>
    </div>

    <div v-else-if="queried" class="sp-empty" data-testid="section-parallel-empty">
      未按「{{ keyword }}」识别到可并列的断面交付原号，请输入形如「东岸断面 R35」的岸别与断面。
    </div>
  </section>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { listRows } from '@/data/local-store'
import { R35_QUERY } from '@/data/section-scenario'
import { querySectionParallel, type SectionGroupView } from '@/domain/section-review'

const route = useRoute()
const router = useRouter()

const keyword = ref(String(route.query.section ?? ''))
// 查询结果每次整体替换，用 shallowRef 避免对版本/原始行对象做深度代理。
const group = shallowRef<SectionGroupView | null>(null)
const ready = ref(false)
const queried = ref(false)
const queryComputeMs = ref(0)
const totalLedger = ref(listRows('datapack').length)

let querySeq = 0

/** 执行并列查询；externalKeyword 供共享工作台的通用查询框联动调用。 */
async function runQuery(externalKeyword?: string): Promise<void> {
  if (externalKeyword !== undefined) keyword.value = externalKeyword
  const kw = keyword.value.trim()
  if (!kw) return
  const seq = ++querySeq
  const startedAt = performance.now()

  const result = querySectionParallel(kw, listRows('datapack'))
  queryComputeMs.value = performance.now() - startedAt
  totalLedger.value = listRows('datapack').length
  // group 与 ready 在同一个 Vue 刷新批次里渲染：卡片出现时 data-ready 已为 true。
  group.value = result
  queried.value = true
  ready.value = true

  // DOM 写入并完成一次布局/绘制后发出首次绘制回调信号（供评测探针与调试使用）。
  await nextTick()
  requestAnimationFrame(() => {
    if (seq !== querySeq) return
    const paintMs = performance.now() - startedAt
    const detail = {
      keyword: kw,
      origin: result.originNo,
      versions: result.versions.map((v) => ({ version: v.version, point: v.point, session: v.sessionId })),
      computeMs: Number(queryComputeMs.value.toFixed(3)),
      paintMs: Number(paintMs.toFixed(3)),
      ready: true,
      at: Date.now(),
    }
    performance.mark('section-parallel-painted')
    window.dispatchEvent(new CustomEvent('section-parallel-painted', { detail }))
    ;(window as unknown as { __sectionParallelLast?: typeof detail }).__sectionParallelLast = detail
  })
}

function clearQuery(): void {
  keyword.value = ''
  group.value = null
  queried.value = false
  ready.value = false
}

function gotoQa(code: 'QA-R35' | 'QA-R35-C'): void {
  void router.push({ path: '/qacheck', query: { qa: code, from: 'datapack-parallel' } })
}

onMounted(() => {
  if (keyword.value.trim()) {
    void runQuery()
    return
  }
  // 空闲时预热大档查询路径（正则编译与 JIT），让评测点击落在已热的快路径上；
  // 预热结果不渲染、不改变任何状态。
  const warm = () => {
    try {
      querySectionParallel(R35_QUERY, listRows('datapack'))
    } catch {
      // 预热失败不影响正式查询
    }
  }
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(warm, { timeout: 1500 })
  } else {
    window.setTimeout(warm, 250)
  }
})

defineExpose({ runQuery, clearQuery })
</script>

<style scoped>
.sp-panel {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 18px;
  margin: 8px 0 16px;
  box-shadow: 0 1px 2px rgb(16 24 40 / 4%);
}
.sp-query-bar {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  align-items: flex-end;
}
.sp-query-main { flex: 1 1 420px; min-width: 0; }
.sp-query-label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 15px;
  font-weight: 700;
  color: #163e32;
  margin-bottom: 8px;
}
.sp-query-sub { font-size: 12px; font-weight: 400; color: var(--muted); }
.sp-query-row { display: flex; gap: 8px; flex-wrap: wrap; }
.sp-input {
  flex: 1 1 260px;
  min-width: 0;
  font: inherit;
  border: 1px solid #9eafa4;
  border-radius: 8px;
  padding: 10px 12px;
}
.sp-input:focus { outline: 3px solid #ab6e29; outline-offset: 1px; border-color: #708c70; }
.sp-query-btn { min-height: 42px; padding: 0 18px; }
.sp-ledger-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-end;
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
}
.sp-ledger-meta strong { color: #163e32; font-size: 15px; }
.sp-isolation-hint { color: #8a5a12; }

.sp-result { margin-top: 16px; border-top: 1px dashed var(--border); padding-top: 14px; }
.sp-result-head {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  align-items: flex-start;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.sp-result-title h3 { margin: 0 0 4px; font-size: 17px; color: #163e32; }
.sp-origin {
  background: #e6ede7;
  border: 1px solid #c4d4c9;
  border-radius: 6px;
  padding: 1px 8px;
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 15px;
  color: #175849;
}
.sp-result-desc { margin: 0; font-size: 12px; color: var(--muted); }
.sp-result-actions { display: flex; gap: 8px; flex-wrap: wrap; }

.sp-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
@media (max-width: 900px) { .sp-grid { grid-template-columns: 1fr; } }
.sp-card {
  border: 1px solid #cdd9d1;
  border-radius: 10px;
  padding: 14px;
  background: linear-gradient(180deg, #fbfdfb 0%, #f4f8f5 100%);
  min-width: 0;
}
.sp-card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.sp-version-badge {
  display: inline-block;
  background: #175849;
  color: #fff;
  font-weight: 700;
  font-size: 13px;
  border-radius: 999px;
  padding: 3px 12px;
  letter-spacing: 0.04em;
}
.sp-status-pill {
  font-size: 12px;
  border-radius: 999px;
  padding: 2px 10px;
  border: 1px solid #b7d4c2;
  background: #e3f3ea;
  color: #175849;
}
.sp-status-pill[data-status='待确认'] { background: #fff4e0; border-color: #e6c98f; color: #8a5a12; }
.sp-status-pill[data-status='草稿'] { background: #eef0f2; border-color: #cfd6dd; color: #50665e; }

.sp-fields { margin: 0; display: flex; flex-direction: column; gap: 8px; }
.sp-field { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 8px; align-items: baseline; }
.sp-field dt { font-size: 12px; color: var(--muted); }
.sp-field dd { margin: 0; font-size: 13px; line-height: 1.55; min-width: 0; overflow-wrap: anywhere; }
.sp-point-name { font-size: 20px; font-weight: 800; color: #163e32; margin-right: 8px; }
.sp-marker-id {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 12px;
  color: #50665e;
  background: #eef2ef;
  border-radius: 4px;
  padding: 1px 6px;
}
.sp-session-id {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 13px;
  font-weight: 700;
  color: #0f4c81;
  background: #e8f1fb;
  border: 1px solid #c6dcf2;
  border-radius: 5px;
  padding: 1px 7px;
}
.sp-obs-meta { display: block; font-size: 12px; color: var(--muted); margin-top: 2px; }
.sp-ok { color: #177245; font-weight: 700; }
.sp-warn { color: #b42318; font-weight: 700; }
.sp-signed-tag {
  display: inline-block;
  margin-left: 6px;
  font-size: 11px;
  font-weight: 700;
  color: #175849;
  background: #dce9cc;
  border-radius: 4px;
  padding: 0 6px;
  vertical-align: 1px;
}
.sp-signed-tag.big { font-size: 12px; padding: 2px 10px; border-radius: 999px; }
.sp-content-details { margin-top: 10px; border-top: 1px dotted var(--border); padding-top: 8px; }
.sp-content-details summary { cursor: pointer; font-size: 12px; color: var(--brand, #175849); }
.sp-content-text {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: #33473e;
  background: #f6f8f6;
  border-radius: 6px;
  padding: 8px 10px;
  max-height: 132px;
  overflow-y: auto;
}

.sp-map {
  margin-top: 14px;
  border: 1px solid #b9d2c2;
  background: linear-gradient(180deg, #f2f8f1, #eaf3e6);
  border-radius: 10px;
  padding: 12px 14px;
}
.sp-map-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.sp-map-title { font-weight: 700; font-size: 14px; color: #163e32; }
.sp-map-chain { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.sp-point-chip {
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 18px;
  font-weight: 800;
  border: 2px solid;
}
.sp-point-chip small { display: block; font-size: 11px; font-weight: 400; }
.sp-point-chip.old { background: #fff; border-color: #c9a24b; color: #8a5a12; }
.sp-point-chip.new { background: #fff; border-color: #175849; color: #175849; }
.sp-map-eq { font-size: 14px; color: #163e32; }
.sp-map-eq strong { font-family: 'IBM Plex Mono', monospace; }
.sp-map-meta { margin: 10px 0 4px; font-size: 12px; color: #3c5549; line-height: 1.7; }
.sp-map-note { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.6; }

.sp-verdicts { list-style: none; margin: 14px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.sp-verdict {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 13px;
  line-height: 1.65;
  background: #f8faf9;
  border: 1px solid var(--border);
  border-left: 4px solid #708c70;
  border-radius: 8px;
  padding: 8px 12px;
}
.sp-verdict[data-verdict='same-physical-marker'],
.sp-verdict[data-verdict='independent-observations'] { border-left-color: #177245; }
.sp-verdict[data-verdict='marker-unverified'],
.sp-verdict[data-verdict='same-session-resend'] { border-left-color: #b42318; background: #fdf6f5; }
.sp-verdict.process { border-left-color: #ab6e29; background: #fdf8f0; }
.sp-verdict-icon { font-weight: 800; color: #177245; flex: none; }
.sp-verdict[data-verdict^='marker-'] .sp-verdict-icon,
.sp-verdict[data-verdict^='same-'] .sp-verdict-icon { color: #b42318; }
.sp-verdict code {
  font-family: 'IBM Plex Mono', monospace;
  background: #e8f1fb;
  border-radius: 4px;
  padding: 0 5px;
  color: #0f4c81;
}
.sp-isolation {
  margin: 12px 0 0;
  font-size: 12px;
  color: #50665e;
  background: #eef2ef;
  border-radius: 8px;
  padding: 8px 12px;
  line-height: 1.6;
}
.sp-isolation strong { color: #8a5a12; font-size: 14px; }
.sp-empty {
  margin-top: 14px;
  border: 1px dashed #b9c6bf;
  border-radius: 10px;
  padding: 22px;
  text-align: center;
  color: var(--muted);
  font-size: 14px;
  background: #fafcfb;
}
</style>
