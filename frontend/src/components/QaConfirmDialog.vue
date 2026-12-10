<template>
  <div class="modal-backdrop qa-dialog-backdrop" data-testid="qa-confirm-modal" @click.self="close">
    <form class="modal qa-dialog" role="dialog" aria-modal="true" :aria-label="`${qaCode} 确认记录`" @submit.prevent="submit">
      <header class="qa-dialog-head">
        <div>
          <h3>{{ qaCode }} · {{ modeTitle }}</h3>
          <p class="qa-dialog-sub">{{ spec.title }}</p>
        </div>
        <button class="link qa-close" type="button" data-testid="qa-dialog-close" aria-label="关闭" @click="close">✕</button>
      </header>

      <!-- 成功回执：重开台账可凭签认编号查清实际范围 -->
      <div v-if="successSignoff" class="qa-success" data-testid="qa-confirm-success" :data-sign-id="successSignoff.signId">
        <p class="qa-success-title">✔ 签认已登记：{{ successSignoff.signId }}</p>
        <p class="qa-success-scope">
          实际签认范围：
          <span v-for="scope in successSignoff.scope" :key="scope" class="qa-scope-tag" :data-scope="scope">
            {{ scopeLabel(scope) }}
          </span>
        </p>
        <dl class="qa-receipt">
          <div><dt>交付原号</dt><dd>{{ successSignoff.originNo }}</dd></div>
          <div><dt>两份交付</dt><dd>
            <span v-for="ref in successSignoff.deliveryRefs" :key="ref.rowId" class="qa-ref-line">
              {{ ref.registerNo }}｜{{ ref.version }}｜点位 {{ ref.point }}｜测次 {{ ref.sessionId }}
            </span>
          </dd></div>
          <div><dt>采用测次</dt><dd><code v-for="s in successSignoff.sessions" :key="s" class="qa-session-code">{{ s }}</code></dd></div>
          <div v-if="successSignoff.correspondenceId"><dt>点位对照</dt><dd>{{ successSignoff.correspondenceId }}（{{ successSignoff.markerId }}）</dd></div>
          <div><dt>签字</dt><dd>{{ successSignoff.signer }}｜{{ successSignoff.signerRole }}｜{{ successSignoff.at }}</dd></div>
          <div v-if="successSignoff.basedOnSignId"><dt>依据签认</dt><dd>{{ successSignoff.basedOnSignId }}</dd></div>
        </dl>
        <p class="qa-success-note">{{ successMessage }}</p>
        <div class="qa-dialog-actions">
          <button class="btn primary" type="button" data-testid="qa-success-close" @click="close">完成并返回台账</button>
        </div>
      </div>

      <template v-else>
        <!-- QA-R35 资料复核：实际比较两份交付与测次 -->
        <template v-if="qaCode === 'QA-R35'">
          <div class="qa-compare" data-testid="qa-compare-recap">
            <div v-for="version in group?.versions ?? []" :key="version.rowId" class="qa-compare-card"
                 :data-testid="`qa-compare-${version.version}`" :data-point="version.point" :data-session="version.sessionId">
              <div class="qa-compare-head">
                <span class="qa-version-badge">{{ version.version }}</span>
                <span class="qa-status-pill">{{ version.status }}</span>
              </div>
              <p><b>点位：</b><span data-testid="qa-compare-point">{{ version.point }}</span>（{{ version.markerId }}）</p>
              <p><b>原始测次：</b><code>{{ version.sessionId }}</code></p>
              <p class="qa-compare-meta">{{ version.registerNo }}｜{{ version.deliveredAt }}｜{{ version.owner }}</p>
            </div>
          </div>
          <p v-if="group?.correspondence" class="qa-map-line" data-testid="qa-map-recap">
            已签点位对照 {{ group.correspondence.id }}：{{ group.correspondence.oldPoint }}（{{ group.correspondence.oldVersion }}）
            ＝ {{ group.correspondence.newPoint }}（{{ group.correspondence.newVersion }}），
            同一实体标记 {{ group.correspondence.markerId }}（{{ group.correspondence.signer }} 签署）。
          </p>

          <fieldset class="qa-scope-fieldset" data-testid="qa-scope-fieldset">
            <legend>本次确认记录的签认范围（不勾选扩展项时，仅办资料勘对）</legend>
            <label class="qa-scope-option locked" data-testid="scope-option-data">
              <input type="checkbox" checked disabled data-testid="scope-data-crosscheck" />
              <span>
                <b>资料勘对</b>：按已签点位对照核对东17 / 东41 新旧点号互查，实际比对 DP-R35 两份交付与所用测次并记入台账。
                <small>改点号或重发文件不算独立复测；同一测次重发时只能办理本项。</small>
              </span>
            </label>
            <label class="qa-scope-option" :class="{ disabled: !group?.fieldResurveyEligible }" data-testid="scope-option-field">
              <input
                v-model="scopeField"
                type="checkbox"
                data-testid="scope-field-resurvey"
                :disabled="!group?.fieldResurveyEligible"
              />
              <span>
                <b>一并签认独立现场复测</b>：确认 V2 采用独立测次 OBS-R35-2（区别于 OBS-R35-1）且现场核验已完成，
                可直接作为 QA-R35-C 为本点办销项的依据。
                <small v-if="group && !group.fieldResurveyEligible" class="qa-reason">
                  当前不满足：{{ group.eligibilityReasons.join('；') }}
                </small>
                <small v-else class="qa-ok-text">当前资料满足独立复测条件（两份测次不同、现场核验均完成、对照已签）。</small>
              </span>
            </label>
          </fieldset>
        </template>

        <!-- QA-R35-C 现场销项：先核验 QA-R35 的实际签认范围 -->
        <template v-else>
          <div class="qa-closure-prereqs" data-testid="closure-prereqs">
            <p class="qa-prereq" :data-ok="Boolean(state?.review)">
              <span>{{ state?.review ? '✔' : '○' }}</span>
              QA-R35 资料复核签认：
              <template v-if="state?.review">
                {{ state.review.signId }}（{{ state.review.at }}），范围：
                <b>{{ state.review.scope.map(scopeLabel).join('、') }}</b>
              </template>
              <template v-else>尚无签认记录</template>
            </p>
            <p class="qa-prereq" :data-ok="state?.canClose">
              <span>{{ state?.canClose ? '✔' : '✕' }}</span>
              独立现场复测签认：{{ state?.canClose ? 'QA-R35 已含「独立现场复测签认」，且 OBS-R35-2 为独立测次、现场核验完成。' : (state?.closureBlockedReason ?? '未满足') }}
            </p>
            <p class="qa-prereq" data-ok="true">
              <span>✔</span>
              已签点位对照 MAP-R35-01：东17 与 东41 为同一实体标记 M-R35-01。
            </p>
            <p class="qa-rule-note">
              规则：改点号或重发同一测次不算独立复测；只办资料勘对时，本销项确认会失败并保留待办；
              签认独立复测后，QA-R35-C 才能办成，并可查到采用的两份测次 OBS-R35-1、OBS-R35-2。
            </p>
          </div>
        </template>

        <div class="qa-signer-row">
          <label class="qa-signer-field">
            <span>签字人</span>
            <input v-model="signer" type="text" data-testid="qa-signer" :placeholder="spec.signerDefault" />
          </label>
          <label class="qa-signer-field qa-note-field">
            <span>备注（可选）</span>
            <input v-model="note" type="text" data-testid="qa-note" placeholder="记录本次比对说明" />
          </label>
        </div>

        <p v-if="errorMessage" class="qa-error" :data-testid="qaCode === 'QA-R35-C' ? 'closure-error' : 'qa-submit-error'" role="alert">
          {{ errorMessage }}
        </p>

        <div class="qa-dialog-actions">
          <button class="btn" type="button" data-testid="qa-dialog-cancel" @click="close">取消</button>
          <button
            class="btn primary"
            type="submit"
            data-testid="qa-confirm-submit"
            :disabled="submitting"
          >
            {{ submitting ? '提交中…' : qaCode === 'QA-R35' ? '确认记录并登记签认范围' : '确认现场复测销项' }}
          </button>
        </div>
      </template>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  confirmDataReview,
  confirmFieldClosure,
  getQaTicketState,
  querySectionParallel,
  scopeLabel,
  type QaSignoff,
  type SectionGroupView,
  type QaTicketState,
} from '@/domain/section-review'
import { listRows } from '@/data/local-store'
import { QA_TICKETS } from '@/data/section-scenario'

const props = defineProps<{ qaCode: 'QA-R35' | 'QA-R35-C' }>()
const emit = defineEmits<{
  (event: 'close'): void
  (event: 'completed', qaCode: string): void
}>()

const spec = QA_TICKETS[props.qaCode]
const modeTitle = computed(() => (props.qaCode === 'QA-R35' ? '东岸检查单 · 资料复核' : '现场复测销项'))

const group = ref<SectionGroupView | null>(null)
const state = ref<QaTicketState | null>(null)
const scopeField = ref(false)
const signer = ref(spec.signerDefault)
const note = ref('')
const errorMessage = ref('')
const submitting = ref(false)
const successSignoff = ref<QaSignoff | null>(null)
const successMessage = ref('')

onMounted(() => {
  group.value = querySectionParallel(spec.query, listRows('datapack'))
  state.value = getQaTicketState(props.qaCode)
})

function close(): void {
  emit('close')
}

function submit(): void {
  errorMessage.value = ''
  submitting.value = true
  try {
    if (props.qaCode === 'QA-R35') {
      const outcome = confirmDataReview({
        fieldResurvey: scopeField.value,
        signer: signer.value,
        note: note.value,
      })
      if (!outcome.ok || !outcome.data) {
        errorMessage.value = outcome.message
        return
      }
      successSignoff.value = outcome.data.signoff
      successMessage.value = outcome.message
      emit('completed', props.qaCode)
    } else {
      const outcome = confirmFieldClosure({ signer: signer.value, note: note.value })
      if (!outcome.ok || !outcome.data) {
        errorMessage.value = outcome.message
        // 失败也通知父级刷新台账（行状态未变，但面板需保持待办口径）
        emit('completed', props.qaCode)
        return
      }
      successSignoff.value = outcome.data.signoff
      successMessage.value = outcome.message
      emit('completed', props.qaCode)
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '签认提交失败'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.qa-dialog-backdrop { z-index: 40; }
.qa-dialog { width: min(760px, 100%); max-height: 92vh; overflow-y: auto; padding: 22px 24px; }
.qa-dialog-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; margin-bottom: 14px; }
.qa-dialog-head h3 { margin: 0; font-size: 19px; color: #163e32; }
.qa-dialog-sub { margin: 4px 0 0; font-size: 12px; color: var(--muted); line-height: 1.6; }
.qa-close { font-size: 16px; min-height: auto; padding: 4px 8px; color: var(--muted); }

.qa-compare { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 10px; }
@media (max-width: 640px) { .qa-compare { grid-template-columns: 1fr; } }
.qa-compare-card { border: 1px solid #cdd9d1; border-radius: 10px; padding: 12px; background: #f8faf9; font-size: 13px; line-height: 1.7; }
.qa-compare-card p { margin: 4px 0; }
.qa-compare-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
.qa-version-badge { background: #175849; color: #fff; border-radius: 999px; font-size: 12px; font-weight: 700; padding: 2px 10px; }
.qa-status-pill { font-size: 11px; border-radius: 999px; padding: 1px 8px; border: 1px solid #b7d4c2; background: #e3f3ea; color: #175849; }
.qa-compare-card code, .qa-session-code {
  font-family: 'IBM Plex Mono', monospace; background: #e8f1fb; color: #0f4c81;
  border: 1px solid #c6dcf2; border-radius: 5px; padding: 0 6px; font-size: 12px;
}
.qa-compare-meta { color: var(--muted); font-size: 12px; }
.qa-map-line {
  font-size: 13px; line-height: 1.7; background: #eaf3e6; border: 1px solid #b9d2c2;
  border-radius: 8px; padding: 8px 12px; color: #163e32; margin: 0 0 12px;
}

.qa-scope-fieldset { border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; margin: 0 0 14px; }
.qa-scope-fieldset legend { font-size: 13px; font-weight: 700; color: #163e32; padding: 0 6px; }
.qa-scope-option {
  display: flex; gap: 10px; align-items: flex-start; padding: 10px; border: 1px solid #d8e2db;
  border-radius: 8px; margin-bottom: 8px; cursor: pointer; font-size: 13px; line-height: 1.65;
}
.qa-scope-option:last-child { margin-bottom: 0; }
.qa-scope-option input { margin-top: 3px; width: 16px; height: 16px; flex: none; accent-color: #175849; }
.qa-scope-option.locked { background: #f2f6f3; cursor: default; }
.qa-scope-option.disabled { opacity: 0.72; cursor: not-allowed; background: #f7f7f5; }
.qa-scope-option small { display: block; color: var(--muted); margin-top: 2px; }
.qa-reason { color: #b42318 !important; }
.qa-ok-text { color: #177245 !important; }

.qa-closure-prereqs { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; }
.qa-prereq {
  display: flex; gap: 8px; align-items: flex-start; margin: 0; font-size: 13px; line-height: 1.65;
  border: 1px solid var(--border); border-radius: 8px; padding: 8px 12px; background: #f8faf9;
}
.qa-prereq[data-ok='true'] { border-left: 4px solid #177245; }
.qa-prereq[data-ok='false'] { border-left: 4px solid #b42318; background: #fdf6f5; }
.qa-rule-note { margin: 0; font-size: 12px; color: #8a5a12; background: #fdf8f0; border: 1px solid #ecd9b4; border-radius: 8px; padding: 8px 12px; line-height: 1.7; }

.qa-signer-row { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
.qa-signer-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); flex: 1 1 220px; }
.qa-signer-field input { border: 1px solid #9eafa4; border-radius: 6px; padding: 8px 10px; font: inherit; font-size: 13px; }
.qa-error {
  margin: 0 0 12px; padding: 10px 12px; border-radius: 8px; font-size: 13px; line-height: 1.7;
  background: #fdeceb; border: 1px solid #f3b8b2; color: #9b1c12; white-space: pre-wrap;
}
.qa-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; }

.qa-success { border: 1px solid #b9d2c2; background: #f2f8f1; border-radius: 12px; padding: 16px; }
.qa-success-title { margin: 0 0 8px; font-size: 16px; font-weight: 800; color: #177245; }
.qa-success-scope { margin: 0 0 10px; font-size: 13px; display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.qa-scope-tag {
  display: inline-block; background: #175849; color: #fff; border-radius: 999px;
  padding: 2px 10px; font-size: 12px;
}
.qa-scope-tag[data-scope='field-resurvey'] { background: #ab6e29; }
.qa-receipt { margin: 0; display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; }
.qa-receipt > div { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 8px; }
.qa-receipt dt { color: var(--muted); }
.qa-receipt dd { margin: 0; line-height: 1.7; overflow-wrap: anywhere; }
.qa-ref-line { display: block; }
.qa-session-code { margin-right: 6px; }
.qa-success-note { margin: 12px 0; font-size: 13px; color: #3c5549; line-height: 1.7; }
</style>
