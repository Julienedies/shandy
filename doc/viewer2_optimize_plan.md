# viewer2 页面优化 —— 任务与实现档案

> **状态：进行中**（建档 2026-10-04；本仓库**当前活跃进度文档**）
> **用途**：① 记录本任务的待办与进度；② 沉淀 viewer2 的功能 / 实现 / 接口速查，避免下次重新读全部代码。
> **开场怎么用**：只读本文「§8 进度快照」+ `log.md` 末尾即可接上任务；需要改代码时再查 §2-§5 速查表。
> **本文件不构成授权**：§6 / §7 的方案只是提案，动手前仍须按 `.clinerules` §3 给清单 + diff 并二次确认。
> 标记口径：**【读到】**= 实际读过代码 / 命令输出；**【推断】**= 由读到的事实推得；**【未核实】**= 只有线索。
> 依据：2026-10-04 一次完整只读核查（viewer2 客户端全部文件 + 服务端 4 个文件 + brick 渲染实现 + 3 份 doc）。

## 0. 用户诉求（本任务起点）

> 用户 2026-10-04：**"这个页面的图片列表每次显示刷新，每次都去服务器全量获取数据，响应慢；但大部分数据是不变的，
> 单项数据的变动，完全可以用单项变动数据完成页面列表更新。"**
> 随后补充：**"如果一个目录没有改变的话，通常不应该连续调用 `loadDirData(dir)`……除了更换目录或强制刷新，
> 都使用缓存数据；标签变化后，缓存数据要做对应的更新。"**

## 1. 一句话现状

把"目录级全量重拉"改成"**目录级缓存 + 单条变更就地更新**"。当前：**只读定位完成、方案已议、代码一行未改**。

## 2. 文件地图（速查）

| 文件 | 角色 | 关键点【读到】 |
|---|---|---|
| `src/renderer/pages/viewer2/index.html` | 骨架 + 全部模板 | `body ic-ctrl="mainCtrl"`；候选下拉 `:16`（`ic-change=addDir`；同行的 `xonchange` 非 brick 指令 ⇒ 无用）、当前目录框 `:22`；按钮组 `:38-42`；搜索区 `:64-73`；`history` 模板 `:94-102`；`viewByDay` 模板 `:108-112`；`list` 模板 + `ic-viewer` 指令 `:117-142`；`:144` / `:150` 内联 `viewerAttach.html` / `markTag.html` |
| `src/renderer/pages/viewer2/main.js` | 主控制器 `mainCtrl` | 启动 `:52-100`；过滤 `:269-303`；绑定 `:307-322`；按日 `:344-369`；**拉数据 `:374-393` + `:415-493`** |
| `src/renderer/pages/viewer2/list-ctrl.js` | 列表 + 大图回调 | `onViewerShow :27-38`（设 `scope.viewerCurrentImg`、`brick.emit('viewer-markTag')`）；`onViewerClose :21-24`（`scope.emit('viewer-close')`） |
| `src/renderer/pages/viewer2/attach-ctrl.js` | 大图操作条 | 回收站 `:45-61`（接口 8 + `api.del`）、标记行情 `:22-41`（接口 9 两段式）、文件夹查看 `:71-73`、显示标记 `:88-90`；`import utils` 保留给 Electron 按钮 |
| `src/renderer/pages/viewer2/markTag-ctrl.js` | 打标签弹窗 | 每显示一张图就 `GET /stock/viewer2?img=`（`:60-62`）；改标签 `POST`（`:108-120`，成功回调只 `console.log`，**未回写列表**） |
| `src/renderer/pages/viewer2/viewer-api.js` | 数据访问层 | 8 个方法，见 §4 |
| `src/renderer/pages/viewer2/historyModel.js` | 历史目录模型 | 按父目录名分组、月倒序；`on('change')` → 保存 setting + 重渲染 + 重扫候选 |
| `src/renderer/pages/viewer2/imgKey.js` | 图片 → 记录键 | 文件名去空白/点、去尾 `_png`；须与 `viewerDir.getImgKey` 一致 |
| `src/renderer/pages/viewer2/helper2.js` | **死文件** | 全库无 import（`main.js:115` 只有一行注释提到） |
| `src/renderer/pages/viewer2/icViewer.scss` / `style.scss` | 样式 | 大图 viewer / 页面样式 |
| `src/renderer/pages/viewer2/viewerAttach.html` / `markTag.html` | 模板片段 | 操作条 / 弹窗（`markTag.html:5-9` 用 `ic-ajax` 拉 `/stock/system2`） |
| ~~`viewer2/viewer-db.js`~~ / ~~`viewer2/helper.js`~~ | 已删除 | 记录读写已由 `viewer-api.js` + 服务端接管 |

## 3. 主流程（含 `loadDirData` 调用链）

```
启动 main.js:52-100   GET /stock/system2 建 tagsMap/systemMap → GET /stock/setting
                      → historyModel.init → scope.init(imgDir) → render('crop') → loadDirs()

scope.init(dir)   :399-407   $.icSetLoading() + setTimeout(…,40) → scope._init(dir)
scope._init(dir)  :415-493   dir 是数组 ⇒ 纯本地(跳过网络)；是字符串 ⇒ loadDirData(dir)   ← 网络
loadDirData(dir)  :374-393   POST /stock/viewer2/dir → 补 v.src → dirDataMap = res.map
                             → bindViewerData(urls) → :491 $list.icRender("list", urls)
```

`loadDirData` 全库**只有 2 处调用**（其它入口都经 `_init` 汇到 `:441`）：

| 调用点 | 触发场景 | 需要网络吗 |
|---|---|---|
| `main.js:334` | 每次**关大图**（`viewer-close` 监听 `:331-341`） | ❌ 不需要（只改了当前这一张） |
| `main.js:441` | `_init(dir)` 收到目录字符串：切/加目录 `:506/:518/:525`、启动 `:591`、`refresh :171-179`、`reverse :182-187`、`toggleOrigin :190-193`、`onFilterByMarked :196-199` | 切目录需要；后三个开关可省 |

## 4. 接口清单（速查）

| # | 方法 / 路径 | 客户端调用点 | 服务端实现 | 读 / 写落点 |
|---|---|---|---|---|
| 1 | POST `/stock/viewer2` | `markTag-ctrl.js:108`、`viewer-api.js:61` | `action/viewer2.js:281-286` | 写 DB `viewer` 表（upsert：已存在则浅合并） |
| 2 | POST `/stock/viewer2/dir` | `main.js:375`（`viewer-api.js:28`） | `action/viewer2.js:72-105` → `viewerDir.getDir` | 读 fs + 读 DB 该目录记录；副作用写 `setting.viewer.imgDir` |
| 3 | GET `/stock/viewer2/dirs` | `main.js:550` | `action/viewer2.js:52-68` → `viewerDir.listCandidates` | 读 `setting.viewer.history` + 扫盘（白名单 `目标行情` / `交易记录`） |
| 4 | GET `/stock/viewer2?img=` | `markTag-ctrl.js:60-62` | `action/viewer2.js:27-49` | 读 DB（`img` 主键） |
| 5 | DELETE `/stock/viewer2?img=` | `attach-ctrl.js:49` | `action/viewer2.js:288-303` | 删 DB 行 |
| 6 | POST `/stock/viewer2/clean` | `main.js:125` / `:152` | `action/viewer2.js:114-167` | 读 DB `img` 列 + `fs.existsSync`；apply 时删行 |
| 7 | POST `/stock/viewer2/move-to-trash` | `attach-ctrl.js:47` | `action/viewer2.js:173-215` | 服务端 fs 搬到 `<目录>/C/`；跨盘 `EXDEV` 回退复制 + 删源 |
| 8 | POST `/stock/viewer2/mark-quotation` | `attach-ctrl.js:27` / `:32` | `action/viewer2.js:225-279` | 拷图 + 改记录 `img` |
| 9 | GET / POST `/stock/setting` | `main.js:95` / `:106` / `:575` | `routes/action/setting.js` | 读写 `setting.json`（白名单 `viewer.root/history/imgDir/interval`） |
| 10 | GET `/stock/system2` | `main.js:78`、`markTag.html:8` | `action/system.js:get2` | 读 system / tags |
| 11 | GET `/file/?path=` | `main.js:380-382` 拼 `v.src` | `action/file.js:21-24` | 出图（全路径放行，**未收窄**） |
| 12 | GET `/viewer2/refresh`、`/viewer2/bindTradeInfo` | renderer 侧暂无调用 | `action/viewer2.js:306-316` | 重建 `viewerMap.json`；`bindTradeInfo` 已停用（`:313-316`） |

路由注册：`src/server/routes/route.js:117-128`（viewer2）、`:131-132`（setting）。

## 5. 数据与键（速查）

- **viewer 表 8 列**：`img,id,timestamp,d,code,tags,system,trade_info`（`helper/viewerDb.js:32`）；全量基线 **107,861 行**（`doc/viewer_db_switch.md:97`）。
- **imgKey**：取文件名 → 空白与 `.` 换 `_` → 去尾 `_png`（`imgKey.js:12-14` ↔ `viewerDir.js:31-33`）。
- **map 形态**：`{"<imgKey>": {tags:[id], system:[id], tradeInfo}}`（`viewerDir.js:234-241`）；`bindViewerData` 把 id 换成对象（`main.js:307-322`）。
- **目录响应形态**：`{urlPrefix, urls:[{f,c,d,code,src}], map, bad, error}`。
- **排序**：`viewerDir._sort`（`:61-140`）按日分组 → 4 天一块 → 合并同 code → 块内排序 → 整块反转；历史调参结果，**不能改**。
- **`timestamp` 更新时被保留**（`viewerDb.js:77-81 applyDefaults` + `:237 Object.assign(旧记录, item)`）⇒ 不能当"更新时间水位"。

## 6. 已定位的优化点（只读核实；**均未获授权动手**）

| # | 位置 | 现象 | 建议 |
|---|---|---|---|
| 1 | `main.js:334` | 关一次大图 = 整目录重拉一次 | 改为就地更新单条 |
| 2 | `markTag-ctrl.js:113` | 服务端已返回新记录，客户端只 `console.log` | 回写列表 / 缓存 |
| 3 | `main.js:196-199` | "按是否标记过滤"是纯客户端逻辑，却走网络 | 本地过滤 |
| 4 | `main.js:399-407` | 每次刷新固定 40ms 起跳 + 全局遮罩闪烁 | 局部更新时跳过 |
| 5 | `markTag-ctrl.js:60-62` | 每显示一张图就一次 `GET ?img=` | 复用列表数据（⚠️ 列表 map 只有 tags/system/tradeInfo，改标签要整条记录 ⇒ 需先补字段） |
| 6 | `viewerDir.js:219-249` | 每次请求重扫目录 + 逐文件名解析 + 全量排序，无缓存（`:8-10` 说明 v3 起刻意删掉 `_R` 缓存） | 进程内按 `dir + mtime` 缓存 |
| 7 | `action/viewer2.js:142-146` | `clean` 对 10 万+ 行逐条 `fs.existsSync` | 分批 / 并发 + 进度反馈 |
| 8 | `main.js:491` | `icRender` 整块 `innerHTML` 重建 + `icCompile` + 30ms（brick 无单行 API，`$extension.js:12-36`） | 局部 DOM 更新（⚠️ 两套更新路径风险） |
| 9 | `main.js:380-382` + `index.html:122` | 图片 `src` 全量下发；是否预加载全部图片**未核实** | 待查 `ic-viewer` 指令 |
| 10 | `helper2.js`、`main.js:113-117`（`ls` 空操作）、`main.js:510-519`（永不触发的死回调）、`index.html:16`（`xonchange`） | 死文件 / 死代码 | 清理（收益 = 可读性） |
| 11 | `main.js:97`（`brick.set`）vs `:105`（`brick.icViewer.set`）+ `index.html:123` 硬编码 `ic-viewer-interval="3"` | 播放间隔可能不一致【推断，未核实】 | 待查 `ic-viewer` |

## 7. 方案讨论记录（2026-10-04）

### 7.1 用户确定的规则

**缓存按目录存；换目录或点"刷新数据"才请求服务器；标签变化后缓存就地更新。**

### 7.2 已议的落法（Step 1，**未落盘**）

- `main.js` 新增 `dirDataCache`，key = `目录|isReverse|isOrigin`；`loadDirData(dir, force)` 先查缓存，命中直接返回，不发请求；
- `:441` 传 `force = isRefresh`（"刷新数据"按钮已置位，`main.js:63` / `:172`）；`:334` 不再调用；
- 新增 `scope.on('viewer-record-changed')`：按 `getImgKey` 把新记录写回所有目录缓存，并只重渲染当前列表（不发请求）；
- `markTag-ctrl.js` 的 `POST` 成功回调里 `scope.emit('viewer-record-changed', data[0])`。

### 7.3 未关闭的问题

1. `isReverse` / `isOrigin` 会换 key ⇒ 仍会请求（排序在服务端；搬到客户端风险高）；
2. **回收站 / 标记行情**之后的缓存失效规则未定（删条目 / 改 `img`），留待 Step 2；
3. 首次给某图打标签后，服务端把该记录排到最前（`viewerDb.js:243`）⇒ 缓存**顺序**要强拉才与服务端一致（本次只保证内容）；
4. 若存在**页面外**写入来源（老 viewer 页 / 手工改库），缓存会显示旧数据 —— 用户未确认是否有此场景。

### 7.4 用户新发现（2026-10-04）：`/stock/viewer2/dir` 的 `urls` / `map` 可在服务端展开

> 用户原话：**"这个接口的 res 包含了几个字段，里面 urls、map 这两个字段，在前端还要重新绑定，这在服务器端就可以做。"**

- **现状（本文 §3 / §4 已核实）**：客户端拿到裸数据后还要做两步加工 ——
  ① 逐条拼 `v.src = /file/?path=…`（`main.js:380-382`）；② `bindViewerData(urls)`（`main.js:307-322`）
  把 `map` 里的 `tags:[id]` / `system:[id]` 换成对象（消费启动时 `GET /stock/system2` 的 `tagsMap` / `systemMap`）。
- **服务端具备条件**【推断，待核查】：`viewerDir.getDir`（`:219-249`）已产出 `urlPrefix / urls / map / bad / error`，
  tags / system 数据服务端同样可读；`urlPrefix` 也已在响应里 ⇒ `src` 可由服务端拼。
- **待核查（未做）**：① 该接口是否还有其它消费方（老 viewer 页等）；② `map` 改展开后与写接口
  `POST /stock/viewer2` 的返回形态是否同构（直接影响 Step 1 缓存就地更新）；③ 客户端 `tagsMap` 是否仍被
  markTag 弹窗需要（不能整省）；④ 响应体变大的代价 vs 客户端省一次遍历；是否连 `tradeInfo` 一起展开。
- **状态**：**未做**（等用户授权只读核查）。

### 7.5 用户精确化定义（2026-10-04，**覆盖 §7.4 的"展开"推测**）

> 用户原话：**"服务端不展开 map 对象，但是要把 map 数据直接绑定到 urls；urls 里面的数组项是一个图片对象，
> 把它对应的标签对象作为一个属性直接添加到图片对象中，这个操作现在是在客户端做，是在 bindViewerData 函数，
> 不过 bindViewerData 函数里把标签 id 替换成了对应的文本，这个替换成文本不需要做。"**
> 用户更正（同日，对 `src`）：**"`v.src = /file/?path=${encodeURIComponent(v.f)}` 这个好像还是放到客户端好，属于衍生计算。"**

- **服务端要做**：① `map` 顶层字段与内容保持**裸 id** 形态（**不展开**）；
  ② **（2026-10-04 用户定稿）拆平 + 加 `_` 前缀**，避免与客户端加工结果撞名：
  `item._tags = rec.tags` / `item._system = rec.system` / `item._tradeInfo = rec.tradeInfo`（三者均为**裸值**，不挂整条 `rec` 属性）；
  ③ 客户端 `bindViewerData` 的读取来源由 `dirDataMap[getImgKey(o.f)]` 改为 **item 自身的 `_tags` / `_system` / `_tradeInfo`**；
  加工结果照旧写回 `o.tags` / `o.system` / `o.tradeInfoText`（**只读 `_*`、不写 `_*`** ⇒ 天然幂等，二次绑定安全）。
- **客户端保留 / 删除**：① `v.src` **保留在客户端**拼（用户定为**衍生计算**，服务端不做）；
  ② `bindViewerData`（`main.js:307-322`）里"id → 文本 / 对象"的替换**保留**（用户 2026-10-04 更正：**客户端需要做把 id 替换成文本**）；
  变的只是**数据来源**：由 `dirDataMap[getImgKey(o.f)]` 改为**挂在该图片项上的属性** ⇒ 省掉 `getImgKey(o.f)` 计算与顶层 map 查找。
- **待核查 / 待定（未做）**：① 新增属性的命名（`v.map` / `v.record` / `v.data`）；
  ② 列表模板 `index.html:117-142` / 大图操作条 / markTag 弹窗是否**依赖标签文本**（依赖则删替换会改变显示）；
  ③ 客户端 `tagsMap` / `systemMap` 是否仍被 markTag 弹窗需要（不能整省）；
  ④ 与写接口 `POST /stock/viewer2` 的返回形态关系（§7.4-②）；
  ⑤ 路由 `POST /stock/viewer2/dir` → `GET`（用户 2026-10-04 要求；需查是否存在遗留 GET）。
- **状态**：**未做**（等授权只读核查）。

### 7.6 只读核查结果（2026-10-04）：绑定搬到服务端的影响面

**查过**：`main.js:290-302 / 305-322 / 458-461`、`index.html:128-139`、`viewer-api.js:28-39`、`markTag-ctrl.js:60-65,100-120`、
`markTag.html:5-9,17-36`、`viewerDir.js:36-58,219-249`、`action/viewer2.js:27-105`、`route.js:115-128`。

- **`bindViewerData` 现在做的 3 件事**（`main.js:310-321`）：① `o.tradeInfoText = rec.tradeInfo`；
  ② `o.tags = rec.tags.map(id => tagsMap[id])`；③ `o.system = rec.system.map(id => systemMap[id])`；
  数据来源 = `dirDataMap[getImgKey(o.f)]`（`main.js:312`）。
- **消费点（全靠展开后的对象）**：列表模板 `index.html:131`（`v.system → o.name`）、`:134-137`（`v.tags → o.text / o.type`）；
  搜索 `main.js:294-297`（`o.text`）；`isFilterByMark`（`main.js:458-461`）只用 `.length`。
  ⇒ 这 3 件事**客户端必须继续做**（用户 2026-10-04 更正），本次只改**数据来源**。
- **markTag 弹窗与本次改动无关**：自己 `GET /stock/viewer2?img=`（`markTag-ctrl.js:60-62`）拿**裸 id 记录**；
  候选标签来自 `markTag.html:5-9` 自带的 `ic-ajax → /stock/system2` ⇒ `main.js` 的 `tagsMap/systemMap` 只服务 `bindViewerData`。
- **服务端已有数据**：`viewerDir.getDir`（`viewerDir.js:234-241`）已按 `getImgKey(rec.img)` 建好裸记录 `map`，
  且本文件自带 `getImgKey`（`:31-33`）⇒ 挂属性**不需要新数据源**（不必读 `action/system.js`）。
- **GET 改造的事实**：`route.js:118` 只有 `POST /stock/viewer2/dir`；**不存在** `GET /stock/viewer2/dir`。
  疑似用户所指的"之前留的 GET" = `action/viewer2.js:37-40` 的 `GET /stock/viewer2?dir=…`
  （注释：仅供对账 / 排查，页面不用；返回**裸记录数组**，与列目录不是同一语义）。**待用户确认**。
- **待定**：① 挂在图片项上的属性名（`rec` / `map` / `data`）—— **用户 2026-10-04 已定：不挂单属性，直接平铺
  `tags` / `system` / `tradeInfo`**；② `map` 顶层字段是否保留（保留 = 兼容，客户端 Step 1 缓存可能仍用）；
  ③ `dirDataMap` 与 `getImgKey` 的 import 是否随之删除（需补读 `main.js:120-290` 确认无其它使用）；
  ④ **二次绑定风险（本条为用户 2026-10-04 补充后新发现）**：同一批 item 会被 `bindViewerData` 处理**两次** ——
  `main.js:339`（`viewer-close` 重拉后再 bind）与 `:425`（传数组的 `_init` 分支）。首次已把 `o.tags` 加工成**对象数组**，
  第二次 `.map(id => tagsMap[id])` 等于**拿对象当 id** ⇒ 标签全变空。**必解**：或幂等（`typeof t === 'object' ? t : tagsMap[t]`），
  或加工结果写独立字段（不覆盖服务端裸值）。**方案待用户选，补读后连同 diff 一起给**。
  ⇒ **已解决（用户 2026-10-04 定稿）**：服务端裸值用 `_tags` / `_system` / `_tradeInfo`，客户端**只读不写**这三个字段
  ⇒ 重复调用幂等，坑消失。
- **状态**：**未做**。

### 7.7 落地方案（2026-10-04，**diff 已给用户，未落盘**）

改动共 5 个文件（完整 diff 见对话同日记录）：

1. **`src/server/helper/viewerDir.js` `getDir`**：建好 `map` 后新增 `list.forEach(item => { item._tags = rec.tags || []; item._system = rec.system || []; item._tradeInfo = rec.tradeInfo; })`；
   **响应不再返回顶层 `map`**（用户确认"肯定不用了"）。
2. **`src/server/routes/action/viewer2.js` `dir()`**：`req.body` → `req.query`；布尔判断兼容字符串
   （`isReverse: query.isReverse !== 'false' && !== false`；`isOrigin: === 'true' || === true`）。
3. **`src/server/routes/route.js:118`**：`app.post('/stock/viewer2/dir')` → `app.get(...)`；位置已在 `:122` 的 `/:id?` 之前 ⇒ 不会被抢。
4. **`src/renderer/pages/viewer2/viewer-api.js` `getDir()`**：`type:'post'` + `JSON.stringify` → jQuery GET（`data` 自动拼 query）；JSDoc 去掉 `map`。
5. **`src/renderer/pages/viewer2/main.js`**：`bindViewerData` 改读 `o._tags` / `o._system` / `o._tradeInfo`（写回 `o.tags` / `o.system` / `o.tradeInfoText`）；
   删 `dirDataMap` 声明（`:68`）与赋值（`:384`）、删 `getImgKey` import（`:20`）；`:373` 注释同步。

**未关闭项 → 已决 / 仍开**：
- ① `main.js:500-606` 已读（用户 2026-10-04 批准）：**无** `dirDataMap` / `getImgKey` 引用 ⇒ 删除安全。**已完成**。
- ② 用户 2026-10-04 决定：`setting.viewer.imgDir` 写入**保留**（"副作用只是做了一个访问记录，没影响"）。**已完成**。
- ③ 连带影响（**仍开**）：Step 1 缓存内容由 `res.map` 变为**整个 `res.urls`**（每项自带数据 + 顺序），§7.2 需据此更新。
- ④ 新发现（**未做**）：`src/renderer/pages/viewer2/imgKey.js` 改动后**全库无引用**（只剩服务端 `viewerDir.js:30` 注释提到它）⇒ 是否删该文件，待用户定。

- **状态**：**已完成（2026-10-04 落盘，5 文件 9 处）**；运行验证（构建 / 页面手点 / 接口冒烟）**未做**，需单独授权。
  - 落盘位置：`viewerDir.js:243-257`（挂 `_tags/_system/_tradeInfo`、返回删 `map`）；`action/viewer2.js:72-88`（`body`→`query` + 字符串布尔兼容）；
    `route.js:118`（`app.post`→`app.get`，位置在 `:122` 的 `/:id?` 之前）；`viewer-api.js`（`getDir` 改 jQuery GET + `data`）；
    `main.js`（`:20` 删 import、`:67` 删声明、`:303-319` 改读 `o._*`、`:370` 注释、`:381` 删 `dirDataMap = res.map`）。
  - 自检证据：全库搜 `dirDataMap` / `res.map` 在 `src/**` **已无**；`main.js:500-606` 无 `dirDataMap` / `getImgKey`。

### 7.9 页面初始化重复请求 `GET /stock/viewer2/dirs`（2026-10-05，只读定位完成）

> 用户报告："页面初始化，发现页面有两个 `http://127.0.0.1:3300/stock/viewer2/dirs` 请求"
> （授权范围：只读定位 —— `main.js` 启动段 + `historyModel.js` + `viewer-api.js`。**本小节只是核查结论，不构成修改授权**）

**结论【读到，确定】**：启动时 `loadDirs()` 被调用 **2 次**，且两次都是真请求（`viewer-api.js:82-84 listDirs()` 无缓存、无在飞去重）。

1. `main.js:583` `historyModel.init(viewerVm.history || [])`
   → `historyModel.js:39-42` `init()` 调 `this.cb()` → `:13-16` `cb()` 调 `this._cb()`
   → 命中 `main.js:566` 注册的 `change` 回调 ⇒ **回调末尾 `:573 scope.loadDirs()` = 第 1 个请求**；
2. `main.js:594` `scope.loadDirs();`（注释："首次拉根 + 可添加候选"）⇒ **第 2 个请求**。

**关键点**：`historyModel.on("change", cb)`（`historyModel.js:60-62`）是**单回调覆盖**（写 `_cb`），且 `init()` 无条件调 `cb()`
⇒ 只要 `mainCtrl` 启动一次就必然触发一次 change 回调 ⇒ `:594` 那一行是**冗余的**（不是"首次"，而是"第二次"）。

**另外两处会发 `/dirs` 的点（本次不涉及，属预期行为）**：`main.js:500 addDir` → `historyModel.add()` → change 回调；
`main.js:533 remove()` 同理（`add` 内有 `includes` 去重，重复添加同一目录不再触发）。

**可选修法（均未落盘、未获授权）**

| 方案 | 改动 | 影响 / 风险 |
|---|---|---|
| A（最小） | 删 `main.js:594` 一行 | 少 1 个请求；下拉仍由 init 触发的 change 回调填充。风险：将来若 `historyModel.init` 不再 `cb()`，下拉就没人填 |
| B（稳） | `loadDirs` 加**在飞去重**（`if (scope._loadingDirs) return scope._loadingDirs`，finally 清空） | 启动 2 次调用合并为 1 个请求；对今后任何重复触发都免疫；改动比 A 稍大 |
| C | A + B 都做 | 语义最清晰 |

**实施状态（2026-10-05，定稿）**：**A = 用户自行修改完成**（用户原话"我已经按A修改了"）【未核实：本轮未读 `main.js` 复核，代码现状以仓库为准】；
**B = 被否**（用户 2026-10-05 评判："B有点过度设计了，非正常使用场景"）⇒ 在飞去重**不做**；**C 随 B 一并作废**。
⇒ 本项修法**以 A（删 `main.js:594` 一行）收尾**；后续若有人再新增 `loadDirs()` 触发点导致重复，再回来评估。

## 8. 进度快照（以本表为准）

| 项 | 状态 | 证据 |
|---|---|---|
| viewer2 客户端 / 服务端全量只读核查 | **已完成** | 本文 §2-§6（2026-10-04） |
| `loadDirData` 调用链与瓶颈定位 | **已完成** | `main.js:334` / `:441`；`viewerDir.js:143-158`；`$extension.js:12-36` |
| 缓存 + 标签就地更新方案（Step 1） | **进行中（已议未落盘）** | §7.2 |
| dir 接口：绑定搬服务端（平铺 `_tags/_system/_tradeInfo`、删顶层 `map`、POST→GET） | **已完成（2026-10-04 落盘）** | §7.5 / §7.7；5 文件 9 处 |
| 上述改动的运行验证（构建 / 页面手点 / 接口冒烟） | **未做** | 需单独授权 |
| Step 1 落盘 | **未做** | 未获授权（用户 2026-10-04："再考虑考虑"） |
| 回收站 / 标记行情 缓存失效（Step 2） | **未做** | §7.3-2 |
| 运行验证（构建 / 页面手点） | **未做** | — |
| **dir 接口性能实测**（SQL / JSON.parse / moment） | **已完成（2026-10-04）** | 目录 `E:\dev\simg\目标行情\2026-09`（png 7195 / 记录 3622）：SQL 7~9ms，plan = `MULTI-INDEX OR` + 2×`SEARCH … USING COVERING INDEX sqlite_autoindex_viewer_1` ⇒ **走索引、非全表扫**；3 列 `JSON.parse` 1.6ms；`supplement` 的 moment（带格式）×7195 = 57.9ms。证据：`log.md:936-953` |
| **`_sort` 比较器去 moment**（440ms → 1ms） | **已完成并验收** | `src/server/helper/viewerDir.js:64-70`（比较器改 `a.d` 字符串比较，ISO 定长 ⇒ 序不变）；实测 440.8ms → 1.3ms；用户 2026-10-04 重启服务后验收："很好，改善明显" |
| `supplement` 改原生 `Date`（约省 58ms） | **未做** | 需先在真实文件名上逐值比对 `d` / `c`；未获授权 |
| `isMerge` / `groupBy` / `readdirSync` + 序列化 **分段计时** | **未做** | 剩余 ~400-500ms 的分布仍未知（推断项，无实测）；未获授权 |
| 服务端结果缓存（§6-#6；用户："以前是用 json 缓存了结果"） | **未做** | 需先定失效规则（新增/改名/删图、`markQuotation` 拷图）；在去 moment 之后优先级已下调 |
| 把「实测表 + 验收」补进本文档 §7.8 | **未做** | 用户曾拒绝该稿，待其定 |
| §10 变更记录追加 §7.7 / 本次实测 行 | **未做** | 用户曾拒绝该行，待其定 |
| **页面初始化重复请求 `/dirs`**（§7.9） | **A 已修（用户自改，未核实）；B 被否** | 启动时 `loadDirs()` 被调 2 次（`main.js:573` = init 触发的 change 回调 + `:594` 显式调用）；A = 删 `:594`（用户 2026-10-05 口述已改）；B = 在飞去重，**用户判定"过度设计、非正常使用场景" ⇒ 不做**，C 随 B 作废 |
| **下一步** | ①（可选）继续压 `dir` 接口 ⇒ 先授权加分段计时；② Step 1 缓存落盘（含 §7.7-③ 缓存内容改整个 `res.urls`）；③ §7.8 / §10 是否记；④ `imgKey.js` 是否删（§7.7-④） | **未获授权** |

## 9. 风险与坑

- brick 无单行渲染 API（`$extension.js:12-36`）：局部更新要手写 DOM，与模板形成两套路径；
- `viewerDir._sort` 不可改（顺序是历史调参结果，一改页面就"乱"）；
- `timestamp` 不能做水位、DB 无 `updated_at` ⇒ 服务端增量接口（`?since=`）必须加列 + 迁移；
- 打包版缺 `better-sqlite3` 的 `.node`（`doc/viewer_db_switch.md:104`）⇒ 优化只在开发模式可见；
- 服务端 `dir` 接口的成本主要在**扫目录 + 解析 + 排序**，不在 SQL（`getByDir` 走主键 LIKE 前缀 + `isDirectChild` 过滤）。

## 10. 变更记录

| 日期 | 变更 |
|---|---|
| 2026-10-04 | 建档：文件地图 / 主流程 + `loadDirData` 调用链 / 12 条接口 / 数据与键 / 11 处优化点 / 缓存方案与未关闭项 / 进度快照。**未改动任何业务代码。** |
| 2026-10-04 | 新增 §7.4：用户新发现 —— `/stock/viewer2/dir` 的 `urls` / `map` 展开可搬到服务端（4 项待只读核查）。 |
| 2026-10-04 | 新增 §7.5：用户精确化 —— **不展开 map**，只把 map 记录挂到 urls 项上；客户端删 id→文本替换；`src` 服务端拼；另要求该接口由 POST 改 GET。 |
| 2026-10-04 | 新增 §7.6：只读核查结果（10 个位置）—— 模板 / 搜索**依赖展开后的对象**；markTag 与此无关；服务端**无需新数据源**；不存在遗留 `GET /dir`。**并更正 §7.5**：客户端继续做 id→文本，只改数据来源。 |
