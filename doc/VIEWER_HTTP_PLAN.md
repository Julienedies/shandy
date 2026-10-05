# viewer.json 读写链路 HTTP 化 —— 定稿方案 v3

> **状态：✅ 已收尾（已归档，2026-10-04）** —— 阶段 1 / 2 / 3 / 5 **已完成**；阶段 4（viewer 退役）**未做**（需新授权才动）。收尾结论与挂账项见文末 §13。
> **本文件已归档：不再是每次会话的必读项**，仅在有 viewer 相关新任务时按需查阅（重开口径见 §13）。
> 最后更新：2026-10-04（收尾标记）；历史变更见 §11
> 仓库：`e:\dev\shandy-win-webpack5`
> **冲突裁决（归档后降级）：`.clinerules` / `AGENTS.md` > 当前活跃进度文档 > `log.md` > 本文件 > 任何"待办 / Next / 建议"**
> 历史记录 ≠ 许可：本文件不构成授权，任何操作仍须按 `.clinerules` 当次请示、当次同意。

## 0. 怎么用这份文档
1. 开工前先读 §1（背景与证据）、§2（约束）、§6（未核实项）。
2. 只做 §7 中当前阶段的事，**不顺手扩范围**。
3. §9「暂不做」里的东西，不要因为"顺手"去动。
4. 任何落盘前，按 `.clinerules` 第 3 条提交：**待改文件清单（绝对路径）+ 每处改什么/为什么 + diff**，等用户二次确认。
5. 文中严格区分「事实 / 推断 / 未核实」。
6. **每次有进展后回来更新文档**（用户 2026-10-04 要求）：改动落在 §7.0 快照、§11 变更记录、`log.md` 三处。

### 0.1 `viewer/` 与 `viewer2/` 的关系（范围口径，2026-10-04 用户明确）

- **要改造的是 `viewer/` 这个功能**；`viewer2/` 是它的**平行替代开发版**（不是另起炉灶的另一个页面）。
- 为什么平行开发：直接在 `viewer/` 上改造会打断日常使用 ⇒ 新实现全部先在 `viewer2/` 里做，
  这段期间 **`viewer/` 一行不动、功能照常可用**。
- **整个改造清单围绕 `viewer2/` 来做**："哪些已完成 / 哪些待做"一律看 §7.0 快照，不再去 `viewer/` 里找活干。
- **收尾方式**：viewer2 完成 HTTP 彻底改造后，**viewer 即可退场** —— 关闭或删除它的相关接口
  （`routes/action/viewer.js`、`route.js` 里的老 viewer 组）与页面入口，因为 viewer2 已经平行替代了它。详见 §7 阶段 4。
- 判断"某文件该不该改"先看它在哪：**`viewer/` 下的一律先不动**（阶段 4 之前）。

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
- 阶段 5 背景（⚠️ 2026-10-04 注：**该阶段主体已于 2026-10-02 完成**，见 §7 阶段 5；以下为 v3 定稿时"本阶段不实施"的原始背景）：Electron 34.5.3 内置 Node 20.x → `node:sqlite` 不可用 → 需 `better-sqlite3`；打包需 webpack `externals` + electron-builder `asarUnpack`；是否需 electron-rebuild **取决于 server 运行形态（未核实）**。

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
| 8 | `POST /stock/viewer2/move-to-trash` | 原 `attach-ctrl.moveToTrash` 的 fs 移动搬服务端。**✅ 已实现（2026-10-04，v3.12）** ⚠️ 实际路径前缀是 `/stock/viewer2/`（与 dirs / dir / clean 一致），不是本表早先写的 `/stock/viewer/`；契约见下 |
| 9 | `POST /stock/viewer2/mark-quotation` | 拷贝图片 + 改记录 `img`（旧记录不管，见 §9）。**✅ 已实现（2026-10-04，v3.12）** ⚠️ 路径前缀同上；支持 `apply:false` 干跑只算目标路径；契约见下 |
| 10 | `POST /stock/viewer/clean` | 服务端 `fs.existsSync` 校验 + 批量删。**新** |
| 11 | `POST /stock/setting` | 写 setting（`interval` / `imgDir` / `crop` 等），**不含 `history`**（本阶段）。**新** |

**接口 2/3/4/11 的落地契约（2026-10-04 落地；与上表不一致处以此为准）**

- **接口 4 `GET /stock/setting`** ✅ 已实现：`routes/action/setting.js:54`（`setting.refresh()` 后返回 `setting.get()` 全量）；注册 `routes/route.js:129`。
- **接口 11 `POST /stock/setting`** ✅ 已实现：body `{path, value}`；**白名单** `viewer.root` / `viewer.history` / `viewer.imgDir` / `viewer.interval`（`setting.js:21`）；非白名单或取值非法 → `400 {error}`；写盘 = `setting.refresh().set(path, value)`（与改动前客户端的写法同一条路径）。**与上表的差异**：白名单**含 `history`**（上表写"不含"，该行已过期）。
- **接口 3 `GET /stock/viewer2/dirs`** ✅ 返回值由 `{list}` 扩为 **`{list, candidates, root, error?}`**：`list` = `setting.viewer.history`；`candidates` = 扫 `root` 两级（`<类型>/<YYYY-MM>`）后**排除已登记**的候选（`viewerDir.listCandidates()`，`helper/viewerDir.js:163`，按月倒序）；`root` = `setting.viewer.root`（缺省 fallback `E:\dev\simg`，`action/viewer2.js:53`）；根读不到时 `error` 带原因，**不 500**。
- **接口 2 `POST /stock/viewer2/dir`** ⚠️ **新增副作用**：列目录成功后，若 `dir` ≠ `setting.viewer.imgDir` → 顺手写 `viewer.imgDir`（`action/viewer2.js:91-97`；值变化才写，写失败只记日志、不影响响应）。⇒ 该接口由"纯读"变为"带写"，**多端同时打开时以最后一次请求为准**（未加锁，与改动前客户端行为一致）。
- **新增 setting 字段** `viewer.root`（图片根目录；**只有一个、可修改**）。`setting.viewer` 既有字段仍为 `interval` / `imgDir` / `history` / `crop`（`src/libs/setting.js` 只有 15 行，路径来自 `config.USER_DIR`，**不含 `__dirname`** —— §8-2 的担心不成立，见 §6-1）。
- **写盘风险（未变，未放大）**：`jsono._save()` 仍是**直接覆盖写**（原子写停用，`src/libs/jsono.js:248-254`，不产生 `.bak`）⇒ 写入瞬间断电/崩溃可能截断 `setting.json`。本端点与改动前客户端写**同一条路径**，未新增风险；但它是该文件**唯一的 HTTP 写入口**，故只开放白名单。

**接口 8/9 的落地契约（2026-10-04，v3.12；与上表不一致处以此为准）**

- **接口 8 `POST /stock/viewer2/move-to-trash`** ✅：body `{img}`（绝对路径）。服务端 `routes/action/viewer2.js` `moveToTrash()`：`trashPath = path.join(path.dirname(img), 'C', path.basename(img))` → 目标已存在则 **409**（对齐 `fs-extra` move 默认 `overwrite:false` 的原行为）、源不存在 **404**、`mkdirSync(recursive)` 后 `renameSync`；`EXDEV`（跨盘）退化为 `copyFileSync` + `unlinkSync`。响应 `{ok, from, to}`。
- **接口 9 `POST /stock/viewer2/mark-quotation`** ✅：body `{img, apply?}`。服务端同一方法内先按 **逐行搬自客户端 `attach-ctrl.js:43-53` 的规则**算 `distPath`（**含 `dayDir = pathArr[-2]` 这一既有写法，行为与改动前一致**；原 `img.split(/\\|\//img)` 的 `img` 是正则 flags，服务端写成等价的 `/[\\/]/`）；`apply` 不传/false ⇒ **只返回 `{ok, apply:false, img, distPath}`（干跑）**，不碰文件与记录；`apply:true` ⇒ `copyFileSync`（目标存在则覆盖，对齐 `fs-extra` copy 默认）+ 记录迁移（`viewerDB.get(img,'img')` → 删 `id`/`timestamp`/`tradeInfo` → 改 `img` → `viewerDB.set()`），响应 `{ok, apply:true, img, distPath, copied:true, record}`。
- **客户端配套**：`viewer-api.js` 新增 `moveToTrash(img)` / `markQuotation(img, apply)`；`attach-ctrl.js` 的 `scope.markQuotation` 改为**干跑取路径 → `confirm` → 执行**两段请求，`scope.moveToTrash` 改为「`api.moveToTrash` → 成功后再 `api.del`」（仍两步，与改动前语义一致）；同时删掉 `import path`（`:11`）与死代码 `copyImageToDist()`（原 `:17-31`，唯一调用在 `:35` 注释里）。`import utils`（`:9`）**保留** —— `:72 showItemInFolder` / `:78 viewInTdx` / `:83 viewInFtnn` 仍在用（其 web 化属 `viewer2_web_compat_plan.md` 的范围）。
- **命名口径更正**：§5 表把 `viewer-api.js` 的方法写成 `moveToTrash / markQuotation / setSetting`；实际实现是 `moveToTrash / markQuotation`（v3.12 补上）与 **`saveSetting`**（非 `setSetting`），以代码为准。
- **运行验证**：2026-10-04 用户口述**"很好，测试正常"**（属用户口述、无截图/日志等独立证据；用户未细述具体操作与范围）。

**静态**
| # | 接口 | 说明 |
|---|---|---|
| 12 | ~~`GET /img/:name/:date/:file`~~ | ~~`sendFile(path.join(config.STOCK_IMG_DIR, name, date, file))`，含防穿越校验~~ **❌ 已取消（2026-10-04，v3.11）：复用既有 `GET /file/?path=`，见 §7.0「接口 12 已取消」** |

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
  - ⚠️ **2026-10-04 用户改判（v3.11）**：**不新增 `/img/`** —— viewer2 直接复用 `/file/?path=`；本段的"§3.4 的 `/img/` 仍要做"结论**作废**，收窄权限归阶段 4。另：本段与 §5 表里的 `viewer2\index.html:111` 行号**已过期**（v3.6 改版后为 **`:129`**）。

**（附带项）** `helper.getImgKey` 已看到实现（`viewer2\helper.js:129-131`，**搜索副产品，未逐行精读**）：
`f.split(/[\\/]+/).pop().replace(/\s+|\./g,'_').replace(/_png$/,'')` → 取文件名 → 空格与 `.` 全换 `_` → 去尾部 `_png`（`a b.png` → `a_b`）。⚠️ 大写 `.PNG` 不会被 `_png$` 剥掉 → 键会变成 `xxx_PNG`。
仍**未核实**（保持标注）：`libs\jsono-short.js` 的缓存路径规则、`recordManager.set/remove` 的匹配语义。

---

## 7. 分阶段实施与验收

### 7.0 实施进度快照（2026-10-04，逐条核对代码）

> 用途：让后续会话不必从零核查。**本节只记录"已落地的事实"，不构成新授权**（`.clinerules` §0「摘要 / 历史里的 Next 未获授权」仍然有效）。
> 核对方式：读代码 + 全库搜索；**未跑构建、未做运行验证**。

| 阶段 | 原定内容 | 现状 | 证据（文件:行） |
|---|---|---|---|
| 1 服务端骨架 | viewerDb 单例、接口 2/3、setting 端点 4/11、静态路由 12 | ⚠️ **部分**：接口 2/3 已落地（存储是 **SQLite**，不是 jodb 单例）；**接口 4/11（`/stock/setting`）✅ 2026-10-04 已做**；**静态路由 12（`/img/`）❌ 已取消 → 复用既有 `/file/?path=`（2026-10-04 用户改判，v3.11，见下节「接口 12 已取消」）** | `src/server/helper/viewerDb.js`、`viewerDir.js`；`routes/route.js:116-118` 注册 `dirs` / `dir` / `clean`、**`:129-130` 注册 `setting` 的 GET/POST**；**新建** `routes/action/setting.js`；`/img/` 无注册 |
| 2 viewer2 读路径 | `viewer-api.js` + `main.js` 读路径，删 `_V` 抄写与 1s 补偿 | ✅ **已完成**（Electron 侧正常） | `viewer2/main.js:19` import api、`:420` `loadDirData(dir)` → `api.getDir`、`:78` `api.getSystem2()`；`main.js` 已无 `fs` / jodb / `_V` 抄写；`viewer2/helper.js`、`viewer2/viewer-db.js` **已删除** |
| 3 viewer2 写路径与 fs 操作 | attach-ctrl（丙）、clean、月目录下拉、setting 读写 | ✅ **基本完成（2026-10-04）**：记录读写 / clean / **月目录（根 + 候选 + 登记；候选已加类型白名单 —— 仅 `目标行情` / `交易记录`，见下）** / **setting 读写** 均已走 HTTP；**接口 8/9（move-to-trash / mark-quotation）✅ 2026-10-04 已落地（v3.12，见 §11 与 §3.1 落地契约），同日经用户实测通过** | ✅ `attach-ctrl.js` 记录侧已全走 api（`api.getOne` / `api.upsert` / `api.del`；v3.12 前在 :60 / :68 / :92，改动后行号已下移）；`main.js:108-150` clean（接口 10）；**2026-10-04 新增**（v3.6 二次改版）：`viewer2/index.html:13-24`（**可添加目录下拉 `<select name="candidates" ic-change="addDir">` + 当前目录 `name="imgDir"`**；根不在页面显示/修改）→ `main.js:489-498 addDir`（v3.7 现状） / `:538-560 loadDirs`（下拉构建 `:549-557`），`viewer-api.js:91 getSetting` / `:102 saveSetting`；`main.js` 已**零** `setting.*` 调用（原 `:95` / `:464` / `:508` 三处写与 `:515` / `:518` 两处读全部 HTTP 化）｜✅ `attach-ctrl.js` 已无 fs（v3.12：:27+:32 `api.markQuotation` 两段式、:47 `api.moveToTrash`；`import path` 与死代码 `copyImageToDist` 已删；`import utils` 保留给 :72 / :78 / :83 三个 Electron 按钮） |
| 4 viewer 退役（原"viewer 老页同套改造"） | ~~viewer 页同套改~~；此时再定 `history` 的写入 | ❌ **未开始**（前置：viewer2 的 HTTP 改造彻底完成） | 口径见 §0.1 + §7 阶段 4：viewer2 完成后关闭 / 删除 viewer 的老接口与页面入口；`renderer/pages/viewer/main.js:445` / `:451` / `:455` / `:545`、`:28` 在平行期间保持不动 |
| 5 换 better-sqlite3 | action 之下换实现；`viewerMap` 派生层改 SQL；评估 `_V` 是否可删 | ✅ **主体已完成（2026-10-02，早于阶段 1~3）**：①存储与读层已是 SQLite；②"派生层改 SQL"**已决策不做**；③`_V` 评估有结论（viewer2 已不用，删除取决于阶段 4）。**未关闭：打包缺 `.node`** | 库 `.user/shandy.db`（**34,574,336 B**，2026-10-04 实测，含 `-wal`/`-shm`）；DDL `scripts/migrations/001_viewer.schema.sql` + 导入 `scripts/migrations/001_viewer_from_json.js`（**107,861 行 / 1.22s / 逐条比对 0 处不一致**，`doc/viewer_db_plan.md` §5、§7.5）；读层 `src/server/helper/viewerDb.js:96` `require('better-sqlite3')`；DB 版 action `src/server/routes/action/viewer2.js`（`routes/route.js:114-118` 已注册）；`viewerMap` 数据源 = `viewerDb.getMapSource()`；`_V`：`src/` 下仅剩老 `renderer/pages/viewer/helper.js:92` 与老 `routes/action/viewer.js` 在用 |

**候选目录白名单（v3.8 建立；v3.9 曾扩展，v3.10 已整体回退，2026-10-04）**

- **现状（v3.10，以此为准，= 回到 v3.8 的行为）**：白名单只有两个**类型名** ⇒ `helper/viewerDir.js:163` `const CANDIDATE_TYPES = ['目标行情', '交易记录'];` + `:173` `if (CANDIDATE_TYPES.indexOf(type) < 0) return;`（扫 root 一层、按目录名过滤）⇒ 下拉 `optgroup` 只可能含 `目标行情` / `交易记录`。
- **v3.10 撤回原因**：用户 2026-10-04 决定 `E:\dev\simg\X归档\X交割单学习` **不需要**进白名单，并明确这批非标名老图不再处理。该目录下多为 `2018-09-交割单-N.png` 这类不含"日期 + 上午/下午 + 时分秒"的文件名 ⇒ `supplement()`（`:42-54`）解析失败，整目录会被丢进 `bad`，即使加进来也看不到几张图。
- **v3.9 存档（已被 v3.10 撤回，仅留档）**：白名单曾写成相对 root 的多级路径 `['目标行情','交易记录', path.join('X归档','X交割单学习')]`，`listCandidates` 曾改为"遍历白名单取直接子目录"、key = `path.basename(rel)`；当时实测 `listCandidates('E:\dev\simg', [])` = `types=["目标行情","交易记录","X交割单学习"]`、`counts={目标行情:100, 交易记录:88, X交割单学习:6}`。代码与文档已回退。
- **v3.10 已知副作用（用户明确要求不动前端）**：`renderer/pages/viewer2/index.html:93` 的"已登记目录分组区"分组名是**前端硬编码** `['X交割单学习','目标行情','交易记录']`，本次**一行未改** ⇒ 若 `viewer.history` 里已登记过 `X归档\X交割单学习\...` 的目录，那一组在页面上**仍会照常显示**（白名单只管"可添加候选"，不管已登记目录；history 清理需另行授权）。
- 实测 `E:\dev\simg` 顶层还有 `c` / `cc` / `shell` / `X归档` / `新建文件夹` / `新建文件夹 (2)` / `竞价系统` —— 全部不再进候选。
- 只影响"可添加"这一路：已登记在 `viewer.history` 的目录（不论类型）照常显示 / 切换 / 删除；代价是**把非白名单目录从历史里删掉后无法再从下拉加回**。
- 客户端零改动：`main.js:546` 只存服务端返回的 `candidates`，`:551-557` 按其 key 生成 `optgroup` ⇒ 返回给页面的 `candidates` 从此只可能含这两个 key。
- 验证（实测，非推断）：内存内用 `@babel/core` 转译真实 `viewerDir.js`（仅把 `import viewerDb` 换成 stub）+ 真实调用 ⇒ `listCandidates('E:\dev\simg', [])` = `types=["交易记录","目标行情"]`，`counts={"交易记录":88,"目标行情":100}`。

**接口 10 的落地契约（2026-10-04 变更，§3.1 里那行以此为准）**

- 路由：`POST /stock/viewer2/clean`（`routes/route.js:118`）。
- body `{}` → 干跑：`{ok, apply:false, bad:[整条记录], removed:0, failed:0}`，不删、不改库。
- body `{apply:true, imgs:[...]}` → **只校验 / 只删清单内的这几条**（不再全表扫描）。
- body `{apply:true}`（不带 `imgs`）→ 兜底：服务端自扫全表再删（保留，便于手测）。
- 客户端：`viewer2/main.js:108-150`（干跑 → `confirm` → 带清单 apply）；两段 `await` 都包 `try/finally`，`finally` 里 `$.icClearLoading()` —— **必须在 `confirm()` 前清掉遮罩**，否则确认框背景蒙灰。
- 新增只读 DB 方法 `viewerDb.getImgs()`（`SELECT img FROM viewer ORDER BY rowid`，跳过 `rowToRecord` 与 `tags` / `system` 的 `JSON.parse`），供干跑用。

**接口 12（`/img/` 静态路由）已取消（2026-10-04 用户改判，v3.11）**

- **结论：不新增 `/img/`**。viewer2 的图片地址复用既有 `GET /file/?path=<绝对路径>`（`route.js:44` → `action/file.js:21-24` `sendFile(decodeURIComponent(req.query.path))`）。
- 理由：`/file/` 早已能出图（§6-3 已核实），`/img/` 的**唯一**剩余收益是"收窄权限"，而 `/file/?path=` 仍被 `reminder / todo / system2 / tags2` 使用、短期内不会关闭 ⇒ 收窄不彻底，归阶段 4 范畴。
- 落地（v3.11）：`viewer2/main.js:377-382` —— `loadDirData()` 内补 `v.src = '/file/?path=' + encodeURIComponent(v.f)`；`viewer2/index.html:129` 由 `url="file://{{v.f}}"` 改为 `url="{{ v.src }}"`。**服务端零改动**（`route.js` / `action/file.js` 一行未动）。
- `res.urlPrefix`（`viewerDir.js:244`，`/img/<name>/<date>/`）**保留但客户端不再使用**，留给阶段 4 需要收窄时再用。
- 验收口径（对 §7 阶段 1/2）："浏览器能显示图片" ✅ 满足；"网络面板无 `file://` 请求" ✅ 满足；"**权限收窄**" ❌ **仍未做**（阶段 4）。
- ✅ **2026-10-04 用户口述确认**：用户报"这个 file 路径修改 没问题，测试过了" ⇒ 取图链路已由用户**人工实测通过**（属用户口述，无截图 / 日志等独立证据）。下面这句"未实测"仅指 v3.11 落盘当时的状态。
- **未实测（落盘当时）**：未跑 `npm run start` / 未跑 webpack 构建 / 未打开页面手点（本条为代码级证据）。因取消 `/img/`，§8-8 的"express 中文 `:param` 解码"风险点不再涉及（`/file/?path=` 是既有在用链路）。

**接口 4/11 + 月目录（2026-10-04 落地，替代 §3.1 相关行的口径，见 §3.1"落地契约"）**

- 服务端：**新建** `src/server/routes/action/setting.js`（`get` :54 / `post` :60；白名单 :21；`validate()` :24-49）；`src/server/routes/route.js:29` import、`:129-130` 注册 `GET`/`POST /stock/setting`。
- 服务端：`src/server/helper/viewerDir.js:163` 新增 `listCandidates(root, history)`（扫两级 `<类型>/<YYYY-MM>`、按月倒序、排除已登记），`:244` 导出；`src/server/routes/action/viewer2.js:51-66` `dirs()` 扩为 `{list, candidates, root, error?}`；`:88-97` `dir()` 新增"记录 `viewer.imgDir`"副作用（值变化才写、写失败只记日志）。
- 客户端：`viewer2/viewer-api.js:91 getSetting` / `:102 saveSetting`（`listDirs()` 的 JSDoc 同步更新，:79-85）。
- 客户端：`viewer2/main.js` 删 `import setting`（原 :21）与顶层 `brick.set("ic-viewer-interval", ...)`（原 :48，移入 `mainCtrl` :91-100）；`:106` interval 改写、`:477` 删 imgDir 本地写、`:485` `onSelectImgDirDone` → `addDir`、`:524 loadDirs`、`:548-560` change 回调改 HTTP、`:566-580` 入口改用 `viewerVm`（来自 `GET /stock/setting`）+ 首次 `loadDirs()`。**（v3.6：原 `:540 setRoot` 与 `scope.root` 已删 —— 根不在页面显示/修改）**
- 客户端：`viewer2/index.html:13-24`"选择图片文件夹"按钮（`ic-select-path` + `@electron/remote`）→ **可添加目录下拉**（`<select name="candidates" ic-change="addDir">`：占位 option「— 添加图片目录 —」+ 运行时填充的 `optgroup`（类型）/ `option`（月目录），由 `main.js:534-543` 用 DOM 构建）+ **当前目录**（原 `name="imgDir"` 输入框保留）。

- **v3.6 二次改版（2026-10-04，用户明确要求）**：根目录**不在页面显示/修改** ⇒ `index.html` 删「图片根目录 input + 保存按钮」、删上一轮 `:99-106` 的"可添加候选"区块；`main.js` 删 `scope.root` / `setRoot`，`addDir` 改 `$(this).val()` + 选完复位。服务端 **零改动**（`viewer.root` 仍在 `POST /stock/setting` 白名单内，只是页面不暴露改根入口）。
- **本轮未做**（范围外）：`/img/` 收窄路由；`index.html` 列表里的 `url="file://{{v.f}}"`；`list-ctrl.js:7` / `attach-ctrl.js:9,11` 的 `libs/utils`(+`path`)；web 构建 entry（`.build/webpack/web.config.js:36-42`）；接口 9。
- **未做运行验证**：本轮未跑构建、未起服务、未打开页面（验证方式 = 全库 grep + 复核改动片段文本）。

**其他已核实（2026-10-04）**

- `viewer2/helper2.js` 已成死文件：全库无 import，唯一命中是 `viewer2/main.js:102` 的一句注释。
- "真浏览器能跑"仍未达成：`.build/webpack/web.config.js:36-42` 的 entry 不含 viewer2；`viewer2/index.html:127` 仍 `url="file://{{v.f}}"`；`viewer2/list-ctrl.js:7`、`viewer2/attach-ctrl.js:9,11` 仍 import `libs/utils`(+`path`)。（⚠️ 本条为 2026-10-04 早先核对结果；其中 "`index.html:127` 仍 `file://`" 已被 v3.11 推翻，构建侧三项已被 v3.13 处理 ⇒ 以下条为准）
- **构建侧阻塞已清（2026-10-04，v3.13；用户授权"只落盘，不跑构建"）**：①`.build/webpack/web.config.js:40` entry 白名单加入 `viewer2`；②同文件 `:68-76` 新增 `webpack.NormalModuleReplacementPlugin(/(?:^|[\\/])libs[\\/]utils(?:\.js)?$/ → path.resolve(context, "libs/utils.web.js"))`；③同文件 `:204-210` externals 给 `babel-polyfill` 开例外；④**新建** `src/libs/utils.web.js`（`libs/utils` 的浏览器版：Electron 独有能力 no-op + `console.warn`；`err` / `msg` / `openExternal` / `getIp` / `sortByPinYin` 用浏览器实现；顶部 `import _utils from './_utils.js'` 并 `..._utils` 展开，该文件纯前端只依赖 `moment`）。**未做**：`npm run pro:web` / `start:web` / Electron 回归 / 语法校验 ⇒ **本轮无任何运行验证**，以上仅为"已落盘的事实"。⚠️ `viewer2/list-ctrl.js:7` / `attach-ctrl.js:9` 的 `libs/utils` **一行未删**（靠构建期替换屏蔽）；`viewer2/main.js:5` 的 `import "babel-polyfill"`（全仓库唯一有效 import）靠 externals 例外处理。 ✅ **验证状态更新（2026-10-04，用户口述）**：用户报"目前没有发现问题，很成功" ⇒ 上述改动已由用户**人工验证通过**（属用户口述、无截图/日志等独立证据；【推断】含 `pro:web` 构建 + 浏览器打开 + Electron 回归，用户**未细述**具体命令与功能点）⇒ 该条目的"**未做任何运行验证**"限定于落盘当时。
- 本次**未做**的性能项：干跑里 `fs.existsSync` × N（10 万级）仍是耗时大头；`getImgs()` 只省掉约 10 万次 `JSON.parse`。

**阶段 1 — 服务端骨架**
做：`viewerDb.js` 单例、接口 2/3、setting 端点 4/11、静态路由 12。
验收：浏览器直连接口 2 能拿到 `urls + map`；`GET /img/...` 能出图；第二次请求不再重读 viewer.json（耗时对比）；能列出月目录。
  - ⚠️ 2026-10-04（v3.11）改判：接口 12 取消 ⇒ 本行验收里的 `GET /img/...` 改为 **`GET /file/?path=...` 能出图**（既有路由；见 §7.0「接口 12 已取消」）。

**阶段 2 — viewer2 读路径**
做：`viewer-api.js` + `main.js` 读路径（`getDir`），删 `_V` 本地抄写与 1s 补偿。
验收：**纯浏览器**打开 viewer2 能列图 / 显示 / 过滤 / 按日分组；网络面板无 `file://` 请求；`_V` 由服务端维护。
  - ✅ 2026-10-04（v3.13 之后，用户口述）：该验收已由用户人工验证**整体通过**（用户报"目前没有发现问题，很成功"；属用户口述、无独立证据，**未逐项细述**，故不能据此认定每一项都单独核过）。

**阶段 3 — viewer2 写路径与 fs 操作**
做：`attach-ctrl`（丙）、`clean`、月目录下拉、setting 读写（不含 history）。
验收：打标签 / 移回收站 / markQuotation / clean 全部走 HTTP 且立即生效；刷新后数据一致。
  - ✅ 2026-10-04（v3.12）：本阶段清单**已全部落地**（接口 8/9 补齐，`attach-ctrl.js` 已无 fs 调用）；**验收**：同日用户口述"很好，测试正常"（属用户口述、无独立证据；未逐项细述）。
  - ❌ 仍未达成（属第 2 块）：`list-ctrl.js:7` / `attach-ctrl.js:9` 的 `libs/utils`（web 构建下 `os`/`electron` 必坏）、`viewer2` 未进 web entry ⇒ "纯浏览器打开 viewer2" 尚不可行。
  - ⚠️ 2026-10-04（v3.13）：上述两项**已在构建配置层面处理**（web entry 加入 `viewer2` + `libs/utils` 经 `NormalModuleReplacementPlugin` 替换为 `libs/utils.web.js` + `babel-polyfill` 开 externals 例外）⇒ 状态由"不可能"变为"**已落盘、未验证**"；**未跑 `npm run pro:web` / `npm run start:web`** ⇒ "纯浏览器打开 viewer2" **仍不能记为已达成**。
  - ✅ 2026-10-04（同日，用户口述）：用户报"目前没有发现问题，很成功" ⇒ 状态由"已落盘、未验证"提升为"**已落盘 + 用户口述验证通过**"（属用户口述、无独立证据；用户未细述跑过的命令与功能点）。

**阶段 4 — viewer 退役（viewer2 已平行替代）**
做：viewer2 完成 HTTP 彻底改造后，viewer 退场 —— **关闭或删除**它的相关接口（`routes/action/viewer.js`、`route.js` 里的老 viewer 组）与页面入口；`history` 的写入此时一并定（§9-2）。具体删除范围（含 `viewer/` 目录本身）动手前再定。
验收：老 viewer 接口已关闭 / 已删除且无调用方；应用内入口只剩 viewer2；grep 确认 renderer 里已无 `jodb-user('viewer')` 直连。

**阶段 5 — 换 better-sqlite3 —— ✅ 主体已完成（2026-10-02，早于阶段 1~3）**

- 已完成：`viewer.json` → `.user/shandy.db` 全量迁移（DDL 唯一来源 `scripts/migrations/001_viewer.schema.sql`；导入 + 自校验 `scripts/migrations/001_viewer_from_json.js` ⇒ 107,861 行 / 1.22s / 逐条比对 0 处不一致）；服务端读层 `helper/viewerDb.js` 为纯 DB 实现（`require('better-sqlite3')`、`fileMustExist`、不静默降级）；DB 版 action `routes/action/viewer2.js` 已注册（`route.js:114-118`）；`viewerMap` 数据源已由 `ju('viewer')` 改为读 DB（`viewerDb.getMapSource()`）。
- 原定三件事的现状：①"action 之下换实现" ✅ 已做；②"`viewerMap` 派生层改 SQL" **已决策不做**（`doc/viewer_db_plan.md` 决定 2 / 3：过程式分块算法不可 SQL 化，只改数据源、不改其 JSON 存储）；③"评估 `_V` 是否可删" ✅ 有结论 = **viewer2 侧已不再使用**（`routes/action/viewer2.js:57` 注释 + 全库搜索：`src/` 下只剩老 `renderer/pages/viewer/helper.js:92` 与老 `routes/action/viewer.js` 在用）⇒ 删除时机取决于阶段 4（viewer 退役）。
- 验收对照：HTTP 契约不变、本阶段 renderer 零改动 ✅；迁移脚本条数与抽样校验 ✅；`viewer.json` 原文件保留作回退 ✅（25,724,650 B 仍在）。
- **未关闭的遗留**：打包 —— `build.files` 只有 `dist/**/*`，而 `better-sqlite3` 是原生模块且被 webpack `externals` 放行 ⇒ 打包出的 exe 里没有 `.node`，需 electron-builder `extraResources` / `asarUnpack` 处理（开发模式 `npm run start` 不受影响）。
- 【推断】`viewer.json` 的 mtime 已是 2026-10-03 16:18（晚于导入时间 2026-10-02）⇒ 老 viewer 链路仍在写它；该写入者属阶段 4 处理范围。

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
2. **`history` 的写入**：✅ **2026-10-04 已落地**（不再是"阶段 4 再定"）—— `POST /stock/setting` 白名单含 `viewer.history`（`routes/action/setting.js:21`），由 viewer2 页面"可添加候选"登记 / 移除时写入（`viewer2/main.js:552-560`）；老 viewer 页面仍走本地 `setting.refresh().set(...)`（阶段 4 处理）。
3. **`viewer` 目录本身**：平行开发期间一行不动；viewer2 完成 HTTP 彻底改造后，viewer 的相关接口可关闭或删除（§0.1、§7 阶段 4）。
4. **SQLite / better-sqlite3**：阶段 5 —— ✅ **主体已于 2026-10-02 完成**（见 §7.0 快照第 5 行、§7 阶段 5）；仅"打包缺 `.node`"未关闭。
5. **不删 `src\server\routes\action\viewer2.js`**（只作废引用）。
6. **`renameByOcr` 废弃**：viewer2 里连带移除其 UI 入口（如“图片列表重命名”）。
7. **`scope.clean` / `moveToTrash` / `markQuotation`**：早期曾说“先不做”，但“真浏览器”约束使其**必做**（§2-4、§7 阶段 3）。✅ **2026-10-04 已全部落地**（clean = 接口 10；moveToTrash / markQuotation = v3.12 的接口 8/9）。**验收**：2026-10-04 用户口述"很好，测试正常"（属用户口述、无独立证据）。⚠️ 但"真浏览器能跑"仍卡在 web entry 与 `libs/utils`（§7.0 第 3 行）—— 本次验证是 Electron 壳内跑，不等于浏览器可跑。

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
| 2026-10-04 | v3.2 | 追加 §7.0 实施进度快照（阶段 1~4 现状 + 证据行号）；记录接口 10 的落地契约（干跑 / 回传 `imgs` 免全表扫描 / 无 `imgs` 兜底）与新增 `viewerDb.getImgs()`。**仅进度记录，未新增任何授权。** |
| 2026-10-04 | v3.3 | 口径定稿：新增 §0.1（viewer2 = viewer 的**平行替代开发版**；改造清单围绕 viewer2；viewer2 完成 HTTP 改造后 viewer 相关接口即可关闭 / 删除）；§7 阶段 4 由"viewer 同套改造"改写为"**viewer 退役**"；§9-3 同步；§0 新增第 6 条（每次有进展后更新 §7.0 / §11 / log.md）；§7.0 快照第 4 行同步改名为"viewer 退役"。 |
| 2026-10-04 | v3.4 | 纠正阶段 5 的过期记载（用户指出"换 better-sqlite3 已完成"）：§7 阶段 5 由"待做"改写为"**主体已完成（2026-10-02）**"+ 三项逐条现状 + 唯一遗留（打包缺 `.node`）；§9-4 同步；§1 阶段 5 背景加即时注记；§7.0 快照新增第 5 行（含实测证据：库 34,574,336 B、迁移 107,861 行 / 0 处不一致、`viewerDb.js:96`、`route.js:114-118`）。**仅文档纠错，未新增任何授权。** |
| 2026-10-04 | v3.5 | 落地"以后如何添加 / 移除月目录"（用户批准 7 文件 diff 后落盘）：**新建** `routes/action/setting.js`（接口 4/11，白名单 `viewer.root`/`history`/`imgDir`/`interval`）+ `route.js:129-130` 注册；`helper/viewerDir.js:163` 新增 `listCandidates()`；`GET /stock/viewer2/dirs` 扩为 `{list, candidates, root, error?}`；`POST /stock/viewer2/dir` 新增"记录 `viewer.imgDir`"副作用；viewer2 客户端删 `libs/setting`（5 处 `setting.*` 全部 HTTP 化）、系统对话框按钮 → 根输入框 + 可添加候选列表。§3.1 加"接口 2/3/4/11 落地契约"（含"白名单含 history"对上表的更正）、§7.0 快照第 1/3 行更新 + 新增落地小节、§9-2 同步为已落地。**未跑构建、未做运行验证。** |
| 2026-10-04 | v3.6 | **UI 二次改版**（用户 2026-10-04 要求"根不用在页面显示/修改、该位置换成 select 放可添加目录列表"，批准 diff 后落盘）：viewer2 页面去掉根入口 ⇒ `viewer2/index.html:13-24` 换成 `<select name="candidates" ic-change="addDir">`（占位 option + 运行时 `optgroup`/`option`，由 `main.js:534-543` DOM 构建）、删上一轮 `:99-106` 候选区块；`viewer2/main.js:485-493` `addDir` 改 `$(this).val()` + 选完复位、`:522` 删 `scope.root`、`:518-546` `loadDirs` 只填下拉、删原 `:540-550 setRoot`。**服务端零改动**。§7.0 快照第 3 行 + 落地小节同步。**未跑构建、未做运行验证。** |
| 2026-10-04 | v3.7 | **恢复 `addDir` 回调**（用户 2026-10-04 报"不小心删除了 addDir"，在澄清落法后批复"保留 `scope.on(...)` 那段不动，在它上方另加 `scope.addDir`（两个并存）"后落盘）：`viewer2/main.js:489-498` **新增** `scope.addDir = function (e) { let dir = $(this).val(); $(this).val(""); if (!dir) return; viewDate = undefined; historyModel.add(dir); scope.init(dir); }`；原 `scope.on('candidates-change', ...)`（现 `:501-510`）**原样保留**（用户要求，当前为死代码：`index.html:16` 的 `xonchange` 既非标准属性也非 brick 指令 ⇒ 不会被执行）；`viewer2/index.html` **一行未改**（`xonchange` 按用户要求保留）。查证依据：`brick/src/core/directives/event.js:17`（默认事件表 `click,change,dblclick,focus,hover` 含 `change`）、`:32`（`$doc.on('change','[ic-change]',_call)` 委托，动态 option 无影响）、`:41`（`fn.apply(this,[e])` ⇒ `this` = select，故用 `$(this).val()`）；`brick/src/core/controllers.js:54-57`（scope 原型确有 `on/emit`，v3.6 遗留的该段不会抛错）；`main.js:424-429`（`scope.init` 内已设 `scope.imgDir` + `$imgDir.val()`，故 `addDir` 无需重复设）。**未跑构建、未做运行验证。** |
| 2026-10-04 | v3.8 | **候选目录白名单**（用户 2026-10-04 要求"simg 目录下只允许目标行情和交易记录 2 个目录下的目录可以添加"，选择方案 A＝服务端过滤、并允许先列一次目录核对后落盘）：`helper/viewerDir.js:163` 新增常量 `CANDIDATE_TYPES = ['目标行情', '交易记录']`、`:173` 新增 `if (CANDIDATE_TYPES.indexOf(type) < 0) return;`（`:160-162` / `:165` 注释同步）；**其余文件零改动**（客户端 `main.js` / `index.html` 一行未动）。核对：`Get-ChildItem E:\dev\simg -Directory` 实测顶层 = `c` / `cc` / `shell` / `X归档` / `交易记录` / `新建文件夹` / `新建文件夹 (2)` / `目标行情` / `竞价系统` ⇒ 白名单字面名与磁盘一致。**验证（实测，非推断）**：内存内 babel 转译真实模块 + 真实调用 ⇒ `listCandidates('E:\dev\simg', [])` = `types=["交易记录","目标行情"]`、`counts={"交易记录":88,"目标行情":100}`。**未跑 `npm run start` / 未跑 webpack 构建。** |
| 2026-10-04 | v3.9 | **白名单支持多级路径 + 追加 `X归档\X交割单学习`**（用户 2026-10-04 澄清"要加的不是 `X归档` 整层，而是 `E:\dev\simg\X归档\X交割单学习`"，并选择"按 diff 落盘，optgroup 显示 `X交割单学习`"）：`helper/viewerDir.js:165` 常量改为 `['目标行情', '交易记录', path.join('X归档', 'X交割单学习')]`（`:160-164` 注释同步）；`:174-175` 由"扫 root 一层 + 按类型名过滤"改为"**逐个白名单路径取其直接子目录**"；`:209` 返回 key 由 `type` 改为 `path.basename(rel)`。**其余文件零改动**（客户端 `main.js` / `index.html` 一行未动）。结构依据（读 `.user/images.json` 实测）：`E:\dev\simg\X归档\X交割单学习\<子目录>\*.png`（`佛山佬峰` / `X爱学习的人` / `X退学炒股` / `rxybgb` …）。**验证（实测，非推断）**：内存 babel 转译真实模块 + 真实调用 ⇒ `listCandidates('E:\dev\simg', [])` = `types=["目标行情","交易记录","X交割单学习"]`、`counts={目标行情:100, 交易记录:88, X交割单学习:6}`。已知遗留（既有逻辑，非本次引入）：`X退学炒股\2018-09-交割单-1.png` 这类文件名不含"日期+上午/下午+时分秒"，`supplement()`（`:42-54`）解析失败 ⇒ 进 `bad` 被跳过。**未跑 `npm run start` / 未跑 webpack 构建。** |
| 2026-10-04 | v3.10 | **撤回 v3.9**（用户 2026-10-04 表示"旧的都不要了，`E:\dev\simg\X归档\X交割单学习` 这个白名单目录也不需要了"，并选择"只回退 `viewerDir.js`、`index.html` 不动"）：`helper/viewerDir.js:160-164` 白名单回退为 `const CANDIDATE_TYPES = ['目标行情', '交易记录'];`；`:173-176` 循环回退为"扫 root 一层 + `CANDIDATE_TYPES.indexOf(type) < 0` 过滤"；`:210` 回退为 `result[type] = arr;`。**其余文件零改动**（`index.html` 一行未动 —— 其 `:93`"已登记目录分组"硬编码 `['X交割单学习','目标行情','交易记录']` 保留，故 `viewer.history` 里已登记的 `X交割单学习` 分组仍会显示；history 清理未做、需另行授权）。**验证（实测，非推断）**：内存 babel 转译真实模块 + 真实调用 ⇒ `listCandidates('E:\dev\simg', [])` = `types=["交易记录","目标行情"]`、`counts={交易记录:88, 目标行情:100}`。**未删任何文件 / JSON 记录 / DB 行；未跑 `npm run start` / 未跑 webpack 构建。** |
| 2026-10-04 | v3.11 | **viewer2 图片地址改走 HTTP（复用 `/file/?path=`）+ 取消接口 12**（用户 2026-10-04 指出"服务端不用改吧，以前的 `/file/` 路由不正是处理这个的吗"，据此确认无需新增 `/img/` 后落盘）：`viewer2/main.js:377-382` 在 `loadDirData()` 内补 `v.src = '/file/?path=' + encodeURIComponent(v.f)`（赋值在 `:381`）；`viewer2/index.html:129` `url="file://{{v.f}}"` → `url="{{ v.src }}"`。**服务端零改动**（`route.js` / `action/file.js` 一行未动）。**取消接口 12 的理由**：`/file/?path=` 早已能出图，`/img/` 仅剩"收窄权限"这一收益，而 `/file/` 仍被 `reminder / todo / system2 / tags2` 使用、短期不会关闭 ⇒ 收窄不彻底，归阶段 4；`viewerDir.js:244` 的 `urlPrefix` 保留但客户端不再使用。文档同步：§7.0 第 1 行 + 新增「接口 12 已取消」小节 + §3.1 接口 12 行 + §6-3 改判注记 + §7 阶段 1 验收注记。**未做**：`npm run start` / webpack 构建 / 页面手点（v3.11 落盘当时未实测）；**2026-10-04 用户口述更正：**"这个 file 路径修改 没问题，测试过了" ⇒ 取图已由用户人工实测通过（属用户口述，无独立证据），**webpack 构建仍未跑**；`viewer/index.html:127` 仍 `file://`（§0.1：阶段 4 之前不动）。 |

| 2026-10-04 | v3.12 | **接口 8/9 落地 —— viewer2 的 fs 残留清零**（用户选 A 方向 → 只读核实 → 清单+diff → 二次确认 → 落盘 4 个文件）：①`routes/action/viewer2.js` 新增 `moveToTrash()`（`clean()` 与 `post()` 之间，现 `:169-215`）与 `markQuotation()`（`:217-279`），顶部补 `:11 import path from 'path'`；②`routes/route.js:120-121` 注册 `POST /stock/viewer2/move-to-trash` / `POST /stock/viewer2/mark-quotation`；③`viewer-api.js:141-148 / :157-164` 新增两个封装；④`attach-ctrl.js` 两处改走 API（`:27`+:32 两段式、`:47`），删 `import path`（原 `:11`）与死代码 `copyImageToDist()`（原 `:17-31`），`import utils` 保留（`:72` / `:78` / `:83` 仍用）。**决策（用户批准"全部按推荐"）**：接口 8 不合并删记录（客户端仍两步）；接口 9 用两段请求拿 `distPath`（显示 = 落库）；`dayDir = pathArr[-2]` **照搬现状**（不顺手修 bug）；路径前缀用实际 `/stock/viewer2/`（更正 §3.1 早先写的 `/stock/viewer/`）；`import utils` 不动。**语义对齐**：`fs-extra` move 默认不覆盖 ⇒ 服务端目标存在 **409**；copy 默认覆盖 ⇒ `copyFileSync`；跨盘 `EXDEV` ⇒ copy + unlink（默认值属【推断】，未核 `package.json` 的 fs-extra 版本，故服务端写了显式检查）。**本轮新增只读发现**：①接口 8 此前**也未落地**（`route.js` viewer2 组原本无该路由 —— 文档此前只记了接口 9 未做）；②`renderer/js/parentCtrl.js:117/:130`（reminder 页）同样调用 `utils.copy/move`，**不在本次范围**；③`doc/viewer2_web_compat_plan.md` §9 快照已过期（§2.2-7/8、§2.5 的"未做"已被 v3.5~v3.11 推翻，该文件本轮**未改**）。**未做**：`npm run pro:renderer` / `npm run start` / 页面手点 ⇒ 落盘当时标注的"无运行验证"已于 2026-10-04 解除：**用户口述"很好，测试正常"**（属用户口述、无独立证据；【推断】含构建 + 页面手点，用户未细述）（**语法校验**：2026-10-04 用户授权后 `node + @babel/parser` parse 4 个文件 ⇒ `PARSE_OK` × 4 / `ALL_PARSE_OK`）；web 构建 entry；`/img/` 收窄；打包 `.node`；阶段 4。 |

| 2026-10-04 | v3.13 | **viewer2 进 web 构建（阶段 3 第 2 块 · 浏览器化 · 方案 A）** —— 用户授权"先只落盘 `utils.web.js` + 构建配置，先别跑 `pro:web`" ⇒ 落盘 2 个文件、**viewer2 源码零改动**：①**新建** `src/libs/utils.web.js`（web 版 `libs/utils`：no-op + `console.warn` 覆盖 `preview` / `showItemInFolder` / `openItem` / `open` / `select` / `selectDir` / `timer` / `activeTdx` / `activeFtnn` / `viewInTdx` / `viewInFtnn` / `toggleApp` / `addStock`；浏览器可实现的 `err` / `msg`（console + `window.alert`）/ `openExternal`（`window.open`）/ `getIp`（→`null`）/ `sortByPinYin`（`localeCompare('zh')`）；需返回值的 `fetch` / `copy` / `move` / `getStock` / `getStockNameFromScreen` → `Promise.reject`、`setting` → `{}`；顶部 `import _utils from './_utils.js'` 并 `..._utils` 展开）；②`.build/webpack/web.config.js` 三处：`:40` entry glob 加 `viewer2`、`:68-76` 新增 `webpack.NormalModuleReplacementPlugin`（正则 `/(?:^|[\\/])libs[\\/]utils(?:\.js)?$/` → `path.resolve(context, "libs/utils.web.js")`；**不用 `resolve.alias` 的理由**：页面里是**相对路径** `import('../../../libs/utils')`，alias 对相对请求不生效）、`:204-210` externals 过滤条件加 `&& d !== "babel-polyfill"`。**为什么**：viewer2 经 `js/common.js` 与 `viewer2/*-ctrl.js` 引用 `libs/utils`（顶层 `os` / `electron` / `@electron/remote` / `shelljs`），`target=web` 下必坏；替换后 renderer（Electron）构建不含本插件 ⇒ 端上能力完全不变（与 `e-bridge` 同思路）。**影响面（静态判定）**：web 构建 entry 白名单 10 个目录逐目录扫描 ⇒ 现有页面对 `libs/utils` / `js/common.js` / `babel-polyfill` 的引用**全是注释** ⇒ 零影响。**未做（未获授权）**：`npm run pro:web` / `npm run start:web` / 浏览器手点 / `npm run pro:renderer` 回归 / 任何语法校验命令 ⇒ **本轮无运行验证**；`/img/` 收窄；打包 `.node`；阶段 4。**不确定项（标【推断】）**：ⓐ webpack5 对 `babel-polyfill` 走 externals 所生成的产物代码（"运行时 `ReferenceError: babel is not defined`"为静态推断，未实跑）；ⓑ `dist/web` 现有 26 个 html 只核了存在性与时间戳（`2026-10-03 15:33`），未逐页读内容。 **✅ 验证状态更新（2026-10-04，用户口述）**：用户报"目前没有发现问题，很成功" ⇒ 上述"未做（未获授权）"各项中的运行验证部分**已由用户人工完成并通过**（属用户口述、无独立证据；【推断】含 `pro:web` 构建 + 浏览器打开 viewer2 + Electron 回归，用户未细述具体命令与功能点）。**仍未做**：`/img/` 收窄 / 打包 `.node` / 阶段 4 viewer 退役。 |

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

---

## 13. 收尾结论与挂账项（2026-10-04 建立；本文件自此归档）

> 用途：本文件归档后的**唯一索引** —— 想知道"还剩什么没做"，只看这一节。
> **本节不构成授权**：任何动手仍须按 `.clinerules` 当次请示 + 二次确认。

| 阶段 | 结论 | 证据 |
|---|---|---|
| 1 服务端骨架 | ✅ 已完成（接口 2/3 + setting 端点 4/11；接口 12 取消，改复用既有 `/file/?path=`） | §7.0 第 1 行、§6-3「接口 12 已取消」 |
| 2 viewer2 读路径 | ✅ 已完成（2026-10-04 **用户口述验证通过**："目前没有发现问题，很成功"） | §7 阶段 2 注记 |
| 3 写路径与 fs 操作 | ✅ 已完成（接口 8/9/10；含第 2 块"浏览器化 = viewer2 进 web 构建"） | §7 阶段 3 两条注记 |
| 4 viewer 退役 | ❌ **未做**（挂账，需新授权） | §7 阶段 4 |
| 5 better-sqlite3 | ✅ 主体已完成（2026-10-02） | §7 阶段 5 |

**挂账项（未做 / 未关闭；动手前逐项按 §3 请示）**

1. **阶段 4 — viewer 退役**：关闭或删除老 viewer 的接口（`routes/action/viewer.js`、`route.js` 里的老 viewer 组）与页面入口；`history` 写入的老链路此时一并收口；`viewer.json` 仍被老链路写（`mtime` 2026-10-03 16:18）。
2. **`/img/` 权限收窄**：`/file/?path=` 是 `sendFile(任意路径)`，浏览器化后 = 任何能访问 3300 的页面可读本机任意文件 ⇒ 归阶段 4 范畴（v3.11 改判）。
3. **打包缺 `.node`**：`better-sqlite3` 是原生模块且被 webpack `externals` 放行，`build.files` 只含 `dist/**/*` ⇒ 打包 exe 里没有 `.node`，需 electron-builder `extraResources` / `asarUnpack`（开发模式 `npm run start` 不受影响）。
4. **验收未逐项细核**：阶段 2/3 的验收依据是**用户口述**（"很成功" / "测试正常"），无截图 / 日志等独立证据，**未逐项细核**。
5. **源码层残留（是取舍，不是 bug）**：`viewer2/list-ctrl.js:7` / `attach-ctrl.js:9` 的 `libs/utils`、`main.js:5` 的 `import "babel-polyfill"` **一行未删**，靠 `.build/webpack/web.config.js:68-76` 的 `NormalModuleReplacementPlugin` 与 `:204-210` 的 externals 例外屏蔽。

**重开口径**：若启动 viewer 相关新任务 ⇒ 把顶部状态行改回"**进行中**"，本文件即重新成为"当前活跃进度文档"（开场必读、收尾更新）。