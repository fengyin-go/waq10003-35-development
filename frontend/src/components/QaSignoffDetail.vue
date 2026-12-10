<template>
  <div class="modal-backdrop detail-backdrop" data-testid="qa-detail-modal" @click.self="close">
    <div class="modal qa-detail" role="dialog" aria-modal="true" :aria-label="`${qaCode} 签认范围详情`">
      <header class="qa-detail-head">
        <div>
          <h3>{{ qaCode }} · 签认实际范围（重开可查）</h3>
          <p class="qa-detail-sub">记录每次确认记录实际比对的交付、所用测次与签认范围；已交付原件不因签认改写。</p>
        </div>
        <button class="link qa-close" type="button" data-testid="qa-detail-close" aria-label="关闭" @click="close">✕</button>
      </header>

      <div v-if="signoffs.length === 0" class="qa-detail-empty" data-testid="qa-detail-empty">
        该检查单尚无签认记录。请在质量检查台账该行点击「确认记录」，实际比对并列交付后登记签认范围。
      </div>

      <ol v-else class="qa-signoff-list">
        <li
          v-for="signoff in [...signoffs].reverse()"
          :key="signoff.signId"
          class="qa-signoff-item"
          :data-testid="`signoff-${signoff.signId}`"
          :data-kind="signoff.kind"
        >
          <div class="qa-signoff-item-head">
            <span class="qa-sign-id">{{ signoff.signId }}</span>
            <span class="qa-kind-tag" :data-kind="signoff.kind">
              {{ signoff.kind === 'data-review' ? '资料复核签认' : '现场销项签认' }}
            </span>
            <span class="qa-sign-time">{{ signoff.at }}</span>
          </div>
          <p class="qa-sign-scope-row">
            <span class="qa-field-label">实际范围：</span>
            <span v-for="scope in signoff.scope" :key="scope" class="qa-scope-tag" :data-scope="scope">
              {{ scopeLabel(scope) }}
            </span>
          </p>
          <dl class="qa-sign-dl">
            <div><dt>交付原号</dt><dd>{{ signoff.originNo }}</dd></div>
            <div>
              <dt>两份交付</dt>
              <dd>
                <span v-for="ref in signoff.deliveryRefs" :key="ref.rowId" class="qa-ref-line" :data-testid="`detail-ref-${signoff.signId}-${ref.version}`">
                  {{ ref.registerNo }}（版次 {{ ref.version }}｜点位 {{ ref.point }}｜原始测次
                  <code>{{ ref.sessionId }}</code>）
                </span>
              </dd>
            </div>
            <div>
              <dt>采用测次</dt>
              <dd>
                <code v-for="session in signoff.sessions" :key="session" class="qa-session-code" :data-testid="`detail-session-${session}`">{{ session }}</code>
              </dd>
            </div>
            <div v-if="signoff.correspondenceId">
              <dt>点位对照</dt>
              <dd>{{ signoff.correspondenceId }}｜物理标记 {{ signoff.markerId }}</dd>
            </div>
            <div v-if="signoff.basedOnSignId">
              <dt>依据签认</dt><dd>{{ signoff.basedOnSignId }}</dd>
            </div>
            <div><dt>签字</dt><dd>{{ signoff.signer }}（{{ signoff.signerRole }}）</dd></div>
            <div v-if="signoff.note"><dt>备注</dt><dd>{{ signoff.note }}</dd></div>
          </dl>
        </li>
      </ol>

      <div class="qa-dialog-actions">
        <button class="btn primary" type="button" data-testid="qa-detail-ok" @click="close">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { listSignoffs, scopeLabel, type QaSignoff } from '@/domain/section-review'

const props = defineProps<{ qaCode: 'QA-R35' | 'QA-R35-C' }>()
const emit = defineEmits<{ (event: 'close'): void }>()

const signoffs = ref<QaSignoff[]>(listSignoffs(props.qaCode))

function close(): void {
  emit('close')
}
</script>

<style scoped>
.detail-backdrop { z-index: 45; }
.qa-detail { width: min(780px, 100%); max-height: 92vh; overflow-y: auto; padding: 22px 24px; }
.qa-detail-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; margin-bottom: 14px; }
.qa-detail-head h3 { margin: 0; font-size: 19px; color: #163e32; }
.qa-detail-sub { margin: 4px 0 0; font-size: 12px; color: var(--muted); line-height: 1.6; }
.qa-close { font-size: 16px; min-height: auto; padding: 4px 8px; color: var(--muted); }
.qa-detail-empty { border: 1px dashed #b9c6bf; background: #fafcfb; border-radius: 10px; padding: 24px; text-align: center; color: var(--muted); font-size: 13px; line-height: 1.8; }
.qa-signoff-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.qa-signoff-item { border: 1px solid #cdd9d1; border-radius: 10px; padding: 12px 14px; background: #fbfdfb; }
.qa-signoff-item[data-kind='field-closure'] { border-color: #e0c391; background: #fdfaf3; }
.qa-signoff-item-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.qa-sign-id { font-family: 'IBM Plex Mono', monospace; font-weight: 700; color: #163e32; font-size: 14px; }
.qa-kind-tag { font-size: 11px; font-weight: 700; border-radius: 999px; padding: 2px 10px; background: #e3f3ea; color: #175849; border: 1px solid #b7d4c2; }
.qa-kind-tag[data-kind='field-closure'] { background: #fbeed7; color: #8a5a12; border-color: #e0c391; }
.qa-sign-time { margin-left: auto; font-size: 12px; color: var(--muted); }
.qa-sign-scope-row { margin: 0 0 8px; font-size: 13px; display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.qa-field-label { color: var(--muted); }
.qa-scope-tag { display: inline-block; background: #175849; color: #fff; border-radius: 999px; padding: 2px 10px; font-size: 12px; }
.qa-scope-tag[data-scope='field-resurvey'] { background: #ab6e29; }
.qa-sign-dl { margin: 0; display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; }
.qa-sign-dl > div { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 8px; }
.qa-sign-dl dt { color: var(--muted); }
.qa-sign-dl dd { margin: 0; line-height: 1.7; overflow-wrap: anywhere; }
.qa-ref-line { display: block; }
.qa-session-code { font-family: 'IBM Plex Mono', monospace; background: #e8f1fb; color: #0f4c81; border: 1px solid #c6dcf2; border-radius: 5px; padding: 0 6px; font-size: 12px; margin-right: 6px; }
.qa-dialog-actions { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
