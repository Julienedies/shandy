已完成: 市场统计数字移入色块内并右对齐(用户要求"把数字放到颜色元素里，右对齐"；宽高由用户自行调整，我未动)
受影响文件: src/renderer/pages/stock/replay2/{replay-tpl.html, style.scss}, doc/replay2_market_stats_plan.md(变更记录 第六轮)
- 模板: <b class="num"> 移进 <i class="fill"> 内(replay-tpl.html:19-24)；.fill 增加 is-miss 类
- 样式: .fill → display:flex / align-items:center / padding:0 2px / box-sizing:border-box / color:#fff / &.is-miss 透明底；
  .num 增加 margin-left:auto(右对齐)；.seg 仍是普通 flex 项，排在数字左侧
- 副作用(可接受): .fill 未设 min-width ⇒ flex 默认 min-width:auto，短条会自动撑到数字宽度(数字不会溢出条外，但极小的值条会略变长)
- 未做: 未构建 / 未实测(规则 §10 交给用户)
- 下一轮(未获授权): 等用户反馈数字在条内的位置/白字可读性/短条撑开是否可接受
当前活跃进度文档 = doc/replay2_market_stats_plan.md
本条目不构成授权



已完成: replay2 拖动修复(方案 A, 用户选定"尽量先按简洁的方法实现")：pan-x.js onPointerDown 内补 measure() + setX(x) 两行(160-161)，按下时重测可拖范围并把旧位移夹回 ⇒ 宽度变化(开关市场统计 / render)后不再需要任何 refresh() 调用
受影响文件: src/renderer/pages/stock/replay2/pan-x.js(+2 行), doc/replay2_market_stats_plan.md(变更记录 第四/五轮)
- 根因(读代码确认): pan-x.js:58-69 measure() 把 minX 缓存，只在 enable()(:276) / window resize(:244) 重算；初始无溢出则 minX=0 ⇒ onPointerDown 的 `if (minX >= 0) return` 直接放行 ⇒ 完全拖不动
- 决策: 否掉方案 B(改原生 scrollLeft + overflow-x:auto + 40 行重写)，因与 #replay header{position:fixed} 及纵向滚动冲突；用户认可 pan-x 实现"过于复杂"(inertia / click 吞并 / 父级 overflow clip / transform 建 containing block)
- 同轮前置(第四轮): 市场统计砍成最简结构 —— JS 直接算 em 宽度(market-stats.js:37 FULL_EM=8)，模板 <i class=fill> + 紧跟数字(replay-tpl.html:15-22)，CSS 只剩 .fill/.seg/.num(style.scss:37-68)；去掉百分比/自定义属性/绝对定位(此前父级宽度拿不到 ⇒ 条 0×0)
- 未做: 未构建 / 未实测(规则 §10 交给用户)；内容变短时若不拖动，位移会停在空白处(需 render 后 refresh()，用户未要求)
- 下一轮(未获授权): 等用户反馈三条柱是否显示、数字是否贴条尾、开关后拖动是否正常
当前活跃进度文档 = doc/replay2_market_stats_plan.md
本条目不构成授权



已完成: replay2 市场技术统计尺寸放大(B 档, 用户选定)，只改 style.scss: --mstat-w 4em→6em(56→84px), --mstat-h 7px→10px,
  .nums 0.8em→1em(11.2→14px), 分面 gap 0.6em→0.9em, 条与数字 gap 0.25em→0.35em
未做: 未构建 / 未实测(规则 §10 交给用户); 仍待授权两项: ①header 加 z-index:10(pan-x 的 transform/will-change 让 #list 盖住顶部按钮)
  ②scope.render 后补 pan.refresh()(创建时列表为空 ⇒ minX=0 ⇒ 拖不动)
当前活跃进度文档 = doc/replay2_market_stats_plan.md
本条目不构成授权


已完成: 新增协作规范 §10「UI 相关测试交给用户」(用户 2026-11-13 要求)，已写入 .clinerules 与 AGENTS.md 两份(内容一致，均只追加不改旧条文)
受影响文件: .clinerules(追加 §10), AGENTS.md(追加 §10)
- 用户原话: "加上一条关于你的行为规范，这种和UI相关的测试，尽量让我测试，因为我本来就是和你一起开发的。你的测试效率太低"
- 条文要点: ①UI / 视觉 / 交互类验证(渲染、颜色间距对齐、拖拽点击、Electron/浏览器实际效果)一律由用户测试，AI 不跑构建、不自证;
  ②AI 交付即停，只交代"改了什么 / 怎么验证 / 风险点"; ③例外: 不涉及界面的纯逻辑验证(node 脚本 / 纯函数 / 数据解析)仍可自行运行
- 未动: src/** 未改
- 未关闭项: replay2 市场技术统计可视化仍待用户实测(见 doc/replay2_market_stats_plan.md §5)
当前活跃进度文档 = doc/replay2_market_stats_plan.md
本条目不构成授权


已完成: replay2「市场技术统计」可视化落盘(用户 2026-11-13 回"好"授权; 同轮明确"代码完成, 我测试, 你不要测试" => 我未跑构建/未做任何实测)
受影响文件: src/renderer/pages/stock/replay2/{market-stats.js(新), main.js, index.html, replay-tpl.html, style.scss}, doc/replay2_market_stats_plan.md(§3 状态行 / §4 / §4.1 / §5 / §6 / §7)
- 定稿: 插 .thbox 最左 + 默认隐藏 + 页头第三按钮「市场统计」(.show-mstat 纯 CSS 切换, 不记忆);
  3 分面横排 最高板(橙)/涨停(红, 内含连板紫段)/炸板(绿); 条高 7px, 无底槽无分格;
  满量程宽度 = CSS 变量 --mstat-w:4em(style.scss:27, 嫌起伏偏钝只改这一处); 固定基数 20/100/60 超出截顶; 缺值 = 0 灰色
- 证据: main.js:18 import, :69-72 toggleMstat, :91-92 attachMarketStats(arr), index.html:20 按钮,
  replay-tpl.html:10-22 .mstat, style.scss:24-102 样式
- 未动: src/renderer/pages/rp/replay.scss; 未新增依赖
- 未关闭项: ①构建/实测由用户执行(模板 ic-for+三元 ic-class / 紫段位置 / 缺值灰 0 / 刷新回隐藏 全未验证);
  ②打开统计后 .thbox 变宽可能横向溢出, 未与 pan-x 联调; ③pan-x 仍未接入(main.js:17 已有 import 但无调用点、无 refresh)
当前活跃进度文档 = doc/replay2_market_stats_plan.md
本条目不构成授权


已完成: 新增协作规范 §9「少动手，多沟通」(用户 2026-11-12 要求)，已写入 .clinerules 与 AGENTS.md 两份(内容一致)
受影响文件: .clinerules(+11 行), AGENTS.md(+11 行)
- 用户原话: "加上你的一条行为规范：少操作和写代码，你的低效操作太多了。多通过聊天和沟通去确定问题和方案。"
- 条文要点: ①改前先对话确认目标/方案/边界; ②工具调用必须对"当前这一步"必需才发, 不做探索性搜索/未要求的验证命令;
  ③能问清的不去翻代码猜; ④旁支问题只记一句、不追查不顺手改; ⑤自检标准 = 操作结果不改变本轮结论就不该做
- 未动: src/** 一律未改; replay2「市场技术统计」四文件 diff 仍处"已出 diff、未落盘"状态
- 未关闭项: ①市场技术统计可视化待用户放行落盘; ②pan-x 仍未接入 main.js(main.js:90 render 之后需 refresh())
验证: 回读两份文件末尾，确认 §9 已存在且文字一致
当前活跃进度文档 = doc/replay2_market_stats_plan.md
本条目不构成授权


已完成: replay2 页面新增零依赖横向拖动组件 pan-x.js(只新增文件; 页面未接入, 组件未实测)
受影响文件: src/renderer/pages/stock/replay2/pan-x.js(新, 358 行), doc/replay2_panx_plan.md(新)
- 诉求(用户原话): "页面添加横向拖动功能…类似百度地图那样的拖拽功能, 但只是横向拖拽"; 不要横向滚动条;
  功能独立, 可单独开启和禁用; "你完成功能组件, 告诉我接口, 我自己决定调用"
- 页面纠正: 用户先说 stock/replay.html 再说 relay2/index.html, 两处均不存在; 实际为 src/renderer/pages/stock/replay2/
- 选型: 不装 npm 包(用户选定). 查 registry 对比 @use-gesture/vanilla 10.3.1(39KB) / @better-scroll/core 2.5.1(397KB) /
  interactjs 1.10.28(1.4MB) / @panzoom/panzoom 4.6.2(162KB, 锁不住单轴) / dragscroll 0.0.8(2016 年, 无 API)
  => 无一同时满足"只横向+无滚动条+可独立开关"; 且 package.json:71-72 提示 webpack externals 由 Object.keys(dependencies)
  生成, 加依赖有"装上了但运行时 require 不到"的坑
- 实现要点: Pointer Events + transform:translate3d(不产生滚动条) + 父级 overflow-x:clip 裁溢出;
  axisLock 只横向; 超过 threshold(5px) 才算拖动, 拖动后吞掉随后一次 click(不影响 filterByKey /
  editReplayForDate / viewReplayForDate / toggleMsgBox / dblclick toggleTable);
  enable()/disable() 只挂卸自身监听并还原 cursor/will-change/user-select/父级 overflow
- 接口: createPanX(el, opts) -> { enable, disable, toggle, isEnabled, isPanning, refresh, reset,
  getOffset, setOffset, getBounds, destroy }; 每次 scope.render() 之后必须 refresh()
- 未做/未关闭: ① 未接入 main.js(main.js:90 render 之后需调 panX.refresh()); ② 未跑构建, 未在 Electron/浏览器实测;
  ③ 未读 src/renderer/pages/rp/replay.scss => "内容是否真的横向溢出"未核实(若不溢出则 minX=0, 拖动静默无效);
  ④ 触屏 touch-action 未设; ⑤ index.html / style.scss 未改(组件全内联样式)
验证: 无实测(仅编写 + 回读核对); log 本条与任务文档均不构成授权
当前活跃进度文档 = doc/replay2_panx_plan.md(viewer2_optimize_plan.md 仍标"进行中"但与本任务无关)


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

已完成(文档): 把 viewer2 改 HTTP 的"现阶段进度"写进两份 plan 文档 + 本日志, 免得下次会话从零核查
受影响文件: doc/VIEWER_HTTP_PLAN.md(新增 §7.0 + §11 变更记录 v3.2), doc/viewer2_web_compat_plan.md(新增 §9 + §8 变更记录 1 行), log.md(本条目)
- 起因: 长会话上下文被压缩后, "上一轮做到哪、还剩什么没做"没有留痕, 每次都要把代码重新读一遍; 用户要求按现阶段完成情况更新 doc
- 快照内容(每条都带 文件:行 证据, 本轮逐条核过):
  * 阶段 1 服务端骨架 = 部分: 接口 2/3 已落地, 但存储是 SQLite(不是原计划的 jodb 单例); 接口 4/11(/stock/setting)
    与静态路由 12(/img/) 未做
  * 阶段 2 viewer2 读路径 = 已完成: main.js:19 import viewer-api / :420 loadDirData -> api.getDir / :78 api.getSystem2;
    viewer2/helper.js 与 viewer2/viewer-db.js 均已删除, 页面里已无 fs / jodb / _V 抄写(仅 :372 留了一句对照注释)
  * 阶段 3 viewer2 写路径 = 部分: attach-ctrl 记录侧(:12 import api, :60 getOne, :68 upsert, :92 del)与 clean(main.js:108-150)
    已走 HTTP; 未做: 月目录下拉(index.html:15 仍 ic-select-path, viewer-api.js:82 的 listDirs() 零调用)、
    setting 读写(main.js:95 interval / :464 imgDir / :508 history 写, :515/:518 读)、接口 9 mark-quotation
    (attach-ctrl.js:56 utils.copy / :90 utils.move)
  * 阶段 4 viewer 老页同套改造 = 未开始: viewer/main.js:445 fs.existsSync / :451 helper.getImages / :455 getViewerCacheJo /
    :545 helper.renameByOcr / :28 import helper2 全在(行号本轮已逐个核过)
  * "真浏览器能跑" 未达成: web.config.js:36-42 的 entry 不含 viewer2; viewer2/index.html:127 仍 url="file://{{v.f}}";
    list-ctrl.js:7 / attach-ctrl.js:9,11 仍 import libs/utils(+path)
  * viewer2/helper2.js 已成死文件(全库无 import, 唯一命中是 viewer2/main.js:102 的一句注释)
- 同轮一并钉住的接口 10 落地契约: POST /stock/viewer2/clean —— {} 干跑 / {apply:true,imgs:[...]} 只删清单 /
  {apply:true} 兜底全表; 配套新增 viewerDb.getImgs()(绕开 rowToRecord 与 10 万次 JSON.parse);
  坑: 遮罩必须在 confirm() 之前清(finally 里 $.icClearLoading()), 否则确认框背景蒙灰
- 写法: 两处快照都显式写了"本节只记录已落地事实, 不构成新授权", 防止后续会话把进度当成"下一步已获同意"
验证: 文档自身的可核项已核 —— 落盘后回读确认(§7.0 / §11 v3.2 / §9 / §8 均在预期位置);
  换行 VIEWER_HTTP_PLAN.md CRLF=362 LF_only=0(363 行), viewer2_web_compat_plan.md CRLF=241 LF_only=0(241 行), log.md 追加前 393 行纯 CRLF
  ⚠️ 本轮只读代码 + 写文档: 未跑构建、未运行应用 ⇒ 快照里的"已完成" = "代码已写成 HTTP 版", 不等于"端到端实测通过";
  renderer 侧改动进没进 dist 仍以用户实测为准
- 未动: src/ 下任何源码, .build/webpack/* 任何配置, .user/ 下任何数据
- 本条目不构成授权: 快照列出的未做项(setting 走 HTTP / 月目录下拉 / /img/ 收窄路由 + index.html 的 src / web entry /
  阶段 4)动手前仍需按 .clinerules 提交待改文件清单 + diff 并获二次确认

已完成(文档): 钉死"viewer2 = viewer 的平行替代开发"这条范围口径 + 把改造清单收拢到 viewer2
受影响文件: doc/VIEWER_HTTP_PLAN.md(新增 §0.1 与 §0-6; §7 阶段 4 改写为"viewer 退役"; §9-3 同步; §11 +v3.3), doc/viewer2_web_compat_plan.md(§8 +1 行引用 §0.1), log.md(本条目)
- 口径(用户 2026-10-04 明确): 要改造的是 viewer 这个功能; viewer2 是它的平行替代开发版 ——
  直接在 viewer/ 上改造会打断日常使用, 所以新实现全部先在 viewer2/ 里做, 这段期间 viewer/ 一行不动、继续可用;
  整个改造清单围绕 viewer2/ 来做(哪些完成/待做一律看 §7.0 快照);
  viewer2 完成 HTTP 彻底改造后, viewer 即可退场 —— 关闭或删除其相关接口(routes/action/viewer.js、route.js 老 viewer 组)
  与页面入口, 因为 viewer2 已经平行替代了它
- 落盘内容: §7 阶段 4 由"viewer 页面按同一套改"改写为"viewer 退役(关/删老接口与入口, 具体范围含 viewer/ 目录本身, 动手前再定)";
  §9-3 由"阶段 4 之前一行不动"改为"平行开发期间不动 + 完成后可关/删"; §0 新增第 6 条(每次有进展后更新 §7.0 / §11 / 本日志)
- 诚实记录: 本轮我先把用户"viewer/ 是旧功能, 不用管它"误读成"永不改造", 据此提过"作废阶段 4"的改法 —— 方向错了,
  已撤回且未落盘; 正解 = "改造对象仍是 viewer 功能, viewer2 是它的平行替代实现", 文档旧记载(阶段 4 / §9-3)方向本来就是对的
- 工作约定(用户本次要求): 每次完成后都要更新相关文档 ⇒ 以后每轮收尾固定更新 §7.0 快照 + §11 变更记录 + 本日志
- 未动: src/ 下任何源码, .user/ 下任何数据; 本轮只改 3 份 doc
- 本条目不构成授权: 下一步动作(setting 走 HTTP / 月目录下拉 / /img/ 收窄路由 + index.html 的 src / web entry)动手前
  仍需按 .clinerules 提交待改文件清单 + diff 并获二次确认

已完成(文档): 核实并纠正"阶段 5 换 better-sqlite3"的过期记载 —— 该阶段主体早在 2026-10-02 就已完成
受影响文件: doc/VIEWER_HTTP_PLAN.md(§7 阶段 5 改写 / §9-4 同步 / §1 +注记 / §7.0 快照 +第 5 行 / §11 +v3.4), doc/viewer_db_plan.md(状态行), log.md(本条目)
- 起因(用户 2026-10-04): "换 better-sqlite3 这个已经完成了啊" —— 对的, 文档把已完成的阶段写成了待做
- 核实证据(读代码 + 实测; 未跑构建、未运行应用):
  * 库 .user/shandy.db = 34,574,336 B, mtime 2026-10-04 02:16, 含 -wal/-shm => 在用
  * 读层 src/server/helper/viewerDb.js:1-6 文件头 = "纯 SQLite(.user/shandy.db)", :96 require('better-sqlite3')
  * 迁移脚本 scripts/migrations/001_viewer.schema.sql + 001_viewer_from_json.js(2026-10-02 15:49/15:51)
  * DB 版 action src/server/routes/action/viewer2.js, routes/route.js:114-118 已注册 dirs/dir/clean
  * doc/viewer_db_plan.md: 107,861 行 / 1.22s / 逐条比对 0 处不一致; 决定 2/3 => viewerMap 不建表(算法不可 SQL 化), 只改数据源
  * _V: src/ 下只剩老 renderer/pages/viewer/helper.js:92 与老 routes/action/viewer.js 在用; viewer2 已不用
    (routes/action/viewer2.js:57 注释"取代客户端原来的 helper.getImages() + helper.getViewerCacheJo()")
- 结论: 阶段 5 三项 = ①换实现 已完成; ②派生层改 SQL 已决策不做; ③_V 评估有结论(删除取决于阶段 4);
  验收三条(契约不变 + renderer 零改动 / 迁移校验 / viewer.json 保留)均满足
- 未关闭遗留: 打包缺 .node(build.files 只有 dist/**/*, better-sqlite3 被 externals 放行 => exe 里没有它,
  需 extraResources / asarUnpack); 另 viewer.json mtime 2026-10-03 16:18 晚于导入 => 推断老 viewer 仍在写它(阶段 4 处理)
- 未动: src/ 下任何源码, .user/ 下任何数据; 本轮只改 2 份 doc + 本日志
- 本条目不构成授权: 下一步(打包 .node / setting 走 HTTP / 月目录下拉 / /img/ 收窄路由 / web entry / 阶段 4)
  动手前仍需按 .clinerules 提交待改文件清单 + diff 并获二次确认

已完成(规则): 把"收尾自己记 + 预授权范围"写进 .clinerules 与 AGENTS.md(新增 §6)
受影响文件: .clinerules(+§6), AGENTS.md(+§6), log.md(本条目)
- 起因(用户 2026-10-04): "每次完成了某项任务, 把要做的和完成情况自己记到文档里, 不要每次会话都没上下文, 不要我提醒 —— 这个是不是要记到 .clinerules"
- 回答: 是, 且两个文件必须同改(AGENTS.md:3 自述与 .clinerules 内容一致, 只改一个会分叉);
  但单靠 .clinerules 不足以"总是记得"(长会话上下文压缩后仍可能丢) => 规则写成"可执行动作 + 固定落点 + 固定时机",
  并加一条"开场先读进度快照"
- 已落盘的 §6 要点:
  * 触发: 一轮任务落盘后自动记录, 不等用户提醒
  * 落点: ① 进度/计划文档(本项目 = doc/VIEWER_HTTP_PLAN.md 的 §7.0 快照 + §11 变更记录); ② log.md 追加一条;
    ③ 无进度文档则先建一份(建新文件仍按 §3 请示)
  * 记录必须含四态: 已完成(带证据 文件:行 / 实测值) / 进行中 / 未做 / 下一步(标注未获授权);
    禁用"计划 / 建议"冒充"已完成"; 推断标【推断】
  * 开场: 除复述规则(§0)外, 先读进度快照与 log.md 末尾, 再问用户本会话做什么
  * 预授权(刻意写窄): 仅限"写进度文档 + log.md"与"读 doc/** 计划/进度文档 + log.md";
    其余(src/**、.build/**、.user/**、package.json、git 操作)仍按 §1/§3 逐次请示
    => 这条预授权正是为了解开 §1「默认只对话」与"不用提醒"之间的冲突
  * §4 仍有效: 用户说"停 / 别记了"立即停记, 不做补记
- 诚实边界: 不能保证 100% 记得(长会话压缩、判断失误); 漏了请直接说"补记", 不得拿"我以为记过"当理由;
  可靠性靠三层 = 规则文件加载 + 开场读快照 + 每轮结尾主动报告"已完成 / 未完成 / 下一步"
- 本轮未做(已建议、未落盘): doc/VIEWER_HTTP_PLAN.md §0 第 6 条由"本项目专属要求"改为引用通用 §6(避免两处措辞漂移)
- 未动: src/ 下任何源码, .user/ 下任何数据; 本轮只改 2 份规则文件 + 本日志
- 本条目不构成授权: 下一步(viewer 阶段 3 收尾 / 阶段 5 打包缺 .node / 阶段 4 viewer 退役等)
  动手前仍需按 .clinerules 提交待改文件清单 + diff 并获二次确认

进行中(方案): "以后如何添加月目录" 的方向已确认 = 我提的 1+2 合并(服务端扫盘列候选 + setting 端点)
- 用户 2026-10-04 原话: "月目录本来就是从客户端添加的, 目前是可以使用, 但以后添加目录怎么办" => 我摆出 4 条路后, 用户: "你说的 1+2, 基本能解决问题"
- 现状(文档已记证据, 未重读源码): 按钮 viewer2/index.html:15 用 ic-select-path; 该指令只在 renderer/js/common.js:11-31 注册(内部 utils.selectDir() -> @electron/remote dialog);
  选完写 setting.viewer.history(viewer2/main.js 约 :508); 浏览器下该按钮 = "点了静默无效的普通 div"(viewer2_web_compat_plan.md §2.2-8 / §2.4)
- 为何现在要定: VIEWER_HTTP_PLAN.md §2-10 / §9-2 把 history 的写入"顺延到阶段 4 再定"; viewer2_web_compat_plan.md §4-7 标为"最关键"待定,
  并警示"添加目录是写 history 的唯一入口, 砍掉必须有替代入口"
- 方向(仅方向, 未落代码): ① 服务端扫盘列出"磁盘存在但未登记"的候选, 浏览器点选登记; ② 新增 GET/POST setting 端点(§4-7 (a)); 二者合并
- 硬约束【推断 + 一般性知识】: 纯浏览器拿不到任意本地绝对路径(webkitdirectory 只给相对路径, 不给盘符) => "添加任意盘符目录"不可行, 只能"从服务端可枚举的候选里选";
  文档 §1.1 已记"当前月目录全部挂在 E:\dev\simg 下"(用户确认) => 该方向的前提成立
- 未核实(4 条, 待读码): ① 老"添加目录"是否含创建物理目录(mkdir); ② viewer2/main.js :463 / :508 两处 set 除 history 外还改什么;
  ③ 已落地的 GET /stock/viewer2/dirs 是读 setting.history 还是扫盘; ④ setting.viewer 字段结构 + libs/setting.js 的 __dirname 风险(§8-2)
- 待定(需用户拍板): 写入口粒度 = 通用 POST /stock/setting(§4-7 (a) 原文) 还是 最小权限 POST /stock/viewer2/dirs(只增删 history)
- 下一步(未获授权): 先读 5 处源码核清上述 4 条 => 再按 .clinerules §3 交"待改文件清单 + 每处改什么/为什么 + diff", 二次确认后才落盘;
  本轮已向用户请示读文件许可, 用户尚未回答(他先回答了方向)
- 未动: src/ 下任何源码, .user/ 下任何数据; 本条为事实记录, 不构成编码授权

已完成: "以后如何添加/移除月目录" 落盘 —— 用户 2026-10-04 明确批准(原话: "全部同意: 按这 7 个文件落盘")
受影响文件: src/server/routes/action/setting.js(新建), src/server/routes/route.js(+import +2 路由行), src/server/helper/viewerDir.js(+listCandidates),
  src/server/routes/action/viewer2.js(dirs 扩展 + dir 新增副作用), src/renderer/pages/viewer2/viewer-api.js(+getSetting/saveSetting),
  src/renderer/pages/viewer2/main.js(5 处 setting.* 全改 HTTP + addDir/loadDirs/setRoot), src/renderer/pages/viewer2/index.html(根输入框 + 候选区),
  doc/VIEWER_HTTP_PLAN.md(§3.1 落地契约 / §7.0 第 1·3 行 + 新小节 / §9-2 / §11 v3.5), log.md(本条目)
- 起因: 浏览器里没有 fs => viewer2 的"添加图片目录"(index.html:15 走 ic-select-path -> @electron/remote dialog)与 3 处本地 setting 写全部失效;
  用户口径: 根只有一个且可改(当前 E:\dev\simg), 根下目录可登记/移除(移除只摘 history), imgDir 记录移交服务端, 两级扫盘(<类型>\<YYYY-MM>), 根做输入框 UI
- 已完成(证据 文件:行):
  * 新建 routes/action/setting.js: 白名单 viewer.root/history/imgDir/interval(:21), validate()(:24-49), get(:54 = setting.refresh() 后返回 setting.get() 全量),
    post(:60 = 校验通过后 setting.refresh().set(path, value)); root 校验"存在且是目录"; 非白名单/非法值 => 400 {error}, 写异常 => 500
  * route.js:29 import appSetting; :129-130 注册 GET/POST /stock/setting
  * helper/viewerDir.js:163 listCandidates(root, history)(两级扫描 + 排除已登记 + 按月倒序), :244 导出
  * action/viewer2.js:51-66 dirs() => {list, candidates, root, error?}(root 缺省 'E:\dev\simg' :53; 根读不到时带 error 且不 500);
    :88-97 dir() 新增副作用: 列目录成功且值变化才写 setting.viewer.imgDir(写失败只 console.error, 不影响本次响应)
  * viewer-api.js:91 getSetting / :102 saveSetting; listDirs() 的 JSDoc 改为 {list, candidates, root, error?}
  * viewer2/main.js: 删 import setting(原 :21) 与顶层 brick.set("ic-viewer-interval")(原 :48); mainCtrl 内 :91-100 改为 await api.getSetting() 后再 brick.set;
    :106 interval 改 api.saveSetting; :477 删 imgDir 本地写; :485 onSelectImgDirDone -> addDir(data-dir 取值); :518-560 新增 loadDirs/setRoot + change 回调改 HTTP + 回调末尾 loadDirs();
    :566-580 入口改用 viewerVm(来自 GET /stock/setting) + 首次 loadDirs()
  * viewer2/index.html:15-29 系统对话框按钮 -> "图片根目录" input[name=root] + 保存按钮(ic-click=setRoot) + "当前目录" input[name=imgDir];
    :99-106 新增"可添加候选"区(ic-tpl=candidates, ic-click=addDir, data-dir)
- 验证(只读; 未跑构建/未起服务/未开页面):
  grep "setting.(refresh|get|set)(" 在 renderer/pages/viewer2 下 0 命中;
  onSelectImgDirDone 仅剩老 viewer/main.js:503 + viewer/index.html:15 + 本文件 :485 的注释; "ic-select-path" 在 viewer2 下 0 命中;
  listCandidates 3 命中(定义 :163 / 导出 :244 / 调用 action/viewer2.js:59); /stock/setting 服务端注册 :129-130 + 客户端调用 viewer-api.js:104;
  逐行复核 main.js :85-112 / :470-500 / :540-585 与 index.html :94-110(并把候选区正则从 4 个反斜杠改回与 :95 一致的 2 个)
- 行为变化(主动暴露): ① Electron 里"选择图片文件夹"按钮消失(换成 根 + 候选列表); ② POST /stock/viewer2/dir 由纯读变带副作用
  (多端同开以最后一次请求为准, 未加锁); ③ 新增 setting 字段 viewer.root(缺省仅代码 fallback, 不自动写盘);
  ④ viewer2 不再写本地 setting, 老 viewer 页面仍读写同一份 .user/setting.json(经 refresh 可见新值)
- 风险(未放大): jsono._save() 仍是直接覆盖写(原子写停用, src/libs/jsono.js:248-254, 不产生 .bak) =>
  写入瞬间断电/崩溃可能截断 setting.json; 本端点与改动前客户端写是同一条路径, 未新增风险; 但它是该文件唯一的 HTTP 写入口, 故白名单收窄
- 未做(本轮范围外, 未获授权): /img/ 收窄路由; web 构建 entry(.build/webpack/web.config.js:36-42); viewer2 列表的 url="file://{{v.f}}";
  list-ctrl.js:7 / attach-ctrl.js:9,11 的 libs/utils(+path); main.js:22 import utils(疑似已无使用, 未核实故未动); 接口 9 mark-quotation;
  构建 / 起服务 / 页面走查等运行验证
- 未动: .user/ 下任何数据; package.json; git; 老 renderer/pages/viewer/** 一行未动
- 本条目不构成授权: 下一步(运行验证 => /img/ 收窄 => web entry => 接口 9 => 阶段 4 viewer 退役)动手前
  仍需按 .clinerules §3 提交待改文件清单 + diff 并获二次确认

已完成(v3.6 UI 二次改版): 用户 2026-10-04 要求"图片根目录不用在当前页面显示和修改; 这个位置替换成 select, 放可添加目录列表",
  批准 diff 后落盘(用户答: "同意: 按此 diff 落盘(含服务端零改动 + 文档同步)")
受影响文件: src/renderer/pages/viewer2/index.html(:13-24 改, :91-99 删块), src/renderer/pages/viewer2/main.js(:485-493, :518-546),
  doc/VIEWER_HTTP_PLAN.md(§7.0 第 3 行 + 落地小节 + §11 v3.6), log.md(本条目)
- 已完成(证据 文件:行):
  * index.html:13-24 = 原"选择图片文件夹"按钮位置改为 **可添加目录下拉** <select name="candidates" ic-change="addDir">(静态占位 option "— 添加图片目录 —");
    同行右侧保留原 input[name=imgDir](当前目录); 上一轮加的候选区块(ic-tpl="candidates")在 :91-99 整块删除
  * main.js:485-493 addDir: $(this).data("dir") -> $(this).val(), 并加 $(this).val("") 选完复位(便于连续添加)
  * main.js:518-546 loadDirs: 删 scope.root(:522) 与 $("input[name=root]").val()、scope.render("candidates", ..);
    改为 :534-543 用 DOM 构建 optgroup(类型)/option(月目录) 填 select(避免路径里的 & " 破坏 HTML);
    原 :540-550 setRoot 整段删除
- 服务端: 零改动(viewer.root 仍在 POST /stock/setting 白名单内, 页面只是不暴露改根入口)
- 验证(只读; 未跑构建/未起服务/未开页面): 全库 grep => src/ 下 setRoot / scope.root / input[name=root] / ic-tpl="candidates" 均 **0 命中**;
  命中仅见于 log.md 与 doc/VIEWER_HTTP_PLAN.md 的历史记录(本轮已就地加注 v3.6);
  index.html:13-24 / main.js:485-493 / :518-546 逐行复核(select 的 name+ic-change、optgroup 拼装、复位逻辑);
  落盘期间用只读 PowerShell 打印该段真实字符(确认 index.html 原文是 dir.split(/\\+/g), 2 个反斜杠)才匹配成功
- 行为变化: 页面不再显示/修改根; 添加目录 = 下拉选一项 => 登记进 history + 立即展示 + 下拉自动复位
- 未做(未获授权): 运行验证(未跑 npm run start / 未构建 / 未打开页面); /img/ 收窄路由; web 构建 entry; 接口 9; 阶段 4 viewer 退役
- 未动: .user/ 下任何数据; package.json; git; 服务端文件; 老 renderer/pages/viewer/**
- 本条目不构成授权: 下一步(运行验证 => 按反馈微调 => 其余阶段)动手前仍需按 .clinerules §3 请示 + 二次确认

已完成(v3.7 恢复 addDir): 用户 2026-10-04 报"我不小心删除了 addDir 这个回调函数, 你再添加一次"
  落法澄清: 首次按"替换 scope.on 段"提交 diff 被用户拒(edit denied); 追问后用户选定
  "保留 scope.on(...) 那段不动, 在它上方另加 scope.addDir(两个并存)"
受影响文件: src/renderer/pages/viewer2/main.js(仅 +12 行: :489-498 新增 addDir; 其后行号整体 +12),
  doc/VIEWER_HTTP_PLAN.md(§7.0 第 3 行行号更正 + §11 v3.7), log.md(本条目)
- 已完成(证据 文件:行):
  * main.js:489-498 新增 scope.addDir = function (e) { let dir = $(this).val(); $(this).val(""); if (!dir) return;
    viewDate = undefined; historyModel.add(dir); scope.init(dir); }; (带 2 行注释说明取值依据)
  * main.js:501-510 原 scope.on('candidates-change', function(e, event) { console.log(e, event); ... }) **原样保留**(用户要求)
  * viewer2/index.html **一行未改**: :16 仍是
    <select name="candidates" xonchange="brick.emit('candidates-change', event)" ic-change="addDir">
  * 行号漂移(实测): show :513, remove :527, loadDirs :538-560(下拉构建 :549-557), historyModel.on("change") :562-570, 入口 :576-590
- 为什么 addDir 用 $(this).val(): brick/src/core/directives/event.js:17 默认事件表 click,change,dblclick,focus,hover **含 change**;
  :32 $doc.on('change','[ic-change]',_call) 是 document 委托(故运行时重建 option 不影响绑定);
  :41 fn.apply(this,[e]) => this 就是触发元素(select); viewer2 未设置 ic-event.extend, 走默认值
- 为什么不写 scope.imgDir = dir: main.js:424-429 scope.init 内已做(dir = dir || scope.imgDir; scope.imgDir = dir; $imgDir.val(dir))
- 为什么保留 scope.on 那段不会崩: brick/src/core/controllers.js:54-57 scope 原型确实挂了 on/emit(转 eventManager)
- 已知(用户知情并选择保留): index.html:16 的 xonchange 既非标准属性也非 brick 指令 => brick.emit('candidates-change')
  永不执行 => main.js:501 的 scope.on 回调查当前是死代码; 若将来要让那条路生效, 需把 xonchange 换成 onchange(未验证)
- 验证(只读; 未跑构建/未起服务/未开页面): 读回 main.js:482-516(插入点+上下文) 与 :530-600(漂移后行号);
  grep 'ic-change="addDir"' => src 下仅 index.html:16 一处
- 未做(未获授权): 运行验证(npm run start / 构建 / 打开页面); /img/ 收窄路由; web 构建 entry; 接口 9; 阶段 4 viewer 退役
- 未动: .user/ 下任何数据; package.json; git; 服务端文件; 老 renderer/pages/viewer/**
- 本条目不构成授权: 下一步(运行验证 => 按反馈微调 => 其余阶段)动手前仍需按 .clinerules §3 请示 + 二次确认


已完成(v3.8 候选目录白名单): 用户 2026-10-04 要求"simg 目录下只允许'目标行情'和'交易记录'2 个目录下的目录可以添加"
- 落法: 用户选方案 A(服务端过滤, 客户端零改动), 并允许先跑一条只读命令列 E:\dev\simg 顶层核对类型名
- 受影响文件: src/server/helper/viewerDir.js(仅此 1 个文件, +7 行: :160-162 注释, :163 常量 CANDIDATE_TYPES,
  :165 注释同步, :173 过滤行); doc/VIEWER_HTTP_PLAN.md(§7.0 第 3 行 + 新增"候选目录白名单(v3.8)"小节 + §11 v3.8); log.md(本条目)
- 已完成(证据 文件:行):
  * viewerDir.js:163 const CANDIDATE_TYPES = ['目标行情', '交易记录'];
  * viewerDir.js:173 if (CANDIDATE_TYPES.indexOf(type) < 0) return;  // 白名单之外的类型直接跳过
  * 客户端零改动: main.js:546 scope.candidates = res.candidates || {};  :551-557 按其 key 拼 optgroup
- 核对(只读 Get-ChildItem -Directory 'E:\dev\simg'): c / cc / shell / X归档 / 交易记录 / 新建文件夹 / 新建文件夹 (2) / 目标行情 / 竞价系统
  => 白名单字面名 目标行情 / 交易记录 与磁盘完全一致(无空格/后缀)
- 验证(实测, 非推断): 内存内用 @babel/core 转译真实 viewerDir.js(仅把 import viewerDb 换成 stub) + 真实调用
  listCandidates('E:\dev\simg', []) => types=["交易记录","目标行情"], counts={"交易记录":88,"目标行情":100}
  (即 竞价系统 / X归档 / 新建文件夹 / c / cc / shell 全部被挡掉)
- 行为变化(主动暴露): ①下拉只可能剩这两个 optgroup; ②已登记在 viewer.history 的目录(含非白名单类型)照常显示/切换/删除,
  但把非白名单目录从历史里删掉后无法再从下拉加回; ③白名单硬编码在 helper 常量里(不随 setting 变化), 且按【目录名】匹配
  (若将来 setting.viewer.root 改到别处, 仍要求该处存在同名类型目录才会出现在候选里)
- 未做(未获授权): 未跑 npm run start / 未跑 webpack 构建 / 未打开页面手点; /img/ 收窄路由; web 构建 entry; 接口 9; 阶段 4 viewer 退役
- 未动: .user/ 下任何数据; package.json; git; 客户端文件(main.js / index.html 一行未动); 老 renderer/pages/viewer/**
- 本条目不构成授权: 后续(运行验证 => 按反馈微调 => 其余阶段)动手前仍需按 .clinerules §3 请示 + 二次确认


已完成(v3.9 候选白名单支持多级路径 + 追加 X归档\X交割单学习): 用户 2026-10-04 澄清"要加的不是 X归档 整层,
而是 E:\dev\simg\X归档\X交割单学习"(上一条不完整), 并选择"按 diff 落盘(optgroup 显示: 目标行情 / 交易记录 / X交割单学习)"
- 受影响文件: src/server/helper/viewerDir.js(仅此 1 个文件, 3 处: :160-165 注释+常量, :174-175 循环头, :209 返回 key);
  doc/VIEWER_HTTP_PLAN.md(§7.0 白名单小节改写 + §11 追加 v3.9); log.md(本条目)
- 已完成(证据 文件:行):
  * viewerDir.js:165 const CANDIDATE_TYPES = ['目标行情', '交易记录', path.join('X归档', 'X交割单学习')];
  * viewerDir.js:174-175 CANDIDATE_TYPES.forEach(function (rel) { let typeDir = path.join(root, rel);
    (由"扫 root 一层 + 按类型名过滤"改为"逐个白名单路径取其直接子目录")
  * viewerDir.js:209 result[path.basename(rel)] = arr;  // key = 最后一段目录名 => optgroup 标签
  * 客户端零改动(main.js / index.html 一行未动); 服务端其它文件零改动
- 结构依据(读 .user/images.json 实测): E:\dev\simg\X归档\X交割单学习\<子目录>\*.png
  (佛山佬峰 / X爱学习的人 / X退学炒股 / rxybgb ...); 另 .user/viewer/_Users_j_截图_X归档_X交割单学习_X退学炒股.json 是老 mac 路径
- 验证(实测, 非推断): 内存内用 @babel/core 转译真实 viewerDir.js(仅把 import viewerDb 换成 stub) + 真实调用
  listCandidates('E:\dev\simg', []) => types=["目标行情","交易记录","X交割单学习"],
  counts={目标行情:100, 交易记录:88, X交割单学习:6}(X归档 的其它子目录 / 竞价系统 / c / cc / shell 全部未进候选)
- 行为变化(主动暴露): ①下拉 optgroup 顺序改为按白名单(目标行情 -> 交易记录 -> X交割单学习), 不再按盘上目录顺序;
  ②白名单项由"类型名"变为"相对 root 的路径", 支持任意层级; ③optgroup 标签取路径最后一段 => 显示 X交割单学习
- 已知遗留(既有逻辑, 非本次引入): X退学炒股\2018-09-交割单-1.png 这类文件名不含"日期+上午/下午+时分秒",
  viewerDir.js:42-54 supplement() 正则不匹配 => 进 bad 被跳过(历史数据本来就是 c: null) => 该子目录打开后可能 0 项
- 未做(未获授权): 未跑 npm run start / 未跑 webpack 构建 / 未打开页面手点; /img/ 收窄路由; web 构建 entry; 接口 9; 阶段 4 viewer 退役
- 未动: .user/ 下任何数据; package.json; git; 客户端文件; 老 renderer/pages/viewer/**
- 本条目不构成授权: 后续(运行验证 => 按反馈微调 => 其余阶段)动手前仍需按 .clinerules §3 请示 + 二次确认


已完成(v3.10 撤回 v3.9: 白名单去掉 X归档\X交割单学习): 用户 2026-10-04 表示"旧的都不要了,
E:\dev\simg\X归档\X交割单学习 这个白名单目录也不需要了", 并选择"只回退 viewerDir.js, index.html 不动"
- 受影响文件: src/server/helper/viewerDir.js(3 处, 回退到 v3.8 原状);
  doc/VIEWER_HTTP_PLAN.md(§7.0 白名单小节改写为"现状/撤回原因/v3.9 存档/副作用"; §11 追加 v3.10); log.md(本条目)
- 已完成(证据 文件:行):
  * viewerDir.js:163 const CANDIDATE_TYPES = ['目标行情', '交易记录'];  (去掉 path.join('X归档','X交割单学习'))
  * viewerDir.js:174-175 fs.readdirSync(root).forEach(function (type) { if (CANDIDATE_TYPES.indexOf(type) < 0) return;
  * viewerDir.js:209 result[type] = arr;  (不再用 path.basename(rel))
  * index.html 一行未动(用户明确要求): :93 硬编码 ['X交割单学习','目标行情','交易记录'] 保留
- 验证(实测, 非推断): 内存内用 @babel/core 转译真实 viewerDir.js(仅把 import viewerDb 换成 stub) + 真实调用
  listCandidates('E:\dev\simg', []) => types=["交易记录","目标行情"], counts={交易记录:88, 目标行情:100}(= v3.8 状态)
- 回退原因(用户表态): 非标名老图(如 X退学炒股\2018-09-交割单-N.png)不再处理 —— 它们不含"日期+上午/下午+时分秒",
  supplement() 解析失败 => 整目录进 bad; 且 v3.9 加的多级路径能力已无使用方
- 未做/不做(用户表态 + 未获授权): 未删任何文件(.png) / 未删 .user/images.json 或 .user/viewer/*.json 记录 / 未删 DB 行;
  history 里若已登记 X归档\X交割单学习\... 未清理(写 setting.json 需单独授权);
  未跑 npm run start / 未跑 webpack 构建 / 未打开页面手点; /img/ 收窄路由; web 构建 entry; 接口 9; 阶段 4 viewer 退役
- 未动: .user/ 下任何数据; package.json; git; 客户端文件; 老 renderer/pages/viewer/**
- 本条目不构成授权: 后续(若要清理 history / 跑运行验证 / 其余阶段)动手前仍需按 .clinerules §3 请示 + 二次确认


已完成(v3.11: viewer2 图片地址改走 HTTP, 复用 /file/?path=; 取消接口 12 /img/):
用户 2026-10-04 指出"服务端不用改吧, 以前的 file/ 路由不正是处理这个的吗" => 核实后确认无需新增 /img/, 按此落盘
- 受影响文件: src/renderer/pages/viewer2/main.js(loadDirData 内补 src 字段);
  src/renderer/pages/viewer2/index.html(:129 的 url 属性); doc/VIEWER_HTTP_PLAN.md(§7.0 第 1 行 + 新增"接口 12 已取消"小节
  + §3.1 接口 12 行 + §6-3 改判注记 + §11 v3.11); log.md(本条目)
- 已完成(证据 文件:行):
  * viewer2/main.js:377-382: (res.urls || []).forEach((v) => { v.src = `/file/?path=${ encodeURIComponent(v.f) }` })  // v.src 赋值在 :381
  * viewer2/index.html:129: url="{{ v.src }}"(原 url="file://{{v.f}}")
  * 服务端零改动(一行未动): 复用既有 route.js:44 app.get('/file/', file.get) + action/file.js:21-24 sendFile(decodeURIComponent(req.query.path))
- 决策(已取消项): 取消接口 12(新增 /img/ 收窄路由) —— 理由: /file/?path= 早已能出图(§6-3 已核实),
  /img/ 只剩"收窄权限"这一收益, 而 /file/ 仍被 reminder / todo / system2 / tags2 使用、短期不会关闭 => 收窄不彻底, 归阶段 4;
  viewerDir.js:244 的 urlPrefix 保留但客户端不再使用
- 验证状态更新(2026-10-04, 用户口述): 用户报"这个file路径修改 没问题, 测试过了" => v3.11 的取图改动已由用户人工测试通过
  (属用户口述, 无截图/日志等独立证据; 据此 v3.11 的"未实测"限定于落盘当时)
- 落盘当时的诚实标注(留档): 未跑 npm run start / 未跑 webpack 构建 / 未打开页面手点 => 本次改动的"真实取图"只有代码级证据
  (顺带: 因取消 /img/, express 中文 :param 解码这一风险点不再涉及; /file/ 路线是既有在用链路)
- 未做(未获授权): viewer/index.html:127 仍 file://(§0.1: 阶段 4 之前 viewer 一行不动); 权限收窄; web 构建 entry;
  接口 9 mark-quotation; 打包 .node; 阶段 4 viewer 退役; history 残留清理
- 未动: .user/ 下任何数据; package.json; git; 服务端文件(src/server/**); 老 renderer/pages/viewer/**
- 本条目不构成授权: 后续(跑运行验证 / 其余阶段)动手前仍需按 .clinerules §3 请示 + 二次确认


已完成(v3.12: 接口 8/9 落地 —— viewer2 的 fs 残留清零):
用户 2026-10-04 选 A 方向(阶段 3 收尾第 1 块) => 只读核实(attach-ctrl.js / viewer-api.js / route.js /
  libs/utils.js + 全库搜 utils.copy|utils.move|moveToTrash|markQuotation) => 出清单+diff => 用户"全部按推荐"确认 => 落盘
- 受影响文件: src/server/routes/action/viewer2.js(接口 8/9 + import path);
  src/server/routes/route.js(注册 2 条 POST); src/renderer/pages/viewer2/viewer-api.js(2 个封装);
  src/renderer/pages/viewer2/attach-ctrl.js(两处改 API + 删 path import + 删死代码);
  doc/VIEWER_HTTP_PLAN.md(§3.1 接口 8/9 行 + 新增落地契约小节 + §7.0 第 3 行 + §7 阶段 3 注记 + §9-7 + §11 v3.12); log.md(本条目)
- 已完成(证据 文件:行):
  * server/routes/action/viewer2.js:11  import path from 'path'
  * server/routes/action/viewer2.js:169-215  moveToTrash() —— trashPath = path.join(dirname, 'C', basename);
    目标存在 409(对齐 fs-extra move 默认不覆盖) / 源缺 404 / mkdirSync(recursive) + renameSync /
    跨盘 EXDEV => copyFileSync + unlinkSync
  * server/routes/action/viewer2.js:217-279  markQuotation() —— 改写规则逐行搬自 attach-ctrl.js:43-53
    (含 dayDir = pathArr[-2] 照搬不改); apply 假 => 干跑只回 distPath; apply 真 => copyFileSync +
    记录迁移(viewerDB.get(img,'img') -> 删 id/timestamp/tradeInfo -> 改 img -> viewerDB.set)
  * server/routes/route.js:120-121  app.post('/stock/viewer2/move-to-trash', viewer2.moveToTrash)
    / app.post('/stock/viewer2/mark-quotation', viewer2.markQuotation)
  * viewer2/viewer-api.js:141-148 moveToTrash(img); :157-164 markQuotation(img, apply)
  * viewer2/attach-ctrl.js:27 + :32  markQuotation 两段请求(干跑 -> confirm -> 执行);
    :47-49 moveToTrash(api.moveToTrash -> 成功后 api.del); :11 import path 已删(现 :11 是 api import);
    copyImageToDist 死代码已删; :9 import utils 保留(:72 / :78 / :83 仍在用)
- 决策(用户批准"全部按推荐"): 接口 8 不合并删记录; 接口 9 两段请求; dayDir 负索引 bug 照搬不改;
  路径前缀用 /stock/viewer2/ (更正文档 §3.1 早先写的 /stock/viewer/); import utils 保留
- 语义对齐(与改动前一致): fs-extra move 默认不覆盖 => 服务端 409; copy 默认覆盖 => copyFileSync;
  跨盘 => copy + unlink (【推断】fs-extra 默认值未核 package.json 版本, 故服务端写了显式检查而非依赖默认)
- 新增发现(本轮只读): ①接口 8 此前也未落地(route.js 的 viewer2 组原本无该路由, 文档只记了接口 9 未做);
  ②renderer/js/parentCtrl.js:117/:130 (reminder 页)同样调用 utils.copy / utils.move, 不属 viewer2 本次范围;
  ③doc/viewer2_web_compat_plan.md 的 §9 快照已过期(§2.2-7/8、§2.5 的"未做"已被 v3.5~v3.11 推翻) => 该文件本轮未改(未获授权)
- 验证: ⓐ语法: 用户授权后跑 `node + @babel/parser` parse 这 4 个文件 => 4 个 PARSE_OK + ALL_PARSE_OK(2026-10-04 实测);
  ⓑ静态: 4 个文件全部重读逐行核对通过(正则转义正确: [\\/] 与 ([\/\\]+)... 的反斜杠数量无误;
  attach-ctrl.js 的 \r\n 保留; 结构闭合无误)
- 未做(未获授权): npm run pro:renderer / npm run start / 页面手点 / 语法校验命令 => 本次改动无运行验证;
  web 构建 entry(viewer2 未进 web.config.js entry); libs/utils 的 os/electron 依赖(web 下必坏);
  /img/ 收窄; 打包 .node; 阶段 4
- 未动: .user/ 下任何数据; package.json; git; 老 renderer/pages/viewer/**; 既有 /file/ 路由; setting.json
- 本条目不构成授权: 后续(跑构建 + 页面验证、阶段 3 第 2 块 = 浏览器化、阶段 4)动手前仍需按 .clinerules §3 请示 + 二次确认

- 验证状态更新(2026-10-04, 用户口述): 用户报"很好, 测试正常" => v3.12 的接口 8/9(移回收站 / 标记行情)已由用户人工测试通过
  (属用户口述, 无截图/日志等独立证据; 【推断】含 npm run pro:renderer 构建 + 页面手点, 但用户未细述具体操作与范围)
  => 据此 v3.12 的"未实测"限定于落盘当时; 同批更新 doc/VIEWER_HTTP_PLAN.md 的 §3.1 契约 / §7.0 第 3 行 / §7 阶段 3 / §9-7 / §11 v3.12
- 仍未做(未获授权): web 构建 entry(viewer2 未进 web.config.js); libs/utils 的 os/electron(web 下必坏); /img/ 收窄; 打包 .node; 阶段 4 viewer 退役
- 本条目不构成授权: 上述"仍未做"各项动手前仍需按 .clinerules §3 请示 + 二次确认


已完成(v3.13: viewer2 进 web 构建 —— 方案 A 构建期替换 libs/utils):
用户 2026-10-04 授权"先只落盘 utils.web.js + 构建配置, 先别跑 pro:web" => 落盘 2 个文件, viewer2 源码零改动
- 受影响文件: src/libs/utils.web.js(新建); .build/webpack/web.config.js(3 处);
  doc/VIEWER_HTTP_PLAN.md(§7.0 "其他已核实" 新条目 + §7 阶段 3 注记 + §11 v3.13); log.md(本条目)
- 已完成(证据 文件:行):
  * src/libs/utils.web.js 已创建(新建文件): Electron 独有能力 no-op + console.warn
    (preview / showItemInFolder / openItem / open / select / selectDir / timer / activeTdx / activeFtnn /
    viewInTdx / viewInFtnn / toggleApp / addStock); 浏览器可实现: err/msg(console + window.alert),
    openExternal(window.open), getIp(-> null), sortByPinYin(localeCompare 'zh'); 需返回值的:
    fetch/copy/move/getStock/getStockNameFromScreen -> Promise.reject, setting -> {};
    顶部 import _utils from './_utils.js'(纯前端, 只依赖 moment) 并 ..._utils 展开
  * web.config.js:40  entry glob 加 viewer2:
    "renderer/pages/+(stock|monitor|memo|note|note2|rp|rp2|system2|tags2|viewer2|_test)/**/main.js"
  * web.config.js:68-76  plugins 内新增(插在 DefinePlugin 与 WebpackManifestPlugin 之间):
    new webpack.NormalModuleReplacementPlugin(/(?:^|[\\/])libs[\\/]utils(?:\.js)?$/,
      path.resolve(context, "libs/utils.web.js"))
    用替换插件而非 resolve.alias: 页面里是相对路径 import('../../../libs/utils'), alias 对相对请求不生效
  * web.config.js:204-210  externals 过滤条件加 `&& d !== "babel-polyfill"`
- 为什么(方案 A): viewer2 经 js/common.js 与 viewer2/*-ctrl.js 引用 libs/utils(顶层 os / electron /
  @electron/remote / shelljs), target=web 下必坏; 构建期替换后 Electron 端(renderer 构建)完全不受影响
  (与仓库既有 e-bridge 的"同模块名 / 双构建不同实现"同思路)
- babel-polyfill 例外(本轮新发现的唯一非注释使用): viewer2/main.js:5 `import "babel-polyfill"`;
  它在 package.json 的 dependencies 里 => 会被 web 的 externals 命中 => target=web 会生成对全局变量
  babel-polyfill 的引用, 浏览器里【推断】抛 ReferenceError: babel is not defined(静态推断, 未实跑);
  加例外后它被正常打包进 viewer2 的 chunk; renderer 构建的 externals 在 renderer.config.js(全部 deps 放行)
  => 不受此行影响
- 影响面(静态判定): web entry 白名单 10 个目录逐目录扫描 => 现有页面对 libs/utils / js/common.js /
  babel-polyfill 的引用全是注释 => 零影响; viewer2 源码一行未改(list-ctrl.js:7 / attach-ctrl.js:9 的
  libs/utils 与 main.js:5 的 babel-polyfill 均未删, 靠构建期替换 / externals 例外处理)
- 验证: 仅落盘后重读复核(web.config.js :36-46 / :60-82 / :186-215 与 utils.web.js 头部)
  => 3 处改动与新建文件内容均与 diff 一致; 未跑任何构建或命令(用户明确"先别跑 pro:web")
- 未做(未获授权): npm run pro:web / npm run start:web / 浏览器手点 / npm run pro:renderer 回归 /
  任何语法校验命令; /img/ 收窄; 打包 .node; 阶段 4 viewer 退役
- 不确定项(标【推断】): ⓐ babel-polyfill 走 externals 的具体产物代码(静态推断, 未实跑);
  ⓑ dist/web 现有 26 个 html 只核了存在性与时间戳(2026-10-03 15:33), 未逐页读内容
- 未动: .user/ 下任何数据; package.json; git; 老 renderer/pages/viewer/**; viewer2 源码
- 本条目不构成授权: 后续(跑 pro:web + 浏览器验证 + Electron 回归)动手前仍需按 .clinerules §3 请示 + 二次确认

- 验证状态更新(2026-10-04, 用户口述): 用户报"目前没有发现问题, 很成功" => v3.13 的构建配置改动
  (新建 src/libs/utils.web.js + web.config.js 三处: entry 加 viewer2 / NormalModuleReplacementPlugin /
  babel-polyfill 走 externals 例外)已由用户人工验证通过
  (属用户口述, 无截图/日志等独立证据; 【推断】含 npm run pro:web 构建 + 浏览器打开 viewer2 + Electron 回归,
  但用户未细述具体命令与功能点) => 据此 v3.13 的"未做任何运行验证"限定于落盘当时
  同批更新 doc/VIEWER_HTTP_PLAN.md: §7.0 "其他已核实" 条目 + §7 阶段 2 验收 + §7 阶段 3 注记 + §11 v3.13 行
- 仍未做(未获授权): /img/ 收窄; 打包 .node; 阶段 4 viewer 退役; 阶段 2/3 验收的逐项细核(用户未逐项细述)
- 未动: .user/ 下任何数据; package.json; git; 老 renderer/pages/viewer/**; viewer2 源码
- 本条目不构成授权: 上述"仍未做"各项动手前仍需按 .clinerules §3 请示 + 二次确认

已落盘(文档): 建立"会话工作流约定"(AI 协作流程优化) —— doc/AI_COLLAB_PLAYBOOK.md(新建) + AGENTS.md(追加 §7)
- 起因: 用户 2026-10-04 问"新开一个对话还是在旧对话里继续"; 给出流程优化建议后, 用户回"按你说的做, 落盘吧"
- 受影响文件: doc/AI_COLLAB_PLAYBOOK.md(新建); AGENTS.md(末尾追加 §7「会话工作流约定」精简版); log.md(本条目)
- 已完成(证据 文件:行):
  * doc/AI_COLLAB_PLAYBOOK.md(新建, §0-§9): 结论(按任务边界切会话) / 长会话四风险 / 开新or继续判定表 /
    三段式与安全切点(对齐·落盘·验证) / 三行开场模板 / 授权档位 0-4(默认 0) / 漂移体检 /
    收尾固定动作(=.clinerules §6) / 文档维护提案(未实施) / 变更记录
  * AGENTS.md:60-77 追加 §7: 开新vs继续 / 三行模板 / 档位 0-4 / 漂移体检 / 安全切点 + 指向 PLAYBOOK
- 关键约定(本轮定的东西): ①按"任务边界"开新对话, 不按时间; ②新对话三行开场模板;
  ③授权档位 0-4, 未声明默认 0; ④漂移体检=用户说"复述当前状态 + 已授权范围"时 AI 只复述不动手;
  ⑤三段式工作流每段结束 = 安全切点(可各自开对话)
- 已知不一致(主动暴露): AGENTS.md 开头声明"与 .clinerules 内容一致", 本次只在 AGENTS.md 加 §7,
  .clinerules 未同步 => 二者出现一处差异(已在 AGENTS.md §7 内标注; 是否同步 .clinerules 待用户定)
- 未做(未获授权): 同步 .clinerules; PLAYBOOK §8 的 §11 摘要化 / 归档; 任何 src/** 或构建改动
- 未动: src/**; .build/**; .user/**; package.json; git; doc/VIEWER_HTTP_PLAN.md(本轮未改)
- 本条目不构成授权: 上述"未做"各项动手前仍需按 .clinerules §3 请示 + 二次确认

已落盘(文档): 归档三份进度文档 + 规则解绑固定文档路径(不再每次会话读 VIEWER_HTTP_PLAN)
- 起因: 用户 2026-10-04 "VIEWER_HTTP_PLAN 里面的任务基本完成了, 这个就要记录完成了。除非有新的相关任务,
  否则就应该归档, 不需要每次会话都要读" => 授权"3a + 三份都归档 + 授权改 .clinerules"
- 受影响文件: doc/VIEWER_HTTP_PLAN.md; doc/viewer2_web_compat_plan.md; doc/viewer_db_plan.md;
  .clinerules(§6); AGENTS.md(§6 + §7 模板); doc/AI_COLLAB_PLAYBOOK.md(§0/§4/§7/§8/§9); log.md(本条目)
- 已完成(证据 文件:行):
  * doc/VIEWER_HTTP_PLAN.md:3-8 状态行改为"✅ 已收尾(已归档, 2026-10-04)" + 冲突裁决降级;
    :455-476 新增 §13「收尾结论与挂账项」(阶段结论表 5 行 + 挂账项 5 条 + 重开口径)
  * doc/viewer2_web_compat_plan.md:3-8 状态行改归档 + 标注"多处未做已被 v3.5~v3.13 落地/推翻"(据 v3.12 记录, 未逐条重核)
  * doc/viewer_db_plan.md:3 前新增归档标记行(原状态行已准确: §三A/§三B 均完成, 唯一遗留 = 打包缺 .node)
  * .clinerules §6 三处(落点 :45-49 / 开场 :53-55 / 预授权 :57): "本仓库 = doc/VIEWER_HTTP_PLAN.md"
    -> "当前活跃进度文档"(判据 = 顶部状态行含"进行中"); 无活跃文档 => 开场只读 log.md、收尾只写 log.md
  * AGENTS.md §6(:40-46) 同步上述三处; §7(:71) 三行开场模板同步
  * doc/AI_COLLAB_PLAYBOOK.md §0(:11-15) 新增「活跃/归档判据」; §4(:51) 模板; §7 落点; §8 状态注记; §9 变更记录
- 归档依据(我读到的): 阶段 1/2/3/5 已完成; 阶段 4(viewer 退役)未做
- 挂账项(未做; 未获授权): 阶段 4 viewer 退役; /img/ 权限收窄; 打包 better-sqlite3 的 .node;
  阶段 2/3 验收未逐项细核(用户口述); viewer2 源码残留 libs/utils / babel-polyfill(靠构建期屏蔽)
- 已知不一致(未消): AGENTS.md 与 .clinerules 的"内容一致"声明仍有 §7 一处差异(§7 只在 AGENTS.md; .clinerules 本次只改 §6)
- 未动: src/**; .build/**; .user/**; package.json; git; 三份归档文档的正文(只动顶部状态行 + 新增 §13)
- 当前活跃进度文档 = 无(AI_COLLAB_PLAYBOOK.md 是协作手册, 不算项目进度文档)
- 本条目不构成授权: 上述"挂账项"各项动手前仍需按 .clinerules §3 请示 + 二次确认

已落盘(规则): 新增「小步快跑 + 简短回复」一节 —— .clinerules §7 + AGENTS.md §8
- 起因: 用户 2026-10-04 反馈回复太长、不够简洁针对性, 要求缩小每次对话范围、拆成小步骤
- 已完成(证据 文件:行): .clinerules:63-68 新增 §7; AGENTS.md:80-88 新增 §8(两处文字相同, 编号各自顺延)
- 未动: src/**; .build/**; .user/**; package.json; git; doc/**
- 当前活跃进度文档 = 无(doc/viewer2_optimize_plan.md 仍是草案, 未落盘)
- 本条目不构成授权: viewer2 优化的 11 处定位已只读核实, 动手前仍需按 §3 请示 + 二次确认

viewer2 列表"每次刷新全量重拉"优化 —— 已只读定位 + 方案讨论, 用户 2026-10-04 表示"比我想的复杂, 我再考虑考虑, 先记录下来", 故暂停未落盘
- 已完成(证据 文件:行, 只读):
  * async loadDirData(dir) 全库仅 2 处调用 => src/renderer/pages/viewer2/main.js:334(viewer-close: 每次关大图整目录重拉) / main.js:441(_init 内, 由切目录 / refresh / reverse / toggleOrigin / onFilterByMarked 触发)
  * 服务端每次请求重扫目录 + 逐文件名解析 + 全量排序 => src/server/helper/viewerDir.js:143-158(listDir) / :219-249(getDir), 且无缓存(v3 起刻意删掉 _R 缓存, :8-10)
  * 客户端整块重渲染 => main.js:491 $list.icRender("list", urls); brick 内部 = html() + icCompile(true) + 30ms 延时(node_modules/@julienedies/brick/src/$extend/$extension.js:12-36), 无单行渲染 API
  * 记录 timestamp 在更新时被保留(helper/viewerDb.js:77-81 applyDefaults / :237 Object.assign 旧记录) => 不能当"更新时间水位", 服务端增量接口必须加列
  * 其它已定位项: clean 对 10 万+ 行逐条 fs.existsSync(routes/action/viewer2.js:142-146); markTag 弹窗每图一次 GET /stock/viewer2?img=(markTag-ctrl.js:60-62)
- 进行中(方案, 未落盘, 用户未确认): 目录级缓存 dirDataCache(key = 目录|isReverse|isOrigin), loadDirData 先查缓存; 仅"换目录(无缓存)"与"刷新数据"按钮触发请求; 标签变化时由 markTag-ctrl 广播新记录, main.js 就地更新缓存 + 只重渲染不发请求
- 未做: src/** 一行未改; 未跑构建; 未起页面; doc/viewer2_optimize_plan.md(用户先前要求建的任务文档)未建
- 未关闭项: ①isReverse/isOrigin 会换 key 仍会请求(排序在服务端) ②回收站/标记行情的缓存失效未定 ③首次打标签后服务端顺序变化, 缓存顺序需强拉才一致
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md(2026-10-04 建档, 顶部状态"进行中"; 本任务的所有细节/证据/方案都在该文档)
- 本条目不构成授权: 上述任何代码改动仍需按 §3 给清单 + diff 并二次确认

已落盘(规则): 把「写任务文档」从"收尾动作"升级为"每个会话的默认动作" —— .clinerules §6 + AGENTS.md §6(同步)
- 目标(用户原话 2026-10-04): "文档记录任务的目标, 状态, 进度, 背景, 这个是工作流程里最重要和不可或缺的一步, 默认每次都是。不要我每次提醒你。我记得之前已经提过这个要求了"
- 背景(为什么必须改): 上一轮我提交任务档案时, 只因"当时没有活跃文档"就只写了 log.md —— 根因是旧 §6 落点里的逃逸口
  "若没有活跃文档, 只写 log.md(要新建文档仍需按 §3 请示)"; 结果是 log 只有任务状态, 没有页面全貌, 下次会话必须重读全部代码
- 已完成(证据 文件:行):
  * .clinerules:41-60 §6 重写: 标题改为"任务文档记录 = 默认动作"; 新增「记录四要素 = 目标 / 背景 / 状态 / 进度, 缺一即视为未记录」;
    触发条件 = 任何一轮任务(含只读核查 / 纯讨论对齐 / 只给方案未落盘 / 只改文档); 无任务文档时**默认新建**;
    新增自检条:"若用户不得不提醒 ⇒ 视为本条已被违反, 立即补记并说明漏在哪一步"
  * .clinerules:67-70 预授权扩围: 旧"写当前活跃进度文档(无则仅 log.md)" => 新"写 doc/** 下任务 / 进度文档(含新建) + log.md 进度记录";
    新增例外: 删除 / 移动 / 大段重写已有文档内容仍按 §3 请示
  * AGENTS.md:37-50(§6 主体) / :54-55(预授权) 同文同步; 已读回核验, 两文件 §6 文字一致
- 未做: src/** 一行未改; 未跑构建 / 测试; .clinerules 侧 §7(会话工作流约定)仍未同步, AGENTS.md:65-66 的差异声明保持原样
- 未关闭项: ①"每个小改动也单独建 doc"未采纳 —— 本次属规则维护, 只记 log.md; 用户若要求"连规则小改也建 doc"再改 ②§7 是否同步进 .clinerules 仍未定
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md(本条目未动 viewer2, 该文档未变更)
- 本条目不构成授权: viewer2 的 Step 1(目录级缓存)仍待用户确认, 动手前按 §3 给清单 + diff

规则修正讨论(2026-10-04, 未落盘): 上一条 §6 改文方向有偏差, 待重写
- 用户指出(要点): 重点**不是**"每次会话都写一条记录", 而是"**任务一开始就建立该任务的任务文档**", 之后每一轮只更新这一份
  * 用户补充(2026-10-04): 关键是**是否存在一个明确的任务**; 一旦该任务已有任务文档(即便当初是用户提醒才建的), 就必须把任务的各种相关信息记进**该文档**, 而不是只写 log.md; 没有明确任务时才退化为 log.md 一句
  * 用户补充2(2026-10-04): **判不准就问** —— 不确定"这算不算一个明确任务 / 该不该新建任务文档"时, 先用一句话问用户; 不要自行跳过(漏记), 也不要自行新开一堆文档(泛滥)
- 状态: **已完成**(2026-10-04 落盘, 见下条)

已落盘(规则): §6 重写为「有明确任务 ⇒ 必须有任务文档, 并把任务信息持续写进去」—— .clinerules §6 + AGENTS.md §6(同文)
- 目标(用户原话 2026-10-04): 修正上一条 §6 改文的方向偏差 —— "不是每次会话都要记录, 而是一开始有没有建立相关任务文档";
  并明确"既然建了相关任务文档, 那你当然要记录任务的各种相关信息到该任务文档里"; 再补充"如果不确定是不是要建任务文档, 可以询问我"
- 背景: 上一版 §6 把"任务"与"会话"混为一谈(写成"每个会话的默认动作 / 每轮记录"), 与用户本意不符
- 已完成(证据 文件:行): .clinerules:41-77 与 AGENTS.md:37-72 的 §6 同文重写, 内容:
  ① 判定标准 = **是否存在一个明确的任务**(不是"每次会话");
  ② 四种判定: 已有任务文档⇒只更新它 / 尚未建⇒默认先建档再动手(属预授权, 不必按 §3 请示) / 无明确任务⇒log.md 一句 / **判不准⇒先问用户**;
  ③ 写进文档的内容 = **目标 / 背景 / 状态 / 进度** 四要素(缺一即视为未记录);
  ④ "必须落回该文档的时机": 建档 → 每轮推进 → 核查发现 → 用户新要求或纠正 → 方案变更;
  ⑤ 落点: 该任务文档为主 / log.md 流水并标注"当前活跃进度文档 = X" / 归档文档不再更新 / 同任务不新开第二份;
  ⑥ 保留原有四态、三态、开场读 log 末尾、预授权范围(含新建 doc/**)、§4 停记条款
- 未做: src/** 一行未改; 未跑构建 / 测试; .clinerules 侧 §7(会话工作流约定)仍未同步, AGENTS.md 中该节的差异声明保持原样
- 未关闭项: §7 是否同步进 .clinerules 仍未定
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md(本条目未动 viewer2, 该文档未变更)
- 本条目不构成授权: viewer2 的 Step 1(目录级缓存)仍待用户确认, 动手前按 §3 给清单 + diff
- 事实核对: doc/viewer2_optimize_plan.md 确实在本会话内建成(146 行, 顶部状态"进行中", log.md:817 有指针);
  但**不是一开始建的** —— 是在用户指出"看到你只更新了 log.md"之后才补建; 任务起点(上一会话)只有草案, 未落盘(log.md:815)
- 进行中(未落盘): 拟把 .clinerules / AGENTS.md §6 由"每轮记录"改为"任务先建档, 再开工": 标题改「任务先建档，再开工」、
  触发点改为"任务开始时(含只读核查 / 纯讨论)"、落点第①条改为"开始时就建 + 每轮更新这一份"并加"同主题不新开第二份"; 三处改文已发给用户, **尚未获确认**
- 未做: 规则文件本轮未再改; src/** 一行未动
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md(本条目未动 viewer2, 该文档未变更)
- 本条目不构成授权

viewer2 主任务·用户新发现(2026-10-04): `/stock/viewer2/dir` 的 `urls` / `map` 展开可搬到服务端; 另要求把该接口改成 GET
- 目标(用户原话): ①"这个接口的 res 包含了几个字段, 里面 urls, map 这两个字段, 在前端还要重新绑定, 这在服务器端就可以做"
  ②"获取目录这个接口, 我想改成 get 方法, 搞个 post 方法很奇怪, 之前的 get 方法好像是你留着做测试用了"
- 背景(现状, 任务文档 §3/§4 已核实): 客户端 loadDirData(main.js:374-393) 拿到裸数据后还要 ① 逐条拼 v.src(:380-382)
  ② bindViewerData(:307-322) 把 map 的 tags:[id]/system:[id] 换成对象(消费 GET /stock/system2 的 tagsMap/systemMap)
- 已完成: ①诉求已登记进 doc/viewer2_optimize_plan.md §7.4 + §10 变更记录; ②已向用户解释"同构"含义 —— 目录接口 map 若展开成对象,
  而写接口 POST /stock/viewer2 仍返回裸 id 数组, 就地更新缓存时会把对象覆盖成裸数组, 页面标签显示会坏; 故两接口对同一条记录必须同形态
- 未做(待用户授权只读核查): ①该接口是否还有其它消费方(老 viewer 页) ②是否存在遗留的 GET /stock/viewer2/dir(用户称"之前留着做测试")
  ③路由注册处 route.js:117-128 的现状 ④客户端 tagsMap 是否仍被 markTag 弹窗需要 ⑤响应体是否连 tradeInfo 一起展开
- 未动: src/**; .build/**; .user/**; package.json; git; 规则文件
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md(已更新 §7.4)
- 本条目不构成授权: 上述核查与任何代码改动(含 POST→GET)都要先获同意, 落盘前按 §3 给清单 + diff

viewer2 主任务·用户精确化(2026-10-04): dir 接口的"绑定"搬到服务端 —— **不展开 map**, 只把 map 记录挂到 urls 项上; 不再做 id→文本
- 用户原话: "服务端不展开 map 对象, 但是要把 map 数据直接绑定到 urls; urls 里面的数组项是一个图片对象, 把它对应的标签对象作为一个属性直接添加到图片对象中,
  这个操作现在是在客户端做, 是在 bindViewerData 函数, 不过 bindViewerData 函数里把标签 id 替换成了对应的文本, 这个替换成文本不需要做;
  v.src = /file/?path=... 这个语句也都可以在服务器完成"
- 已完成: 已登记进 doc/viewer2_optimize_plan.md §7.5 + §10 变更记录(本轮唯一落盘)
- 未做(待用户授权只读核查): ①新增属性命名 ②列表模板/大图操作条/markTag 是否依赖标签文本 ③tagsMap 是否仍被 markTag 弹窗需要
  ④与写接口 POST /stock/viewer2 的返回形态关系 ⑤路由 POST→GET(需查是否存在遗留 GET)
- 未动: src/**; .build/**; .user/**; package.json; git; 规则文件
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md
- 本条目不构成授权: 上述核查与任何代码改动都要先获同意, 落盘前按 §3 给清单 + diff

viewer2 主任务·只读核查完成(2026-10-04): dir 接口"绑定"搬到服务端的影响面
- 查过(证据): main.js:290-302/305-322/458-461, index.html:128-139, viewer-api.js:28-39, markTag-ctrl.js:60-65/100-120,
  markTag.html:5-9/17-36, viewerDir.js:36-58/219-249, action/viewer2.js:27-105, route.js:115-128
- 已完成: 结论已写进 doc/viewer2_optimize_plan.md §7.6 + §10 变更记录; 并更正 §7.5(:145-146)
- 关键结论: ①模板 index.html:131/134-137 与搜索 main.js:294-297 **依赖展开后的对象** ⇒ 客户端这步必须保留(用户同日更正),
  本次只改**数据来源**(dirDataMap[getImgKey(o.f)] -> 挂在该图片项上的属性)
  ②服务端**无需新数据源**: viewerDir.getDir(:234-241) 已按 getImgKey 建好裸 map, 本文件自带 getImgKey(:31-33)
  ③markTag 弹窗走自己的 GET /stock/viewer2?img=(markTag-ctrl.js:60-62) + markTag.html:5-9 的 /stock/system2, 与本次改动无关
  ④route.js:118 只有 POST /stock/viewer2/dir, **不存在遗留 GET /dir**; 用户所指疑似 action/viewer2.js:37-40 的
  GET /stock/viewer2?dir=(注释: 仅供对账/排查, 裸记录数组, 与列目录不同语义)
- 未做(待授权): 补读 main.js:120-290 确认 dirDataMap / getImgKey 无其它使用 ⇒ 再给清单 + diff
- 未动: src/**; .build/**; .user/**; package.json; git; 规则文件
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md(已更新 §7.5 / §7.6 / §10)
- 本条目不构成授权

viewer2 主任务·只读补充 + 落盘授权(2026-10-04)
- 用户答复: ①"viewer2 外没有引用"; ②"副作用只是做了一个访问记录, 没影响" -> action/viewer2.js:92-98 写 setting.viewer.imgDir **保留**
- 用户选择: "读 main.js:500-末尾, 然后落盘(副作用保留)" => 已获落盘授权(§7.7 的 5 文件 diff), 待读完尾部确认
- 已完成: doc/viewer2_optimize_plan.md §7.7(落地方案, 含 3 个未关闭项) 已落盘; §10 变更记录那行**被用户拒绝, 未落**
- 未做: 5 文件代码改动仍未落盘(本轮结束前执行); 运行验证未做
- 未动: src/**; .build/**; .user/**; package.json; git; 规则文件
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md
- 本条目不构成授权: 落盘范围仅限 §7.7 列出的 5 文件

viewer2 主任务·落盘完成(2026-10-04): dir 接口绑定搬服务端 + 平铺 _* + 删顶层 map + POST->GET
- 已完成(证据): 5 文件 9 处已改 —— viewerDir.js:243-257(挂 _tags/_system/_tradeInfo, 返回删 map);
  action/viewer2.js:72-88(body->query, 字符串布尔兼容); route.js:118(post->get, 位置在 /:id? 之前);
  viewer-api.js(getDir 改 jQuery GET + data); main.js(:20 删 getImgKey import, :67 删 dirDataMap 声明,
  :303-319 bindViewerData 改读 o._*, :370 注释, :381 删 dirDataMap = res.map)
- 自检: 全库搜 dirDataMap / res.map 在 src/** 已无残留; main.js:500-606 无 dirDataMap/getImgKey 引用
- 新发现(未做): src/renderer/pages/viewer2/imgKey.js 现全库无引用(仅 viewerDir.js:30 注释提到) => 是否删文件待用户定
- 未做: 运行验证(构建 renderer / 重启服务 / GET 冒烟) 未获授权; doc §10 那行变更记录被用户拒过, 未补
- 未动: .build/**; .user/**; package.json; git; 规则文件
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md(§7.5 / §7.6 / §7.7 / §8 已更新)

viewer2 主任务·新问题(2026-10-04): GET /stock/viewer2/dir 响应 1 秒多 —— 只读核查阶段
- 用户原话: "服务端响应这个请求 http://127.0.0.1:3300/stock/viewer2/dir?dir=E:\dev\simg\目标行情\2026-09&isReverse=true&isOrigin=true 持续了 1 秒多点, 有优化的地方吗";
  用户补充: "而在 listDir 的解析与排序 —— 这个地方确实消耗大, 我以前是用 json 缓存了结果"
- 已完成(只读核查, 证据): viewerDir.js:61-113(_sort —— :65-67 比较器内 +moment(a.d)/+moment(b.d) 每次比较都构造 moment;
  :90-103 isMerge 双循环 最坏 O(n^2)); :116-140(_sortByCodeAndDate —— lodash groupBy + 组内按 c 排序 + 组间 sort);
  :143-158(listDir —— readdirSync 全量重扫, isOrigin 时再 slice().sort(a.c-b.c));
  :36-58(supplement —— 每文件 2 次 regex + 2 次 replace + 1 次 moment 解析);
  viewerDb.js:208-222(getByDir —— img LIKE 前缀(两种分隔符各查一次) + 每行 rowToRecord(最多 3 次 JSON.parse) + isDirectChild 过滤)
- 已完成(交代): doc §7.8 初稿被用户拒绝, 未落盘; 上一条"新问题"log 条目因锚点重复写入失败, 本轮补上
- 未做(待授权): 读 viewerDb.js:120-180 的 selDir SQL + scripts/migrations/001_viewer_from_json.js 的建表/索引
  => 判定 LIKE 是否走索引(会不会全表扫 107,861 行); 以及是否允许加分段计时代码实测

viewer2 主任务·实测 + 落盘第 1 步(2026-10-04): _sort 比较器去掉 moment
- 用户原话: "只落第 1 步（_sort 字符串比较），我重启服务看降到多少"; 用户此前补充: "而在 listDir 的解析与排序 —— 这个地方确实消耗大, 我以前是用 json 缓存了结果"
- 已完成(实测, 手法: $env:ELECTRON_RUN_AS_NODE=1 + electron -e(本机 node ABI=115 装不上 electron-v132 的 .node), DB readonly=true;
  目录 = E:\dev\simg\目标行情\2026-09):
  png=7195; db 全表 107,876 行; 该目录记录 3622 条
  getByDir SQL = 7~9ms, EXPLAIN QUERY PLAN = "MULTI-INDEX OR + 2x SEARCH viewer USING COVERING INDEX sqlite_autoindex_viewer_1 (img>? AND img<?)" => **走索引, 非全表扫**
  (第一版 EXPLAIN 报 SCAN viewer 是我 ESCAPE 引号没构好导致的假阴性, 已作废)
  3 列 JSON.parse = 1.6ms; supplement 的 moment(fmt) x7195 = 57.9ms;
  _sort 比较器 +moment(a.d) n=7195 = **440.8ms** vs 同一排序改字符串比较 = **1.3ms**
  => 1 秒里的主因 = 排序比较器里的 moment; 其余: supplement ~58ms + isMerge/groupBy/readdirSync(未测) + 序列化
- 已完成(落盘): src/server/helper/viewerDir.js:64-69 —— images.sort 比较器由 +moment(a.d)-+moment(b.d) 改为 a.d 字符串比较
  (d 恒为定长 "YYYY-MM-DD" ⇒ 字典序 = 时间序); moment 的 import **保留**(supplement 仍在用)
- 未做(待授权): ② supplement 改原生 Date(省 ~58ms, 需先在真实文件名上逐值比对 d/c); ③ isMerge:90-103 / groupBy / readdirSync 分段计时;
  doc §7.8(用户拒绝过那一稿, 至今未记)
- 【验收】用户 2026-10-04 口述: "很好，改善明显"—— 重启服务后 GET /stock/viewer2/dir(dir=…\目标行情\2026-09, isReverse=true&isOrigin=true)
  的耗时改善已由用户实测确认【证据 = 用户口述, 未取到毫秒数】⇒ src/server/helper/viewerDir.js:64-70 去 moment 这一步 **已完成并验收**
- 未做(待授权): 把实测表 + 本次验收写进 doc/viewer2_optimize_plan.md §7.8(等用户点头); ② supplement 原生 Date; ③ isMerge/groupBy/readdirSync 分段计时
- 本条目不构成授权
- 未动: .build/**; .user/**; package.json; git; _test/**; 规则文件
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md
- 本条目不构成授权
- 未动: src/**; .build/**; .user/**; package.json; git; 规则文件
- 本条目不构成授权
- 本条目不构成授权

viewer2 主任务·方案定稿(2026-10-04): dir 接口把裸记录平铺到图片项上, 加 `_` 前缀
- 用户原话: "item.rec = map[getImgKey(item.f)]; 这个可以继续拆成 item.tags=...; item.system....; item.tradeInfo=...." +
  "服务器端的 tags 属性加个 _ 前缀, item._tags"
- 定稿: 服务端 item._tags = rec.tags / item._system = rec.system / item._tradeInfo = rec.tradeInfo(均为**裸值**, 不挂整条 rec);
  客户端 bindViewerData 只把**读取来源**从 dirDataMap[getImgKey(o.f)] 换成 item._*, 加工结果照旧写 o.tags/o.system/o.tradeInfoText
- 已完成: 已写进 doc/viewer2_optimize_plan.md §7.5(:142-146) + §7.6(待定项 ④ 二次绑定风险 => 已由 `_` 前缀解决) + §10
- 未做(待授权): 补读 main.js:120-290 等(确认 dirDataMap / getImgKey / tradeInfoText 的其它使用) => 再给清单 + diff
- 未动: src/**; .build/**; .user/**; package.json; git; 规则文件
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md
- 本条目不构成授权


viewer2 主任务·新问题只读定位(2026-10-05): 页面初始化发 2 次 GET /stock/viewer2/dirs
- 用户原话: "页面初始化，发现页面有两个 http://127.0.0.1:3300/stock/viewer2/dirs 请求"; 用户授权档位 = 只读定位(main.js 启动段 + historyModel.js + viewer-api.js)
- 已完成(只读定位, 证据 = 读到): 根因 = 启动时 loadDirs() 被调用了 2 次
  * main.js:583 historyModel.init(viewerVm.history || []) -> historyModel.js:39-42 init 调 this.cb() -> :13-16 cb 调 this._cb()
    -> 命中 main.js:566 注册的 change 回调 -> 回调末尾 :573 scope.loadDirs() = 第 1 个请求
  * main.js:594 scope.loadDirs() = 第 2 个请求(注释写"首次拉", 实为冗余: on("change") 是单回调覆盖且 init 无条件 cb())
  * viewer-api.js:82-84 listDirs() 无缓存/无在飞去重 => 两次都是真请求
  * 另两处会发 /dirs 的点(本次不涉及): main.js:500 addDir / :533 remove, 均经 change 回调
- 已完成(落档): doc/viewer2_optimize_plan.md 新增 §7.9(结论 + 证据 + A/B/C 三方案)
- 未做(未获授权): 修 —— A 删 main.js:594 / B loadDirs 在飞去重 / C 两者都做
- 更新(2026-10-05, 用户口述): **A 已由用户自行修改**("我已经按A修改了")【未核实: 本轮未读 main.js 复核】;
  B 未做 —— 用户原话"但是B，我没有理解" => 本轮只做 B(在飞去重)的原理说明, 不落盘; C 亦未做
- 决定(2026-10-05, 用户否决): **B 不做** —— 用户原话"B有点过度设计了，非正常使用场景" => C 随 B 作废;
  本项修法以 **A(删 main.js:594)** 收尾; doc/viewer2_optimize_plan.md §7.9(:237-239) + §8(:260) 已同步
- 未动: src/renderer/**; src/server/**(本轮只读); .build/**; .user/**; package.json; git; _test/**; 规则文件
- 未动: src/**; .build/**; .user/**; package.json; git; _test/**; 规则文件
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md
- 本条目不构成授权


端口可配置化--只在 src 内只读定位(2026-10-05)
- 用户原话: "只查看仓库src目录，当前项目服务器端口是3300，我想改成可配置性"; 授权 = 只读 src/**(+ .clinerules §6 预授权: 读 log.md / doc/**、写 doc 与 log.md)
- 已完成(只读定位, 证据 = 读到): src 内端口相关共 8 处 ——

端口可配置化--方案修订(路 A + 精简) + 落盘 + 验证(2026-10-05)
- 用户原话: "但我记得我基本不用根json，根 json 是备份，libs 里的 json 是实际用到的"; 选定项 = "路 A + 精简：连我加的 readRuntimeConfig() 一起撤掉，端口只来自 libs 那份 + 3300 兜底";
  追加指示: "json 里 继续使用 \"server\": { \"port\": 3309 }, 这个不用改"
- 已完成(落盘, 仅 1 文件): src/libs/config.js —— 删 :6 `import fs from "fs";`; 删 readRuntimeConfig() 及其调用(原 :14-29, 16 行, 含 const runtimeConfig);
  :19 改 `const rawPort = (config.server && config.server.port) || config.SERVER_PORT;`(兼容大写 SERVER_PORT); :20 `Number(rawPort) || 3300`
- 已完成(验证 3 项, 证据 = 实测/读到): ① 读回 src/libs/config.js:1-40 —— 无 fs / 无 runtimeConfig, :11 ROOT_DIR 原位, :23-31 下游路径不变, :45 SERVER_PORT 在 spread(:34) 之后覆盖
  ② src 全量检索 readRuntimeConfig|runtimeConfig = 0 命中; config.js 内 `fs.` = 0 命中  ③ node 实测: raw= 3309 => SERVER_PORT= 3309, LOAD_PROTOCOL=http://localhost:3309
- 已完成(背景核实, 证据 = 读到): 根 json 在本轮之前"只写不读" —— 唯一写者 src/libs/get-baidu-token.js:40-42(token 刷新回写);
  新 token 进程内无人读回(src/libs/baidu-ocr.js:13 取内置那份, :56-58 只改内存变量) => 根 json 实为人工备份/比对, 与用户判断一致
- 已完成(只读 git 核查, 同任务上一轮, 本轮未重复执行): 两份 config.json 均被 .gitignore:35(裸模式)忽略且从未提交(check-ignore / status --ignored / ls-files / log --all 四项)
- 已完成(落档): doc/port_configurable_plan.md —— 顶部状态行改写; 新增 §3.0(最终定稿)并把 A 版三级优先级划删; §3.4 项 4(打包读不到根 json)作废; §3.1 标题"未落盘"改为"已落盘";
  §4 新增 3 条(落盘验证/git 核查/撤销项) + 旧"未做/下一步/未关闭项①"三项划删; §5 新增本轮 1 条
- 撤销/被否: 运行时读根 config.json 的 readRuntimeConfig()(用户判定根 json 仅作备份) => 失去"改端口免重新构建"的能力(取舍已确认)
- 未做: 跑构建 / 启动 / 语法校验(用户"我自己测试"); 未动两份 config.json(用户明确指示不用改)
- 下一步(未获授权): 用户自测(改 src/libs/config.json 的 server.port 后重新构建, 看 http://localhost:<port> 是否生效)
- 改动文件: src/libs/config.js; doc/port_configurable_plan.md; log.md
- 未动: 根 config.json; src/libs/config.json; src/server/**; src/renderer/**; .build/**; .user/**; package.json; git; _test/**; 规则文件
- 当前活跃进度文档 = doc/port_configurable_plan.md
- 本条目不构成授权
  * src/libs/config.js:14 const SERVER_PORT = 3300; :16 LOAD_PROTOCOL = http://localhost:${SERVER_PORT}; :41 导出 SERVER_PORT
  * src/libs/config.js:9,30 import ./config.json 并被 {...config} spread, 但 SERVER_PORT 字面量写在 spread 之后 => 在 config.json 里写同名键无效(会被覆盖)
  * src/server/index.js:18 const SERVER_PORT = 3300 (仅 start(port) 兜底; main.js:32 已传 config.SERVER_PORT)
  * src/libs/stockUrl.js:16 硬编码 http://localhost:3300/web/stock_c.html
  * src/renderer/pages/stock/c/main.js:56 硬编码 http://localhost:3300/web/stock_concept.html
  * src/renderer/pages/stock/index/index.html:17-19 三处 //127.0.0.1:3300/xxx.html (静态 HTML 硬编码)
  * 既有正确范式: src/renderer/pages/index/tool-bar-ctrl.js:48 用 config.SERVER_PORT => 改造模板
- 已完成(只读定位): 全量 grep 递归 src(模式 3300|127.0.0.1|localhost) => 除上述外 src 内无其它端口硬编码
- 已完成(建档): 新建 doc/port_configurable_plan.md (顶部状态 = 进行中), 内含 目标/背景证据/进度四态/A·B·C 三方案
- 未做(未获授权): src/** 任何改动; 方案 A 依赖的 src 之外核实(根 config.json 是否存在、webpack DefinePlugin/devServer 端口、package.json、.user/setting.json 是否存过带端口绝对 URL)
- 未关闭项: 方案 A(单一来源 + 运行时配置, html 改相对路径; 推荐) / B(环境变量·启动参数) / C(仅集中化到 config.SERVER_PORT) 待用户选定
- 未动: src/**; .build/**; .user/**; package.json; git; _test/**; 规则文件; doc/viewer2_optimize_plan.md(viewer2 任务本轮未动, 状态不变)
- 当前活跃进度文档 = doc/port_configurable_plan.md (本任务); viewer2 任务文档本轮未更新
- 本条目不构成授权

端口可配置化--方案 A 定稿 + diff 草案(2026-10-05, 同一任务, 续上一条)
- 决定(用户选定): **方案 A** = config.js 从运行时 <ROOT_DIR>/config.json 读 server.port, 三级回落(运行时 > 内置 config.json.SERVER_PORT > 3300)
- 已完成(补充只读核实, 证据 = 读到):
  * fs 在 renderer 打包中可用 => src/renderer/pages/csd/main.js:22 / viewer/main.js:21 / review/main.js:25,26 已直接 import jsono(依赖 fs)
  * stock/c 与 stock/index 均为 electron renderer => 其 index.html:9 / :8 含 /set_node_modules_path.js(由 src/server/index.js:38 提供) => import config 安全
  * stockUrl.js 唯一调用点 = src/renderer/pages/index/view-stock-ctrl.js(electron 页)
  * src 顶层只有 libs/main/renderer/server => 无 src/web/; /web/*.html 与 淘县*.html 在 src 之外
  * renderer 页 import config 的约定: src/renderer/pages/index/tool-bar-ctrl.js:10 = '../../../libs/config'; 4 级回溯先例 = stock/diary/main.js:26
- 已完成(草案, 未落盘): 5 文件完整 diff 已提交用户 —— config.js(三级回落+ROOT_DIR 上移) / server/index.js:18(→config.SERVER_PORT) / stockUrl.js:16(→config.LOAD_PROTOCOL) / stock/c/main.js:56(同) / stock/index/index.html:17-19(→根相对 /xxx.html); 已写入 doc/port_configurable_plan.md §3.1
- 决定(口径修正): html 改**根相对路径**(/xxx.html)而非普通相对路径 —— 原绝对 URL 指向服务器根, 普通相对路径会落到页面目录 => 404
- 否决(原因): 用 .user/setting.json 承载端口 => 循环依赖(src/libs/setting.js:9 import config, :11 顶层即取 config.USER_DIR)
- 未做(未获授权): src/** 任何改动(含上述 5 文件 diff 草案, 等用户二次确认); src 外只读核实(根 config.json 是否存在、package.json 脚本/入口是否另有写死端口、.user/setting.json 是否存过带 3300 的绝对 URL)
- 未关闭项: 上述 diff 草案的二次确认; 【假设未核实】运行时承载文件 = <ROOT_DIR>/config.json(依据 get-baidu-token.js:40 + config.js:12 注释)
- 未动: src/**; .build/**; .user/**; package.json; git; _test/**; 规则文件; doc/viewer2_optimize_plan.md
- 当前活跃进度文档 = doc/port_configurable_plan.md
- 本条目不构成授权

端口可配置化--src 外与 .build 端口全盘点(2026-10-05 第 2 轮, 只读, 同一任务, 续上一条)
- 本轮授权: 用户授权读 src 外相关文件 + .build/, 并提示"开发构建也涉及到端口"; 仍**未授权任何落盘**
- 已完成(证据 = 读到):
  * dev/构建侧端口全盘点: 9081 = .build/webpack/dev-runner.js:178(devServer.port) + .build/webpack/renderer.config.js:120(HMR client '...&port=9081') **两处必须一致**; 5858 = .build/webpack/dev-runner.js:214('--inspect=5858'); 8090 = .build/webpack/web.config.js:84,118,139 + web-dev-runner.js:68(声明但未被使用)/133 + web.front.config.js:62,91 + web.server.config.js:61,90; 3301 仅 .build/webpack/web.config.js:29 陈旧注释
  * 根 config.json **存在**(458B): 仅 api.{baidu,tushare} + dir.randomBgImg, **无 server 键** => 方案 A 承载文件假设成立, 新增 server.port 零行为变化
  * src/server/server.js 仅 `server.start()`(无参) => web 分支(npm run start:web -> dist/web/server.js)回落 src/server/index.js:18 的 3300 => 该处改 config.SERVER_PORT 是**必须**非可选
  * 两条端口链路互不依赖: dev-runner 用 WebpackDevServer(9081) 只作 HMR/静态且 devMiddleware.writeToDisk=true, 页面仍由 app 内 express 在 3300 提供 => 改 app 端口不破坏 dev
  * package.json scripts 内无端口(--inspect 在 dev-runner.js); .build/build.js、.vscode/** 均无端口命中
- 已完成(数据安全验证, 实测布尔): .user/setting.json 及 .user/ 下 images/SEL/viewer/viewerMap/viewerMap_R/hot/warn/todo/reader.json 全部 localhost=False 127.0.0.1=False :3300=False http://=False => **改端口不破坏既有数据**; viewer.json 等 248 处 "3300" 字样经抽样核实为时间戳/ID(如 id_1790701330081_...)误报, 非 URL
- 未做(未获授权): 应用侧 5 文件 diff 落盘(src/**); dev 侧 6 个 .build 文件的任何改动; 跑任何构建/验证命令
- 未关闭项: (1) 应用侧 diff 待二次确认; (2) dev/构建侧端口(9081/5858/8090)是否纳入可配置 —— 待用户选 A'/B'/C'(见 doc §3.5); (3) 【推断, 未核实】打包后根 config.json 不在 build.files(仅 dist/**/*) => 打包产物读不到运行时配置
- 未动: src/**; .build/**; .user/**; package.json; git; _test/**; 规则文件; doc/viewer2_optimize_plan.md
- 当前活跃进度文档 = doc/port_configurable_plan.md
- 本条目不构成授权

端口可配置化--范围定案: 构建侧不纳入(2026-10-05 第 3 轮, 同一任务, 续上一条)
- 决定(用户原话): 「构建侧不纳入，但方案保存备用；只做应用端口」=> 范围 = B'(即原方案 A), 仅改 src 内 5 个文件; .build/** 本次不动
- 已完成(文档): dev 侧 A'/C'/D' 三选项以"留档备用"形式保存在 doc §3.5(标题已改为【已定：不纳入】); doc 状态行/§4 进度同步
- 已完成(本轮): 重读 5 个待改文件原文, 用于向用户复核最终 diff
- 未做(未获授权): src/** 5 文件落盘; 跑任何构建/验证命令
- 下一步(未获授权): 用户对 5 文件 diff 二次确认(明确"执行/可以改") => 落盘 => 按用户指定跑验证
- 未关闭项: 【推断, 未核实】打包后根 config.json 不在 build.files(仅 dist/**/*) => 打包版回落内置 3300
- 未动: src/**; .build/**; .user/**; package.json; git; _test/**
- 当前活跃进度文档 = doc/port_configurable_plan.md
- 本条目不构成授权

端口可配置化--落盘(2026-10-05 第 4 轮, 同一任务, 续上一条)
- 用户原话(授权): "落盘，但我自己测试，你不要跑其它的" => 授权 = 写 src 内 5 文件; 明确禁止跑任何构建/测试命令
- 已完成(落盘, 证据 = 写入后逐处读回):
  * src/libs/config.js:6 import fs; :12 ROOT_DIR 上移; :17-27 新增 readRuntimeConfig()(renderer 直接 return {}; 文件缺失/JSON 非法/无 server.port 一律静默回落)
    :34 DEFAULT_SERVER_PORT = 3300; :37-38 三级优先级(runtimeConfig.server.port > config.SERVER_PORT > 3300) + Number() 兜底; :40 LOAD_PROTOCOL 不变
  * src/server/index.js:18 const SERVER_PORT = config.SERVER_PORT (原硬编码 3300)
  * src/libs/stockUrl.js:6 新增 import config from './config'; :18 => `${ config.LOAD_PROTOCOL }/web/stock_c.html?code=${ code }`
  * src/renderer/pages/stock/c/main.js:15 新增 import config from '../../../../libs/config'; :58 => `${ config.LOAD_PROTOCOL }/web/stock_concept.html?name=${ concept }`
  * src/renderer/pages/stock/index/index.html:17-19 三处 //127.0.0.1:3300/xxx.html => 根相对 /xxx.html
- 已完成(链路复核, 证据 = 读到): src/libs/config.js:73-76(原有代码) renderer 分支 cfg = app.SHARED_CONFIG => 端口由主进程算出后下发渲染进程, 故 stockUrl.js / stock/c/main.js 自动跟随;
  src/renderer/pages/index/tool-bar-ctrl.js:48 原本即 config.SERVER_PORT => 无需改
- 已完成(文档): doc/port_configurable_plan.md 顶部状态行 + 授权行 + §4 进度四态(落盘证据/链路复核/未做/下一步/未关闭项) + §5 变更记录 —— 全部同步完成
- 未做(用户要求): 跑任何构建/启动/语法校验命令 —— 用户原话"我自己测试"
- 未做(范围外): .build/** 任何改动; 根 config.json 未加 server 键(用户自行配置即可生效, 代码侧无需再改)
- 未关闭项: 【推断, 未核实】打包产物 build.files 仅 dist/**/* => 打包后读不到根 config.json, 回落 3300
- 未关闭项: data/** 内历史 http://127.0.0.1:3300/... 文本是否被代码消费【未验证】—— 用户 2026-10-05 指示"不要查 json", 调查已停止, 不作为结论
- 未动: src/**(本轮仅按 diff 改上述 5 文件); .build/**; .user/**; data/**; package.json; git; _test/**; 规则文件; doc/viewer2_optimize_plan.md
- 当前活跃进度文档 = doc/port_configurable_plan.md
- 本条目不构成授权

端口可配置化--构建报错 + 代码全部回撤(2026-10-05 第 5 轮, 同一任务, 续上一条)
- 用户原话: "构建报错"(随后贴出前端构建 4 条错误) → "代码修改，我全部回撤了，先这样，你更新下文档"; 本轮授权 = 仅写 doc/** 与 log.md(§6 预授权), 未碰 src
- 已完成(记录, 证据 = 用户提供的报错文本): frontend (webpack 5.99.9) compiled with 4 errors ——
  ① ./src/libs/config.js 7:0-24 Can't resolve 'path'; ② ./src/libs/jsono.js 10:0-20 Can't resolve 'fs'(父链 @ ./src/libs/config.js 8:0-31);
  ③ ./src/libs/jsono.js 11:0-24 Can't resolve 'path'(父链同上); ④ stock_c.js from Terser plugin: Unexpected character '@' [external var "@electron/remote":1,0];
  第 1~3 条的共同父链 = @ ./src/renderer/pages/stock/c/main.js 8:0-45 46:24-44
- 已完成(分析, 【推断】仅按报错文本反推; **未读任何文件、未跑任何命令**): 本轮新增的 renderer 侧 import config 把 src/libs/config.js(顶部 :7 path / :8 jsono→fs,path) 拉进 frontend 包,
  webpack 5 不再 polyfill node 核心模块 ⇒ 3 条 Module not found; 第 ④ 条与前者不同源, 改动前是否已存在未验证
- 已完成(回撤, 用户执行, 我方未核实): 用户"代码修改，我全部回撤了" ⇒ src 内本轮全部改动(第 4 轮落盘的 5 文件 7 处 + config.js 精简版)按用户陈述已回撤;
  **我方未读 src 复核**(当时档位 0) => 回撤后的实际代码状态 = 未核实
- 未做: 本轮全程未跑任何构建/启动/语法校验命令; 回撤后构建是否通过 —— 未验证;
  pages/index/tool-bar-ctrl.js 原本就 import config 却不报错的矛盾点 —— 未查(需读 .build/webpack/**)
- 下一步(未获授权): 若重启该任务, 先解决"renderer 侧不能整包 import 带 fs/path/jsono 的 config.js"; 需授权只读清单 = src/libs/config.js, src/libs/jsono.js,
  src/renderer/pages/stock/c/main.js, src/libs/stockUrl.js, .build/webpack/*.config.js(frontend 链), package.json(构建命令)
- 已完成(落档, 本轮): doc/port_configurable_plan.md —— 顶部状态行改为"暂停/代码已全部回撤"; §3.0 标注"未生效, 仅留档"; §4 :128 与 :142 两条落盘记录标【已回撤】;
  §4 :146~:147 两条加"已作废"标记; 新增"记录报错/回撤/未做/下一步"4 条 + 新章节 §4.1(报错逐字摘录 + 根因【推断】 + 4 个可选方向 + 待澄清点); §5 新增收尾 1 条
- 改动文件(本轮, 仅文档): doc/port_configurable_plan.md; log.md
- 未动: src/**(全部由用户回撤, 我方未碰); 根 config.json; src/libs/config.json; .build/**; .user/**; data/**; package.json; git; _test/**; 规则文件
- 当前活跃进度文档 = doc/port_configurable_plan.md
- 本条目不构成授权

## (2026-10-05) viewer2 客户端缓存 —— 讨论 + 口径确认（本轮系上一任务的延续，不改本标题下的历史记录）

- 已完成(用户口径确认, 本轮): 用户原话 **"我想在本地客户端保存请求的数据，除非发生切换目录、数据反转，按原始时间排序变更，都不发起新请求"**
  ⇒ 与 doc/viewer2_optimize_plan.md §7.2 已议的 key = `目录|isReverse|isOrigin` **一致**（即用户此前说"再考虑考虑"的那版 Step 1 现被采纳）；
  复杂度评估（我方给出, 属评估非实测）：不高 —— 改 2 个文件（viewer2/main.js、viewer2/markTag-ctrl.js）、**服务端 0 改动**、约 30~50 行
- 已完成(用户发现, **未核实**): 用户原话 **"我发现无效请求主要就是这里触发，scope.resetTheFilter"**（背景："很多次数据没有任何变化，也会重新发起 api.getDir 请求"）
  ⇒ 已记入 doc/viewer2_optimize_plan.md §7.3 新增第 5 条（标【未核实】，含待核实清单：定义 / 全部调用点 / 是否触发 scope.init 字符串入口）
- 已完成(我方给出、**尚未落盘**的 3 个必须配套项): ① 缓存须存"干净快照/深拷贝"（现链路会改写 tags、补 src、动数组顺序）；② 关大图(main.js:334)不再重拉 ⇒ 必须同时做标签就地更新（markTag 成功回调 → viewer-record-changed → 只重渲染当前列表）；③ 失效点清单（moveToTrash / markQuotation / clean / 外部改盘）
- 已完成(文档): doc/viewer2_optimize_plan.md §7.3 新增第 5 条(:120)
- 未做: 客户端缓存 **零代码落盘**（src/** 一行未动）；`resetTheFilter` **未读**；运行验证未做
- 未关闭: 磁盘持久化缓存（用户提过"以前是用 json 缓存了结果"）是否要做 —— 我方建议内存版先跑顺再评估
- 下一步(**未获授权**): 只读核实 `resetTheFilter` 的定义与全部调用点 → 再出"文件清单 + 每处改什么 + diff"
- 改动文件(本轮): src/renderer/pages/viewer2/main.js(7 处) + doc/viewer2_optimize_plan.md + log.md —— **服务端 src/server/** 零改动**
- 未动: src/server/**; src/renderer/pages/viewer2/{index.html, list-ctrl.js, attach-ctrl.js, markTag-ctrl.js, viewer-api.js}; .build/**; .user/**; data/**; package.json; git; _test/**; 规则文件
- 追加(我方只读核实, 本轮): `resetTheFilter` = 页面“重置”按钮的处理函数(viewer2/index.html:72) → 定义 main.js:241-245 → onFilterByInput(:219-227) 的 else 分支 → **scope.init() 发请求**;
  另核出 4 个同类“过滤态变化却请求”点 = main.js:197 onFilterByMarked / :209 onFilterByTag / :225 onFilterByInput / :236 search; 用户方案下这三类可改本地 _init(过滤结果)(全量仍在 scope.urls) ⇒ 已写入 doc §7.3 新增第 5/6 条
- 已核实(读 main.js:296-500, 本轮): ① scope.init() 无参 → _init(undefined) → 目录分支(:426-441) → dir=dir||scope.imgDir → api.getDir(:437) 请求 ⇒ “清过滤也整目录重拉”确凿;
  ② _init 数组分支 :418 `scope.urls = urls` 直接赋值, 而调用方传的是过滤子集(:213/:222/:233)或单日子集(:355/:363/:476) ⇒ **scope.urls 不保证全量**, 故“清过滤零请求”需先另存 scope.allUrls
- 新发现(【读到】, 本轮): ③ viewer-close 回调(:329-339) `await loadDirData(scope.imgDir)` **未接收返回值** ⇒ 结果被丢弃, 之后 bindViewerData/_init 用旧数组 ⇒ **关大图这次请求对页面无影响**(最频繁的一次纯无效请求); 【推断】若 markTag-ctrl 未就地改 scope.urls, 则“关大图后看不到刚打的标签”(未核实);
  ④ :461 `filterInput=''` 后紧跟 :463 `if (filterInput)` ⇒ :463-465 死代码
- 未做: 以上仅为只读核查, src/** 一行未改; 运行验证未做
- 已完成(代码落盘, 用户当轮授权, 只改 1 个文件): src/renderer/pages/viewer2/main.js 【**文件清单 = 就这一个; 服务端 0 改动**】
  ① `:66-67` 新增 `scope.allUrls` 语义注释; ② `:197` onFilterByMarked → `_applyFilter()`; ③ `:203-216` onFilterByTag 两分支合并后 → `_applyFilter()`(撤掉原来基于“已过滤的 scope.urls”的二次过滤);
  ④ `:219-222` onFilterByInput → `_applyFilter()`(原 else 分支就是“数据没变也请求”的正源); ⑤ `:225-228` search → `_applyFilter()`; ⑥ `:294-318` 新增 _applyFilter();
  ⑦ `:470` 目录分支新增 `scope.allUrls = urls`(bindViewerData 之后、标记过滤之前)
- 回读核对(已做): 四处入口已改; _applyFilter 就位; 剩余 scope.init( 仅 :176 refresh / :187 reverse / :193 toggleOrigin / :521 :533 :540 :543 目录切换 / :606 启动 —— 全部属用户方案允许请求的事件
- 未做(用户当轮明确不动): :332 关大图回调(“关掉大图的回调不用动”)、:461-465(用户原话“是我测试用, 留着”)、viewForDay(:353-356 既有行为)
- 未做(运行验证): 未跑语法校验/构建/页面手点 ⇒ “5 个入口不再发 /stock/viewer2/dir” 仅为代码级结论, 未经实测
- 已完成(文档): doc §7.2 标题 → “子集已落盘，其余已放弃” + 2026-10-05 落地记录(含用户放弃原话); §7.3-6 改法行 → 已落盘; §8 快照 :259/:264→两行/:265(其余=已放弃)/:266(Step 2 前提已放弃)/:276(下一步 ② 标已放弃)
- 用户决定(2026-10-05, 原话): “去除了无效的请求后，之前讨论的其它修改意义不大了，可以放弃。等我测试 ok，第一条子任务就算完成了” ⇒ **Step 1 其余部分(dirDataCache 整体缓存 / :332 关大图不再请求 / viewer-record-changed 就地更新) = 已放弃**; Step 2(回收站·标记行情的缓存失效)随之失去前提(文档标“未做·前提已放弃”)
- 状态: 第一条子任务 = “过滤态本地化” —— **代码已完成并落盘, 待用户手点验收**; 我方运行验证未做(未构建 / 未手点 / 未跑语法校验)
- 自查(已完成): ① 回读 7 处改动确认写入; ② 剩余 `scope.init(` 仅 refresh/reverse/toggleOrigin/目录切换/启动 ⇒ 符合用户方案; ③ 字节级自查: CR=621 / LF=621 ⇒ **行尾全为 CRLF(无混用)**, BOM=0(该文件本就无 BOM) —— 我上一轮口头报的“26 处 LF”是测量命令本身误差, 在此更正
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md
- 本条目不构成授权


已完成(代码落盘, 用户当轮授权; 文件清单 = 1 个): src/renderer/pages/viewer2/main.js
- 诉求: ① "关大图后图片列表里的标签没有刷新"; ② 用户口径 "清空搜索关键词这句代码，应该和清空日期放到一起，都是在目录改变的时候，重置"
- 根因【读到】: 关大图回调原 `loadDirData` 返回值被丢弃(旧 :332), 之后 `bindViewerData(scope.urls)` 绑的还是上一批 item 对象 ⇒ 服务端新记录取不回 ⇒ 标签保持旧值;
  `filterInput = ''` 原写在 `_init` 目录分支 ⇒ 任何 `_init()`(含关大图的无参调用)都会清搜索词; 而 `viewDate` 的重置散在 addDir/candidates-change 两处, `show`(点历史目录)漏了
- 改法(落盘后行号): ① `:346-348` 用户自改 `scope.on("viewer-close", function () { scope._init(); })`;
  ② `:319-325` 新增 `function _resetForDirChange()`(清 filterInput + 清 viewDate + `$elm.find("#filterInput").val("")`);
  ③ `:175` 删掉 `refresh` 里的 `filterInput = ""`; ④ `:479-482` `_init` 目录分支不再清 filterInput, 只重放 `if (filterInput) { urls = _filterByInput(urls, filterInput) }`;
  ⑤ `:517` / `:529` / `:538` 三处"目录改变"入口(addDir / candidates-change / show)统一调 `_resetForDirChange()`
- 预期行为: 关大图(目录未变) ⇒ 保留搜索词与单日视图, 把最新标签刷进列表; 换目录 ⇒ 搜索词与单日视图一起重置
- 验证(已做): `@babel/parser`(sourceType unambiguous + jsx/classProperties/decorators-legacy) 解析 ⇒ **SYNTAX OK**;
  620 行, CRLF=620 / LF-only=0, 无 BOM(首字节 `/*!`); `git diff --stat` = 1 file, 14 insertions(+), 15 deletions(-)(**未提交**)
- 未做(未获授权): `pro:renderer` 构建 / 页面手点验收 / git 提交
- 未动: src/server/**; viewer2 其余文件(index.html / list-ctrl.js / attach-ctrl.js / markTag-ctrl.js / viewer-api.js); .build/**; .user/**; data/**; package.json; git; 规则文件
  (_test/ 只临时写过语法校验脚本, 同一命令内已删除)
- 未关闭项: ① 手点验收未做(开大图→改标签→关大图→列表标签是否即时刷新; 切目录→搜索词是否被清); ② `refresh` 里 `:174 isFilterByMark = false` 仍只改内存、不同步复选框 DOM(未动);
  ③ `main.js:445` / `:500` 两句注释仍写 `POST /stock/viewer2/dir`(实际已是 GET, 见 doc §7.7) —— 是否改待用户定
- 当前活跃进度文档 = doc/viewer2_optimize_plan.md(本轮: 新增 §7.10; §8 快照加 2 行 + 验证行 + 下一步 ⑤; 修正旧"关大图请求被丢弃"行 = 已修复)
- 追加(同轮, 用户当轮原话"2的待定项，修复"): 三处"注释与代码不符"(POST 遗留) 改 GET ——
  src/renderer/pages/viewer2/main.js:445(目录存在性交给服务端) / :500(加注"写副作用刻意保留") + src/server/routes/action/viewer2.js:33(对账提示)
- 追加(同轮, 用户否决 + 未选): `main.js:174 isFilterByMark = false` 的"删除"改法被用户**拒绝** ⇒ **本轮保持原样, 未动**;
  若日后要"变量与复选框一致", 需加一行 `$elm.find('input[ic-change="onFilterByMarked"]').prop("checked", false)` —— 待用户发话
- 顺带发现(未动、未获授权): `isRefresh`(main.js:62) 全仓只被赋值(true :173 / false :177 / :417)、**无人读取** ⇒ 疑似闲置状态位
- 本条目不构成授权

## (2026-11-19) 规则文件新增 §11「尽可能少主动写代码」

- 用户诉求（原话）："添加一个关于你的原则。你应该尽可能少的主动写代码。你主要是陪我对话，把目标、缺陷、功能需求、实现思路讨论清楚。时机成熟，我会主动让你写代码"
- 已完成(落盘，用户当轮明确授权；文件清单 = 3 个): `.clinerules` / `AGENTS.md` / `log.md`(本条)
  · `.clinerules:118-131` 与 `AGENTS.md:141-154` 各在 §10 之后新增 **§11. 尽可能少主动写代码（用户 2026-11-19 要求）**，两处正文逐字一致，5 条要点：
    ① 主要职责 = 陪对话，把目标 / 缺陷 / 功能需求 / 实现思路讨论清楚；② 对话阶段不主动写实现文件（含"顺手写个初稿"）；
    ③ 写代码唯一触发 = 用户明确说"可以写 / 动手 / 实现 / 落地"，且仅限当次点名范围；④ 讨论阶段允许产出 = 方案 / 思路 / 伪代码 / 定位 / 风险；
    ⑤ 与 §2（计划 ≠ 许可）、§9（少动手，多沟通）同源
- 进行中: 无
- 未做(未获授权): ① 未建任务文档（用户本轮选择"只记 log"）；② 两文件既有 §7 同步差异（"会话工作流约定"只在 `AGENTS.md`、`.clinerules` 无）本轮**未处理**；③ 未跑任何验证命令（纯文本规则文件，无运行验证必要）
- 下一步(未获授权): 若需把 §7 同步进 `.clinerules`，或为本变更补建 `doc/**` 任务文档，等用户发话
- 未动: src/**; .build/**; .user/**; data/**; package.json; git; doc/**
- 当前活跃进度文档 = 无（本轮为规则文件一次性变更，未新开任务文档）
- 本条目不构成授权


## (2026-11-19) cmd 控制台中文乱码（诊断 + 解决，用户自己改的文件）

- 用户诉求（原话）: "console.log cmd 输出 中文乱码"、"开发时我要看，必须cmd"；根目录 `dev-shandy.cmd` 已通过快捷方式加入开机启动项，"起始位置一直是对的，每天都正常启动"
- 已完成（诊断，读文件确认）:
  · 乱码样本 `鏉垮潡鎸囨暟鐩戞帶` = 「板块指数监控」的 UTF-8 字节被 GBK(936) 解码 ⇒ **数据本身是正确的 UTF-8，只是 cmd 窗口代码页为 936**；
    字节对照: 板 = `E6 9D BF`、块 = `E5 9D 97` → GBK 按双字节切出 鏉 / 垮 / 潡
  · `璺?.37` 里的 `?` = GBK 无映射字节被替换 ⇒ 该段不可逆；禁止把乱码回写代码或当数据使用
  · 已读 `dev-shandy.cmd`（用户加行后的现状，共 2 行）: `chcp 65001` + `npm run dev` ⇒ **chcp 在启动命令之前，顺序正确**
- 用户决定: 只改 cmd 文件（不动 `package.json` / 注册表 / 系统区域设置）；快捷方式起始位置一直正确 ⇒ 不需要 `cd /d "%~dp0"`
- 进行中: 无
- 未做（未获授权）: ① 我方未落盘任何改动（`chcp 65001` 由用户自己加）；② 未加 `@echo off` / `>nul`（仅减噪，用户未要求）
- 未关闭项: 用户实测未做（规则 §10 交给用户）；若 65001 下中文显示为方块需改 cmd 字体（Consolas / 新宋体）；首次生效需重跑一次该快捷方式（旧窗口代码页不随之改变）
- 风险/取舍（主动暴露）: 切到 65001 后 `npm` 自身的中文提示可能反过来乱码，而 Node/业务日志的 UTF-8 中文正常 —— 符合用户"必须 cmd 看日志"的诉求
- 未动: src/**; package.json; .build/**; .user/**; data/**; git; `dev-shandy.cmd`（用户自行修改，我方未动）
- 当前活跃进度文档 = 无（单点排查，未建任务文档）
- 本条目不构成授权

