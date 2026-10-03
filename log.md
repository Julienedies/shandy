已完成: viewerMap 的构建数据源由 viewer.json 改为读 shandy.db, 并停用 bindTradeInfo
受影响文件: server/helper/{viewerDb.js, viewerMap.js}, server/routes/action/{viewer.js, viewer2.js}, doc/viewer_db_switch.md(新)
- 起因: .user/viewer.json 自 2026-10-02 全量导入 DB 后已不再更新, viewerMap 若继续读它, viewer2 页面新打的标签进不了 map
- 改法(只换数据源, 不动 map 的存储与算法):
  * viewerDb.js: 新增 selMapSource(:119) + getMapSource()(:181-196) —— 只取 img/tags/system 三列, ORDER BY rowid
    (= 原 viewer.json 数组顺序; viewerMap 的分块算法依赖输入顺序, 不能变); 库里 tags/system 文本坏了只 warn + 原样返回, 不挂整次重建
  * viewerMap.js _refresh(): ju('viewer') -> viewerDb.getMapSource(); 删掉 2 行调试日志;
    存储仍写 .user/viewerMap.json / viewerMap_R.json(决定 3: 存储与数据源是两件事)
  * viewerMap.js bindTradeInfo(): 停用(console.warn + return 0), 旧实现整段保留在下方备查。
    要恢复不能只删那两行 return —— 那会又去写 viewer.json, 必须改成写库(viewerDb.set)
  * action/viewer.js:56-60 / action/viewer2.js:109-113: 响应文案改"已停用: SEL 不再新增交易记录"
    (首页按钮不看 msg, 仍是硬编码 'refresh ok' ⇒ renderer 不需要重建)
- 行为差异(已知并接受): 老 viewer 页面(markTag-ctrl.js:112 -> POST /stock/viewer -> action/viewer.js:27-40)打的标签只写
  viewer.json, 不再进 map —— 改动前进, 现在不进; 要测 map 得用 viewer2 页面(写 DB)
- 未动(以后可议): 新老接口并存(route.js:107-124, 注释写着"老接口验证通过后可整块删除本段"); helper/index.js 是死文件
  (它 import 的 VIEWER_MAP 这个命名导出并不存在, 全库无导入方); viewerDb.js:7 / :11 两处注释已过期
验证: pro:main 编译通过(webpack 5.99.9 / 2332ms; dist/electron/electron_main.js 62103B, 含 getMapSource);
  首页"更新viewerMap"按钮实测跑通(真的走了一遍 getMapSource -> sort -> 落盘, 未抛错)
  ⚠️ 未验收: 原计划"用旧 viewerMap.json 对账、输出逐字节不变"已作废 —— viewer.json 在导入后又被写过
  (size 25724680 -> 25724650; md5 1144A1128AD1A387D1E8F55C76F7BD4A -> DDE1A5210FC430679267573B850B7FFB;
  mtime 2026-10-03 01:05:14), 基准被污染 ⇒ md5 对账既证不了对也证不了错
  替代验收(待做): viewer2 打标签 -> 更新 viewerMap -> tags/system 页该标签的示例图片出现;
  反向判据: 老 viewer 页面打同一标签 -> map 不应变化(证明数据源确实换了)

已完成(仅文档): viewer 全量切 DB 的收尾清单 -> doc/viewer_db_switch.md(新)
- 内容: 已落地项 / 两个必须知道的偏差 / 切换顺序(先改前端调用点再删后端路由; 易漏点: pages/system 与 pages/system2
  的 index.html:125 也在打 /viewer/refresh) / 连带杂项 / 基准失效后的替代验收 / 风险与坑 / 待定三件事
- 两条值得记住的风险: ① .gitignore:31-33 有 *.db / *.db-wal / *.db-shm ⇒ shandy.db 本来就进不了 git, 数据不再有 git 兜底;
  ② package.json 的 //notes 坑2: electron-builder 的 build.files 只有 dist/**/*, 而 better-sqlite3 是原生模块且被
  webpack externals 放行 ⇒ 打包出的 exe 里不会有它(开发模式 npm run start 不受影响)

已议未决(择日再定): shandy.db 的备份
- 诉求: viewer.json 以前在 git 里有备份, 换成 DB 后没有 ⇒ 要一份项目外的副本(明确不进 git)
- 候选: ① 任务计划定时 copy(db + db-wal, -shm 不用拷; 至少留两份, 防止"撕裂的坏副本顶掉唯一好备份");
  ② 任务计划 + sqlite3.exe 的 .backup(或 VACUUM INTO): 一致快照, 与 node ABI 无关(不用 Electron), 比 copy 稳;
  ③ 应用内定时(要动仓库: 新文件 + main.js); ④ 只在 will-quit 拷一次(app.exit() 那条路不触发, 会漏)
- 三条已知结论(非本次实测, 是 SQLite 机制): WAL 帧自带校验和 ⇒ 复制时残缺的尾部会被忽略(最坏丢最后几个事务);
  唯一真风险是复制主库时正好撞上 checkpoint 写页面(主库无整文件校验和可救); 应用完全退出后 SQLite 会自己
  checkpoint 并删 -wal, 那时复制天然一致
- 触发方式: 挂任务计划, 配置一次即自动跑, 不需要每天手动

待议(与 DB 备份一起定): 图片备份到外部硬盘
- 坑1: DB 的 img 列存的是绝对路径 ⇒ 备份盘换盘符后恢复出来路径对不上; 必须三选一: 保持相对结构 / 外部盘用同盘符字母 / 写恢复步骤文档
- 坑2: robocopy /MIR 会把源端的误删与重命名忠实镜像过去 ⇒ 图片应走"只增不删"的追加式(/E /XO), 不要 /MIR
- 图片与 DB 的备份要求相反(图片 GB 级、基本只增; DB 33MB、每写必变) ⇒ 两套机制共用一个任务计划触发器
- 还缺的输入: 图片根目录清单(libs/config.js:27 的 STOCK_IMG_DIR=../simg/ 与 setting 的 viewer.MQ_DIR / viewer.history
  是什么关系)、各自体积与文件数、外部盘盘符与剩余空间



已完成: viewer / viewer2 页面内共用同一个 viewer.json 实例(以前 attach-ctrl 每次操作都新建并整份重读)
受影响文件: renderer/pages/viewer/{viewer-db.js(新), main.js, attach-ctrl.js}, renderer/pages/viewer2/{viewer-db.js(新), main.js, attach-ctrl.js}
- 起因: attach-ctrl.js 的 getViewerDb() 每次调用都 ju('viewer', [], {key:'img'}) -> new Jo -> 整份读盘 + JSON.parse
  (.user/viewer.json 常驻 30MB 级); 调用点只有两处(markQuotation 标行情 / moveToTrash 移回收站), 每次都白读一遍.
  而且它写回的是另一个实例, main.js 里渲染用的那份看不到它的改动(要等 scope.refresh())
- 改法(页面级共用实例):
  * 新增 renderer/pages/viewer/viewer-db.js: export default ju('viewer', [], { key: 'img' }) —— 模块级只建一次
  * main.js: 删掉 const viewerJodb = ju("viewer", ...) 与 import ju, 改为 import viewerJodb from "./viewer-db"
  * attach-ctrl.js: import ju 换成 import viewerJodb from './viewer-db', 调用点直接用这个 import 的实例
    (两处: markQuotation 的 get2/set、moveToTrash 的 remove)
  * viewer2 同样处理: viewer2/viewer-db.js(新) + viewer2/main.js:21/36 + viewer2/attach-ctrl.js:12
  * 同日简化: 原来的 getViewerDb() 壳子(每次 ju 新建)连同它一起删了, 调用点的 let viewerJodb = getViewerDb()
    也删掉 —— 局部 let 会遮蔽同名 import, 删掉后直接用模块实例更直观
- 收益: 一次"标行情 / 移回收站"省掉一次读 30MB + parse; 且两边操作同一份内存数据, 写后不用等 refresh 就能看到
- 行为差异(已知并接受): 共享实例后 get2(imgPath,'img') 查的是内存里那份(页面加载 / 上次 refresh 时的), 不再是
  "此刻磁盘最新"; 别的窗口刚改了 viewer.json 时, 旧代码能查到、新代码查不到 —— 但页面渲染用的本来就是同一份内存数据,
  内部自洽, scope.refresh() 照旧重读
- 未动(以后可议): 服务端仍是每请求新建 —— routes/action/viewer.js:12-14 的 getDB() 每个 /viewer 请求都
  jodbUser('viewer', [], {key:'img'}); viewer2.js:13 / system.js:25-28 / tags.js:13-16 / helper/viewerMap.js:41,74,119 /
  todo.js:11-12 同理. 这些要 memo 必须带 mtime 检查(renderer 也在写同一个文件), 即用户说的"改成服务器端单例"或"单例 + mtime 读缓存"
验证: pro:renderer 16225ms 编译通过 | pro:main 3365ms 编译通过 (均 exit 0; 含删掉 getViewerDb 后的复跑)


显示器更换后，截图尺寸需要修改.
受影响文件: libs/capture-ocr.js

已改: 关闭 JSON.stringify 的 tab 缩进, json 一律写紧凑格式
受影响文件: libs/jsono.js (建库与 _save 两处; x-dob.js 是废弃备用代码, 未动)
- 建库(jsono.js:217) 与 _save(jsono.js:252) 都改成 JSON.stringify(x) 不带第三参
- 好处: 体积小、序列化快 —— .user/viewer.json 常驻 30MB 级, 缩进省下来的都是实打实的
- 想恢复缩进: 加回 `, null, '\t'`
- 已确认没有代码依赖缩进: 全库无"读 json 后按 '\n' 切分 / 按行解析"的地方
- 效果在下一次保存时体现: 现有文件还是缩进格式, 被重新保存后才变紧凑


已完成: 摘除 jsono 的原子写(改为直接覆盖写); atomicWrite 接口与配套代码原样保留, 但不再被调用
受影响文件: libs/jsono.js, _test/atomic-check.js, _test/jodb-migrate-smoke.js
- 用户决定: 暂时不要原子写. 保留 atomicWrite 这个接口(连同 backupOld / readBak / cleanStaleTmp / tmpPathOf /
  isAlive, 以及 `export { Jo, atomicWrite }`)一行不删, 只是 Jo 不再走它; 想恢复就是把两处调用换回去
- jsono.js 新增 writeJson(file, str): fse.ensureDirSync + fs.writeFileSync, 直接覆盖目标文件(当前实际写盘方式)
- Jo._save(): atomicWrite(...) -> writeJson(...); 注释里写明"要恢复原子写就换回这一行"
- 构造函数: 去掉 .bak 自愈与 .corrupt 现场副本; 文件不存在就直接用 initData 建库;
  内容损坏时抛 JSON.parse 自己的错误(throw e; 原来 throw new Error(e) 会把 message 拼成 "Error: ...",
  现在保留了原始 message 与 position 信息, 上层日志更好定位)
- 保留 cleanStaleTmp(jsonPath) 的调用: 它只是打扫历史遗留的 .tmp / .bak.tmp 残渣, 不是原子写本身
- atomicWrite 函数体一字未改, 仍是 tmp+write+fsync -> backupOld(优先硬链接) -> rename
代价(已知并接受): 断电/崩溃时可能丢掉最近一次保存(直接覆盖写会先截断目标文件); 也没有 .bak 兜底与启动自愈
验证(全部真实运行):
- _test/atomic-check.js 改写成两段, 64 项全过 / 0 失败(exit 0)
  A 段(接口保留: 直接调用 atomicWrite 验证它没被改坏): 内容写入正确 / .bak = 上一版 / 无 .tmp 残留 /
    硬链接零拷贝(inode 相等) / 无链接泄漏 / .bak 链式始终等于上一版 / EXDEV 时退化复制且有 warn /
    备份整体失败不阻断写入 / 磁盘满(ENOSPC)时原文件字节完全未变
  B 段(Jo 现在实际怎么写的): 建库与 set/merge 内容正确; 负断言 无 .bak / 无 .tmp / 无 .corrupt;
    损坏文件直接抛错且不自动修复、文件丢失按 initData 重建(不再从 .bak 恢复)、
    写盘确实走 fs.writeFileSync 且目标 inode 不变(就地改写, 这正是丢掉原子性的那一点)
  B6 写盘次数统计改为按 fs.writeFileSync(目标文件) + rename(目标文件) 计数, 结论不变:
    set(key,val) / set(对象) / merge(新键/旧键) 各写盘 1 次, 两次 set 写 2 次
  B5 实测(11.2MB, 同机同轮): 直接写 15ms | 原子写(首次) 120ms | 原子写(含备份) 134ms | 原子写(关 fsync) 13ms
    => 现在每次保存省掉的正是那 ~105ms 的 fsync
- _test/jodb-migrate-smoke.js 30 项全过: T6 由"首次写入后 .bak = 建库时的空数组"改为"不再产生 .bak / .tmp"
  (先 fs.rmSync 清掉临时库保证走冷启动分支), 其余断言不变
- pro:renderer + pro:main 编译通过


已完成: 原子写的备份改为硬链接(零拷贝) + 收口 merge 建键时的重复写盘
受影响文件: libs/jsono.js
- jsono.js backupOld(): .bak 原来用 copyFileSync 整份复制旧文件(每次保存额外写一份 size 字节),
  现在优先 fs.linkSync(硬链接) + 改名 => .bak 与旧文件共享同一份数据块, 零拷贝;
  且目标文件全程留在原地, 不存在"文件短暂消失"的窗口;
  跨卷/exFAT 等不支持硬链接的卷(EXDEV 等)自动退化为原来的复制逻辑, 并 console.warn 告警(不静默降级);
  备份整体失败(连复制也失败)时只告警, 不阻断新内容写入
- jsono.js cleanStaleTmp(): 原来只清 .<name>.<pid>.tmp, 现在同时清 <name>.bak.tmp 残留
  (没有pid可查, 用 mtime 阈值 5 分钟判断, 不误删其它进程正在 rename 的那个)
- jsono.js 新增模块级 setIn(json, key, val): set 与 merge 共用同一份 'a.b.c' 路径写入实现
  (set 里原来的 IIFE 换成 setIn(this.json, key, val), 避免两处逻辑漂移, 顺带支持数字键)
- merge: key 不存在时原来内部先 this.set(key, oldVal)(立刻写盘)再末尾 save() => 首次 merge 新键写两次;
  现在只改内存, 末尾 save() 统一写一次; 点号路径语义与 set 一致('a.b' 建出嵌套, 不留字面键)
- 修掉小瑕疵: 新建文件时 JSON.stringify(initData) 补上 null,'\t', 与另外两处一致
实测(_test/_io-bench.js: 合成同体积数据写入 _test/_io_tmp, 预热后取 3 次最好值, 脚本已删):
  .user/viewer.json 30.8MB  旧(复制备份) 290ms -> 新(硬链接) 274ms   省  6%
  viewerMap.json    23.3MB              244ms ->          217ms   省 11%
  .user/images.json 20.7MB              229ms ->          213ms   省  7%
  fsync 成本(29MB): 含 fsync 268ms / 去掉 fsync 148ms => fsync 约 120ms
  零拷贝已证实: .bak 的 inode 就是上一版的 inode(4KB 与 8MB 两种规模均成立), nlink 各为 1, 无链接泄漏, 无 .bak.tmp 残留
  结论: 改动前的备份复制基本落在页缓存里, 所以同步耗时只降 6~11%; 真实收益是每次保存少写一份 size 字节的实际磁盘 I/O
  (更重要的是下面"遗留"里发现的大头: 单次写入耗时主要被 fsync 吃掉, 见 atomic-check T8: 11MB 含/关 fsync = 142ms/11ms)
验证: _test/atomic-check.js 由 35 项扩到 55 项全过
  T9a 增 3 条: merge 新键写盘 1 次、merge('deep.sub',{}) 建出嵌套、merge 对已存在的键仍是合并语义
  T10 新增 17 条: 零拷贝(inode 相等)、.bak 链式正确性(连写5次)、EXDEV 时退化复制且有告警、
    备份失败不抛错不阻断写入、陈旧 .bak.tmp 被清且新鲜的不误删、文件丢失仍能从 .bak 自愈
  _test/jodb-migrate-smoke.js 29 项全过; pro:renderer + pro:main 编译通过

未做(本轮明确放弃): libs/window.js:93-100 的 resize/move 节流 —— 用户要求该文件完全保持原样,
  已把半成品改动全部还原(window.js 与 HEAD 零差异)


Jo(jsono) 的 set/merge 内部已自动落盘, 调用方不要再 save; jodb 构建出来的对象(recordManager/objm, 内部虽持有 jo, 但对外不是 Jo 实例)
  的落盘由 jodb.js:57-61 的 dob.on('change') 负责, 它们的 save 必须保留.

已完成: 收口 set 语义 —— jsono.js:213-220 set(对象|数组) 原来走 `if (typeof key === 'object')` 分支直接 `return this`(不落盘,
  与 set(key,val)/merge 不一致, 调用方漏 save 就静默丢数据), 现在与另外两个入口对齐, 都会 this.save().
  6 处调用点同步删掉多余的 .save()(接收者逐个溯源过, 全部是 Jo):
- libs/csd.js:112-113, 160-161     tempJo = tempDb('day-...'/'tick-...'), tempDb = jsono-short('temp')(csd.js:12,14) -> jo()
- renderer/pages/viewer/helper.js:71 和 viewer2/helper.js:71   dirJo = viewerDbFactory(key), viewerDbFactory = jsono-short('viewer')(:22)
- renderer/pages/reader/main.js:52    jo = readerDb(name), readerDb = jsonDb('reader')(:28)
- server/routes/action/reader.js:46   jo = readerDb(name)(:11)
  另删掉 3 处本来就多余(内部已落盘)的 save:
- renderer/pages/setting/main.js:33   setting.refresh().merge('warn',{...}).save()    merge 末尾自带 save(jsono.js:210)
- renderer/pages/setting/main.js:38   setting.refresh().set('icViewerInterval',v).save()    set(key,val) 自带 save
- server/routes/action/stock.js:21    dob.merge(data).save()     dob = sjo(code) 是 jsono-stock.js 里的 jo()
  (setting 来自 libs/setting.js:13 jo(settingJsonPath), 同样是 Jo)

边界(已被测试钉住, 与上面相反, 不要跟着改):
- jodb 构建出来的是 recordManager / objm, 不是 Jo 实例(连 constructor.name 都是 EventEmitter), 只暴露 add/get2/get/set/save;
  那个 jo 只在 jodb.js:39 与 jodb.js:57-61 内部使用, 对外不可见
- set 语义也不同: Jo.set(对象) 是"整体替换 json"; recordManager.set(record) 是"按主键改一条"(recordManager.js:196-204,
  找不到 id 就转 add), objm.set(object) 是 Object.assign + emit change
- 所以下面这些 save 必须保留:
- todo/main.js:212, viewer2/helper2.js:55, server/helper/viewerMap.js:161  (jodb层, save 触发落盘)
- viewer/main.js:353, viewer2/main.js:285  (直接改 get() 返回的引用, 没走 set, 必须显式 save)
- renderer/pages/reader/main.js:48 与 server/routes/action/reader.js:34 的 readerJoDb.set({name}) 也是 jodb 层(userJodb), 保留

注: 本节旧版把上面 6 处"必须保留的 save"错列成了待清理 —— 若照删, 正文/缓存/目录索引将永不落盘; 已按 jsono.js 与
  jsono-short / setting / jsono-stock 的真实返回类型逐条核对更正.
验证: _test/atomic-check.js 新增 T9a(set/merge 落盘语义, 用 rename(.tmp->目标文件) 精确统计写盘次数)与 T9b(jodb 边界,
  含"jsono() 出来的才是 Jo"正对照 + "jodb 构建出来的不是 Jo"反对照, 并把 DATA_DIR 指到临时目录), 连 T1-T8 共 35 项全过

遗留(未改, 影响极小): jsono.js:198 merge 里 key 不存在时先 this.set(key,oldVal) 触发一次写, 末尾又 save() 一次
  => 首次 merge 一个不存在的键会写两次(T9a 已把这一现状作为断言记录下来)
  => 本轮已修(见最上方一节): 改为 setIn() 只改内存, 写盘 1 次; T9a 那条断言已同步更新

另: libs/window.js:93-100 的 resize/move 未节流, 每次事件都写一次 setting.json.
  => 本轮做了节流方案(只记内存 + 停止拖拽 500ms 写一次 + 关窗兜底落盘), 但用户拒绝改动该文件, 已完全还原

已完成: libs/jsono.js 改为原子写(临时文件+fsync+改名) + .bak 备份 + 启动自愈, 验收脚本 _test/atomic-check.js (当时 17 项; 加了 T9 后是 35 项)
受影响文件: libs/jsono.js, .gitignore

待废弃: libs/x-dob.js —— 头部注释写"已经没有使用了"并不成立, 实际仍被 12 个 server action import;
它自己直接 fs.writeFileSync 覆盖写(无原子写/无备份/无自愈), 应由 libs/jodb-data.js 替代(同样按 name 拼 DATA_DIR/<name>.json)
迁移清单 (initData 只在这个文件不存在时才决定类型, 见下):
- diary.js   data/diary.json   []                     2.3MB
- logic.js   data/logic.json   []                     4.9MB
- memo.js    data/memo.json    {}   <== 唯一对象型; jodb.js:42 改为按 jo.json 判定后, 已存在的文件传错也不会崩
- news.js    data/news.json    []
- note.js    data/note.json    []
- note2.js   data/note2.json   []
- plan.js    data/plan.json    []
- replay.js  data/replay.json  []   conf {key:'date'}
- rp.js      data/rp.json      []
- txt.js     data/txt.json     []
- mistake.js data/mistake.json <== 该文件不存在, 疑似死代码(initDb 会 ENOENT)
- reader.js  未使用 dobFactory(死 import), 删掉那一行即可
- 无引用的数据文件: data/news-1.json, data/replay_1.json, data/todo.json  (todo.js 走 userJodb -> .user/todo.json)
- system.json / tags.json 其实已被 system.js:29 和 tags.js:16 通过 jodb-data 使用, 这两个就是迁移完成的先例, 可照抄

迁移落点就是 libs/jodb-data.js (同样按 name 拼 DATA_DIR), 但签名不同:
  x-dob(name, conf)   vs   jodbData(name, initData, conf)
  两个参数各有实义, 迁移的动作是"把 conf 从第2位搬到第3位, 第2位补上建库数据", 不是补一个占位符:
  - initData {Object|Array}: 建库数据(决定类型 + 初始内容). 只在"文件不存在且无 .bak"时才被写盘(jsono.js:133-134);
    文件已存在时它完全不生效, 类型改由 jo.json 决定(jodb.js:42, 和 x-dob 一致)
  - conf {Object}: recordManager 的运行时配置, recordManager.js:26 直接 Object.assign(this, conf);
    已知键: key(默认'id') joinType(默认'unshift') beforeGet beforeSave broadcast eventPrefix(recordManager.js:39-41);
    还能挂自定义方法, 如 tags.js:20 的 convert. 它只在 recordManager 分支被消费(objm() 无参)
  例: replay.js 现 dob('replay', {key:'date'}), 迁移后必须是 jodbData('replay', [], {key:'date'});
      若照抄成 jodbData('replay', {key:'date'}), conf 落到 initData 位 -> key 退回默认 'id',
      且万一 replay.json 不存在, 会把 {key:'date'} 当初始数据写进文件
  参数用法的真实样本(两个参数都是按场景在用):
  - conf 在用: viewer {key:'img'}(viewer.js:13), replay {key:'date'}, todo/warn/reader {joinType:'push'}(todo.js:11-12),
               system/tags {beforeGet}(system.js:29, tags.js:16), tags 另挂 convert
  - conf 不用: csd/main.js:36 userDob('hot', [], {}) 传空对象
  - initData 省略: viewer/main.js:44-45 jd("tags")/jd("system"), 靠 jodb-data.js:17 的默认 [] 兜住
  - 历史错位样本(非本次迁移引入): _fix/main.js:107 jd('replay', {key:'date'}) -> conf 丢在 initData 位, key 退回 'id';
    现在没暴露是因为该函数后续只调 get2()/get()/add()/save(), 没走 key 查询(set 和 get2 都会用到 this.key)
  - 曾不一致, 已统一: warn.json 全部按 push 使用(4处: set-voice-warn-ctrl.js:21, setting/main.js:46, todo.js:12, warn/main.js:26[只读, 显式化])
  已修(待提交): _fix/main.js:107 补上 initData -> jd('replay', [], {key:'date'})
  副作用1: mistake.js 迁移后不会再 ENOENT, 会自动创建 data/mistake.json
  副作用2: objm 分支不接收 conf(objm() 无参), 所以 replay.js 的 {key:'date'} 只在 replay.json 保持数组形态时生效;
           若哪天 replay.json 变成对象, conf 会被静默丢弃 -> get2(date,'date') 返回 undefined

libs/jodb.js 没有被任何业务代码直接 import, 只被 jodb-data.js / jodb-user.js / x-user-jodb.js 这三个包装引用
libs/x-user-jodb.js 与 x-dob.js 一样零引用, 疑似同样是废弃文件
迁移后这些数据自动获得原子写 + .bak + 启动自愈;
迁移后 src 下再无直接写 json 的地方(仅 jsono.js:149 自己写 .corrupt 副本), jsono.js:261 "供 x-dob.js 复用"的注释需相应修改
小瑕疵: jsono.js:134 新建文件时用 JSON.stringify(initData) 没带 '\t' 缩进, 与另外两处 null,'\t' 不一致 -> 新建出来的 json 是紧凑格式
受影响文件: libs/x-dob.js, libs/x-user-jodb.js, server/routes/action/{diary,logic,memo,news,note,note2,plan,replay,rp,txt,mistake,reader}.js

已完成: 12 个 server action 全部由 x-dob 迁到 jodb-data, x-dob 现在零引用(src 下只剩 log.md 与历史注释提到它)
受影响文件: server/routes/action/{diary,logic,memo,news,note,note2,plan,replay,rp,txt,mistake,reader}.js, libs/jsono.js(仅注释)
  写法统一: import jodbData from '../../../libs/jodb-data' (照 system.js:7 / tags.js:6, 不带 .js 后缀)
  落点: diary/logic/note/note2/news/rp/txt => jodbData(name, [])
        memo => jodbData('memo', {})   plan => jodbData('plan', [])
        mistake => jodbData('mistake', [])   replay => jodbData('replay', [], {key:'date'})
        reader => 只删掉那行死 import(没有任何调用)
  jsono.js:261 注释改为"供其它需要原子写的地方复用"
验证: pro:renderer + pro:main 均 compiled successfully(无 ERROR/WARNING)
      验收脚本 _test/jodb-migrate-smoke.js 25 项全过(只读; 唯一的写入用临时库 __smoke, 测完已删):
      diary 1666 / logic 4733 / note 152 / note2 185 / news 2626 / rp 375 / txt 0 条与文件一致, memo 返回对象
      replay.get(date=2026-09-30) 返回单条记录而不是数组 => conf 确实落在第 3 位;
      负对照 jodbData('replay', {key:'date'}) 的 get2 返回数组 => key 退回 'id', 第 2 位不能省
      文件缺失时按 initData 建库; 首次写入后 .bak = 建库时的空数组; 只读请求前后 data 目录零变化, 无 .tmp 残留
新发现的既有缺陷(已修):
- plan.js:8 const tags = _tags.tags 是 undefined, 而 tags.js 默认导出只有 {getDb,get,post,del}(HEAD 就已如此),
  所以 GET /plan 必然 500: Cannot read properties of undefined (reading 'convert')
  改法: 照 system.js:22-37 的既有正确写法 -> let getTagsDb = (notBeforeGet) => _tags.getDb(notBeforeGet); tags: getTagsDb().convert()
  (getDb() 返回的 recordManager 上挂着 tags.js:20 的 convert, 来自 jodb.js:42 的 Object.assign(this, conf))
- plan.js 的 post/del 直接用模块级 plans, 而 plans 只在 data() 里赋值 => 冷启动先 POST/DELETE /plan 会 TypeError:
  plans.set/find of undefined; 改为一并走 getPlansDb() 惰性初始化(同 replay.js:12-15 的 initDb 套路)
  (jhandy 用空 body 的 POST 代替 GET 取数据, 那条路径 obj['股票名称'] 为假值短路, 所以一直没暴露)
- replay.js:6,8 的 import _tags + const tags = _tags.tags 是死代码(只在 replay.js:35 注释里出现) => 已删
- system.js:15 //const tags = _tags.tags; 是同一错误模式的残留注释(且 _tags 根本没 import) => 已删
验证: 验收脚本 T2/T2b 由 NOTE 升级为正式断言 -> GET /plan 返回 {plans:7条, tags:73组 = tags.json 中 type="type" 的条数},
      冷启动 POST /plan(空 body) 正常返回; 29 项全过
受影响文件: server/routes/action/{plan,replay,system}.js
已完成: 删除 libs/x-user-jodb.js(与 jodb-user.js 逐字相同且零引用), 删除后 pro:renderer/pro:main 复验编译通过
  (用户已确认: x-user-jodb.js 保持删除)
libs/x-dob.js 按要求保留(不删): 已 git restore 回 HEAD 版本(零引用, 迁移完成后再议);
  webpack 入口不含它, 所以不会被打包 -> main.config.js:22 是显式 src/main/main.js,
  renderer.config.js:43 的 glob 只扫 renderer/pages/**, web*.config.js 入口是 src/server/server.js
  (另: jsono.js:261 的注释已改为"供其它需要原子写的地方复用", 不再点名 x-dob.js —— 它实际用 fs.writeFileSync, 本来也不走 atomicWrite)

已完成(仅文档): 落盘 viewer.json 读写链路 HTTP 化的定稿方案 v3 (供后续执行; 本次未改任何代码)
受影响文件: VIEWER_HTTP_PLAN.md(新), log.md(本条目)
- 文档内容: 背景与证据(逐条标 文件:行) / 12 条约束 / 接口契约 v5 / 服务端与 viewer2 改动点 / Act 前待核实事项 /
  分阶段实施与验收 / 风险与陷阱 / 暂不做 / 被否决方案 / 本轮讨论纪要(含用户原话, 以及一处被更正过的决定)
- 核心结论: 服务端 routes/action/viewer.js 改模块级单例并重设计接口(1 读单条 / 2 按 dir 走 _R+_V 缓存 /
  3 列月目录 / 4+11 setting 读写(history 暂只读) / 6 单条 upsert 返回该条 / 7 按 img 删 / 8 move-to-trash /
  9 mark-quotation / 10 clean / 12 静态路由 GET /img/:name/:date/:file); viewer2 先改走 HTTP 且客户端不再碰
  fs/node(真浏览器可跑); viewer 目录保留到阶段 4; 之后再把服务端存储换 better-sqlite3
- 关键事实(证据): libs/jodb.js:21-37 单例被注释 -> 服务端每请求整份重读 24MB, 删一条也返回整份;
  打标签 markTag-ctrl.js 已经是 HTTP(GET ?img= / POST); 目录级缓存 _R/_V 在 .user/viewer/;
  setting.viewer.history 存月目录(例 E:\dev\simg\目标行情\2025-05); server/routes/action/viewer2.js 与
  viewer.js 同款且未注册路由(死代码, 作废但不删); server/helper/viewerMap.js:75,119 对 viewer.json 全量读写
- 未核实(Act 后第一件事): libs/setting.js 的路径解析(是否 __dirname -> 服务端会读写到另一个 setting.json) /
  libs/config.js 的写法 / <img src> 在哪个模板; 另: libs/jsono-short.js 的缓存路径规则, helper.getImgKey 完整实现
- 风险(已知): 阶段 2~3 期间 viewer 页面仍本地直写文件, 服务端单例下一次整份 save 会覆盖 -> 需 mtime 校验或 reload 接口
- 本条目不构成授权: 后续动手前仍需按 .clinerules 提交待改文件清单 + diff 并获二次确认

已完成(仅只读核实): VIEWER_HTTP_PLAN.md §6 的 3 项待核实全部核实完毕(未改任何代码; 结论已写回文档)
受影响文件: VIEWER_HTTP_PLAN.md(§6 重写 + §3.1/§3.3/§3.4/§5 修正), log.md(本条目)
- 1) libs/setting.js:11 是 path.resolve(config.USER_DIR,'./setting.json') -> 不直接用 __dirname; USER_DIR 来自
  config.js:18,23 的 ROOT_DIR=path.resolve(__dirname,'../../') => 风险点是 config.js 的 __dirname 在服务端产物里的取值;
  config.js:48-55 只分 renderer(取 app.SHARED_CONFIG) / browser(主进程自算) 两支, server 侧/独立 node 两分支都不进、
  仍是自身 __dirname 计算; 旁证(推断): server/index.js:30,31,42 的 './'、'../web'、'../../node_modules' 同样假设
  产物深度=2 层; 自证: config.js:49 主进程自带 console.log("config in main", ROOT_DIR), 服务端再打印 USER_DIR 即可;
  结论: setting.js 无需改, 且 server/routes/action/file.js:9,11 已 import libs/setting 并读到 warn.randomBgImgDir -> 在用且通
- 2) libs/config.js:27 已有 STOCK_IMG_DIR = path.resolve(ROOT_DIR,"../simg/") 且已导出(:42); 仓库在
  E:\dev\shandy-win-webpack5 => = E:\dev\simg(月目录根) => 不需要新增 IMG_ROOT, 复用该常量;
  另 config.js:14,16 SERVER_PORT=3300 / LOAD_PROTOCOL=http://localhost:3300 -> 页面本来就是 HTTP 加载
- 3) 全项目没有 <img src>: 图片地址写在普通属性上 -> viewer2/index.html:111 与 viewer/index.html:127 的
  <span class="imgTag" url="file://{{v.f}}">, 由 brick ic-viewer(viewer2/index.html:101-107, ic-viewer-url="url")
  运行时接管 => 改造点就是这两行的 url 属性; viewer(_2)/index.html:45 的 <img id="view_crop"> 在注释内(:41-47),
  helper.crop() 被整段注释(helper.js:312-319) -> 已废弃
- 3-补) 图片 HTTP 路由其实已存在: route.js:42 app.get('/file/', file.get) + action/file.js:21-24
  res.sendFile(decodeURIComponent(req.query.path)); 客户端 js/utils.js:8 FILE_PATH='/file/?path' + parseImgPath
  (已用于 reminder/todo/system2/tags 的 ic-href/ic-src) => 新 /img/ 仍要做, 但目的是收窄权限(/file/ 可读任意路径,
  浏览器化后 = 任何能访问 3300 的页面可读本机任意文件); 迁移期可两步走
- 附带(搜索副产品, 未逐行精读): helper.getImgKey = f.split(/[\\/]+/).pop().replace(/\s+|\./g,'_').replace(/_png$/,'')
  (viewer2/helper.js:129-131) => 取文件名/空格与点换 _/去尾 _png; 注意大写 .PNG 不会被剥掉 -> 键成 xxx_PNG;
  仍待核实: libs/jsono-short.js 的缓存路径规则, recordManager.set/remove 的匹配语义
- 本条目不构成授权: 后续动手前仍需按 .clinerules 提交待改文件清单 + diff 并获二次确认


已完成: better-sqlite3@12.11.1 选型与落地(零编译装进项目; 隔离验证 + 项目内验证全部通过)
受影响文件: package.json(dependencies 新增 better-sqlite3@12.11.1 + 新增 "//notes" 两条坑), package-lock.json(npm 自动同步), node_modules/, _test/package.json.bak-20261002(新), _test/package-lock.json.bak-20261002(新), log.md(本条目)
- 背景: 服务端跑在 Electron 主进程 —— src/main/main.js:32 是 server.start(port), npm run start = electron ./dist/electron/electron_main.js
  => 运行时 = Electron 34.5.3, NODE_MODULE_VERSION=132, 内嵌 node 20.19.0 (实测, 非推断)
- 选型(实测出局过程): node:sqlite 出局(要求 node>=22.5; 本机 node 20.19.2 直接报 No such built-in module);
  better-sqlite3 13.x 出局(engines: node>=22); 定为 better-sqlite3@12.11.1(engines: 20.x || 22.x || ...)
- 最大的坑(已写进 package.json 的 "//notes"): 该包 postinstall = "prebuild-install || node-gyp rebuild --release",
  它按【当前 node 的 ABI】找预编译包 => node 20.19.2 = ABI 115, 而阿里镜像 v12.11.1 目录(实测 140 个文件)里
  【没有 node-v115】(只有 node-v127/137/141/147 与 electron-v121/123/125/128/130/132/133/135/136/139/140/143/145/146)
  => 官方装法会 404 后 fallback 到 node-gyp 本地编译(本机只有 VS2017 工具集 + Python 3.13, 大概率失败)
- 国内可用源(实测): GitHub release 资产 / ghfast.top / gh-proxy.com 都拿不到(404 或不可用);
  但 https://registry.npmmirror.com/-/binary/better-sqlite3/v12.11.1/ 返回 200 且【含 electron-v132-win32-x64.tar.gz】
  => 全程零编译、零 GitHub 即可完成
- 实际做法(2 步): (1) npm i better-sqlite3@12.11.1 --save-exact --ignore-scripts --registry=https://registry.npmmirror.com
  (7s 完成: added 20 packages, removed 3 packages —— 后者是嵌套重复包, 已用 npm ls 确认无缺口)
  (2) 从阿里镜像下载 better-sqlite3-v12.11.1-electron-v132-win32-x64.tar.gz 解压, 把 build/Release/better_sqlite3.node
  (1918976 字节) 放进 node_modules/better-sqlite3/build/Release/ —— 这正是 prebuild-install 平时干的事
- 验证(全部真实运行):
  * 隔离目录 %TEMP%/shandy-sqlite-probe(先不碰项目 node_modules): SQLITE_OK version=3.53.2 row=hello
  * 项目 node_modules 内: PROJ_SQLITE_OK version=3.53.2 row=proj | ABI electron=34.5.3 modules=132
  * require.resolve: express / electron / @julienedies/brick / better-sqlite3 / body-parser / @electron/remote / moment 全 OK
  * npm ls --depth=0: 全绿, 无 missing/invalid/UNMET/extraneous
  * node -e 读 package.json: JSON_OK | deps_count=43 | "//notes" 2 条
- 附带确认(本轮探得的环境实况, 供以后排查): npm registry 仍是官方源 registry.npmjs.org(未配淘宝源);
  node-gyp Cache 有 14.17.0 / 20.19.2; electron Cache 已有 electron-v34.5.3-win32-x64.zip;
  vswhere 只报 "Visual Studio 15 生成工具 2017"; Python 在 C:\Python313
- 打包隐患(已记入 "//notes" 的坑2, 本次未处理): build.files 只有 ["dist/**/*"], 不含 node_modules
  => 打 exe 时不会带上 better-sqlite3 与它的 .node, 将来需 extraResources 或 asarUnpack
- webpack 无需改配置: web.config.js:599 与 main.config.js:30 的 externals 都是 Object.keys(dependencies)
  => 只要写进 dependencies 就自动 external, .node 不会被打进产物(实测 Object.keys(dependencies) 含 better-sqlite3 = true)
- 本轮未动: src/ 下任何源码, .build/webpack/* 任何配置, .user/ 下任何数据; .user/viewer.db 尚未创建
- 备用可复用: %TEMP%/shandy-sqlite-probe/ 里留着已装好的包与下载好的 tar, 重装时可直接复制 .node, 无需再联网
- 本条目不构成授权: 后续(SQL 表结构 / 迁移脚本 / 读写层改造)动手前仍需按 .clinerules 提交待改文件清单 + diff 并获二次确认


已完成: viewer 读路径 DB(shandy.db) 与 JSON(viewer.json) 等价性对账 + 性能实测(S2); 修掉 getByDir 恒空集的真 bug
受影响文件: src/server/helper/viewerDb.js(getByDir 分隔符转义修复; 该文件本身是新增未跟踪), log.md(本条目)
- 目标: 确认 viewerDb(DB 优先) 与旧 JSON 路径在真实 app(打包后 dist)里逐字段/逐条等价, 并量出性能差异
- 被测形态(3 个): ?img=<绝对路径> 单条 | ?dir=<目录> 该目录(含子目录)全部 | 无参 = 整份(107861 条)
- 结论(正确性, 全部通过):
  * ?img=: 203 字节, 8 字段(img/id/timestamp/d/code/tags/system/tradeInfo)逐字段相等; 原始报文唯一差异是键序
    (DB 侧 img,id,timestamp,system / JSON 侧 img,system,id,timestamp) => 不等价项 = 0
  * ?dir=E:\dev\simg\目标行情\2026-09: 两侧 792738 字节 / 3607 条, 逐条含顺序一致 = true, 字节完全相同
  * 无参: 两侧各 107861 条; timestamp 数值序列完全一致; 字节 25724592(DB) vs 25724680(JSON), 差 88 字节
  * 负例 ?dir=<目录>_ (末尾加 _): 两侧都返回 [] (转义生效, 没被当成通配)
  * 只读安全: 三轮 app 运行前后 .user/viewer.json md5 = 1144A1128AD1A387D1E8F55C76F7BD4A 未变;
    .user/shandy.db 主文件未变, WAL 无新增写入 => DB 分支确实只读
  * 开关: SHANDY_VIEWER_DB=0 在打包后的 app 里生效(B 侧 stderr 打 "viewerDb: SHANDY_VIEWER_DB=0, 强制走 JSON";
    A 侧 stderr 为空 = viewerDb 零告警)
- 唯一残留差异(已知, 用户决定接受现状): viewer.json 里有 44 条记录的 timestamp 存成字符串, DB 侧返回数字
  * 例: 索引 33394/33396/33400/33403/33405... A="timestamp":1748669110381  B="timestamp":"1748669110381"
  * 数值序列一致, 仅类型不同; 影响面 = 只对做严格类型判断 / 字符串运算的消费方
  * 无参那 88 字节差 = 44 条 × 2 个引号
- 修掉的真 bug(本轮): viewerDb.js getByDir 原先写 likeEsc(d) + '\\%' —— 在 ESCAPE '\' 下 '\%' 表示"字面百分号",
  语义变成"目录名后面必须跟一个百分号字符" => ?dir= 恒返回 []. 改为把分隔符并进 likeEsc 内部:
  c.selDir.all(likeEsc(d + '/') + '%', likeEsc(d + '\\') + '%')
  复测: ?dir= 由 [] -> 792738 字节 / 3607 条, 与 JSON 路径逐条含序一致
- ?dir= 的性能悬念结案(EXPLAIN QUERY PLAN, 真实库上跑):
  * 现实现 LIKE×2 + ESCAPE 的计划 = SEARCH viewer USING COVERING INDEX sqlite_autoindex_viewer_1 (img>? AND img<?)
    => SQLite 已把 LIKE 前缀自动优化成 img 主键索引范围扫描; 3607 行 SQL 侧平均 3.6ms
  * 范围查询 img >= lo AND img < hi = 2.6ms, 结果集与 LIKE 完全一致(含顺序)
  * 决定: 不改 getByDir 的 SQL(差 1ms 属噪音); 之前"LIKE 可能没走索引"的怀疑被推翻
  * 附带: 当前库里没有路径含 _ / % 的记录(转义逻辑未被触发); 但必须保留, 否则一旦出现会误匹配
- 性能实测(原生 curl.exe 量, 同机同轮):
  * ?img= : DB 2.5/2.7/3.8 ms vs JSON 240/438/260 ms => 约 90~100 倍
  * ?dir= : DB 22/29/36 ms    vs JSON 210/233/263 ms => 约 8~10 倍
  * 无参  : DB 597/704 ms     vs JSON 506/549 ms     => 平手(JSON 侧略快)
  * 无参为什么不提速: JSON 侧直接吐进程内已解析好的缓存数组(启动时读入), 只需序列化 25MB;
    DB 侧多付一次全表 SELECT(SQL 侧 232ms) + 107861 次 rowToRecord, 正好抵掉
- 重要的测量坑(更正 2026-10-02 早期两次误报): PowerShell 5.1 的 Invoke-WebRequest 处理大响应极慢
  (25MB 多花约 14.5s) => 早期报的"无参 15.2s/16.0s""dir 569ms/928ms"基本都是客户端开销, 不是服务端耗时;
  量 HTTP 延迟一律用 curl.exe -w '%{time_total}|%{size_download}|%{http_code}'
- 另一个坑(非代码 bug): 本仓库 better-sqlite3 是按 Electron ABI(132) 编译的, 用 node 20 加载报 ERR_DLOPEN_FAILED
  => 碰 DB 的脚本要用 node_modules\electron\dist\electron.exe <script.js> 跑(_test/s4-plan.js 已按此写)
- 证据与脚本(_test/, 已被 .gitignore 忽略): s5-latency.ps1/.log(性能铁证) | s4-plan.js/.log(查询计划) |
  s2-run.ps1 + s2-part2.ps1 + 各自 .log(三轮对账) | s2-imgcheck.txt(字段级) | s6-ts.txt(44 处时间戳定性) |
  s2-verify.txt; 对账用的两份 25MB 响应大件 s2-{A,B}-all.json 已在本条目落地时删除(省 49MB)
- 未动: src/ 下任何源码(除上述 getByDir 修复), 迁移脚本, .user/ 下任何数据(viewer.json 一行未写)
- 本条目不构成授权: 后续(无参响应生成方式优化 / 时间戳类型统一 / 打包 extraResources 等)动手前
  仍需按 .clinerules 提交待改文件清单 + diff 并获二次确认

