# viewer.json 读写链路 HTTP 化 —— 定稿方案 v3

> **状态：方案已定稿，尚未开始实施（未改动任何代码）**
> 最后更新：2026-10-02
> 仓库：`e:\dev\shandy-win-webpack5`
> **冲突裁决：本文件 > 上下文摘要 > log.md > 任何"待办 / Next / 建议"**
> 本文件是长期执行依据，改动请在 §11 追加变更记录。

## 0. 怎么用这份文档
1. 开工前先读 §1（背景与证据）、§2（约束）、§6（未核实项）。
2. 只做 §7 中当前阶段的事，**不顺手扩范围**。
3. §9「暂不做」里的东西，不要因为"顺手"去动。
4. 任何落盘前，按 `.clinerules` 第 3 条提交：**待改文件清单（绝对路径）+ 每处改什么/为什么 + diff**，等用户二次确认。
5. 文中严格区分「事实 / 推断 / 未核实」。

---

## 1. 背景（已核实的事实 + 证据）

### 1.1 数据规模与形态
| 项 | 事实 | 来源 |
|---|---|---|
| 文件 | `.user/viewer.json`，24MB+ | 用户确认 |
| 体量 | 107,861 条；`img` 唯一；按 `timestamp` **严格降序**（最新在前） | 用户确认 |
| 字段 | 约 17% 的记录有 `tags`；`timestamp` 100% 存在 | 用户确认 |
| 增长 | 约 +7MB/月，**只增为主** | 用户确认 |
| 记录创建时机 | **打标签时才新增记录**（添加目录/浏览本身不写文件） | 用户确认 |
| 月目录 | `E:\dev\simg\<类型>\<YYYY-MM>`，例 `E:\dev\simg\目标行情\2025-05`；**当前月目录全部挂在 `E:\dev\simg` 下** | 用户确认 |
| 月目录清单 | `setting.json` 的 `viewer.history` = 月目录数组 | 用户确认 + `viewer2/main.js:472` |
| 目录级缓存 | `_R` = 目录图片清单（含解析出的 `c/d/code`）；`_V` = 每张图的 `{tags,system,tradeInfo}` | `viewer2/helper.js:40-97` |

### 1.2 现有读写链路（证据 = `文件:行`）
| 位置 | 行为 |
|---|---|
| `src/libs/jodb.js:21-37` | **单例被注释掉**（原因：跨 renderer 不是真单例）→ 每次 `jodb()` 都新建 `jsono`，**整份读盘 + parse** |
| `src/libs/jodb.js:57-61` | `dob.on('change')` → `jo.json = dob.get(); jo.save()` → **整份重写**（写放大） |
| `src/libs/jodb-user.js` | `jodbUser(name, init, conf)` = `jodb(USER_DIR/name.json, ...)` |
| `src/renderer/pages/viewer2/viewer-db.js:15` | 页面级共享实例 `ju('viewer', [], {key:'img'})`（2026-10-01 加，解决 attach-ctrl 每次重建实例） |
| `src/renderer/pages/viewer2/main.js:240-286` | `bindViewerData()`：逐张 `viewerJodb.get2(f,'img')` → 抄进 `_V` → `viewerCacheJo.save()` |
| `src/renderer/pages/viewer2/main.js:353-423` | `_init()`：`fs.existsSync(dir)` → `helper.getImages()` → `helper.getViewerCacheJo()` → `bindViewerData()` → 过滤 / 按日分组 → 渲染 |
| `src/renderer/pages/viewer2/main.js:289-297` | `viewer-change` 事件 → `setTimeout(1s)` 后 `viewerCacheJo.refresh()`（掩盖"服务端改了 `_V`、本地看不到"） |
| `src/renderer/pages/viewer2/main.js:105-127` | `scope.clean`：`fs.existsSync` 校验并逐条 `remove` |
| `src/renderer/pages/viewer2/main.js:451-454` | `scope.remove`：删除历史目录（会写 setting） |
| `src/renderer/pages/viewer2/helper.js:40-86` | `getImages()`：`_R` 命中 or `fs.readdirSync` + `.png` 过滤 + `supplement()` + `_sort()` + 落盘 |
| `src/renderer/pages/viewer2/helper.js:92-97` | `getViewerCacheJo(dir)` → `_V` 缓存 |
| `src/renderer/pages/viewer2/helper.js:107-120` | `getDirKey(dir)` → 父目录名_叶子目录名 |
| `src/renderer/pages/viewer2/helper.js:124-…` | `getImgKey(imgPath)` → **未读全（Act 时确认）**，推测 = 文件名 |
| `src/renderer/pages/viewer2/helper.js:329-390` | `renameByOcr()`：`fs.renameSync` + OCR → **功能废弃** |
| `src/renderer/pages/viewer2/attach-ctrl.js:60-66` | `get2(f,'img')` + `set(改 img 后的记录)` |
| `src/renderer/pages/viewer2/attach-ctrl.js:84-87` | `remove(imgObj.f, 'img')`（按**路径**删，与 `DELETE /:id` 语义不符） |
| `src/renderer/pages/viewer2/markTag-ctrl.js:61-77` | **已经是** `$.ajax GET /stock/viewer?img=…`（注释：为浏览器兼容） |
| `src/renderer/pages/viewer2/markTag-ctrl.js:110-119` | **已经是** `$.ajax POST /stock/viewer` |
| `src/server/routes/action/viewer.js:12-14` | `getDB()` 每请求 `jodbUser('viewer',…)` → **每请求整份重读 24MB** |
| `src/server/routes/action/viewer.js`（del） | `res.json(viewerJsonDb.get())` → **删一条返回整份 24MB** |
| `src/server/routes/action/viewer2.js` | 与 `viewer.js` **同款副本**，且 `route.js` **未注册** → 死代码 → **作废** |
| `src/server/routes/action/viewer2.js:33-39` | POST 后**顺手写 renderer 的 `_V` 文件**（跨端耦合；`viewer.js` 同款） |
| `src/server/routes/route.js:106-111` | 已注册：`GET /stock/viewer/:id?`、`POST /stock/viewer`、`DELETE /stock/viewer/:id`、`GET /viewer/refresh/:id?`、`GET /viewer/bindTradeInfo` |
| `src/server/helper/viewerMap.js:75` | `_refresh()` 里 `ju('viewer')` **全量读** → 写 `viewerMap.json` / `viewerMap_R.json` |
| `src/server/helper/viewerMap.js:119` | `bindTradeInfo()` 全量读改 + `save()`（自建实例，与将来的 action 单例是两个副本） |
| `src/server/index.js:18-22, 75-78` | express + socket.io，端口 **3300**；静态目录只有 `/web/`、`/upload/`、`/z/`、`__dirname` |

### 1.3 问题清单
1. **服务端每请求整份重读 24MB**。
2. **接口粒度错**：`DELETE` 返回整份；`GET` 无参会返回整份。
3. **renderer 页面加载即整份 parse 24MB**。
4. **打标签 = 整份重写 24MB**（写放大；数据持续增长 → 越来越慢）。
5. **两份数据源**（`viewer.json` 与 `_V`）靠"延时 1s refresh"兜一致性。
6. **客户端依赖 fs/node**（`readdirSync`/`existsSync`/`renameSync`）→ **无法在浏览器运行**。
7. **没有单一写者**：服务端与 renderer 都在写 `viewer.json`。

### 1.4 为什么顺序是「先 HTTP 化，后换 SQLite」
- HTTP 化后存储实现被隔离在服务端、只剩一个写者；换引擎只动 action 之下，**renderer 零改动**。
- 反向（先换引擎）会让 renderer 直连 jodb 变成直连 SQLite，改造面更大、更难回退。
- 阶段 5 背景（本阶段不实施）：Electron 34.5.3 内置 Node 20.x → `node:sqlite` 不可用 → 需 `better-sqlite3`；打包需 webpack `externals` + electron-builder `asarUnpack`；是否需 electron-rebuild **取决于 server 运行形态（未核实）**。

## 2. 已确认的约束（12 条，含理由）

1. **服务端 `action/viewer.js` 在应用服务期内单例**。理由：`jodb.js` 单例被注释是因“跨 renderer 不成立”，而**服务端是单进程**，模块级单例成立且必需；本阶段仍用 jodb 读写文件，**不引入 SQL**。
2. **`action/viewer.js` 是待开发框架**（非成品）→ 路径 / 入参 / 响应**均可重设计**；`action/viewer2.js` **作废**（不注册、不引用，**文件不删**）。
3. **viewer2 先改、viewer 后改**；目标 = **读写唯一化**；viewer 的本地直连路径**仅为临时可用性**。
4. **真浏览器也要能跑**：客户端代码**不得触碰 fs / node**。（`markTag-ctrl.js` 已是纯 ajax，是既有范例。）
5. **“添加图片目录”改为服务端列月目录**（数据源 `viewer.history`），浏览器下拉选择；**不做任何形式的上传**（清单 / 文件 / zip 全部否决）。
6. 图片经**静态路由** `GET /img/:name/:date/:file` 提供；**`src` 由客户端基于 `f` 计算**（B 方案，见 §3.4）。
7. **`_V` 目录缓存保留**，角色从“renderer 本地缓存”升为“**服务端读加速层**”；`tradeInfo` **原样透传，不新增也不改动**任何逻辑。
8. **接口 2 由服务端接管目录清单**（等价 `helper.getImages` + `_R`）；客户端只传 `dir`。
9. **单例下沉共用**：新增 `server/helper/viewerDb.js` 导出 `getDB()`，`action/viewer.js` 与 `helper/viewerMap.js` 共用同一实例 → 消除 `bindTradeInfo` 覆盖 action 改动造成的 lost update。
10. **setting 走 HTTP 端点**；**阶段 2~3 的 `viewer.history` 只读**，history 的**写入顺延到阶段 4**（改造 viewer 时）再定。
11. **`helper.renameByOcr`（OCR 改名）废弃**，不搬服务端。
12. **mark-quotation 的旧 `img` 记录：先不管**（记入 §9 待办，不实现清理逻辑）。

---

## 3. 接口设计 v5

### 3.1 总表

**读**
| # | 接口 | 入参 → 响应 |
|---|---|---|
| 1 | `GET /stock/viewer?img=<绝对路径>` | `[record]`（无记录时 `[]`）。**已存在**；⚠️ **必须保持“数组”形态**（`markTag-ctrl` 用 `data[0]`） |
| 2 | `POST /stock/viewer/dir` | `{dir, isReverse?, isRefresh?, isOrigin?}` → `{urlPrefix, urls:[...], map:{...}}`。**新** |
| 3 | `GET /stock/viewer/dirs` | `{list:[月目录绝对路径, ...]}`。**新**（读 `setting.viewer.history`） |
| 4 | `GET /stock/setting` | setting 全量（含 `viewer.history`）。**新** |
| 5 | `GET /viewer/reload` | `{ok:true}`（丢弃单例缓存重建）。**新，可选** |
| — | `GET /viewer/refresh/:id?`、`GET /viewer/bindTradeInfo` | **保留**（服务端内部任务） |

**写**
| # | 接口 | 说明 |
|---|---|---|
| 6 | `POST /stock/viewer` | 单条 upsert → 返回**该条**（非整份）；同时更新 `_V`。**已存在，改实现** |
| 7 | `DELETE /stock/viewer?img=<绝对路径>` | 按 img 删。**新** |
| 8 | `POST /stock/viewer/move-to-trash` | 原 `attach-ctrl.moveToTrash` 的 fs 移动搬服务端。**新** |
| 9 | `POST /stock/viewer/mark-quotation` | 拷贝图片 + 改记录 `img`（旧记录不管，见 §9）。**新** |
| 10 | `POST /stock/viewer/clean` | 服务端 `fs.existsSync` 校验 + 批量删。**新** |
| 11 | `POST /stock/setting` | 写 setting（`interval` / `imgDir` / `crop` 等），**不含 `history`**（本阶段）。**新** |

**静态**
| # | 接口 | 说明 |
|---|---|---|
| 12 | `GET /img/:name/:date/:file` | `sendFile(path.join(config.STOCK_IMG_DIR, name, date, file))`，含防穿越校验 |

### 3.2 关键契约（JSON 示例）

接口 2：
```json
// 请求
{ "dir": "E:\\dev\\simg\\目标行情\\2025-05", "isReverse": true, "isRefresh": false, "isOrigin": false }
// 响应
{
  "urlPrefix": "/img/目标行情/2025-05/",
  "urls": [ { "f": "E:\\dev\\simg\\目标行情\\2025-05\\a.png", "c": 1746512345678, "d": "2025-05-06", "code": "600986" } ],
  "map":  { "<getImgKey(f)>": { "tags": [], "system": [], "tradeInfo": "" } }
}
```
- 服务端流程：`key = getDirKey(dir)` → `_R`（`<key>.json` / `<key>_R.json`）命中则用，否则 `fs.readdirSync` + `.png` 过滤 + `supplement` + `_sort` + 落盘 → 读 `_V`（`<key>_V.json`）→ 对 `_R` 中**未命中**的 img 走单例 viewer.json 补全 → 写回 `_V` → 返回。

接口 6：
- `key='img'`；打标签时 `img` 稳定存在 → 能匹配到旧记录；需**保留**现有 `[] → ''` 的空数组兼容处理（`markTag-ctrl` 注释：jQuery 会丢掉空数组）。
- 保留“顺手更新 `_V`”的动作（原 `viewer2.js:33-39`），但**必须在响应发出前完成**，避免竞态。

### 3.3 键规则速查（**必须复刻，不能想当然**）
| 载体 | 键 | 说明 |
|---|---|---|
| `viewer.json` | **图片绝对路径** | `jodbUser('viewer',[],{key:'img'})`；`get2(f,'img')` |
| `_R` | 文件名 `${getDirKey(dir)}.json`；`isReverse===false` 时为 `${getDirKey(dir)}_R.json` | 内容 `[{f,c,d,code,...}]` |
| `_V` | 文件名 `${getDirKey(dir)}_V.json` | 内容 `{ "<getImgKey(img)>": {tags,system,tradeInfo} }`；**未标记的图也存空值** |
| `getDirKey(dir)` | `${父目录名}_${叶子目录名}`，例 `目标行情_2025-05` | 不足两段会 **throw**（`helper.js:107-120`） |
| `getImgKey(img)` | 实测：`f.split(/[\\/]+/).pop().replace(/\s+\|\./g, '_').replace(/_png$/,'')` → 取文件名、空格与 `.` 换 `_`、去尾 `_png`（`a b.png` → `a_b`）；⚠️ 大写 `.PNG` 不会被剥掉 → 键成 `xxx_PNG` | ✅ 已核实（`helper.js:129-131`） |
| 缓存文件所在目录 | `.user/viewer/`（**推断**，由 `libs/jsono-short` 决定） | **未核实** |

### 3.4 客户端 `src` 计算（方案 B）
- 服务端返回 `urlPrefix`（**未编码**中文，如 `/img/目标行情/2025-05/`）。
- 客户端：`src = encodeURI(urlPrefix + 文件名(f))`（`encodeURI` 不转义 `/`）。
- 服务端路由 `GET /img/:name/:date/:file`：
  - 根目录用 **`config.STOCK_IMG_DIR`**（= `path.resolve(ROOT_DIR, '../simg/')` = `E:\dev\simg`；**config.js:27 已有，勿新增常量**）
  - ⚠️ 已存在 `/file/?path=<绝对路径>`（`route.js:42` + `action\file.js:21-24` 的 `sendFile(decodeURIComponent(req.query.path))`）属于“任意文件读取”；本路由是它的收窄替代，迁移期两者并存
  - 校验 `name` / `date` / `file` **不含** `\`、`/`、`..`；`path.resolve` 结果必须仍在 `STOCK_IMG_DIR` 内
  - `name` / `date` 语义与 `getDirKey` 一致（父目录名 / 叶子目录名）
  - 该路由**不依赖 `viewer.history`**，历史列表陈旧也能看图

---

## 4. 服务端改动点
| 文件（绝对路径） | 改什么 | 为什么 |
|---|---|---|
| `src\server\routes\action\viewer.js` | **重写**：模块级单例 + 实现接口 1/2/3/6/7/8/9/10；保留刷新类接口 | 现状每请求重读 24MB、响应整份 |
| `src\server\helper\viewerDb.js` | **新建**：`getDB()` 单例（`jodbUser('viewer',[],{key:'img'})`） | 让 action 与 viewerMap 共用同一内存副本 |
| `src\server\helper\viewerImages.js` | **新建**：`getImages` 等价（`readdirSync` + 过滤 + `supplement` + `_sort`）+ `_R` 读写 | 客户端不能再碰 fs |
| `src\server\routes\action\setting.js` | **新建**：接口 4 / 11 | 客户端无法读写 setting 文件 |
| `src\server\routes\route.js` | 注册接口 2/3/4/7/8/9/10/11 | — |
| `src\server\index.js` | 静态图片路由（接口 12） | 浏览器要能显示图片 |
| `src\server\helper\viewerMap.js` | 改用共用单例（`:75`、`:119`） | 消除 lost update |
| `src\server\routes\action\viewer2.js` | 作废：不注册、不引用（**文件保留**） | 死代码 |

---

## 5. renderer（viewer2）改动点
| 文件 | 改什么 |
|---|---|
| `viewer2\viewer-api.js`（新） | 封装 `getOne / getDir / listDirs / upsert / del / moveToTrash / clean / markQuotation / getSetting / setSetting` |
| `viewer2\main.js` | 删 `fs`；`helper.getImages()` → `api.getDir()`；删 `viewerCacheJo` 本地抄写与 `save()`、删 `viewer-change` 的 1s `refresh()` 补偿；`scope.clean` → `api.clean()`；目录选择 → `api.listDirs()` 下拉；`setting.get/set` → HTTP；`src` 按 §3.4 计算 |
| `viewer2\markTag-ctrl.js` | **零改动**（接口 1 形态不变的前提下） |
| `viewer2\attach-ctrl.js` | 3 处 → API（`getOne / upsert / del`）；删 `path` import |
| `viewer2\helper.js` | 移出全部 fs / Node 部分；`renameByOcr` **移除**；保留纯函数（`getDirKey`、`getImgKey`、排序 / 过滤） |
| `viewer2\historyModel.js` | 保留；初始化改为来自 `GET /stock/setting`；**本阶段不写回** |
| `viewer2\viewer-db.js` | 退役（引用清空后） |
| 列表模板（`viewer2\index.html:111`、`viewer\index.html:127`） | 把 `url="file://{{v.f}}"` 改为按 §3.4 计算的 HTTP 地址（**已核实：全项目无 `<img src>`，显示由 brick `ic-viewer` 读该 `url` 属性**） |

---

## 6. Act 前 3 项核实 —— ✅ 已于 2026-10-02 全部完成（仅只读，未改任何代码）

**1. `src\libs\setting.js` 的路径解析：不是 `__dirname`，风险点在 `config.js`**
- `setting.js:11` 实为 `path.resolve(config.USER_DIR, './setting.json')`；`config.USER_DIR = path.join(ROOT_DIR, './.user/')`，而 `ROOT_DIR = path.resolve(__dirname, '../../')`（`config.js:18,23`）。
- `config.js:48-55` 只分两支：`process.type === 'renderer'` → `cfg = app.SHARED_CONFIG`（主进程给的同**一份**）；`'browser'`（主进程）→ 用自身 `__dirname` 计算。**服务端 / 独立 node 进程两个分支都不进**，仍是自身 `__dirname` 计算。
- ⇒ 判定条件只有一个：**服务端产物里 `config.js` 的 `__dirname` 上溯两级是否 == 项目根**。是 → 读写同一个 `.user/setting.json`；否 → 静默读写另一处。
- 旁证（**推断**，非精读）：`server\index.js:30,31,42` 用 `path.resolve(__dirname, './')` / `'../web'` / `'../../node_modules'`，只有在「产物目录深度 = 2 层」（如 `<root>\dist\electron\`）时才成立 → 与 `config.js` 的 `../../` 假设一致。
- ✅ 运行时自证（无需再读代码）：主进程分支自带 `console.log("config in main", cfg.ROOT_DIR)`（`config.js:49`），启动日志里直接看对不对；服务端再加一行 `console.log(config.USER_DIR)` 即可确认。
- 结论：**`setting.js` 无需修改**；且 `server\routes\action\file.js:9,11` 已 import `libs/setting` 并成功读到 `warn.randomBgImgDir` → 服务端侧这套路径**目前就在用、且是通的**。

**2. `src\libs\config.js`：不需要新增 `IMG_ROOT`，复用已有的 `STOCK_IMG_DIR`**
- `config.js:27` 已有 `const STOCK_IMG_DIR = path.resolve(ROOT_DIR, "../simg/");`，且已并入导出对象（`:42`）。仓库在 `E:\dev\shandy-win-webpack5` → `../simg` = **`E:\dev\simg`**，正是月目录的根。
- ⇒ **§3.1 / §3.4 里所有 `IMG_ROOT` 一律改用 `config.STOCK_IMG_DIR`**；不要写死 `E:\dev\simg`，也不要新增常量。
- 写法惯例：顶部 `const X = path.join/resolve(...)` + 末尾 `let cfg = {...config, X, ...}` 默认导出。
- 顺带：`SERVER_PORT = 3300`（`:14`）、`LOAD_PROTOCOL = http://localhost:3300`（`:16`）→ **页面本来就是 HTTP 加载，不是 `file://`**。

**3. 图片现在怎么显示：全项目没有 `<img src>`；缺的不是路由，而是“权限收窄”**
- 列表项把地址放在**普通属性**上：`viewer2\index.html:111` 与 `viewer\index.html:127` 的 `<span class="imgTag" ... url="file://{{v.f}}">{{v.f}}</span>`；显示由 **brick 的 `ic-viewer` 插件**运行时接管（`viewer2\index.html:101-107`：`ic-viewer-item=".imgTag"` + `ic-viewer-url="url"` + `onViewerShow/Open/Close`）。
- ⇒ **改造点 = 这两行的 `url="file://{{v.f}}"`（viewer2 / viewer 各一处），不是找 `<img src>`。**
- `viewer\index.html:45`、`viewer2\index.html:45` 的 `<img id="view_crop">` 处在 HTML 注释内（`:41-47`），`helper.crop()` 实现被整段注释（`helper.js:312-319`）→ **裁剪预览已废弃**，可忽略。
- **图片 HTTP 路由其实已存在**：`route.js:42` `app.get('/file/', file.get)` → `action\file.js:21-24` `res.sendFile(decodeURIComponent(req.query.path))`；客户端 `renderer\js\utils.js:8` `const FILE_PATH = '/file/?path'` + `parseImgPath()`，已用于 `reminder / todo / system2 / tags / tags2` 的 `ic-href` / `ic-src`。
- ⇒ **§3.4 的 `/img/` 仍要做，但理由从“浏览器要能显示图片”改为“收窄权限”**：`/file/?path=` 是 `sendFile(任意路径)`，Electron 本机场景风险有限，一旦浏览器化 = 任何能访问 3300 的页面可读本机任意文件。迁移期可两步走（先只改 viewer2 的 `url=` 一行，其它页面暂留 `/file/`）。

**（附带项）** `helper.getImgKey` 已看到实现（`viewer2\helper.js:129-131`，**搜索副产品，未逐行精读**）：
`f.split(/[\\/]+/).pop().replace(/\s+|\./g,'_').replace(/_png$/,'')` → 取文件名 → 空格与 `.` 全换 `_` → 去尾部 `_png`（`a b.png` → `a_b`）。⚠️ 大写 `.PNG` 不会被 `_png$` 剥掉 → 键会变成 `xxx_PNG`。
仍**未核实**（保持标注）：`libs\jsono-short.js` 的缓存路径规则、`recordManager.set/remove` 的匹配语义。

---

## 7. 分阶段实施与验收

**阶段 1 — 服务端骨架**
做：`viewerDb.js` 单例、接口 2/3、setting 端点 4/11、静态路由 12。
验收：浏览器直连接口 2 能拿到 `urls + map`；`GET /img/...` 能出图；第二次请求不再重读 viewer.json（耗时对比）；能列出月目录。

**阶段 2 — viewer2 读路径**
做：`viewer-api.js` + `main.js` 读路径（`getDir`），删 `_V` 本地抄写与 1s 补偿。
验收：**纯浏览器**打开 viewer2 能列图 / 显示 / 过滤 / 按日分组；网络面板无 `file://` 请求；`_V` 由服务端维护。

**阶段 3 — viewer2 写路径与 fs 操作**
做：`attach-ctrl`（丙）、`clean`、月目录下拉、setting 读写（不含 history）。
验收：打标签 / 移回收站 / markQuotation / clean 全部走 HTTP 且立即生效；刷新后数据一致。

**阶段 4 — viewer 同套改造（读写唯一化）**
做：viewer 页面按同一套改；**此时再定 `history` 的写入**。
验收：grep 确认 renderer 里已无 `jodb-user('viewer')` 直连；服务端是唯一写者。

**阶段 5 — 换 better-sqlite3**
做：action 之下换实现；`viewerMap` 派生层改 SQL；评估 `_V` 是否可删。
验收：HTTP 契约不变、renderer 零改动；迁移脚本校验条数与抽样；`viewer.json` 原文件保留作回退。

---

## 8. 风险与陷阱
1. **单例 + 外部本地写 = 丢失更新**：阶段 2~3 期间 viewer 页面的 `attach-ctrl` / `clean` 仍本地直写，服务端单例不知情；**服务端下一次 `save()`（整份重写）会覆盖这些改动**。风险面小（低频 + 仅开发期）。缓解：`mtime`/`size` 校验开关，或 `GET /viewer/reload`。
2. **`libs/setting.js` 的 `__dirname` 风险**（见 §6-1）：可能静默写错文件。
3. **`viewerMap` 双副本**：已用“单例下沉”化解，落地时必须确认两处都改成 `getDB()`。
4. **写放大依旧存在**：`jodb.save()` 仍是整份重写，阶段 5 才根治；阶段 1~4 的“打标签 = 整份重写 24MB”没变。
5. **`POST` 响应顺序**：现有先 `res.json()` 再写 `_V`（`viewer2.js:31-39`）→ 新实现必须**先完成 `_V` 更新再响应**。
6. **`_V` 与 `viewer.json` 可能不一致**（历史遗留 + 未标记图存空值）→ 补全逻辑必须**幂等**，且不能把“空值”误判为“未命中”。
7. **浏览器缓存**：`<img>` URL 不变而文件被替换时需 cache-busting（可选）。
8. **中文路径**：`urlPrefix` + `encodeURI` + express 路由参数解码需实测。

---

## 9. 暂不做 / 待办
1. **③ mark-quotation 的旧 `img` 记录**：先不管（用户认为该场景基本没有旧记录）。
2. **`history` 的写入**：阶段 4 再定（阶段 2~3 只读）。
3. **`viewer` 目录本身**：阶段 4 之前一行不动。
4. **SQLite / better-sqlite3**：阶段 5。
5. **不删 `src\server\routes\action\viewer2.js`**（只作废引用）。
6. **`renameByOcr` 废弃**：viewer2 里连带移除其 UI 入口（如“图片列表重命名”）。
7. **`scope.clean` / `moveToTrash` / `markQuotation`**：早期曾说“先不做”，但“真浏览器”约束使其**必做**（§2-4、§7 阶段 3）。

---

## 10. 讨论中被否决的方案（防止重复讨论）
| 被否决 | 原因 |
|---|---|
| C 方案（按时间分片存储） | 只把写成本变“有界”，不如 SQLite 的“少写几万倍 + 免费解决并发 / 崩溃 / 回收” |
| 接口 2 由客户端传 `imgs`（早期 A） | 与“客户端不碰 fs / 真浏览器”冲突 |
| `GET /stock/viewer/dir?dir=...` | 中文 + 长路径，带数组必然超长 → 用 POST |
| 服务端返回 `src` 字段 | 改为客户端基于 `f` 计算（§3.4 B 方案） |
| 上传图片目录（清单 / 本体 / zip） | 服务端与浏览器同机，直接列月目录即可，零上传 |
| `renameByOcr` 搬服务端 | 功能废弃 |
| `viewerMap` 保持独立实例 | 会与 action 单例互相覆盖（lost update） |

---

## 11. 变更记录
| 日期 | 版本 | 变更 |
|---|---|---|
| 2026-10-02 | v1 | 初稿（问题定位、D 方案、接口粒度讨论） |
| 2026-10-02 | v2 | 纳入“单例 / 单例下沉 / 月目录服务端列表 / 浏览器化 / `src` 客户端计算” |
| 2026-10-02 | v3 | 纳入“setting 走 HTTP + history 本阶段只读、`renameByOcr` 废弃、mark-quotation 旧记录暂不管” → **定稿** |
| 2026-10-02 | v3.1 | 追加 §12 本轮讨论纪要（背景资料） |

---

## 12. 本轮讨论纪要（背景资料）

> 本节仅为**背景资料**，用于让未来的执行者理解“为什么这样定”。
> **本节不构成任何授权**：历史记录 ≠ 许可，任何操作仍须按 `.clinerules` 当次请示、当次同意。

### 12.1 起点与目标
- 起点：`.user/viewer.json` 24MB+、只增为主、高频打标签；每次打标签 = 整份重写；服务端每请求整份重读。
- 目标：**先把 viewer.json 的读写链路改成服务端 HTTP 接口**（参照 tags2 / system2 与已是 HTTP 的 `markTag-ctrl`），**之后**再把服务端存储换成 SQLite。

### 12.2 关键发现（过程产出，已收录进 §1.2）
1. `src/libs/jodb.js:21-37` 单例被注释 → 每次 `jodb()` 新建实例、整份读盘；`change` 事件 `save()` 是整份重写。
2. 服务端 `action/viewer.js:12-14` 每请求新建实例 → **每请求整份重读 24MB**。
3. `attach-ctrl` 早期每次操作都新建实例的问题，**已于 2026-10-01 用页面级共享实例 `viewer-db.js` 修掉**（viewer 与 viewer2 各一份）。
4. **`markTag-ctrl`（打标签）在 viewer 与 viewer2 里都已走 HTTP**，注释明确写着“为了能够同时在浏览器中工作” → 这是“读写唯一化”最好的既有范例。
5. renderer 侧存在**两层手搓缓存**：`_R`（目录图片清单 + 解析出的 `c/d/code`）与 `_V`（每张图的 `tags/system/tradeInfo`），都在 `.user/viewer/` 下，目的就是绕开“每次遍历 24MB”。
6. `src/server/helper/viewerMap.js:75/119` 会对 viewer.json 做**全量读**（生成 `viewerMap*.json`、`bindTradeInfo()` 全量改 + 整份 save）。
7. `src/server/routes/action/viewer2.js` 与 `viewer.js` **同款代码但未注册路由** → 死代码。
8. `src/server/routes/action/viewer2.js:33-39`：POST 之后**顺手写 renderer 的 `_V` 文件** → 跨端耦合。

### 12.3 决定脉络（用户原话要点 → 结论）
| 用户原话（要点） | 结论 |
|---|---|
| “jodb.js 里的单例被注释是因为之前在不同的 renderer 里，并不是真正的单例” | 服务端是单进程 → **服务端单例成立**（§2-1） |
| “action/viewer.js 是我想做 http 调用，但没有完成”；“只是一个待开发的框架…http 响应数据都需要根据需要修改” | 接口可自由重设计（§2-2） |
| “viewer2 目录就是我为 http 调用准备的，viewer 目录需要先保留，保证功能在开发期间能够使用” | viewer2 先改、viewer 后改（§2-3） |
| “服务器端的 viewer.js 在应用服务期间应该是单例模式，暂时还是按 jodb 读写文件”；“目标肯定是读写唯一化” | 单例 + 不引入 SQL（§2-1、§2-3） |
| “图片的添加，在 viewer 页面，有一个添加目录的功能（目录是按月组织的）…给图片打了标签，那么就会新增图片数据到 viewer.json” | 记录创建时机 = 打标签；月目录概念（§1.1） |
| “目录里的图片数据会缓存在 .user/viewer/ 目录下，不用每次查看目录都解析” | `_R` / `_V` 的角色（§1.1、§3.3） |
| “`_V` 目录缓存保留…tradeInfo 先不要涉及” | §2-7（原样透传） |
| “action/viewer2.js 可以作废” | §2-2 |
| “顺手把 attach-ctrl 的 3 处改成 API” + 选 **丙** | §5 |
| “改成 http 请求后，客户端不能再执行 helper.getImages() 这类操作，要按浏览器环境操作” | **转折点**：客户端不得碰 fs / node（§2-4） |
| “真浏览器也要能跑” + 三项都做 | 静态路由 / 月目录列表 / 目录选择改造（§2-5、§2-6） |
| “浏览器端可以上传目录吗？” → 讨论后“按推荐的，服务器端列出月目录，浏览器里选” | **不做上传**（§10） |
| “月目录当前确实都挂在 E:\dev\simg，B 吧” | §3.4（`src` 客户端计算，B 方案） |
| “helper.renameByOcr 不用，废弃功能” | §2-11 |
| “服务端单例是否下沉共用 → 下沉共用” | §2-9 |
| “setting 是 renderer 里的 fs，加 http 端点，但 history 只读” → 随后更正“history 不只读” → 最终“history 的写入只在 viewer 页面需要，viewer2 先只读（顺延到第 4 阶段再定）” | §2-10（**一处被更正过的决定，以此条为准**） |
| “mark-quotation 的旧 img 记录先不管，这个好像没有任何记录” | §2-12、§9-1 |
| “除了对话以外，没有我的同意，不要做任何其它操作”；“还是只讨论，确定方案” | 会话纪律（§0） |

### 12.4 本次会话对仓库的实际影响
- **代码 / 数据文件：零改动、零创建、零删除。**
- 例外：会话早期经用户授权创建了 `.clinerules` 与 `AGENTS.md`（协作硬规则文件）；此后进入“只讨论”状态。
- 全部调研均为**只读**（读文件 / 代码搜索）。
- 本次落盘（用户明确同意）：新建本文件 `VIEWER_HTTP_PLAN.md` + 在 `log.md` 追加一条指向本文件的记录。