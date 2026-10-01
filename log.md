显示器更换后，截图尺寸需要修改.
受影响文件: libs/capture-ocr.js

Jo(jsono) 的 set/merge 内部已自动落盘, 调用方不要再 save; 只有 jodb/objm/recordManager 层(jodb.js:57-61 的 dob.on('change') 负责落盘)才需要显式 save.

待清理的多余 save (set/merge 之后又 save, 白付一次写盘):
- libs/csd.js:114, 163  tempJo.set(data) + tempJo.save()
- renderer/pages/setting/main.js:33, 38  setting.refresh().merge/set(...).save()
- renderer/pages/viewer/helper.js:71 和 renderer/pages/viewer2/helper.js:71  dirJo.set(arr).save()
- renderer/pages/reader/main.js:53  jo.set({text}) + jo.save()
- server/routes/action/reader.js:48
- server/routes/action/stock.js:21  dob.merge(data).save()

不要误删 (这些必须保留):
- todo/main.js:212, viewer2/helper2.js:55, server/helper/viewerMap.js:161  (jodb层, save 触发落盘)
- viewer/main.js:353, viewer2/main.js:285  (直接改 get() 返回的引用, 没走 set, 必须显式 save)

另: libs/window.js:93-100 的 resize/move 未节流, 每次事件都写一次 setting.json.

已完成: libs/jsono.js 改为原子写(临时文件+fsync+改名) + .bak 备份 + 启动自愈, 验收脚本 _test/atomic-check.js (17项全过)
受影响文件: libs/jsono.js, .gitignore
