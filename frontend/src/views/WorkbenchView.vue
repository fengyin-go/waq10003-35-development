<template>
  <section class="page" :data-module="meta.key">
    <header class="page-head">
      <div>
        <h2>{{ meta.name }}</h2>
        <p class="page-desc">{{ meta.desc }}</p>
      </div>
      <div class="page-actions">
        <button class="btn primary" data-testid="open-create" type="button" @click="openCreate">
          登记{{ meta.entity }}
        </button>
        <button class="btn" data-testid="export" type="button" @click="exportRows">
          导出{{ meta.name }}清单
        </button>
      </div>
    </header>

    <!-- 数据交付：断面版本并列视图（同一交付原号并排版次/点位/原始测次/点位对照） -->
    <SectionParallelView v-if="meta.key === 'datapack'" ref="sectionPanelRef" />

    <!-- 质量检查：东岸 R35 复核与现场销项台账 -->
    <QaReviewPanel v-if="meta.key === 'qacheck'" ref="qaPanelRef" />

    <p v-if="highlightCode" class="qa-locate-hint" data-testid="qa-locate-hint">
      已从数据交付并列视图定位到原检查单
      <strong data-testid="qa-locate-code">{{ highlightCode }}</strong>
      ：请在下方台账对应行点击「确认记录」，实际比对两份交付与所用测次并登记签认范围。
      <button class="link" type="button" data-testid="qa-locate-dismiss" @click="highlightCode = ''">知道了</button>
    </p>

    <div class="stat-row">
      <article v-for="item in stats" :key="item.label" class="stat-card">
        <span class="stat-label">{{ item.label }}</span>
        <strong class="stat-value">{{ item.value }}</strong>
      </article>
    </div>

    <p class="status-legend">
      <span v-for="item in statusSummary" :key="item.status" class="legend-item">
        {{ item.status }}：{{ item.count }}
      </span>
    </p>

    <form class="filter-bar" @submit.prevent="reload">
      <label v-for="field in filterFields" :key="field" class="filter-item">
        <span>{{ field }}</span>
        <input v-model="filters[field]" :data-testid="`filter-${field}`" :placeholder="`按${field}检索`" />
      </label>
      <button class="btn" data-testid="query" type="submit">查询</button>
      <button class="btn ghost" data-testid="reset" type="button" @click="resetFilters">重置条件</button>
    </form>

    <div class="table-scroll"><table class="data-table">
      <thead>
        <tr>
          <th v-for="column in meta.fields" :key="column">{{ column }}</th>
          <th>当前状态</th>
          <th>可执行动作</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in pagedRows"
          :key="String(row.id)"
          :data-testid="`row-${row.id}`"
          :data-status="String(row.status)"
          :data-code="String(row['登记编号'] ?? '')"
          :data-qa-code="isR35Ticket(row) ? String(row['登记编号']) : undefined"
          :class="{ 'qa-row-highlight': highlightCode === String(row['登记编号']) }"
        >
          <td v-for="column in meta.fields" :key="column">{{ row[column] ?? '—' }}</td>
          <td>{{ row.status }}</td>
          <td class="row-actions">
            <button
              v-for="action in meta.actions"
              :key="action"
              class="link"
              type="button"
              :data-testid="`action-${row.id}-${action}`"
              @click="runAction(action, row)"
            >
              {{ action }}
            </button>
            <button
              v-if="isR35Ticket(row)"
              class="link qa-scope-link"
              type="button"
              :data-testid="`qa-row-detail-${String(row['登记编号'])}`"
              @click="openDetail(row)"
            >
              签认范围
            </button>
          </td>
        </tr>
        <tr v-if="!pagedRows.length">
          <td :colspan="meta.fields.length + 2" class="empty-state">
            暂无{{ meta.name }}数据，可先登记{{ meta.entity }}
          </td>
        </tr>
      </tbody>
    </table></div>

    <div v-if="totalPages > 1" class="pager" data-testid="pager">
      <button class="btn" type="button" data-testid="pager-prev" :disabled="page <= 1" @click="goPage(page - 1)">
        上一页
      </button>
      <span class="pager-info" data-testid="pager-info">第 {{ page }} / {{ totalPages }} 页，共 {{ total }} 条</span>
      <button class="btn" type="button" data-testid="pager-next" :disabled="page >= totalPages" @click="goPage(page + 1)">
        下一页
      </button>
      <label class="pager-size">
        每页
        <select v-model.number="pageSize" data-testid="pager-size" @change="page = 1">
          <option :value="50">50</option>
          <option :value="100">100</option>
          <option :value="200">200</option>
        </select>
        条
      </label>
    </div>

    <div v-if="showCreate" class="modal-backdrop" data-testid="create-modal">
      <form class="modal" @submit.prevent="submitCreate">
        <h3>登记{{ meta.entity }}</h3>
        <label v-for="field in meta.fields" :key="field" class="create-field">
          <span>{{ field }}</span>
          <input v-model="createValues[field]" :data-testid="`create-${field}`" :required="meta.fields.slice(0, 3).includes(field)" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="showCreate = false">取消</button>
          <button class="btn primary" data-testid="submit-create" type="submit" :disabled="creating">
            {{ creating ? '提交中…' : '确认登记' }}
          </button>
        </div>
      </form>
    </div>

    <QaConfirmDialog
      v-if="confirmQaCode"
      :qa-code="confirmQaCode"
      @close="confirmQaCode = null"
      @completed="onQaActionCompleted"
    />
    <QaSignoffDetail
      v-if="detailQaCode"
      :qa-code="detailQaCode"
      @close="detailQaCode = null"
    />

    <footer class="page-foot">
      <span>共 {{ total }} 条{{ meta.name }}记录</span>
      <span v-if="errorMessage" class="error-text">{{ errorMessage }}</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'

import {
  createEntry,
  downloadEntries,
  listEntries,
  moduleMeta,
  runAction as applyAction,
} from '@/api/local-service'
import type { EntryRow } from '@/data/types'
import SectionParallelView from '@/components/SectionParallelView.vue'
import QaReviewPanel from '@/components/QaReviewPanel.vue'
import QaConfirmDialog from '@/components/QaConfirmDialog.vue'
import QaSignoffDetail from '@/components/QaSignoffDetail.vue'
import { looksLikeSectionQuery } from '@/domain/section-review'

const props = defineProps<{ moduleKey: string }>()
const route = useRoute()
const meta = moduleMeta(props.moduleKey)
// 台账行整体替换、不在视图内逐行改属性，用 shallowRef 避免 4200 行被深度代理。
const rows = shallowRef<EntryRow[]>([])
const total = ref(0)
const errorMessage = ref('')
const filters = ref<Record<string, string>>({})
const filterFields = meta.fields.slice(0, 3)
const showCreate = ref(false)
const creating = ref(false)
const createValues = ref<Record<string, string>>({})

// 大台账分页：DOM 只渲染当前页，4200 条时查询点击不被整表渲染拖慢。
const page = ref(1)
const pageSize = ref(50)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))
const pagedRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

// R35 断面并列视图与质量检查签认弹窗
const sectionPanelRef = ref<InstanceType<typeof SectionParallelView> | null>(null)
const qaPanelRef = ref<InstanceType<typeof QaReviewPanel> | null>(null)
const confirmQaCode = ref<'QA-R35' | 'QA-R35-C' | null>(null)
const detailQaCode = ref<'QA-R35' | 'QA-R35-C' | null>(null)
const highlightCode = ref<string>('')

const R35_QA_CODES = new Set(['QA-R35', 'QA-R35-C'])

function isR35Ticket(row: EntryRow): boolean {
  return R35_QA_CODES.has(String(row['登记编号'] ?? ''))
}

const stats = computed(() => [
  { label: meta.metrics[0], value: total.value },
  { label: meta.metrics[1], value: rows.value.filter((row) => row.status === meta.statuses[1]).length },
  {
    label: meta.metrics[2],
    value: rows.value.filter((row) => row.status === (meta.statuses.includes('已确认') ? '已确认' : meta.statuses[meta.statuses.length - 1])).length,
  },
])
const statusSummary = computed(() =>
  meta.statuses.map((status) => ({
    status,
    count: rows.value.filter((row) => String(row.status) === status).length,
  })),
)

function goPage(target: number): void {
  page.value = Math.min(totalPages.value, Math.max(1, target))
}

function resetFilters() {
  filters.value = {}
  if (meta.key === 'datapack') sectionPanelRef.value?.clearQuery()
  void reload()
}

async function exportRows() {
  errorMessage.value = ''
  try {
    await downloadEntries(meta.key, filters.value)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '导出失败'
  }
}

function openCreate() {
  createValues.value = Object.fromEntries(meta.fields.map((field) => [field, '']))
  errorMessage.value = ''
  showCreate.value = true
}

async function submitCreate() {
  creating.value = true
  errorMessage.value = ''
  try {
    const result = await createEntry(meta.key, createValues.value)
    if (!result.ok) throw new Error(result.message)
    showCreate.value = false
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登记失败'
  } finally {
    creating.value = false
  }
}

async function runAction(action: string, row: EntryRow) {
  errorMessage.value = ''
  // R35 两张检查单的「确认记录」必须走带签认范围的专用对话框，
  // 不能再用只翻状态的通用动作（否则会出现“已确认但结论仍待核”）。
  if (meta.key === 'qacheck' && action === '确认记录' && isR35Ticket(row)) {
    confirmQaCode.value = String(row['登记编号']) as 'QA-R35' | 'QA-R35-C'
    return
  }
  try {
    const result = await applyAction(meta.key, Number(row.id), action)
    if (!result.ok) throw new Error(result.message)
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '操作失败'
  }
}

function onQaActionCompleted() {
  void reload()
  qaPanelRef.value?.refresh()
}

function openDetail(row: EntryRow) {
  const code = String(row['登记编号'] ?? '')
  if (code === 'QA-R35' || code === 'QA-R35-C') detailQaCode.value = code
}

function focusQaFromRoute() {
  const code = route.query.qa
  if (code === 'QA-R35' || code === 'QA-R35-C') {
    highlightCode.value = code
    void nextTick(() => {
      document
        .querySelector(`tr[data-qa-code="${code}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }
}

let requestNumber = 0
async function reload() {
  const current = ++requestNumber
  errorMessage.value = ''
  page.value = 1
  try {
    const payload = await listEntries(meta.key, filters.value)
    if (current !== requestNumber) return
    rows.value = payload.items
    total.value = payload.total
    // 通用筛选框输入“东岸断面 R35”点查询时，联动打开断面版本并列视图。
    if (meta.key === 'datapack') {
      const keyword = Object.values(filters.value).map((value) => value.trim()).find(Boolean) ?? ''
      if (keyword && looksLikeSectionQuery(keyword)) {
        await nextTick()
        await sectionPanelRef.value?.runQuery(keyword)
      }
    }
  } catch (error) {
    if (current === requestNumber) errorMessage.value = error instanceof Error ? error.message : '业务列表读取失败'
  }
}

onMounted(() => {
  void reload()
  focusQaFromRoute()
})

watch(
  () => route.query.qa,
  () => focusQaFromRoute(),
)
</script>

<style scoped>
.qa-locate-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  background: #fdf8f0;
  border: 1px solid #ecd9b4;
  color: #7a4d0f;
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 13px;
  line-height: 1.6;
  margin: 0 0 12px;
}
.qa-row-highlight > td {
  background: #fdf3df !important;
}
.qa-row-highlight {
  outline: 2px solid #ab6e29;
  outline-offset: -2px;
}
.qa-scope-link {
  font-weight: 700;
}
.pager {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: flex-end;
  margin-top: 10px;
  font-size: 13px;
  color: var(--muted);
}
.pager-info { font-variant-numeric: tabular-nums; }
.pager-size { display: inline-flex; align-items: center; gap: 6px; }
.pager-size select {
  border: 1px solid #9eafa4;
  border-radius: 6px;
  padding: 5px 8px;
  font: inherit;
  background: #fff;
}
.pager .btn { min-height: 34px; padding: 4px 12px; }
</style>
