import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import './styles/global.css'
import { reseedAll, setLedgerScaleFlag, storageKey, scaleStorageKey, type LedgerScale } from './data/local-store'

const app = createApp(App)
app.use(router)
app.mount('#app')

/**
 * 交付台账规模与数据重置的调试/评测钩子：
 * - window.__SURVEY__.useScale('large')  写入规模标记并刷新（首次播种即为 4200 条）
 * - window.__SURVEY__.reseed('large')    立即用指定规模重建台账（不刷新）
 * - window.__SURVEY__.reset()            清除本地数据并刷新，回到 24 条初始档
 * 也可直接用 URL：/datapack?scale=large
 */
declare global {
  interface Window {
    __SURVEY__?: {
      useScale: (scale: LedgerScale) => void
      reseed: (scale?: LedgerScale) => void
      reset: () => void
      storageKey: string
      scaleStorageKey: string
    }
  }
}

window.__SURVEY__ = {
  useScale(scale: LedgerScale) {
    setLedgerScaleFlag(scale)
    window.location.reload()
  },
  reseed(scale: LedgerScale = 'small') {
    reseedAll(scale)
  },
  reset() {
    window.localStorage.removeItem(storageKey())
    window.localStorage.removeItem(scaleStorageKey())
    window.location.reload()
  },
  storageKey: storageKey(),
  scaleStorageKey: scaleStorageKey(),
}
