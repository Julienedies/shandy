/**
 * viewer 数据的服务端访问层: 纯 SQLite(.user/shandy.db)
 * Created by j on 2026-10-02.
 *
 * 只做 DB: 不回退 viewer.json、不镜像、无 mtime 守卫。DB 不可用(文件缺失 / 没有 viewer 表 /
 * better-sqlite3 加载失败)一律抛错, 交给调用方和 express 500 过滤器暴露, 不静默降级。
 * JSON 世界由老的 action/viewer.js + helper/viewerMap.js 继续负责, 二者互不干扰。
 *
 * 三个查询形态(对应 /stock/viewer2):
 *   · ?img=<绝对路径>  -> img 主键等值查询
 *   · ?dir=<目录>      -> img 前缀 LIKE(走 img 主键索引范围扫描), 含子目录
 *   · 无参             -> 全表(按 rowid = 原 JSON 数组顺序)
 *
 * 存储规则见 scripts/migrations/001_viewer.schema.sql(唯一来源)。
 *
 * 已知取舍(免得以后当 bug 查):
 *   · 写只支持表里这 8 列; item 里多出来的自定义键不落库
 *   · set() 一律返回 [记录]; 原 recordManager 在"新增"时返回的是管理器实例本身,
 *     导致 POST 新图会把整库对象回给前端, 这里按 doc/VIEWER_HTTP_PLAN.md 接口 6 修正
 *   · 新增记录排到最前(复刻 recordManager 的 joinType:'unshift', 用 rowid = MIN(rowid)-1),
 *     因为 viewerMap 的分块算法依赖输入顺序
 */

import fs from 'fs';
import path from 'path';

import config from '../../libs/config';

const DB_PATH = path.resolve(config.USER_DIR, './shandy.db');
const KEY_FIELD = 'img';

const COLS = ['img', 'id', 'timestamp', 'd', 'code', 'tags', 'system', 'trade_info'];
// 数组类字段: [列名, 记录字段名]
const JSON_FIELDS = [['tags', 'tags'], ['system', 'system'], ['trade_info', 'tradeInfo']];
// 查询键白名单; 其它键在 DB 里没有对应列 => 返回 []
const KEY_COL = { img: 'img', id: 'id', timestamp: 'timestamp', d: 'd', code: 'code' };

// ---------------------------------------------------------------- 记录 <-> 行
function rowToRecord (row) {
    let rec = { img: row.img };
    if (row.id !== null) rec.id = row.id;
    if (row.timestamp !== null) rec.timestamp = row.timestamp;
    if (row.d !== null) rec.d = row.d;
    if (row.code !== null) rec.code = row.code;
    JSON_FIELDS.forEach(function (pair) {
        let col = pair[0];
        let field = pair[1];
        if (row[col] === null || row[col] === undefined) return;
        try {
            rec[field] = JSON.parse(row[col]);
        } catch (e) {
            rec[field] = row[col];                 // 库里的文本坏了也不能让整个请求挂掉
            console.warn(`viewerDb: ${ col } 不是合法 JSON 文本, 原样返回`);
        }
    });
    return rec;
}

function recordToRow (rec) {
    let row = { img: rec.img };
    ['id', 'timestamp', 'd', 'code'].forEach(function (k) {
        row[k] = (rec[k] === undefined || rec[k] === null) ? null : rec[k];
    });
    JSON_FIELDS.forEach(function (pair) {
        let col = pair[0];
        let field = pair[1];
        row[col] = (rec[field] === undefined || rec[field] === null) ? null : JSON.stringify(rec[field]);
    });
    return row;
}

// 复刻 recordManager.beforeSave 的补默认值(id / timestamp); viewer 记录没有 level, 不处理
function createId () {
    return `id_${ +new Date() }_${ Math.random().toFixed(5).replace('0.', '') }`;
}

function applyDefaults (rec) {
    if (typeof rec.id === 'undefined' || rec.id === '') rec.id = createId();
    if (typeof rec.timestamp === 'undefined' || rec.timestamp === '') rec.timestamp = +new Date();
    return rec;
}

// ---------------------------------------------------------------- 连接(惰性建立, 失败即抛)
let conn;

function open () {
    if (conn) return conn;

    if (!fs.existsSync(DB_PATH)) {
        throw new Error(`viewerDb: 找不到数据库 ${ DB_PATH }`
            + '(先跑 scripts/migrations/001_viewer_from_json.js 从 viewer.json 导入)');
    }

    let Database;
    try {
        Database = require('better-sqlite3');
    } catch (e) {
        throw new Error(`viewerDb: better-sqlite3 加载失败 => ${ e.message }`);
    }

    // fileMustExist: 路径算错时宁可抛错, 也不在别处静默新建空库
    let db = new Database(DB_PATH, { fileMustExist: true });
    // LIKE 区分大小写: 1) 与旧 JSON 过滤(indexOf === 0)语义一致; 2) 前缀 LIKE 可用上主键索引
    db.pragma('case_sensitive_like = ON');

    let has = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='viewer'").get();
    if (!has) {
        db.close();
        throw new Error(`viewerDb: ${ DB_PATH } 里没有 viewer 表(跑 scripts/migrations/001_viewer_from_json.js 重建)`);
    }

    conn = {
        db: db,
        selByCol: {},
        delByCol: {},
        selImg: db.prepare(`SELECT ${ COLS.join(',') } FROM viewer WHERE img = ?`),
        selAll: db.prepare(`SELECT ${ COLS.join(',') } FROM viewer ORDER BY rowid`),
        // viewerMap 建 map 专用: 只取这三列(其余列的 rowToRecord/JSON.parse 全省)
        selMapSource: db.prepare('SELECT img,tags,system FROM viewer ORDER BY rowid'),
        selImgs: db.prepare('SELECT img FROM viewer ORDER BY rowid'),
        selDir: db.prepare(`SELECT ${ COLS.join(',') } FROM viewer`
            + " WHERE img LIKE ? ESCAPE '\\' OR img LIKE ? ESCAPE '\\' ORDER BY rowid"),
        ins: db.prepare('INSERT INTO viewer (rowid,img,id,timestamp,d,code,tags,system,trade_info)'
            + ' VALUES ((SELECT IFNULL(MIN(rowid),0) - 1 FROM viewer),'
            + ' @img,@id,@timestamp,@d,@code,@tags,@system,@trade_info)'),
        upd: db.prepare('UPDATE viewer SET id=@id,timestamp=@timestamp,d=@d,code=@code,'
            + 'tags=@tags,system=@system,trade_info=@trade_info WHERE img=@img'),
        delImg: db.prepare('DELETE FROM viewer WHERE img = ?'),
        count: db.prepare('SELECT COUNT(*) c FROM viewer')
    };
    return conn;
}

function stmtOf (cache, col, sql) {
    if (!cache[col]) cache[col] = conn.db.prepare(sql);
    return cache[col];
}

// LIKE 通配符转义: 路径里的 _ / % 在 LIKE 里是通配符(如 "目标行情_2025-05"), 必须转义
function likeEsc (s) {
    return String(s).replace(/[\\%_]/g, function (c) { return '\\' + c; });
}

function trimSeps (dir) {
    let d = String(dir);
    while (d.length && (d.endsWith('/') || d.endsWith('\\'))) {
        d = d.slice(0, -1);
    }
    return d;
}

// img 是否 dir 的直接子项: 去掉 dir 前缀后, 剩余部分不能再含路径分隔符
// (月目录里的 C 子目录 = 回收站, 里面是该月已删除的图片, 不算本月图片清单)
function isDirectChild (img, dir) {
    let rest = String(img).slice(dir.length).replace(/^[\\/]+/, '');
    return rest.length > 0 && !/[\\/]/.test(rest);
}

// ---------------------------------------------------------------- 对外接口(recordManager 的子集)
export default {

    // get() 整份; get(value, key) 命中数组 —— 与 recordManager.get 的语义对齐
    get (value, key) {
        let c = open();

        if (value === undefined) return c.selAll.all().map(rowToRecord);

        if (value !== null && typeof value === 'object') {
            value = value[KEY_FIELD];
            key = KEY_FIELD;
        }
        let col = KEY_COL[key || KEY_FIELD];
        if (!col) return [];
        if (col === 'img') return c.selImg.all(value).map(rowToRecord);
        // id / d / code / timestamp 没索引: 走全表扫描(10 万行几十毫秒), 将来要快再建索引
        let st = stmtOf(c.selByCol, col, `SELECT ${ COLS.join(',') } FROM viewer WHERE ${ col } = ? ORDER BY rowid`);
        return st.all(value).map(rowToRecord);
    },

    // clean 干跑专用: 只取 img 列, 不做 rowToRecord / JSON.parse
    // (十几万行时 JSON.parse(tags/system) 才是可省的大头; 命中的坏记录再按 img 取整条)
    getImgs () {
        let c = open();
        return c.selImgs.all().map(function (row) { return row.img; });
    },

    // viewerMap 建 map 专用(供 helper/viewerMap.js): 只返回 {img,tags,system}
    // 顺序 = rowid = 原 viewer.json 数组顺序(viewerMap 的分块算法依赖输入顺序, 不能变)
    getMapSource () {
        let c = open();
        return c.selMapSource.all().map(function (row) {
            let rec = { img: row.img };
            ['tags', 'system'].forEach(function (col) {
                if (row[col] === null || row[col] === undefined) return;
                try {
                    rec[col] = JSON.parse(row[col]);
                } catch (e) {
                    rec[col] = row[col];              // 库里文本坏了也不能让整次重建挂掉
                    console.warn(`viewerDb: ${ col } 不是合法 JSON 文本, 原样返回`);
                }
            });
            return rec;
        });
    },

    // ?dir=<目录>: 该目录(不含子目录)的全部记录
    // 月目录下的 C 子目录(回收站)存放该月已删图片, 它的记录不属于本月图片, 必须排除
    getByDir (dir) {
        let c = open();

        let d = trimSeps(dir);
        if (!d) return [];
        // 两种分隔符都试: 库里存的是 Windows 反斜杠路径, 但历史记录里也有正斜杠的。
        // 注意: 分隔符必须跟目录名一起进 likeEsc, 不能"先转义目录再拼 '\\%'" ——
        // 在 ESCAPE '\' 下 '\%' 表示"字面百分号", 会把结果恒压成空数组(2026-10-02 实测踩到)
        // LIKE 只能做前缀, 挡不住子目录 => 再按"直接子级"过滤一遍(见 isDirectChild)
        return c.selDir.all(likeEsc(d + '/') + '%', likeEsc(d + '\\') + '%')
            .map(rowToRecord)
            .filter(function (rec) {
                return isDirectChild(rec.img, d);
            });
    },

    // 单条 upsert: 已存在 => 浅合并(Object.assign 语义); 不存在 => 排到最前(复刻 unshift)
    // 返回 [合并后的记录]
    set (item) {
        if (!item || typeof item !== 'object') return [];
        let img = item.img;
        if (typeof img !== 'string' || !img) {
            console.warn('viewerDb.set: 记录没有 img, 已忽略', item);
            return [];
        }

        let c = open();

        let old = c.selImg.get(img);
        let rec = applyDefaults(old ? Object.assign(rowToRecord(old), item) : Object.assign({}, item));
        let row = recordToRow(rec);

        if (old) {
            c.upd.run(row);
        } else {
            c.ins.run(row);              // rowid 取 MIN(rowid)-1 => 新增排最前
        }
        return [rec];
    },

    // 按 key(默认 img)删; 返回被删的记录数组
    remove (value, key) {
        let c = open();
        let k = key || KEY_FIELD;

        let col = KEY_COL[k];
        // 旧实现 remove() 无参 => 把整池都删掉; 这里必须挡住, 免得一次误调用清空全表
        if (!col || value === undefined || value === null || typeof value === 'object') {
            console.warn('viewerDb.remove: 参数不合法, 已忽略', k, value);
            return [];
        }

        let sel = (col === 'img')
            ? c.selImg
            : stmtOf(c.selByCol, col, `SELECT ${ COLS.join(',') } FROM viewer WHERE ${ col } = ? ORDER BY rowid`);
        let rows = sel.all(value);
        if (!rows.length) return [];

        let del = (col === 'img')
            ? c.delImg
            : stmtOf(c.delByCol, col, `DELETE FROM viewer WHERE ${ col } = ?`);
        del.run(value);
        return rows.map(rowToRecord);
    },

    // 排查用: 库路径与当前行数
    info () {
        let c = open();
        return { dbPath: DB_PATH, rows: c.count.get().c };
    }

};
