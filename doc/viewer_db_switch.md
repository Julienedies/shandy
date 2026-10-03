# viewer 全量切 DB —— 收尾清单

> 状态：**起草于 2026-10-02/03**。本文件是 `doc/viewer_db_plan.md` §三B（接 app）的展开，
> 供"老接口验证通过后整体切 DB"时逐项执行。
> **本文件不构成授权**：动手前仍需按 `.clinerules` 提交待改文件清单 + diff 并取得二次确认。
> 标注：**【读到】**= 本次实际读过文件/命令输出；**【推断】**= 由读到的事实推得、未验证；**【未核实】**= 只有线索、没查。

---

## 一、已经落地（无需再做）

| 项 | 内容 | 证据 |
|---|---|---|
| viewerMap 构建源 | `_refresh()` 由 `ju('viewer')` 改为 `viewerDb.getMapSource()`（只读 DB） | 【读到】`helper/viewerMap.js:74-83` |
| DB 侧读接口 | `getMapSource()`：只取 `img/tags/system`，`ORDER BY rowid` | 【读到】`helper/viewerDb.js:179-196`；`selMapSource` 约 :118-119【据上次会话，本轮未复核】 |
| `bindTradeInfo` | 停用（`console.warn` + `return 0`），旧实现原样保留在下方 | 【读到】`helper/viewerMap.js:117-170` |
| 路由响应文案 | 老/新两条都改为"已停用…" | 【读到】`action/viewer.js:56-60`、`action/viewer2.js:109-113` |
| 构建 | `pro:main` 通过；产物含新代码 | 【读到】`_test/build-main.log` = webpack 5.99.9 compiled successfully；`dist/electron/electron_main.js` 62,103 B |
| 前端 | **零改动**：map 是服务端单例，tags/system 页自动吃到 DB 源 | 【读到】`action/tags.js:8`、`action/system.js:9` 的 import |

> map 的**存储未动**：仍是 `.user/viewerMap.json` / `.user/viewerMap_R.json`（`viewer_db_plan.md` 决定 3）。

---

## 二、必须知道的偏差（别把过渡期现象当 bug）

### 偏差 1：计划的"验收条件"已失效 —— 不要再用 viewerMap.json 对账

- `viewer_db_plan.md:77-78` 要求：切源后"输入相同则输出必须**逐字节不变**，用原 `viewerMap.json` 对账验收"。
- 但 `viewer.json` 在导入**之后**又被写过，基准已污染：
  导入时（plan §7.5）size `25,724,680` / md5 `1144A1128AD1A387D1E8F55C76F7BD4A`；
  【读到】现在 size `25,724,650` / md5 `DDE1A5210FC430679267573B850B7FFB` / mtime `2026-10-03 01:05:14`（本机时区，与本次会话同时段）。
- ⇒ 重建结果**本来就应该**与硬盘上的 `viewerMap.json` 不同；md5 比对既证不了对也证不了错。
- 谁改的：**【未核实】**（推断：老页面 `POST /stock/viewer`，或 `jodb-user` 的保存/自愈）。
- ⇒ 改用 §五 的替代验收；`viewer_db_plan.md:77-78` 的措辞需改写（见 §四）。

### 偏差 2：老写入路径仍然活着、且能从 UI 走到

- 【读到】`renderer/pages/viewer/markTag-ctrl.js:62/112` → `/stock/viewer` → `action/viewer.js:27-40` 写的是 `viewer.json`（并顺手写 renderer 的 `_V` 缓存）。
- 后果：**老 viewer 页面打的标签不会进 map**（map 现在只读 DB）。改动前它进 map，改动后不进 —— 这是**可见的行为变化**。
- ⇒ 测 map 用 **viewer2 页面**（写 DB）；老页面只用来测老接口本身。

---

## 三、切换清单（按执行顺序，顺序不能反）

### 3.0 前置

- [ ] 老接口 `/stock/viewer*` 在 app 内验完；`/stock/viewer2*` 全绿
- [ ] 先查清"测试期内有没有人用老页面打过标签"—— 决定 3.1 要不要做增量合并

### 3.1 数据：viewer.json → DB 的**最后一次**增量

- [ ] 若测试期内老页面写过标签 ⇒ 必须把这批差异合并进 DB，否则永久丢
- [ ] 要点：以 `img` 为主键 upsert、只补差异；**先备份** `.user/viewer.json` 与 `.user/shandy.db`（含 `-wal`/`-shm`）
- [ ] 若确定没人用过 ⇒ 可不合并，但要在切换记录里写明"已知丢弃 = 无"
- 【未核实】现成脚本只有 `scripts/migrations/001_viewer_from_json.js`（全量、表非空默认拒绝、重导需 `--reset`）——**没有增量合并脚本**

### 3.2 前端：先把调用点挪到新接口

- [ ] `renderer/pages/index/tool-bar-ctrl.js:75`：`/viewer/refresh` → `/viewer2/refresh`
- [ ] `renderer/pages/index/index.html:51-53` 删"绑定交易信息"按钮；`tool-bar-ctrl.js:82-90` 删 `bindTradeInfo`
- [ ] **易漏**：`renderer/pages/system/index.html:125`、`renderer/pages/system2/index.html:125` 的 `/viewer/refresh?id=` 也要换（否则删掉老路由后这两个"刷新"按钮 404）
- [ ] `npm run pro:renderer`（renderer 有改动，必须重建）

### 3.3 服务端：删老接口

- [ ] `routes/route.js:107-112` 删老 viewer 组 + 顶部 `import viewer`（:27）
- [ ] `routes/route.js:123-124`：`/viewer2/refresh`、`/viewer2/bindTradeInfo` **renderer 侧无人调用**（首页仍打老路径）→ 与 3.2 一起决定去留
- [ ] 删 `routes/action/viewer.js` 整个文件（它是"写 viewer.json"与"`_V` 跨端写"的最后残存入口）
- [ ] `helper/viewerMap.js`：删 `bindTradeInfo`（含保留的旧实现）+ 随之不再用的 `userJo` import（:9）
- [ ] 删死文件 `helper/index.js`：【读到】它 `import { VIEWER_MAP } from './viewerMap'`（该命名导出**不存在**），全库无导入方

### 3.4 数据文件本体

- [ ] `viewer.json`：建议**归档不删**（改名 `viewer.json.bak-<日期>` 或移入 `_test/bak-*`），留后悔药
- [ ] 确认 `.user/viewerMap.json` / `viewerMap_R.json` 仍能正常重建（衍生文件，可随时重算）

---

## 四、连带要处理的杂项

- [ ] `helper/viewerDb.js:7` 注释"JSON 世界由老的 action/viewer.js + helper/viewerMap.js 继续负责, 二者互不干扰"—— **已过期**（viewerMap 现在读 DB）
- [ ] `helper/viewerDb.js:11` 注释"?dir → 含子目录"—— 实现已是"仅直接子级"（【读到】`getByDir` 用 `isDirectChild` 过滤；`action/viewer2.js:29-32` 注释一致）
- [ ] `helper/viewerMap.js:74-77` 注释里"输出与旧实现逐字节一致"—— 基准失效后应改为"语义等价"，否则将来被当成承诺
- [ ] `doc/viewer_db_plan.md`：§三B 两条 `- [ ]` 勾选 + :77-78 验收条件改写
- [ ] `log.md` 追加本次改动
- [ ] `_test/` 临时件（`build-main.log`、`bak-20261002-viewer-db/`、`zz-*.txt/js`、`s2-*`… 均已 gitignore）—— 留或清，你定
- [ ] 【未核实】`package.json:5` `"main": "./dist/main/main.js"` 与实际产物 `dist/electron/electron_main.js`（`main.config.js:15,28`）不一致；`start` 脚本用的是后者

---

## 五、基准失效后的替代验收

1. **端到端**：viewer2 打标签 → 首页"更新viewerMap" → tags/system 页该标签的"示例图片"应出现
2. **反向判据**：老 viewer 页面打同一标签 → map **不应**变化（证明数据源确实换了）
3. **结构核对**：DB 行数与列 NULL 计数（导入时基线：行 **107,861**；`tags` NULL 89,594 ⇒ 非空 **18,267**；`system` NULL 13,593 ⇒ 非空 **94,268**；`d` NULL 55,199；`code` NULL 55,451；`trade_info` NULL 73,104；非空数由相减得，**【派生】**）
4. **不要**再用 `viewerMap.json` 的 md5/逐字节对账（见偏差 1）

---

## 六、风险与坑（读到的）

- 【读到】`package.json` 的 `//notes` 坑 2：`build.files` 只有 `["dist/**/*"]`，不含 node_modules；`better-sqlite3` 是原生模块且被 webpack externals 放行 ⇒ **打包出的 exe 里没有它**。全量切 DB 后"打包版能否运行"取决于这条是否解决（开发模式 `npm run start` 不受影响）。
- 【读到】同处坑 1：better-sqlite3 必须 `--ignore-scripts` 安装 + 手工放 `electron-v132`（ABI 132）二进制。
- 【读到】`viewerDb.open()` 在"库缺失 / 没有 viewer 表 / better-sqlite3 加载失败"时**抛错不降级** ⇒ 库一旦被移走，"更新viewerMap"会 500（设计如此，但要知道现象）。
- 【推断】`getMapSource()` 的 rowid 序 = 原数组序，依赖迁移脚本按数组序插入；SQLite 的 **VACUUM 会改变无 `INTEGER PRIMARY KEY` 表的 rowid**，若以后对库 VACUUM，map 的"取前 4 张"结果可能变。**【未核实】**该库是否 VACUUM 过、迁移脚本是否严格按数组序插入。
- 【读到】新增记录用 `MIN(rowid)-1` 排最前（`helper/viewerDb.js:235`），语义与原 `unshift` 一致；`viewerMap` 的分块算法依赖输入顺序（`viewer_db_plan.md` 决定 2）。

---

## 七、待定的三件事（本文件不替你决定）

1. **3.1 要不要做增量合并** —— 取决于测试期内用哪个页面打过标签
2. **`/viewer2/bindTradeInfo` 去留** —— renderer 侧无人调用，可与 `/viewer2/refresh` 一起处置
3. **`viewer.json` 归档方式 + `_test/` 临时件留清** —— 建议归档不删
