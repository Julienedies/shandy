/**
 * viewer 数据 增删改查 —— DB 版(.user/shandy.db)
 * Created by j on 2026/04/05.
 *
 * 本文件 = 新实现, 注册在 /stock/viewer2* (见 routes/route.js);
 * 老实现保留在 action/viewer.js, 仍注册在 /stock/viewer*, 二者并存互不影响。
 * 数据只走 DB: 不读也不写 viewer.json(见 helper/viewerDb.js)。
 */

import fs from 'fs'
import path from 'path'

import viewerDb from '../../helper/viewerDb'
import viewerDir from '../../helper/viewerDir'
import ViewerMap from '../../helper/viewerMap'
import setting from '../../../libs/setting'

const viewerMap = ViewerMap.getInstance();  // 全局单例

const getDB = function () {
    return viewerDb;
}


export default {

    get(req, res) {
        let id = req.params.id;
        let query = req.query;
        let viewerDB = getDB();

        // 查询形态2 某个月份: 该月目录的【直接子级】记录(不含 C 子目录 = 回收站), 走 img 前缀索引
        // 【仅供对账/排查】页面不用这条: 页面"查看某月图片"走 POST /stock/viewer2/dir(见本文件 dir())。
        // 对账注意: 本形态语义 = 仅直接子级; 旧 JSON 参考实现(_test/bak-20261002-viewer-db/viewerDb.js
        // getByDirFromJson)用的是 indexOf 前缀(含子目录) => 该月有 C 记录时两侧天然不等,
        // 重跑 _test/s2-*.ps1 看到 ?dir= 有差值时不要当回归(差值 = C 里的记录数)。
        if (query.dir) {
            res.json(viewerDB.getByDir(query.dir));
            return;
        }

        // 查询形态1 单张: ?img=<绝对路径> -> [record]
        // 查询形态3 全部: 无参 -> 整份记录(viewerMap / clean 用)
        // 注意: 原写法 "let [[key, value]] = Object.entries(req.query)" 在无 query 时会
        // TypeError 变成 500, 即"全部"形态目前是坏的; 这里补默认值一并修好
        let [[key, value] = []] = Object.entries(query);
        let result = (key && value) ? viewerDB.get(value, key) : viewerDB.get(id, 'id');
        res.json(result);
    },

    // 目录清单: 已登记(setting.viewer.history) + 可添加候选(扫 setting.viewer.root 两级) + 当前根
    dirs(req, res) {
        let list = setting.get('viewer.history') || [];
        let root = setting.get('viewer.root') || 'E:\\dev\\simg';

        let candidates = {};
        let error;

        try {
            candidates = viewerDir.listCandidates(root, list);
        } catch (err) {
            // 根不存在/读不到: 不 500, 把原因带回页面提示(与 dir 的"目录不存在"同一口径)
            error = err.message;
            console.error('viewer2.dirs:', err);
        }

        res.json({ list, candidates, root, error });
    },

    // 列目录: 服务端 fs 列图 + 该目录【直接子级】的 DB 记录(C 回收站不算)
    // 取代客户端原来的 helper.getImages() + helper.getViewerCacheJo()(本地 _R / _V 缓存)
    dir(req, res) {
        let query = req.query || {};
        let dir = query.dir;

        if (!dir || typeof dir !== 'string') {
            res.status(400).json({ error: '缺少 dir 参数' });
            return;
        }

        try {
            // isReverse / isOrigin 语义与旧 helper.getImages 的 conf 完全一致
            // (旧的 isRefresh 是"绕过 _R 磁盘缓存", 服务端已无缓存, 直接忽略)
            // GET 的 query 全是字符串: 'false' / 'true' 要与原来 JSON body 的布尔同义
            let result = viewerDir.getDir(dir, {
                isReverse: query.isReverse !== 'false' && query.isReverse !== false,
                isOrigin: query.isOrigin === 'true' || query.isOrigin === true
            });

            // 记录"当前目录"(取代客户端原来的 setting.refresh().set('viewer.imgDir', dir)):
            // 只在值变化时写盘, 避免每次列目录都整份重写 setting.json;
            // 写失败不影响本次响应 —— 目录数据已经取到了
            if (!result.error && setting.get('viewer.imgDir') !== dir) {
                try {
                    setting.refresh().set('viewer.imgDir', dir);
                } catch (e) {
                    console.error('viewer2.dir 记录 imgDir 失败:', e);
                }
            }

            res.json(result);
        } catch (err) {
            console.error('viewer2.dir:', err);
            res.status(500).json({ error: err.message });
        }
    },

    // 接口 10: 服务端校验"库里的 img 是否还在文件系统上", 并把坏记录批量删掉。
    // 客户端做不了 fs.existsSync(浏览器), 故整个校验搬服务端(见 doc/VIEWER_HTTP_PLAN.md §3.1 接口 10)。
    // body: { apply?: Boolean, imgs?: [绝对路径] }
    //   apply 不传 / false      => 只校验(干跑), 不删; 供客户端确认框展示
    //   apply = true + imgs     => 只删这几条(客户端已确认过的清单), 不再全表扫描
    //   apply = true, 无 imgs   => 兜底: 自己扫一遍再删(便于手测)
    // 响应: {ok, apply, bad:[整条记录], removed, failed}
    clean(req, res) {
        let body = req.body || {};
        let apply = !!body.apply;
        // 客户端确认框回传的清单: 有它就不再全表扫描(干跑时已经找出坏记录了)
        let imgs = Array.isArray(body.imgs)
            ? body.imgs.filter(function (img) { return typeof img === 'string' && img; })
            : null;
        let viewerDB = getDB();

        let bad = [];
        let removed = 0;
        let failed = 0;

        try {
            if (apply && imgs) {
                // 只删这几条; 复核一次: 期间文件又回来了就不删
                imgs.forEach(function (img) {
                    if (fs.existsSync(img)) return;
                    try {
                        viewerDB.remove(img, 'img');
                        removed++;
                    } catch (err) {
                        failed++;
                        console.error('viewer2.clean 删除失败 =>', img, err);
                    }
                });
            } else {
                // 干跑(或没带清单的兜底): 只取 img 列扫一遍; 坏记录再取整条(坏记录通常 0 条)
                viewerDB.getImgs().forEach(function (img) {
                    if (!img || fs.existsSync(img)) return;
                    let rows = viewerDB.get(img, 'img');
                    bad.push(rows[0] || { img: img });
                });

                if (apply) {
                    bad.forEach(function (rec) {
                        try {
                            viewerDB.remove(rec.img, 'img');   // 与 DELETE /stock/viewer2?img= 同一实现
                            removed++;
                        } catch (err) {
                            failed++;
                            console.error('viewer2.clean 删除失败 =>', rec.img, err);
                        }
                    });
                }
            }
        } catch (err) {
            console.error('viewer2.clean:', err);
            res.status(500).json({ error: err.message });
            return;
        }

        res.json({ ok: true, apply: apply, bad: bad, removed: removed, failed: failed });
    },

    // 接口 8: 移回收站 —— <目录>/xxx.png -> <目录>/C/xxx.png
    // 原实现 = 客户端 attach-ctrl.js 的 utils.move(Electron 本地 fs, libs/utils.js:136), 浏览器里不可用, 故搬服务端。
    // 语义对齐 fs-extra move 的默认值: 目标已存在 => 报错不覆盖; 目标父目录不存在 => 自动建; 跨盘 => 复制 + 删源。
    // body: { img: '<绝对路径>' }   响应: {ok, from, to} | 400 / 404 / 409 / 500
    moveToTrash(req, res) {
        let body = req.body || {};
        let img = body.img;
        if (!img || typeof img !== 'string') {
            res.status(400).json({ error: '缺少 img 参数' });
            return;
        }
        if (!fs.existsSync(img)) {
            res.status(404).json({ error: '源文件不存在: ' + img });
            return;
        }

        // 与客户端原算法等价: 文件名 / 目录名由 path 计算, 结果经 join 归一(反斜杠)
        let trashPath = path.join(path.dirname(img), 'C', path.basename(img));

        if (fs.existsSync(trashPath)) {
            // fs-extra move 默认 overwrite:false => 目标存在时原实现会报错, 这里保持同一语义
            res.status(409).json({ error: '回收站已存在同名文件: ' + trashPath, to: trashPath });
            return;
        }

        try {
            fs.mkdirSync(path.dirname(trashPath), { recursive: true });
            fs.renameSync(img, trashPath);
            res.json({ ok: true, from: img, to: trashPath });
        } catch (err) {
            if (err && err.code === 'EXDEV') {
                // 跨盘: rename 失败 => 复制 + 删源(fs-extra move 的同策略)
                try {
                    fs.copyFileSync(img, trashPath);
                    fs.unlinkSync(img);
                    res.json({ ok: true, from: img, to: trashPath });
                    return;
                } catch (err2) {
                    console.error('viewer2.moveToTrash(EXDEV fallback):', err2);
                    res.status(500).json({ error: err2.message });
                    return;
                }
            }
            console.error('viewer2.moveToTrash:', err);
            res.status(500).json({ error: err.message });
        }
    },

    // 接口 9: 标记行情 —— 把 交易记录 / 竞价系统 下的图片复制到 目标行情 目录(日期目录名按规则改写)
    // 原实现 = 客户端 attach-ctrl.js:40-81(utils.copy + 记录 img 改写), 浏览器里不可用, 故搬服务端。
    // 目标路径由服务端用 node path 语义计算(与客户端原 path.normalize 同风格),
    // 避免纯浏览器里 path 走 posix 造成斜杠风格不一致。
    // body: { img, apply?: Boolean }
    //   apply 不传 / false => 只算 distPath(干跑, 供客户端 confirm 展示), 不碰文件 / 记录
    //   apply = true      => 拷图 + 改记录 img(旧记录不管, 见 VIEWER_HTTP_PLAN §9-1)
    // 响应: {ok, apply, img, distPath, copied?, record?} | 400 / 404 / 409 / 500
    markQuotation(req, res) {
        let body = req.body || {};
        let img = body.img;
        let apply = !!body.apply;
        if (!img || typeof img !== 'string') {
            res.status(400).json({ error: '缺少 img 参数' });
            return;
        }

        // 以下改写规则逐行搬自 attach-ctrl.js:43-53(含 dayDir 的取值方式, 行为与现状保持一致)。
        // 注: 原写法 split 的正则 flags 是 img(对 split 无实际影响), 这里写成等价的 /[\\/]/。
        let distPath = img;
        let pathArr = img.split(/[\\/]/);
        let dayDir = pathArr[-2];   // 与原实现一致(数组负索引恒为 undefined)
        if (distPath.includes('交易记录') || /^\d{4}$/.test(dayDir)) {
            let reg = /([\/\\]+)(\d{4}(?:-\d{2})?)(\1[\D]+)(\d{4}-\d{2})/;
            distPath = distPath.replace(reg, '$1$4$3$4');
        }
        distPath = distPath.replace(/交易记录|竞价系统/g, '目标行情');

        if (!apply) {
            res.json({ ok: true, apply: false, img: img, distPath: distPath });
            return;
        }

        if (!fs.existsSync(img)) {
            res.status(404).json({ error: '源文件不存在: ' + img });
            return;
        }
        if (path.normalize(img) === path.normalize(distPath)) {
            res.status(409).json({ error: '源与目标相同, 无需复制: ' + img, distPath: distPath });
            return;
        }

        try {
            fs.mkdirSync(path.dirname(distPath), { recursive: true });
            fs.copyFileSync(img, distPath);   // 与 fs-extra copy 默认(覆盖)一致
            // 记录迁移(与客户端原 :60-73 同语义): 先按旧 img 取记录, 改 img 后 upsert
            let viewerDB = getDB();
            let rows = viewerDB.get(img, 'img');
            let record = rows && rows[0];
            let saved = null;
            if (record && typeof record === 'object') {
                delete record.id;
                delete record.timestamp;
                delete record.tradeInfo;
                record.img = distPath;
                saved = viewerDB.set(record);
            }
            res.json({ ok: true, apply: true, img: img, distPath: distPath, copied: true, record: saved });
        } catch (err) {
            console.error('viewer2.markQuotation:', err);
            res.status(500).json({ error: err.message });
        }
    },

    post(req, res) {
        let item = req.body;
        let viewerDB = getDB();
        let result = viewerDB.set(item);
        res.json(result);
    },

    del(req, res) {
        let id = req.params.id;
        let img = req.query.img;
        let viewerDB = getDB();

        // 按 img 删: img 是绝对路径(含 / 或 \), 放不进 /:id 路由段
        if (typeof img === 'string' && img) {
            let removed = viewerDB.get(img, 'img').length;
            viewerDB.remove(img, 'img');
            res.json({ ok: true, removed });
            return;
        }

        viewerDB.remove(id, 'id');
        res.json(viewerDB.get());
    },

    // 更新viewerMap.json
    refresh(req, res) {
        let reverse = req.query.reverse;
        viewerMap.refresh(reverse);
        res.json({ msg: 'refresh tag&system ok' });
    },

    // 为viewer.json绑定交易信息 【已停用 2026-10-02】详见 helper/viewerMap.js:bindTradeInfo 的说明
    bindTradeInfo(req, res) {
        viewerMap.bindTradeInfo();
        res.json({ msg: 'bindTradeInfo 已停用: SEL 不再新增交易记录' });
    }

}
