# viewer2 浏览器兼容 + web/renderer 双构建 —— 执行计划

> **状态：✅ 已收尾（已归档，2026-10-04）** —— **本文件不再是每次会话的必读项**；有"viewer2 浏览器兼容 / web+renderer 双构建"新任务时再重开（把本行改回"进行中"）。
> **归档原因（主动标注）**：本文件写于 2026-10-03 的只读核查，文中多处"未做"**已被后续实现或推翻** —— 据 `doc/VIEWER_HTTP_PLAN.md` §11 v3.12 记录：§2.2-7/8、§2.5 的"未做"已被 v3.5~v3.11 推翻；web 构建侧（entry 含 viewer2、`libs/utils` 构建期替换、`babel-polyfill` externals 例外）已由 v3.13 落地。**未逐条重核**（如需引用请先复核）。
> **口径更新 2026-10-03：页面级只保留"浏览器兼容版"（理由与证据见 §2.7），原"Electron 行为完全不变 / 浏览器隐藏按钮"的口径已作废，以 §1、§3.1、§4.7 为准。**
> 建立：2026-10-03
> 仓库：`e:\dev\shandy-win-webpack5`
> **冲突裁决（归档后降级）：`.clinerules` / `AGENTS.md` > 当前活跃进度文档 > `log.md` > 本文件**
> 与 `VIEWER_HTTP_PLAN.md` 的分工：那份管**接口与链路设计**；本文件管**"同一份 viewer2 代码如何同时服务 Electron 与浏览器"的落地步骤与核查结论**。
> 变更请在本文件 §8 追加记录。

## 0. 怎么用这份文档

1. 开工前先读 §1（目标与验收）、§2（已核实事实）、§4（待定决策）。
2. 只做 §5 中当前档位的事，**不顺手扩范围**；§6「暂不做」里的东西不要因为顺手去动。
3. 任何落盘前按 `.clinerules` 第 3 条提交：**待改文件清单（绝对路径）+ 每处改什么 / 为什么 + diff**，等用户二次确认。
4. 文中严格区分「事实 / 推断 / 未核实」。
5. 本文件基于 **2026-10-03 的一次只读核查**：**未跑构建、未做运行验证**，§2 的行号是核查时的快照，实施前请复核。

---

## 1. 目标与验收

| # | 目标 | 验收方式 |
|---|---|---|
| 1 | **单页单版**：viewer2 只保留一份浏览器兼容实现，Electron 里加载同一份（依据 §2.7）；Electron-only 行为允许变化，变化点登记在 §4.7 | Electron（`npm run start`）与浏览器各打开一次 viewer2 走查；行为差异逐条对照 §4.7 |
| 2 | web 构建能产出 viewer2 页面 | `npm run pro:web` 后 `dist/web/` 下出现 `viewer2.html` 及其 js |
| 3 | 浏览器里能看图、能打标签、能切目录 | 浏览器开 `http://localhost:3300/web/viewer2.html` 走查 |
| 4 | "添加图片目录"改为服务端月目录下拉（`GET /stock/viewer2/dirs`），**不再保留 Electron 版页面**；是否保留"系统选目录"能力 → 由 §4.7 决定 | Electron 与浏览器里都能用下拉切换月目录；`ic-select-path` 不再被 viewer2 引用（grep 为 0） |
| 5 | 判定方式**不得用 UA 嗅探**，必须是能力探测（若最终仍需保留 Electron-only 能力；单页单版下若已无分支，本项自动满足） | 代码 review |

---

## 2. 已核实事实（只读核查，证据 = `文件:行`）

### 2.1 构建链

| 项 | 事实 | 位置 |
|---|---|---|
| renderer 构建 | `target: "electron-renderer"`，entry = `src/renderer/pages/**/main.js`（**全量，含 viewer2**） | `.build/webpack/renderer.config.js:42-48,148` |
| web 构建 | `target: "web"`，entry glob = `+(stock\|monitor\|memo\|note\|note2\|rp\|rp2\|system2\|tags2\|_test)` → **不含 viewer2** | `.build/webpack/web.config.js:36-42` |
| 实际在用的 web 配置 | `web-dev-runner.js:17` require **`web.config.js`** | `npm run web` / `dev:web` / `pro:web`（`package.json:13-15`） |
| 另一套 web 配置 | `web.front.config.js` / `web.server.config.js`，对应 `npm run web:front` / `web:server` | `package.json:20-21`（未核实是否仍是有效口径） |
| web 静态托管 | `app.use('/web/', express.static(dist/web))`，端口 3300 | `src/server/index.js:18,75` |
| 图片 HTTP | **只有** `/file/?path=`（`res.sendFile(任意路径)`）；**`/img/` 收窄路由不存在** | `src/server/routes/route.js:43`、`routes/action/file.js:21-24` |
| `e-bridge` 约定 | renderer：`resolve.alias 'e-bridge' → src/libs/e-bridge.js`；web：`externals { 'e-bridge': { root: 'electronBridge' } }` | `renderer.config.js:169`；`web.config.js:198-203` |

### 2.2 viewer2 目前无法参与 web 构建的具体点（9 条）

| # | 位置 | 问题 |
|---|---|---|
| 1 | `viewer2/main.js:17` → `renderer/js/common.js:5` → `libs/utils.js` | `libs/utils` 依赖 `os`（node 内置）/ `electron` / `@electron/remote` / `fs-extra` / `shelljs` / `node-schedule`；其中 `os`/`fs` **不在 package.json 依赖里**，不被 externals 兜住 → `target=web` 直接 resolve 失败 |
| 2 | `viewer2/main.js:19` | `import fs from 'fs'`（同上，硬失败） |
| 3 | `viewer2/main.js:117,411` | `fs.existsSync(...)`：clean 前"文件是否存在"的校验本质是 fs 操作，按 `VIEWER_HTTP_PLAN.md` §3.1 接口 10 应由服务端提供 |
| 4 | `viewer2/main.js:23-25` | `libs/jodb-data`（→fs）、`libs/setting`（→`jsono`→fs）、`libs/utils` |
| 5 | `viewer2/main.js:37-38,81-86` | `tagsJodb` / `systemJodb` 读本地 json（tags/system 的 HTTP 端点其实已存在） |
| 6 | `viewer2/list-ctrl.js:7`、`viewer2/attach-ctrl.js:9,11` | 又各 import 一次 `libs/utils` + `path` |
| 7 | `viewer2/index.html:127` | `url="file://{{v.f}}"` → **http 页面里 `file://` 必坏**（`VIEWER_HTTP_PLAN.md` §3.4：改这一行，由 `f` 计算 src） |
| 8 | `viewer2/index.html:15` | 按钮靠 `ic-select-path` 指令，而该指令**只在 `renderer/js/common.js:11-31` 注册**，内部调 `utils.selectDir()`（`@electron/remote` 的 dialog） |
| 9 | `viewer2/main.js:92,463` | `setting.refresh().set(...)` 写 setting.json（fs）；且 **`/stock/setting` 端点不存在** |

### 2.3 仓库既有约定（可直接照抄的范例）

- `src/renderer/pages/tags2/main.js:13-19` 的原始注释（**这是仓库自己对"双 target"的结论**）：
  > 现在有一个问题, 在构建 target=web 的时候, js/common.js 由于依赖 node 环境, 会报错: can't find module 'fs' … 引入 e-bridge 解决
- 现有 web 页面写法（`tags2/main.js:17-19`、`system2/main.js:18-20`）：
  `//import '../../js/common.js'` + `import '../../js/common-stock.js'` + `import '../../js/utils.js'`
  → 即：**web 不引 `common.js`，改引 `common-stock.js`（基于 `e-bridge`）+ `renderer/js/utils.js`（纯浏览器：moment + `/file/?path`）**，并把 `libs/utils` 注释掉、改走 ajax。
- `src/renderer/js/common-stock.js:5,26-28` 用 `e-bridge`、注册 `mainCtrl`/`parentCtrl`，**不注册 `ic-select-path`** → 现有 web 页面根本没有"选目录"能力。

### 2.4 已就绪、可直接用的服务端能力

| 能力 | 状态 | 位置 |
|---|---|---|
| `GET /stock/viewer2/dirs`（读 `setting.viewer.history` = 月目录数组） | **已实现 + 已注册** | `routes/action/viewer2.js:49-52`、`route.js:116` |
| `viewer-api.js listDirs()` | **已封装**，注释写"本阶段客户端未使用, 留给阶段 4" | `viewer2/viewer-api.js:78-84` |
| `POST /stock/viewer2/dir`（服务端列图 + 该目录 DB 记录） | 已实现 | `routes/action/viewer2.js:56-70`、`helper/viewerDir.js` |
| `GET/POST/DELETE /stock/viewer2`（单条 / 全部 / 删 / upsert） | 已实现 | `route.js:110-120` |
| `/web/` 静态托管 `dist/web`（3300 端口） | 已实现 | `src/server/index.js:75` |

→ **"添加图片目录 → 浏览器里改为月目录下拉"所需的服务端接口已全部就绪，只差客户端接上。**

### 2.5 缺失项（要让浏览器功能完整才需要新增）

- `/img/` 收窄图片路由（当前只有"任意路径可读"的 `/file/?path=`）。
- `GET/POST /stock/setting`（当前 setting 只在客户端 fs 侧读写）。
- `clean` / `moveToTrash` / `markQuotation` 的服务端端点（`VIEWER_HTTP_PLAN.md` §3.1 接口 9/10/11）。
- `tags` / `system` 的客户端 HTTP 化（端点已存在，`viewer2/main.js:37-38,81-86` 仍读本地 json）。

### 2.6 风险（**推断，未跑构建验证**）

- `grep electronBridge` 全仓库仅 3 处命中，**全部是 externals 声明**（`web.config.js:201`、`web.front.config.js:137`、`web.server.config.js:136`）；`grep preload` = 0 → **全仓库没有任何地方定义 `window.electronBridge`**。
  → web 构建里 `import ... from 'e-bridge'` 会生成 `module.exports = electronBridge`，浏览器加载时可能 **ReferenceError**（现有 tags2/system2 的 web 版很可能同样受影响）。**走 e-bridge 路线前必须先实测现有 web 构建的真实状态**（`npm run pro:web` 会写 `dist/web/`，属写盘操作，需用户同意）。
- 未核实：`web.config.js` 与 `web.front.config.js` / `web.server.config.js` 三套配置中，哪一套是当前验收口径。

### 2.7 tags / tags2 对比结论（页面级"双版拷贝"的现成先例）

**口径（用户 2026-10-03 明确）**：说"后续没必要保留 Electron 版本"，指**页面级**的重复拷贝（如 `tags/` + `tags2/`），理由 = **浏览器兼容版在 Electron 里本来就能用**。已核实该理由成立：

| 事实 | 证据 |
|---|---|
| Electron 用 **http** 加载页面（不是 `file://`） | `src/libs/config.js:16` `LOAD_PROTOCOL = 'http://localhost:3300'`（`file://` 那行被注释）；`src/main/main.js:95-99` 走 else 分支 `loadURL('http://localhost:3300/index.html')` |
| express 跑在 **Electron main 进程内** | `src/main/main.js:32` `server.start(port)`（`config.SERVER_PORT = 3300`） |
| 服务端另有 **独立入口** | `src/server/server.js`（`server.start()`）；`web.config.js:586-644` `serverConfig`（`target:'node'` → `dist/web/server.js`）；`package.json:17` `start:web: node ./dist/web/server.js` |

→ 也就是说：Electron renderer 一直是"http + 相对路径 ajax"方式加载页面（这也是 `viewer2/markTag-ctrl.js` 能直接用 `$.ajax('/stock/viewer?img=')` 的原因），**同一份浏览器版页面在 Electron 里天然可用**，无需再造 `X2`。

**构建层分工**：`web.config.js` 的 entry glob = `+(stock|monitor|memo|note|note2|rp|rp2|system2|tags2|_test)` → **只收 `tags2`、不收 `tags`**；`tags` 只出现在 renderer 构建里。

**文件级对比（MD5，2026-10-03 核查）**

| 文件 | 结果 |
|---|---|
| `index.html`、`select-tags.html`、`set-tag.html`、`details-ctrl.js`、`select-tags-ctrl.js` | **逐字节相同** |
| `tags-ctrl.js`、`set-tag-ctrl.js` | 逻辑**完全相同**，仅格式化差异（空格 / 对象简写） |
| `details.html` | 只差第 21 行：`tags` = `ic-viewer-interval="3"`，`tags2` = `""` |
| `style.scss` | `tags2` 删掉了大屏 media query（3600/1440px 字号） |
| `main.js` | **唯一的实质差异** |

**`main.js` 差异（= node/electron 的全部所在）**

| 行 | `tags/main.js` | `tags2/main.js` |
|---|---|---|
| 17 | `import '../../js/common.js'` | 注释掉 |
| 21 | `import bridge from '../../../libs/utils'` | 注释掉 |
| 27 | `import attachCtrl from '../viewer/attach-ctrl'`（+ `:46 brick.reg('viewerAttachCtrl', …)`） | 删除 |
| 29,35 | `bridge.setting()` + `brick.set('ic-viewer-interval', …)` | 注释掉，改在 HTML 里写死 |

依赖链：`js/common.js:5 → libs/utils`（`os`/`electron`/`@electron/remote`/`fs-extra`/`shelljs`/`node-schedule`）、`pages/viewer/attach-ctrl.js:9,11 → libs/utils + path`。
**关键：这些依赖只存在于页面级 `main.js` 及其引入的模块里，`*-ctrl.js` 内一个都没有** → "换掉 main.js 即成浏览器版"在本仓库可行且已被实际采用（注释里提过 `webpack-conditional-loader`，但**没采用**）。

**`tags2` 里残留的 electron 痕迹（4 处）**

| 位置 | 性质 |
|---|---|
| `js/common-stock.js:5`、`js/parentCtrl.js:7` `import utils from '../../libs/e-bridge'` | web 构建里 `e-bridge` = externals 全局 `electronBridge`，而全仓库无人定义（见 §2.6）→ 风险 |
| `js/parentCtrl.js:88-138` | 所有 `utils.preview / showItemInFolder / viewInTdx / viewInFtnn / move / copy` **全在 `/* */` 注释块内** → 该 import 目前是"未使用 import" |
| `set-tag.html:117` `<div ic-select-path …>` + `set-tag-ctrl.js:135 onSelectPathDone` | `ic-select-path` 只在 `js/common.js` 注册 → web 下是无指令的普通 div，**点了静默无效**（`onSelectPathDone` 永不触发） |
| `set-tag.html:175` `ic-upload` + `set-tag-ctrl.js:152-162` | 回调已注释（原注释："web端使用，暂时无用"） |

**对本页的启示**：① 单页单版是既成手法，不必再造 `viewer3`；② `viewer2` 的 electron 依赖**比 tags2 分散**（`list-ctrl.js:7`、`attach-ctrl.js:9,11` 也各带一次），不能"只改 main.js"；③ **"web 能编译"≠"web 能跑"**（§2.6），必须浏览器实测。

---

## 3. 三档方案（含取舍）

| 档 | 内容 | 改动面 | 浏览器可用度 | 代价 |
|---|---|---|---|---|
| **A 最小可跑** | web entry 加入 viewer2；**页面只留一份浏览器兼容实现**（不引 `common.js`/`libs/utils`，照 tags2 范例）；`fs`/`setting` 换掉或降级；"添加图片目录" → 月目录下拉 `listDirs()`（Electron 同款）；`file://` → `/file/?path=` | 中（viewer2 内 5~7 个文件 + `web.config.js` 1 行） | 看图 / 打标签 / 切目录可用；clean、setting 写盘降级 | 存在"部分 Electron-only 功能降级 / 消失"的中间态（逐条登记到 §4.7） |
| **B 全做** | = `VIEWER_HTTP_PLAN.md` 阶段 2/3 全量 + 本文件 §1 目标 | 大（viewer2 每个文件都动 + 新增服务端端点与路由） | 完整 | 周期长；需先定 `/img`、setting 语义 |
| **C 只做构建兼容** | module 层遮蔽（web 用空壳 facade），构建能过 + 按钮隐藏，但功能仍只在 Electron 可用 | 小 | 半成品 | 浏览器里 init / clean 仍不可用，属"能编译不能干活" |

**推荐路径：A（先拿到"浏览器能看图、能打标签"）→ 视需要再补 B 的剩余端点。**

### 3.1 目录来源与按钮口径（单页单版下的基准）

- 基准：**只有一份页面**，目录来源 = `GET /stock/viewer2/dirs` 下拉（Electron 里同样用它）。
- 若 §4.7 最终决定仍要"系统选目录"：用 e-bridge 型能力探测——但 web 构建必须把 `e-bridge` **alias 到空壳模块**，不要沿用现在的 `externals:{root:'electronBridge'}`（该全局全仓库无人定义，见 §2.6）。
- 无论走哪条路都**不得用 UA 嗅探**（§1 第 5 条）。

---

## 4. 待定决策（**未获授权，需用户逐条确认后才动手**）

1. （**条件项：仅当 §4.7 决定"保留系统选目录"时才需要**）能力位的载体：仿 `e-bridge` 新增 facade 模块（如 `viewer2/pick-dir.js` + `pick-dir.web.js` 空壳 + 配置 alias/externals），还是运行时探测（如 `process.type === 'renderer'`）？两条都必须满足"非 UA"。
2. （**条件项：同上**）按钮隐藏方式：模板 `ic-if` 直接不渲染，还是渲染但 `disabled` + 提示？
3. `/img/` 收窄路由：本阶段做，还是先沿用既有 `/file/?path=`？
4. `setting` 读写：本阶段新增 `/stock/setting`，还是浏览器侧降级（读默认值、不写盘）？
5. `tags` / `system`：本阶段一起 HTTP 化，还是后置？
6. 验收口径：以 `web.config.js`（`pro:web`）为准，还是 `web.front.config.js` 那套？
7. **`setting.json` 的写入口（最关键）**：现状是**客户端 fs 写** —— `viewer2/main.js:92`（`viewer.interval`）、`:463`（`viewer.imgDir`）、`:507`（`viewer.history`）都是 `setting.refresh().set(...)` → `libs/setting` → `jsono` → fs；服务端只读一次（`action/viewer2.js:50`）。浏览器里没有 fs，所以"新目录写入 `viewer.history`""记住当前目录 / 查看间隔"全部会失效。必须择一：
   - (a) 新增 `GET/POST /stock/setting`（`VIEWER_HTTP_PLAN.md` §3.1 已列）；
   - (b) 服务端直接扫 `simg/` 生成月目录清单，绕开 `history`。
   注意：**"添加图片目录"是往 `viewer.history` 写目录的唯一入口**，砍掉它必须有替代写入口。

---

## 5. 执行步骤（**选定档位后才展开为文件清单 + 逐步 + 验收**）

- 前置检查（需用户同意写盘）：跑 `npm run pro:web` 看现有 web 构建的真实状态，并在浏览器实测 tags2/system2 是否已受 §2.6 影响。
- 前置检查 2（ABI，决定"能否脱离 Electron 跑服务端"）：`package.json:71` 记载本机 better-sqlite3 装的是 **electron-v132** 二进制（Electron 34.5.3 = ABI 132），而系统 node 20.19.2 = ABI 115 → **推断** `npm run start:web`（`node dist/web/server.js`）会 `NODE_MODULE_VERSION` 不匹配、`viewerDb.js:96 require('better-sqlite3')` 抛错（未实测）。替代：用 `electron dist/web/server.js` 方式跑服务端，或给 node 另备一份 `.node`。
- 之后按所选档位，逐文件提交"清单 + 每处改什么 / 为什么 + diff"，二次确认后落盘。

---

## 6. 暂不做

- 不改 `src/renderer/pages/viewer/*`（老页面）。
- 不做与本次无关的重构；不动 DB 结构、不引入 SQL/ORM 变更。
- 不做任何"上传图片到浏览器"的功能（`VIEWER_HTTP_PLAN.md` §2-5 已明确不做上传）。

---

## 7. 核查方法（复跑用）

```powershell
# 1) viewer2 对 electron / fs 的依赖
Select-String -Path 'src/renderer/pages/viewer2/*.js' -Pattern "from 'fs'|require\('fs'\)|libs/utils|libs/setting|jodb"
# 2) web 构建入口是否含 viewer2
Select-String -Path '.build/webpack/web.config.js' -Pattern 'entry|stock\|monitor'
# 3) 服务端已注册的 viewer2 路由
Select-String -Path 'src/server/routes/route.js' -Pattern 'viewer2'
# 4) 构建
npm run pro:web          # 写 dist/web/
npm run pro:renderer     # Electron 侧
```

---

## 8. 变更记录

| 日期 | 变更 |
|---|---|
| 2026-10-03 | 建档：写入只读核查结论（§2）、三档方案（§3）、待定决策（§4）。**未改动任何业务代码。** |
| 2026-10-03 | 口径更新（用户确认"页面级只保留浏览器版"）：改写 §1 第 1/4/5 条验收、§3.1 口径；新增 §2.7（tags/tags2 对比结论）、§4.7（`setting` 写入口）、§5 前置检查 2（better-sqlite3 ABI）。仍**未改动任何业务代码。** |
| 2026-10-03 | 对齐残留不一致：§3 档 A 行改为"单页单版 + 月目录下拉"；§4.1 / §4.2 标注为"仅当 §4.7 决定保留系统选目录时的条件项"。仍**未改动任何业务代码。** |
| 2026-10-04 | 追加 §9「实施进度快照」：把 §1 / §2.2 / §2.5 / §5 的清单项逐条标为已做 / 未做，并附证据行号。**未改动任何业务代码。** |
| 2026-10-04 | 引用 `VIEWER_HTTP_PLAN.md` §0.1 的口径：改造清单**全部围绕 `viewer2/`**；viewer2 完成 HTTP 彻底改造后，viewer 相关接口即可关闭 / 删除（本文件里涉及 `viewer/` 页面的条目因此都不在本期范围）。**未改动任何业务代码。** |

---

## 9. 实施进度快照（2026-10-04，只读核对）

> 与 `VIEWER_HTTP_PLAN.md` §7.0 同源。**本节只记录"已落地的事实"，不构成任何授权**（`.clinerules` §0 / §2 仍然有效）。
> 核对方式：读代码 + 全库搜索；**未跑构建、未做运行验证**。

| # | 本文件清单项 | 现状 | 证据（文件:行） |
|---|---|---|---|
| §2.2-1/2/4/5 | `main.js` 对 `js/common.js` / `fs` / jodb / `tagsJodb` 的依赖 | ✅ 已消除 | `viewer2/main.js:1-31` 无 `js/common.js`、无 `fs`、无 jodb；tags/system 走 `:78 api.getSystem2()` |
| §2.2-3 | clean 前的 `fs.existsSync` 校验 → 接口 10 | ✅ 已消除 | `viewer2/main.js:108-150` 调 `api.clean()`；服务端 `routes/action/viewer2.js:80-131` |
| §2.2-6 | `list-ctrl.js` / `attach-ctrl.js` 的 `libs/utils` + `path` | ⚠️ 部分 | 记录读写已改 API（`attach-ctrl.js:12`、`:60`、`:68`、`:92`）；但 `:9 utils`、`:11 path` 未删，`:56 utils.copy`、`:90 utils.move` 仍是本地 fs |
| §2.2-7 | `index.html:127` `url="file://{{v.f}}"` | ❌ 未做 | 原样 |
| §2.2-8 | `index.html:15` `ic-select-path` → 月目录下拉 | ❌ 未做 | `api.listDirs()` 已封装（`viewer-api.js:82`）但**零调用**；`viewer2/main.js` 里没有 `listDirs` |
| §2.2-9 | `setting.refresh().set(...)` 写盘（fs） | ❌ 未做 | `main.js:95`（interval）、`:464`（imgDir）、`:508`（history）仍写；`:515` / `:518` 仍 `setting.get` |
| §2.5 | `/img/` 收窄路由、`GET/POST /stock/setting` | ❌ 均未做 | `routes/action/` 下无 `setting.js`；`/img/` 未注册（当前只有 `/file/?path=`，见 §2.1） |
| §2.5 | `moveToTrash` / `markQuotation` 服务端端点（接口 9/11） | ❌ 未做 | `attach-ctrl.js:56` / `:90` 仍走 `utils.copy` / `utils.move`（Electron 本地） |
| §1-2 | web 构建能产出 viewer2 页面 | ❌ 未做 | `.build/webpack/web.config.js:36-42` 的 entry glob 不含 viewer2 |
| §5 | `viewer2/viewer-db.js` 退役 | ✅ 已删除 | 目录列表已无该文件（读取报 ENOENT） |
| —（额外） | `viewer2/helper.js` | ✅ 已删除，逻辑移入服务端 | 目录列表已无该文件；服务端为 `server/helper/viewerDir.js` |
| —（额外） | `viewer2/helper2.js` | ⚠️ 死文件 | 全库无 import；唯一命中是 `viewer2/main.js:102` 的一句注释 |

**结论**：阶段 2（读路径）与阶段 3 的记录侧、clean 已完成；当前**真正未做的关键项**是 → `setting` 走 HTTP、月目录下拉、`/img/` 收窄路由 + `index.html` 的 `src`、以及 web 构建 entry。

