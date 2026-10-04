/**
 * setting.json 的 HTTP 端点(接口 4 / 11, 见 doc/VIEWER_HTTP_PLAN.md §3.1)
 * Created by j on 2026-10-04.
 *
 * 为什么需要: 浏览器里没有 fs, viewer2 原来的 setting.refresh().set(...) 全部失效
 * ("添加/移除图片目录"、"记住当前目录"、"记住播放间隔"都靠它)。
 *
 * 写入口刻意收窄(最小权限): 只接受白名单里的 path, 其余一律 400 ——
 * setting.json 是全应用共享配置, 一次误传就可能覆盖掉别的页面的配置。
 *
 * 写盘与客户端原来完全同路: libs/setting -> libs/jsono 整份读-改-写。
 * ⚠️ jsono 当前 _save() 是"直接覆盖写"(原子写停用中, src/libs/jsono.js:248-254),
 * 本端点未放大该风险(同一条写路径), 但它是该文件唯一的 HTTP 写入口, 故只开放白名单。
 */

import fs from 'fs'

import setting from '../../../libs/setting'

// 可写字段白名单(以后要加: 这里加一项 + 在 validate 里补校验)
const WRITABLE = ['viewer.root', 'viewer.history', 'viewer.imgDir', 'viewer.interval'];

// 取值校验; 通过返回 null, 否则返回错误信息(直接回给客户端)
function validate (path, value) {

    if (path === 'viewer.root') {
        if (typeof value !== 'string' || !value.trim()) return 'viewer.root 必须是非空字符串';
        if (!fs.existsSync(value)) return `根目录不存在: ${ value }`;
        if (!fs.statSync(value).isDirectory()) return `根不是目录: ${ value }`;
        return null;
    }

    if (path === 'viewer.history') {
        if (!Array.isArray(value)) return 'viewer.history 必须是数组';
        let bad = value.filter(function (v) { return typeof v !== 'string' || !v; });
        if (bad.length) return `viewer.history 只能放非空字符串, 非法项 ${ bad.length } 个`;
        return null;
    }

    if (path === 'viewer.imgDir') {
        return (typeof value === 'string') ? null : 'viewer.imgDir 必须是字符串';
    }

    if (path === 'viewer.interval') {
        return (typeof value === 'number' && value > 0) ? null : 'viewer.interval 必须是正数';
    }

    return `不可写字段: ${ path }`;
}

export default {

    // 接口 4: GET /stock/setting -> setting 全量(客户端只取 viewer 段)
    get (req, res) {
        setting.refresh();                  // 重读盘: 其它实例可能刚写过
        res.json(setting.get() || {});
    },

    // 接口 11: POST /stock/setting  body = { path, value }
    post (req, res) {
        let body = req.body || {};
        let path = body.path;

        if (typeof path !== 'string' || !path) {
            res.status(400).json({ error: '缺少 path 参数' });
            return;
        }

        if (WRITABLE.indexOf(path) === -1) {
            res.status(400).json({ error: `不可写字段: ${ path }` });
            return;
        }

        let err = validate(path, body.value);

        if (err) {
            res.status(400).json({ error: err });
            return;
        }

        try {
            // 与客户端原写法一致: 先 refresh() 重读盘, 再 set() 落盘
            setting.refresh().set(path, body.value);
        } catch (e) {
            console.error('setting.post:', e);
            res.status(500).json({ error: e.message });
            return;
        }

        res.json({ ok: true, path: path, value: body.value });
    }
}
