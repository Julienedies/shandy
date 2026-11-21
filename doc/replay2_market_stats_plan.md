# replay2 ·「市场技术统计」可视化 —— 任务文档

- **状态：进行中**（代码已于 2026-11-13 落盘，**待用户实测**；我未运行构建 / 未做任何测试）
- 创建：2026-11-09
- 授权范围：用户提供数据文件路径 `file:///E:/dev/shandy-win-webpack5/data/replay.json` 并明确诉求「把 `市场技术统计.*` 里的数字可视化，附加到每个列表项」
  ⇒ 只读该数据 + 只读页面文件；**改文件前仍按 §3 出清单 + diff**。

## 1. 目标（用户原话）

> 「这个是页面使用的数据，里面有个字段 是 "市场技术统计.*"，我希望把里面的数字可视化，附加到每个列表项」

即：在 `stock/replay2` 页面的**每个列表项**（= 每一天的一张表，`index.html:31-33` 的 `.tableBox`）上，把该日的市场技术统计数字以图形方式呈现。

## 2. 数据勘查（实测，2026-11-09）

来源：`data/replay.json`，2.35 MB，**540 条**记录，数组，键为**扁平点号键**，值**全部是字符串**。

| 字段 | 覆盖 / 540 | 日期范围 | min ~ max（均值） | 备注 |
|---|---|---|---|---|
| `市场技术统计.最高板` | 134（numeric 102） | 2024-08-23 ~ 2026-11-06 | 3 ~ 10（5.4） | 核心指标 |
| `市场技术统计.连板数` | 135（numeric 98） | 同上 | 3 ~ 24（12.1） | 核心指标 |
| `市场技术统计.涨停数` | 100（numeric 68） | 同上 | 30 ~ 125（59.2） | 核心指标 |
| `市场技术统计.炸板数` | 152（numeric 121） | 同上 | 13 ~ 70（32.2） | 核心指标 |
| `市场技术统计.上冲数` | 65（numeric 14） | 2024-08-23 ~ 2025-05-23 | 91 ~ 357（163.8） | **大量空串**，历史遗留 |
| `市场技术统计.连板梯队` | 63（numeric 7） | 2024-08-26 ~ 2025-05-23 | 形如 `"10,4,3"` | 多为空串，历史遗留 |
| `市场技术统计.备注` | 3 | 2026-10-08 ~ 2026-10-14 | 自由文本（如「炸板数量大增」） | 忽略 |

近期样本（`2026-11-06`）：`最高板=5 连板数=11 涨停数=32 炸板数=16`（4 项齐全）。

**结论**：只需处理 4 个核心指标；缺值（大量历史记录没有这 4 个键）必须显示为占位而不是 0。

## 3. 现状证据

- 数据：`main.js:65` `$.get('/stock/replay?date=...')`，`:90` `scope.render('replays', arr)`。
- `main.js:114-142` `fixData()` 按 `.` 拆键构造嵌套对象 ⇒ 页面里可读 `replay['市场技术统计'] = { 最高板:'5', 连板数:'11', 涨停数:'32', 炸板数:'16' }`。
- `replay-tpl.html:4` 的 `a1 = ['大局观','亏钱效应','赚钱效应','周期节奏','主线热点']`、`a2 = ['日内','推演应对','目标行情','交易计划','交易备注','交易总结']`，**都不含「市场技术统计」** ⇒ 该字段目前完全不显示。
- 列表项外观：`index.html:31-33` 每个 `.tableBox`（`ic-for="i, replay in model"`），表头行是折叠状态下**唯一可见**的行（`style.scss:24-43` 的 `.shrink` 规则）。
  ⇒ 可视化必须挂在**表头行**（`replay-tpl.html:5-28` 的 `thbox` 区域，现有内容：情绪周期 / 周期节奏 / 日标记 / 方向胶囊 `.point` / 编辑图标）。
- 可视化库现状：`echarts@4.9.0` 已在 `package.json:90`，且 `.build/webpack/renderer.config.js:140,575-579` 有独立 vendor 拆分；已有用法 `src/renderer/pages/stock/review/main.js:5,27`。
  **但** 540 个列表项 ⇒ 每行一个 echarts 实例不可行（实例开销 + 折叠容器里 init 尺寸为 0）。

## 4. 定稿规格（2026-11-13，已落盘）

| 项 | 定稿 |
|---|---|
| 入口 | 页头第三个按钮「市场统计」→ 切换 `#replay.show-mstat`；**不记忆**，刷新回隐藏 |
| 位置 | 表头行 `.thbox` **最左**（在 `.cycle` 之前），默认 `display:none` |
| 分面 | 横排 3 列：最高板(橙 `#e8850c`) / 涨停数(红 `#ff4d4f`，内含连板紫段 `#a55eea`) / 炸板数(绿 `#2ecc71`)，纵向读趋势 |
| 条 | 纯色、高 10px、无底槽无分格；满量程宽度 = CSS 变量 `--mstat-w: 6em`（`style.scss:28`，14px 基准 ⇒ 84px），想放大起伏只改这一处 |
| 数字 | 各分面图形右侧，1em（14px）、与条同色；涨停面显示 `涨停 连板`（如 `32 11`） |
| 缺值 | 条长 0，数字灰色 `rgba(255,255,255,.45)` 显示 `0` |
| 基数 | **固定**：最高板 20 / 涨停 100 / 炸板 60（连板与涨停共用 100 刻度）⇒ 跨年可比；超出截顶，数字照实 |
| 紫段 | 绝对定位在条左端，宽度按连板/100 ⇒ 恒 ≤ 红条 |
| 不动 | 表格结构、`src/renderer/pages/rp/replay.scss`、不新增依赖 |

相对 2026-11-12「方案 1 纵向阶梯」的差异：用户 2026-11-13 改选「横排 3 分面 + 默认隐藏 + 页头开关」；原方案的 20px 行间缝问题随之消失。

### 4.1 落盘清单（2026-11-13，用户回「好」后执行）

| 文件（绝对路径） | 内容 |
|---|---|
| `src\renderer\pages\stock\replay2\market-stats.js` | **新建**。`attachMarketStats(replays)` 给每条挂 `replay.mstat`（3 个 `{code,pct,seg,segPct,v1,v1miss,v2,v2miss}`）；`MSTAT_BASE` 固定基数；`readStat()` 对空串/非数字返回 `ok:false` |
| `...\replay2\main.js:18` | `import { attachMarketStats } from './market-stats.js'` |
| `...\replay2\main.js:91-92` | `attachMarketStats(arr)`（在 `scope.render` 之前） |
| `...\replay2\main.js:69-72` | `scope.toggleMstat = () => $elm.toggleClass('show-mstat')` |
| `...\replay2\index.html:20` | 页头第三个按钮「市场统计」 |
| `...\replay2\replay-tpl.html:10-22` | `.thbox` 首个子元素 `.mstat` → 3 分面（`ic-for` + `ic-if` + `ic-style`） |
| `...\replay2\style.scss:24-102` | `.mstat` 全套样式 + `&.show-mstat .mstat{display:flex}` |

注：`main.js:17` 的 `import { createPanX } from './pan-x';` **不是本次新增**（落盘前已存在）；pan-x 仍无调用点、无 `refresh()`。

## 5. 未做

1. **未运行构建、未做任何测试**（用户 2026-11-13 原话：「代码完成，我测试，你不要测试」）。
   ⇒ 模板 `ic-for` / 三元 `ic-class` / `ic-style` 是否被 brick 正确渲染、紫段位置、缺值灰色 `0`、刷新后是否回到隐藏，均**未实测**。
2. 未确认「同一天 4 个键是否总是齐全」（只确认了首尾样本齐全）。
3. 未处理 `上冲数` / `连板梯队`（历史遗留、多为空串）。
4. pan-x 未接入 `main.js`（`scope.render` 之后仍需 `panX.refresh()`）——**未获授权**。
5. 打开统计后 `.thbox` 变宽，可能触发横向溢出；未与 pan-x 联调。

## 6. 变更记录

- 2026-11-09：建档；完成数据勘查（见 §2 表格，均为实测值）。
- 2026-11-12：定方案 1（用户选）；出四文件完整 diff（未落盘）；同日按用户要求新增协作规范 §9（写入 `.clinerules` / `AGENTS.md`）。
- 2026-11-13：用户改选「插入 `.thbox` + 默认隐藏 + 页头开关、不记忆」；据此重出规格并**落盘 5 个文件**（见 §4 / §4.1）。同日用户指示「我测试，你不要测试」⇒ 构建与实测由用户执行，我未跑 `npm run pro:renderer`。
- 2026-11-13（第二轮）：用户反馈「柱形图和字体太小」，按 B 档放大，**只改 `style.scss`**：`--mstat-w` 4em→6em（56→84px）、`--mstat-h` 7px→10px、`.nums` font-size 0.8em→1em（11.2→14px）、分面 gap 0.6em→0.9em、条与数字 gap 0.25em→0.35em。未实测（§10）。
- 2026-11-13（第三轮）：用户实测报「柱形图没有了」。原因：我用 `ic-style="--p:{{}}` 注入 CSS 自定义属性，brick **没有写入** ⇒ `calc(var(--mstat-w) * var(--p,0)/100)` 取 0 ⇒ 条宽 0。
  **修正方案**（已验证可渲染的写法）：`.bar` 固定宽 `--mstat-w` + `.fill`/`.seg` 用**百分比宽度**；数字绝对定位在 `.fill` 的 `left:100%` ⇒ 仍然紧贴条尾。
  本轮同时：`--mstat-w` 8em（112px）、`--mstat-h` 13px、数字 1.15em（≈16px）、`.mstat-item` 固定格宽 `calc(8em + 4em)`、`.is-miss` 改深灰 `rgba(0,0,0,.35)`（因 `.mstat` 是白底）、分面顺序改 涨停 → 炸板 → 最高板。均未实测（§10）。
- 2026-11-13（第四轮，简化）：用户指出实现过度复杂（"只是一个有背景颜色的 div，后边加一个数字"）。
  彻底去掉百分比、CSS 自定义属性、绝对定位：JS 直接算 em 宽度（`market-stats.js:37` `FULL_EM = 8`），
  模板一行 `<i class="fill" style="width:5.12em">` + 紧跟 `<b class="num">数字</b>`；
  CSS 只剩 `.fill`（色块）/`.seg`（紫段）/`.num`（数字）。条宽不再依赖任何父级宽度 ⇒ 结构上不会再出现 0 宽。
  当前代码：`market-stats.js:36-46,62-90`、`replay-tpl.html:15-22`、`style.scss:25-85`。未构建、未实测（§10）。
- 2026-11-13（第五轮，拖动）：用户实测「切换市场统计后拖动有问题」。
  根因（读代码确认）：`pan-x.js:58-69` `measure()` 把可拖范围 `minX` 缓存，只在 `enable()`（:276）和窗口 `resize`（:244）时重算；
  宽度变化（开关 `.mstat` / `render`）后不重算 ⇒ 范围过期；初始化时若无溢出则 `minX = 0`，`onPointerDown` 里 `if (minX >= 0) return` 会直接放行 ⇒ 完全拖不动。
  采用**方案 A（最小改动，用户选定）**：`pan-x.js:160-161` 在 `onPointerDown` 中先 `measure(); setX(x);`（按下时重测，并把旧位移夹回新范围），
  `main.js` **不改**、不需要任何 `refresh()` 调用。未构建、未实测（§10）。
  遗留（未做，未获授权）：内容变短时若用户不拖动，位移会停在空白处（需 `render` 后 `refresh()`，用户未要求）。
  用户对本实现的评价：过于复杂（inertia / click 吞并 / 父级 overflow clip / transform 建 containing block 都是负担）；方案 B（改原生 `scrollLeft`）因与 `header{position:fixed}`、纵向滚动冲突，本轮未采用。
- 2026-11-13（第六轮，数字入条）：用户要求「把数字放到颜色元素里，右对齐」（宽高用户已自行调好：`.mstat-item` 12em/39px、`.fill` 20px，未动）。
  `replay-tpl.html:19-24`：`<b class="num">` 移到 `<i class="fill">` 内部；`.fill` 加 `ic-class="fill {{ s.miss ? 'is-miss' : '' }}"`。
  `style.scss`：`.fill` 改 `display:flex; align-items:center; padding:0 2px; box-sizing:border-box; color:#fff`，并加 `.fill.is-miss{background:transparent; color:rgba(0,0,0,.35)}`；`.num` 加 `margin-left:auto`（右对齐到条尾）。
  `.seg` 保持普通 flex 项（不定位），排在数字左边；`.fill` 未设 `min-width` ⇒ flex 默认 `min-width:auto` 会让短条自动撑到数字宽度，数字不会溢出条外（代价：极小的值条会略变长）。
  未构建、未实测（§10）。

## 7. 下一步（**未获授权**）

- 等用户实测反馈：渲染异常（模板语法 / 样式）时按反馈单点修。
- 若「起伏偏钝」：只调 `style.scss:27` 的 `--mstat-w`,不动数据逻辑。
- pan-x 接入 `main.js`（需另授权）。
