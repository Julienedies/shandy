# replay2 页面横向拖动（pan-x 组件）—— 任务文档

- **状态：进行中**（组件已完成并落盘；页面**未接入**、**未实测**）
- 创建：2026-11-09
- 当前授权档位：Act 模式下用户明确说「落盘」；范围 = 新增 `pan-x.js` + 本文档 + `log.md` 流水。
  `main.js` / `index.html` / `style.scss` **用户明确表示"我自己决定调用"，不在本次授权内**。

## 1. 目标（用户原话）

> 「我希望页面添加横向拖动功能，当前页面是一个列表，每一行代表一天的交易数据总结，但内容太多，横向会溢出，
> 所以我想做类似百度地图那样的拖拽功能，但只是横向拖拽」

补充约束（用户后续明确）：
1. **不要横向滚动条**；
2. 拖动功能**独立于页面其它功能，可单独开启和禁用**；
3. 「你完成功能组件，告诉我接口，我自己决定调用」——即只交付组件，接入由用户决定；
4. 不装 npm 包（在对比了 5 个候选包后由用户选定"自己写"）。

## 2. 背景与证据（`文件:行`）

- 页面 = `src/renderer/pages/stock/replay2/index.html`（用户确认；原说的 `stock/replay.html`、`relay2` 均不存在，实际为 `replay2`）。
- 列表容器：`index.html:29` `<div id="list" class="no-select" ic-tpl="replays">`，每条 replay 一个 `.tableBox`（`:31-33`），内容来自 `replay-tpl.html` 的 `replay` 模板。
- 数据：`main.js:65` `$.get('/stock/replay?date=...')` → `main.js:90` `scope.render('replays', arr)` **一次性全量渲染**。
- 现有会与拖动争抢鼠标事件的交互：
  - `main.js:38-41` `toggleTable`（双击任一表头行）
  - `main.js:43-45` `toggleMsgBox`（点消息面）
  - `main.js:48-57` 编辑 / 查看（`window.open`）
  - `replay-tpl.html:46,58,64` `ic-click="filterByKey:..."`（点字段名筛选）
- `index.html:29` 的 `no-select` 已禁掉文本选中，对拖动是加分项。
- 选型风险证据：`package.json:71-72` 的 `//notes` 记录「webpack 的 externals 由 `Object.keys(dependencies)` 自动放行」⇒ 新增依赖有"装上了但运行时 require 不到"的坑，这也是选择零依赖自写的依据之一。

### 2.1 npm 候选对比结论（2026-11-09 查 registry）

| 包 | 版本 / unpacked / 依赖 | 只横向 | 无滚动条 | 独立开关 | 惯性 |
|---|---|---|---|---|---|
| @use-gesture/vanilla | 10.3.1 / 39 KB / `@use-gesture/core` | ✅ axis | ✅（只出手势） | ✅ destroy | ✅ |
| @better-scroll/core | 2.5.1 / 397 KB / `shared-utils` | ✅ | ✅ | ✅ enable/disable | ✅ |
| interactjs | 1.10.28 / 1.4 MB / `@interactjs/types` | 需 modifier | ✅ | ✅ unset | ✅ |
| @panzoom/panzoom | 4.6.2 / 162 KB / 零依赖 | ❌ 两轴 | ✅ | ✅ destroy | ❌ |
| dragscroll | **0.0.8（2016）** / 极小 / 零依赖 | ✅ | 需 CSS 隐藏 | ❌ 无 API | ❌ |

结论：没有一个同时满足三条约束；`@better-scroll/core` 会接管滚动容器，与 `header{position:fixed}`（`style.scss:9-12`）配合需试错 ⇒ 自写。

## 3. 已完成（带证据）

1. **新增 `src/renderer/pages/stock/replay2/pan-x.js`（358 行，零依赖）**
   - 位移：`transform: translate3d(x,0,0)`，不产生滚动条；父元素 `overflow-x: clip`（不支持时退化 `hidden`）裁剪溢出 —— `pan-x.js:250-268`。
   - 范围：`measure()` 用 `el.scrollWidth - el.clientWidth` 算 `minX`（量之前把自身 transform 临时置 `none`）—— `pan-x.js:64-75`。
   - 只横向：`axisLock`，纵向位移大于横向时放弃本次拖动 —— `pan-x.js:184-187`。
   - 防误触：位移超过 `threshold`(5px) 才算拖动；拖动结束后在 document 捕获阶段吞掉随后一次 `click`（350ms 兜底）—— `pan-x.js:145-154, 208-220`。
   - 独立开关：`enable()/disable()` 只挂卸自身监听，并完整还原 `cursor` / `will-change` / `user-select` / 父元素 `overflow` —— `pan-x.js:272-311`。
   - 惯性：速度采样 + `requestAnimationFrame` 衰减（默认 0.92，`inertia:0` 可关），撞边界即停 —— `pan-x.js:108-135`。
2. **新增本文档**（§6 要求）。

## 4. 进行中

- 无。

## 5. 未做（明确未获授权 / 未执行）

1. **页面未接入**：`main.js` 顶部 `import { createPanX } from './pan-x'`；建实例；在 `main.js:90` `scope.render('replays', arr)` **之后**调 `panX.refresh()`。
2. **未跑任何构建**（`pro:renderer` / `dev` 均未执行），也**未在 Electron / 浏览器里实测**拖动手感。
3. **未读 `src/renderer/pages/rp/replay.scss`** ⇒ "内容是否真的横向溢出"**未核实**。若不溢出，`minX = 0`，拖动静默无效（不报错）。
4. 触屏 `touch-action` 未设置（当前靠 `axisLock` 判断方向）。
5. `index.html` / `style.scss` **未改**（组件全部用内联样式，无需 CSS 配合；若用户要 CSS 钩子，可加 `.pan-x{cursor:grab}` `.is-panning{cursor:grabbing}`）。

## 6. 接口（交付给用户自行调用）

```js
import { createPanX } from './pan-x';

const pan = createPanX(el, {
    threshold: 5,          // 超过多少 px 才算拖动
    axisLock: true,        // 只横向
    inertia: 0.92,         // 0 = 关闭惯性
    maxVelocity: 1.6,      // px/ms
    minVelocity: 0.02,
    suppressClick: true,
    cursor: true,
    clipParent: true,      // 自动给父元素加 overflow-x:clip（不产生横向滚动条）
    resetOnDisable: true,
    exclude: 'a,button,input,textarea,select,label,[data-no-pan]',
    onStart, onEnd, onOffset
});

pan.enable(); pan.disable(); pan.toggle(); pan.isEnabled(); pan.isPanning();
pan.refresh();   // ★ 每次 render 之后必须调
pan.reset(); pan.getOffset(); pan.setOffset(x); pan.getBounds(); pan.destroy();
```

## 7. 变更记录

- 2026-11-09：建档；写入 `pan-x.js`（新增，358 行）与本文件；`log.md` 追加一条流水。

## 8. 下一步（**未获授权**）

- 接入 `main.js`（+3 行）并在渲染后 `refresh()`；
- 跑 `npm run pro:renderer` 或 `npm run dev` 验证编译；
- 实机验证 4 项：能拖 / 无横向滚动条 / 拖动后不误触筛选与编辑 / 双击展开仍正常；
- 如需移动端顺手，加 `touchAction: 'pan-y'`。
