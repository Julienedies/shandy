# viewer.json → SQLite 迁移执行计划

> **状态：✅ 已收尾（已归档，2026-10-04）** —— **本文件不再是每次会话的必读项**；有 SQLite 迁移相关新任务时再重开（把本行改回"进行中"）。
> 状态：**§三A（隔离验证）与 §三B（接 app）均已完成** —— 脚本就绪、体检通过、2026-10-02 完成首次全量导入（107,861 行 / 1.22s / 逐条 0 处不一致）；服务端已切 DB：`helper/viewerDb.js` 为纯 DB 读层、`routes/action/viewer2.js`（DB 版）已注册、`viewerMap` 数据源已改读 DB。**唯一遗留：打包缺 `.node`**（见 `doc/viewer_db_switch.md` §六）。本文件记录"讨论完成后要执行的事项"。
> 本文件不构成授权：动手前仍需按 `.clinerules` 提交待改文件清单 + diff 并取得二次确认。

---

## 一、已定稿的决定

| # | 决定 | 依据 |
|---|---|---|
| 1 | `viewer.json` 迁入 SQLite（better-sqlite3），库文件 `.user/shandy.db`（用应用名，便于将来在同一库中加表） | 原目标：24.5MB JSON 太重 |
| 2 | `viewerMap.json` / `viewerMap_R.json` **不建表** | `helper.js:188-303` 是过程式分块算法（分块 4 日期 + 跨块搬运 code + 块内按 code 分组），不可比较器化，SQL 无法表达 |
| 3 | 本次只改 viewerMap 的**构建数据源**（从 `ju('viewer')` 改为读 DB），**不动其存储**（继续 JSON） | 存储方式与数据源是两件独立的事，最小改动 |
| 4 | `tags` / `system` / `tradeInfo` 存 **TEXT 列（JSON 文本）**，本次**不拆子表** | 本次无"在 SQL 里按标签查图"的需求；将来要子表可从 JSON 列回填，无需重迁 |
| 5 | `img` 作为主键 | 用户已确认 `img` 键无重复 |
| 6 | **不做 `level` 列** | viewer 记录中无该字段 |
| 7 | 库文件位置 = **`config.USER_DIR`** 下（默认 `.user\`，与 `viewer.json` 同目录），代码写 `path.resolve(config.USER_DIR, './shandy.db')` | 复用现有唯一锚点，开发/打包一致；且测试已靠覆写 `cfg.USER_DIR` 隔离（`_test/atomic-check.js:332`）—— 自己拼路径会让该保护对 DB 失效 |
| 8 | 迁移脚本落在 **`scripts/migrations/`**：`001_viewer.schema.sql`（DDL 唯一来源）+ `001_viewer_from_json.js`（建表+导入+自校验）；**不**放 `_test/` | `_test/` 被 `.gitignore:43` 忽略 ⇒ 放那儿等于不留存；脚本读同目录 `.sql` 执行，避免两份 DDL 漂移 |
| 9 | 那 **174 条**「多行文本」形态的 `tradeInfo` **不转数组，原样存字符串** | 无损优先：迁移只搬数据、不改数据。已实测该文本 100% 可解析成四元组（见 §七），要修可另开 `002` 在 DB 上 `UPDATE` |
| 10 | `timestamp` 里 **44 条“数字字符串”** ⇒ 导入时**显式转成数字** | `timestamp` 是 INTEGER 列，SQLite 列亲和性本来就会把“像整数的文本”转成整数；显式化让它可见、且自校验能做严格比对（**非可选**） |

---

## 二、表结构（已定稿 DDL）

```sql
CREATE TABLE viewer (
  img        TEXT PRIMARY KEY,
  id         TEXT,
  timestamp  INTEGER,
  d          TEXT,
  code       TEXT,
  tags       TEXT,
  system     TEXT,
  trade_info TEXT
);
```

**存储规则**

1. 标量（`id` / `timestamp` / `d` / `code`）用**原生类型**，不套 JSON。
2. 数组（`tags` / `system` / `tradeInfo`）存 `JSON.stringify(原值)`，读时 `JSON.parse`
   —— 这样 `null` / `[]` / `""`（空字符串）三种情况都能原样还原。
3. 所有列**不加 NOT NULL**（`system` / `tags` / `tradeInfo` / `d` / `code` 都可能是 null）。
4. 字段**缺失**与显式 `null` 一律落成 SQL NULL —— 对已读过的消费代码语义等价
   （`if (!d || !code)`、`tradeInfo && tradeInfo.length > 0`、`tags && tags.forEach` 均同样处理）。

---

## 三、待执行清单

### A. 本次（隔离验证，不接 app）

- [x] 新增 `scripts/migrations/001_viewer.schema.sql` —— 表结构唯一来源（DDL 见 §二）
- [x] 新增 `scripts/migrations/001_viewer_from_json.js` —— 建表 + 全量导入 + 自校验（472 行，`node --check` 通过）
      - 顶层形态兼容（数组 / `{list:[]}` / 对象池），并**打印实际形态** ⇒ 实测 = **数组**（见 §七）
      - ⚠️ **自保**：先断言 `.user/viewer.json` 存在，不存在就报错退出、**绝不建库**（见文末附录）
      - 先做**只读体检**：字段类型普查 / 一级键分布 / img 查重 / timestamp 类型校验；有硬错误直接拒绝导入
      - 用 `INSERT`（非 `OR REPLACE`），`img` 若有重复会直接抛错 = 免费体检
      - 事务批量写入 + `PRAGMA journal_mode = WAL`
      - 幂等：表非空默认拒绝，要清空重导须显式 `--reset`；另有 `--dry-run` 只读体检、`--limit=<n>` 试跑
      - 自校验：JSON 记录数 = 表行数；**逐条**读回比对 0 处不一致；各列 NULL 计数与体检结果交叉核对
      - 收尾：源文件 size/mtime/md5 指纹前后比对，必须一致
- [x] 只读体检已跑：`npx electron scripts/migrations/001_viewer_from_json.js --dry-run`
      ⇒ **硬错误 0**，结论“可以导入”（数据见 §七）
- [x] 全量导入已执行（2026-10-02）：`npx electron scripts/migrations/001_viewer_from_json.js`
      ⇒ 目标库 **本次新建**；`journal_mode = wal`；写入 **107,861 行 / 1.22s**
      ⚠️ **必须用 Electron 跑，不能用 node**（手放的 better-sqlite3 二进制是 `electron-v132`，ABI 132）
- [x] 核对输出（**全部通过**，逐项实测值见 §7.5）：
      行数一致 **107,861** / 逐条比对 **0 处不一致**（8 列 × 107,861 行）/ 行集合一致（无多余、无缺失）/
      各列 NULL 计数与体检交叉核对通过 / 源文件 size+mtime+md5 **前后完全一致**

### B. 后续（本次不做，验证通过后再议）

- [ ] app 接线：`src/libs/` 下新增 viewer 读/写层，原有调用点改走 DB
- [ ] viewerMap **构建源**从 `ju('viewer')` 改为读 DB
      —— 输入相同（`{f, c, d, code}`）则输出必须**逐字节不变**，用原 `viewerMap.json` 对账验收
- [ ] 预计算列 `c`（文件名解析出的毫秒时间戳）以跳过 `supplement()` 的重复解析
      —— 可选优化，能显著缩短 viewerMap 重建时间；**须保持与 `moment(str,"YYYY-MM-DD Ah.m.s")` 完全相同的解析语义**
- [ ] 评估：viewerMap 是否合并为"一份 JSON + 块边界"（可省 23MB 且重建提速一倍）
- [ ] 评估：viewerMap 是否搬进 DB（**仅在实测证实下述任一条时才有价值**）
      ① `get()` 每次调用真在全量解析 23MB；② 主进程常驻 map 内存是实际问题；
      ③ 存在"必须只取单 key 且拿不到全量 map"的调用场景
- [ ] `viewer.json` 归档/保留策略（**本计划不删除它**）

---

## 四、未核实项

| # | 事项 | 影响 |
|---|---|---|
| 1 | ~~`.user/viewer.json` 顶层形态~~ ⇒ **✅ 已核实（2026-10-02）：JSON 数组，107,861 条**（见 §七） | — |
| 2 | `ViewerMap.instance.get()` / `beforeGet` 的**全部调用点** | read 层接口设计；"全量 `get()` 返回 23MB 对象"如何兼容 |
| 3 | `libs/jodb-user.js` / `libs/jsono-user.js` 的 `get()` **是否缓存已解析对象** | 判断"建 viewerMap 表"是否真有收益 |
| 4 | `images.json` 是否仍在用（`helper.js:27-28`、`142-143` 注释称已被 viewer 取代） | 决定它是"该被取代"还是"早已是死文件" |
| 5 | `system` id 与 `tags` id 是否会出现**数值相同** | 影响将来若拆子表时的命名空间设计 |

---

## 五、已知约束与坑

1. **better-sqlite3 安装**：重装必须 `--ignore-scripts`，再手放 `electron-v132` 预编译二进制
   （阿里镜像无 node-v115）；详见 `package.json` 的 `"//notes"`。
2. **打包**：`build.files` 不含 `node_modules`，`.node` 需 `extraResources` / `asarUnpack` 处理。
3. **运行环境**：服务端跑在 **Electron 主进程**（`main.js:32`），运行时 ABI = 132。
   ⇒ `node:sqlite` 出局（需 node ≥ 22.5）；`better-sqlite3@13` 出局（engines node ≥ 22）。
4. **排序不可 SQL 化**：`helper.js:188-303` 的分块算法使"对子集排序"≠"对全集排序后取子集"，
   因此不存在可下推到 `ORDER BY` 的全局 `sort_key`。
5. **`viewerMap_R` 不是 `viewerMap` 的逐元素反转**：`helper.js:268` 的 `reverse()` 只反转**块**顺序，
   块内始终按时间升序。⇒ 两份数据不能靠"倒序"互相推导（本计划已据此放弃 `viewerMap` 建表）。
6. **`supplement()` 的失败路径**：`helper.js:174` 解析失败时调用 `alert(...)`，
   而服务端（Electron 主进程）无 `alert` ⇒ 会直接抛异常。迁移时需改为主进程适用的日志/跳过策略。
7. **key 命名空间是合并的**：`viewerMap.js:77,86,91-92` 用 `k_<id>` 统一前缀，`tags` 与 `system`
   **共用同一 key**。⇒ 若将来拆子表并按来源分区查询，会在 id 数值相同时漏数据（行为改变）。
8. **库文件不进版本库**：`.gitignore:31` 已有 `*.db` ⇒ `.user/shandy.db`（含 `-wal`/`-shm`）天然被忽略；
   但 `scripts/` **未**被忽略 ⇒ 迁移脚本会进版本库（有意为之，便于复盘与重放）。

---

## 六、明确排除（本次不做）

- ❌ 不为 `viewerMap` / `viewerMap_R` 建表
- ❌ 不拆 `viewer_tag` 子表
- ❌ 不删 `.user/viewer.json`
- ❌ 不改 `src/**`、`package.json`、webpack 配置
- ❌ 不动 `images.json` 及各类 `_R` / `_V` 目录缓存
- ❌ 本次**不**把 174 条多行文本 `tradeInfo` 转成数组（见决定 9；要修另开 002）

---

## 七、实测体检结论（2026-10-02，`--dry-run` 实跑）

**源文件指纹**：`25,724,680 B` / `2026-10-01T12:18:06.228Z` / md5 `1144a1128ad1a387d1e8f55c76f7bd4a`

| 项 | 实测 |
|---|---|
| 顶层形态 | **数组** `[ {...}, ... ]`（不是 `{list:[]}`，也不是对象池） |
| 记录数 | **107,861**（解析 0.19s） |
| `img` 唯一性 | 107,861 个不同值 / 107,861 条 ⇒ **零重复**，主键安全 |
| 一级键全集 | 正好 8 个，与 DDL 的 8 列**一一对应** ⇒ 无遗漏、无多余列 |
| 硬错误 | **0** |

### 7.1 字段类型普查（全量 107,861 条）

```
  field              missing      null    string    number   boolean     array    object     other
  img                      0         0   107,861         0         0         0         0         0
  id                       0         0   107,861         0         0         0         0         0
  timestamp                0         0        44   107,817         0         0         0         0
  d                   55,199         0    52,662         0         0         0         0         0
  code                55,451         0    52,410         0         0         0         0         0
  tags                89,594         0         0         0         0    18,267         0         0
  system              13,593         0         0         0         0    94,268         0         0
  tradeInfo->trade_info    73,104         0       174         0         0    34,583         0         0
```

一级键出现次数：`img` / `id` / `timestamp` 100.00% · `system` 87.40%（94,268）· `d` 48.82%（52,662）·
`code` 48.59%（52,410）· `tradeInfo` 32.22%（34,757）· `tags` 16.94%（18,267）。

⇒ 与 `VIEWER_HTTP_PLAN.md:25` 的“约 17% 的记录有 tags”吻合。
⇒ `d` 与 `code` 的缺失数相差 252 条 ⇒ 确实存在“有 d 无 code / 有 code 无 d”的记录，
   与 `if (!d || !code)` 的消费逻辑一致。

### 7.2 `tradeInfo` 的**四种形态**（本次最重要的发现）

| 形态 | 条数 | 落库 |
|---|---|---|
| 键缺失 | 73,104 | `NULL` |
| **空数组 `[]`** | **26,424** | `'[]'`（**≠ NULL，必须区分**） |
| 四元组数组（真实成交） | 8,159 | JSON 文本，元素恒为 4 个**字符串** |
| **多行文本（字符串）** | **174** | `JSON.stringify` 后的字符串 |

四元组样例：`[["11:08:00","买入","20","209.020"],["11:21:44","卖出","20","209.774"]]`

⇒ 真实成交数据共 **8,159 + 174 = 8,333** 条。
⇒ 26,424 条 `[]` 与 73,104 条“缺失”是**两件事**，§二 规则 2/4（数组存 JSON 文本、缺失存 NULL）
   刚好能把它们分开。

### 7.3 那 174 条多行文本的细节（决定 9 的依据）

**不是 JSON**（`JSON.parse` **174/174 全失败**），是多行纯文本，原样（JSON 转义）：
`"09:36:52    买入    20    211.210\r\n09:37:05    卖出    20    209.204"`

| 探针项 | 实测 |
|---|---|
| 可解析 | **174/174，0 失败**；共 **1,195 行** |
| 每行字段数 | `{4: 1195}` ⇒ **全部恰好 4 段** |
| 时间 / 方向 / 价格 | 1,195 行全匹配 `HH:MM:SS`；方向只有 `买入`(626) / `卖出`(569)；价格恒 3 位小数 |
| 分隔 / 换行 | **多个空格**（制表符 0 条）；`\r\n` 136 条 + `\n` 38 条；无尾随换行 |
| 时间线 | 图片全在 `交易记录\2302 / 2306 / 2402 / 2403` ⇒ **2023-02 ~ 2024-04 老记录**，印证“早期疏忽遗留” |

⇒ 技术上 100% 可转成与 8,159 条**同构**的数组，但**本次不转**（决定 9）：
   迁移只搬数据、不改数据，保住“DB ⇔ JSON 可逐字节对账”的基线。
   将来要修，另开 `002_tradeinfo_text_to_array.js` 在 DB 上 `UPDATE`
   （用 `json_type(trade_info)='text'` 精确挑出这 174 行，天然幂等）。

### 7.4 `timestamp` 的 44 条数字字符串（决定 10 的依据）

107,817 条是 number，**44 条是“数字字符串”**（早期遗留）。它们**必然是数字**：
`timestamp` 是 INTEGER 列，SQLite 的列亲和性会自动把“像整数的文本”转成整数。
脚本选择**显式转换** ⇒ 该行为在体检里可见（`[!!]` 提示），且自校验能做严格比对。

### 7.5 首次全量导入实测（2026-10-02）

| 项 | 实测 |
|---|---|
| 目标库 | `.user/shandy.db`（**本次新建**）**34,562,048 B** = 8,438 page × 4096 B ≈ 32.96 MB |
| `journal_mode` | `wal`；导入结束后 **无 `-wal` / `-shm` 残留** ⇒ 进程**干净关闭** |
| 写入 | **107,861 行 / 1.22s** |
| 行数一致 | **107,861** ✅ |
| 逐条比对 | **0 处不一致**（8 列 × 107,861 行 = 862,888 个字段）✅ |
| 行集合一致 | 无多余行、无缺失行 ✅ |
| NULL 交叉核对 | `d` 55,199 / `code` 55,451 / `tags` 89,594 / `system` 13,593 / `trade_info` 73,104 ✅ |
| 源文件 | 25,724,680 B · `2026-10-01T12:18:06.2284388Z` · md5 `1144A1128AD1A387D1E8F55C76F7BD4A` —— **前后完全一致**（只读，零改动） |
| 体积对比 | 33.0 MB vs 源 24.5 MB（+34%）：TEXT 列存 JSON 文本 + b-tree/row 开销，属预期 |
| 退出码 | ⚠️ **未能观测**（该终端 shell integration 抓不到退出状态）；以上结论均来自文件与进程状态旁证 |

---

## 附：库文件位置与锚点（已定稿）

**锚点**（`src/libs/config.js:18,23`）

```js
const ROOT_DIR = path.resolve(__dirname, "../../");
const USER_DIR = path.join(ROOT_DIR, "./.user/");
```

三个现有包装层都是「`USER_DIR` + 文件名」：

| 包装 | 代码 | 落点 |
|---|---|---|
| `jodb-user.js:19` | `path.resolve(config.USER_DIR, './${name}.json')` | `.user\viewer.json` |
| `jsono-user.js:14` | 同上 | `.user\SEL.json` |
| `jsono-short.js` | `USER_DIR/viewer/…`、`USER_DIR/images/…` | 目录缓存 |

**DB 写法**（与 `jodb-user.js:19` 同构，只差扩展名）

```js
new Database(path.resolve(config.USER_DIR, './shandy.db'))
```

**为什么必须复用这个锚点（而不自己拼 `__dirname`）**

- `_test/atomic-check.js:332` 已用 `cfg.USER_DIR = path.join(WORK, 'jodbUser')` 把落点改到临时目录。
  若自行拼路径 ⇒ 这套「测试不碰真实数据」的保护**对 DB 失效**。

**两个 `_R` 不是一回事（澄清）**

| 文件 | 位置 | 是什么 |
|---|---|---|
| `viewerMap_R.json` | `.user\` 根下（扁平文件） | 反序的「标签 → 图片」map |
| `目标行情_2025-05_R.json` | `.user\viewer\` 子目录 | `getImages()` 的按目录缓存（`helper.js:48-52`） |

**打包后可写性**：DB 与 `viewer.json` 同目录 ⇒ 不引入新风险
（`VIEWER_HTTP_PLAN.md:199` 已核实 `libs/setting` → `USER_DIR` 这条链路运行时是通的）。

**路径算错的后果与自保**：路径一旦算错，会在**别处静默新建一个空库**（现象类似"数据丢了"）。
⇒ 导入脚本必须先断言 `.user/viewer.json` 存在，不存在就报错退出、**绝不建库**。
