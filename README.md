# 测绘数据台

工程测绘队管理控制网与观测数据，沿导线核对待检与复测结果。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 控制点 | `cpoint` | 控制点 | 点名、等级、所在区域 |
| 水准路线 | `leveling` | 水准路线 | 起点点名、终点点名、测段长度 |
| 导线测站 | `traverse_st` | 导线测站 | 测站编号、仪器型号、观测日期 |
| GNSS基线 | `gnss` | GNSS基线 | 起点站名、终点站名、基线长度 |
| 全站仪读数 | `tsreading` | 全站仪读数 | 水平角、垂直角、斜距 |
| 水准标石 | `benchmark` | 水准标石 | 标石编号、标石类型、埋设日期 |
| 测量标志 | `monument` | 测量标志 | 标志类型、所在地点、保管人 |
| 平差计算 | `adjustment` | 平差计算 | 计算方案、自由度数、验后中误差 |
| 坐标转换 | `transform` | 坐标转换 | 源坐标系、目标坐标系、转换参数 |
| 误差预算 | `errorbudget` | 误差预算 | 预算项目、容许误差、实测误差 |
| 仪器校准 | `calibration` | 仪器校准 | 仪器编号、校准项目、校准日期 |
| 观测组 | `observset` | 观测组 | 组名、观测员、记录员 |
| 网平差 | `networkadj` | 网平差 | 网名、起算数据、平差方法 |
| 基准定义 | `datum` | 基准定义 | 基准名称、椭球参数、投影方式 |
| 投影参数 | `projection` | 投影参数 | 投影名称、中央子午线、投影面高程 |
| 外业草图 | `sketchbook` | 外业草图 | 草图名称、测区名称、绘制日期 |
| 质量检查 | `qacheck` | 质量检查 | 检查项、检查结论、检查日期 |
| 数据交付 | `datapack` | 数据交付 | 交付内容、接收单位、交付日期 |

## 东岸断面 R35 版本并列复核

数据交付页顶部提供「断面版本并列查询」。输入 `东岸断面 R35` 点查询后，按同一交付原号
`DP-R35` 并列展示两条已确认版本：

- V1：点位 `东17`（物理标记 `M-R35-01`），原始测次 `OBS-R35-1`；
- V2：点位 `东41`（同一物理标记 `M-R35-01`），原始测次 `OBS-R35-2`（与 V1 相互独立）；
- 已签点位对照 `MAP-R35-01`（档案员沈知衡签署）认定东17 与东41 是同一实体标记；
- 西岸 R31~R34 中同名的「东17/东41」交付按「岸别 + 断面 + 交付原号」严格隔离，
  不计入东岸两版（视图会给出被排除条数）。

领域规则与签认台账在 `src/domain/section-review.ts`，场景与播种数据在
`src/data/section-scenario.ts`：

- 复核员从并列视图进入质量检查单 `QA-R35` 点「确认记录」，对话框实际比对两份交付与
  所用测次，并登记本次签认的**实际范围**：默认仅「资料勘对（新旧点号互查）」；
  勾选「一并签认独立现场复测」要求 V2 测次与 V1 不同且现场核验完成（改点号、重发同一
  测次不算独立复测）。
- 接班人在 `QA-R35-C` 点「确认记录」办理现场复测销项：QA-R35 仅签资料勘对时销项失败、
  保留待办（QA-R35-C 仍为待确认/待核）；QA-R35 含独立现场复测签认时销项办成，
  回执与重开详情可查到采用的两份测次 `OBS-R35-1`、`OBS-R35-2`。
- 签认写入 `survey-station:entries` 的 `qa_signoff` 集合与 qacheck 行结论，
  **从不改写 datapack 已交付原件**；质量检查页的 R35 台账面板与「签认范围」弹窗可重开
  查清每次签认的范围、交付引用、测次、签字人与时间。

### 台账规模（24 / 4200）

默认播种的数据交付台账为 **24 条**（含 DP-R35 两版与西岸同名对照及 18 条常规历史）。
大档 **4200 条** = 前 24 条逐字不变 + 4176 条无关历史，用于大档查询性能复测。切换方式：

- URL：`/datapack?scale=large`（或 `?ledger=4200`、`?dataset=large`）；
- 浏览器控制台：`window.__SURVEY__.useScale('large')`（写规模标记并刷新）、
  `window.__SURVEY__.reseed('large')`（立即重建）、`window.__SURVEY__.reset()`；
- 评测脚本也可直接向 `localStorage['survey-station:entries']` 注入夹具，
  并列解析同时支持结构化字段与仅写在「交付内容」里的 `DP-R35 / 版次 / 点位 / OBS-R35-x` 文本。

查询路径对 4200 行做轻量索引（按原号/岸别断面/点位建 Map，按行数组引用缓存，
页面空闲时预热），点击后只对命中的两版做完整提取与渲染；共享台账表默认分页 50 条。


## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `survey-station:entries` 这一项，或调用 `resetModule(模块)`。
