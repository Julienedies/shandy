#!/usr/bin/env node
/*!
 * Created by j on 2026-10-02.
 *
 * 001_viewer_from_json.js
 * 把 .user/viewer.json 全量导入 .user/shandy.db 的 viewer 表。
 * 表结构见同目录 001_viewer.schema.sql（唯一来源），说明见 doc/viewer_db_plan.md。
 *
 * ★ 必须用 Electron 跑，不能用 node：
 *   本机 node 20.19 = ABI 115，而手放的 better-sqlite3 二进制是 electron-v132，
 *   用 node 跑会报 NODE_MODULE_VERSION 不匹配。详见 package.json 的 "//notes" 坑1。
 *
 * 用法：
 *   npx electron scripts/migrations/001_viewer_from_json.js --dry-run     只读体检，绝不写盘
 *   npx electron scripts/migrations/001_viewer_from_json.js --limit=1000  小样试跑（只导前 1000 条）
 *   npx electron scripts/migrations/001_viewer_from_json.js               全量导入
 *   npx electron scripts/migrations/001_viewer_from_json.js --reset       清空 viewer 表后重导
 *
 * 可选参数：
 *   --dry-run        只读体检：解析 JSON / 统计字段类型 / 查重，不创建不修改任何文件
 *   --limit=<n>      只处理前 n 条（试跑用，会显著警告）
 *   --reset          先 DROP TABLE viewer 再重建（库里其它表不受影响）
 *   --user-dir=<dir> 指定 user 目录（默认 <项目根>/.user，依据 src/libs/config.js:18,23）
 *   --db=<file>      指定库文件（默认 <user-dir>/shandy.db）
 *
 * 安全约定：
 *   1. 源文件 viewer.json 只读；不存在就立刻退出，绝不建库（防路径算错后静默建空库）
 *   2. 库已存在且 viewer 表非空 → 默认拒绝执行，须显式 --reset
 *   3. 用 INSERT（非 OR REPLACE）：img 重复会直接抛错 = 免费体检
 *   4. 导入前后各取一次源文件指纹（size/mtime/md5），不一致就报警
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ---------------------------------------------------------------- 控制台编码
// Windows PowerShell 默认是 GBK 代码页，直接输出中文会乱码；这里把当前控制台切到 UTF-8。
if (process.platform === 'win32' && process.stdout.isTTY) {
    try { require('child_process').execSync('chcp 65001', { stdio: 'ignore' }); } catch (e) { /* 忽略 */ }
}

// ---------------------------------------------------------------- 参数解析
const argv = process.argv.slice(2);
const hasFlag = (n) => argv.includes('--' + n);
const optVal = (n, def) => {
    const p = '--' + n + '=';
    const hit = argv.find((a) => a.startsWith(p));
    return hit ? hit.slice(p.length) : def;
};

const DRY_RUN = hasFlag('dry-run');
const RESET = hasFlag('reset');
const LIMIT = optVal('limit') ? parseInt(optVal('limit'), 10) : 0;
if (optVal('limit') && (!Number.isInteger(LIMIT) || LIMIT <= 0)) {
    console.log('× --limit 必须是正整数');
    process.exit(1);
}

// ---------------------------------------------------------------- 路径（与 src/libs/config.js:18,23 同构）
const ROOT = path.resolve(__dirname, '../../');                       // scripts/migrations -> 项目根
const USER_DIR = path.resolve(optVal('user-dir', path.join(ROOT, '.user')));
const SRC = path.join(USER_DIR, 'viewer.json');
const DB_PATH = path.resolve(optVal('db', path.join(USER_DIR, 'shandy.db')));
const SCHEMA_FILE = path.join(__dirname, '001_viewer.schema.sql');

// ---------------------------------------------------------------- 输出小工具
const line = (s) => console.log(s === undefined ? '' : s);
const hr = () => line('-'.repeat(76));
const ok = (m) => line('  [ok] ' + m);
const warn = (m) => line('  [!!] ' + m);
const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function die(msg) {
    line();
    line('× 中止：' + msg);
    line();
    process.exit(1);
}

// ---------------------------------------------------------------- 开场
line(); hr();
line('  001_viewer_from_json.js —— viewer.json → shandy.db');
hr();
line('  项目根    : ' + ROOT);
line('  user 目录 : ' + USER_DIR);
line('  源文件    : ' + SRC);
line('  目标库    : ' + DB_PATH);
line('  表结构    : ' + SCHEMA_FILE);
line('  模式      : ' + (DRY_RUN ? '只读体检(--dry-run)' : '导入')
    + (RESET ? ' + --reset' : '') + (LIMIT ? ' + --limit=' + LIMIT : ''));
line();

// ---------------------------------------------------------------- 自保：源文件必须存在，否则绝不建库
if (!fs.existsSync(SRC)) {
    die('源文件不存在：' + SRC
        + '\n    路径可能算错了，本脚本绝不会在别处新建空库。'
        + '\n    可用 --user-dir=<dir> 显式指定；默认值依据 src/libs/config.js:18,23 的 USER_DIR。');
}
if (!fs.existsSync(SCHEMA_FILE)) {
    die('表结构文件不存在：' + SCHEMA_FILE);
}

function fingerprint(f) {
    const st = fs.statSync(f);
    const md5 = crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
    return { size: st.size, mtime: st.mtime.toISOString(), md5: md5 };
}
const fpBefore = fingerprint(SRC);
ok('源文件指纹：' + nf(fpBefore.size) + ' B / ' + fpBefore.mtime + ' / md5=' + fpBefore.md5);

// ---------------------------------------------------------------- 【1】读取 + 判定顶层形态
line(); line('【1】读取并解析源文件');
const t0 = Date.now();
let json;
try {
    json = JSON.parse(fs.readFileSync(SRC, 'utf8'));
} catch (e) {
    die('JSON 解析失败：' + e.message);
}

let shape;
let records;
if (Array.isArray(json)) {
    shape = '数组 [ {...}, ... ]';
    records = json;
} else if (json && typeof json === 'object' && Array.isArray(json.list)) {
    shape = '对象 { list: [...] }';
    records = json.list;
} else if (json && typeof json === 'object') {
    shape = '对象池 { key: {...} }';
    records = Object.keys(json).map((k) => {
        const v = json[k];
        return (v && typeof v === 'object' && !Array.isArray(v)) ? Object.assign({ img: k }, v) : { img: k };
    });
} else {
    die('无法识别的顶层形态：' + Object.prototype.toString.call(json));
}
ok('顶层形态：' + shape);
ok('记录数：' + nf(records.length) + '（解析耗时 ' + ((Date.now() - t0) / 1000).toFixed(2) + 's）');

if (LIMIT && LIMIT < records.length) {
    warn('--limit=' + LIMIT + ' 生效：只处理前 ' + nf(LIMIT) + ' 条（这是试跑，不是全量导入！）');
    records = records.slice(0, LIMIT);
}

// ---------------------------------------------------------------- 【2】字段体检
line(); line('【2】字段体检（全量扫描，未写盘）');

const FIELDS = [
    { col: 'img', src: 'img', kind: 'text' },
    { col: 'id', src: 'id', kind: 'text' },
    { col: 'timestamp', src: 'timestamp', kind: 'int' },
    { col: 'd', src: 'd', kind: 'text' },
    { col: 'code', src: 'code', kind: 'text' },
    { col: 'tags', src: 'tags', kind: 'json' },
    { col: 'system', src: 'system', kind: 'json' },
    { col: 'trade_info', src: 'tradeInfo', kind: 'json' }
];
const TYPE_KEYS = ['missing', 'null', 'string', 'number', 'boolean', 'array', 'object', 'other'];
const COLS = FIELDS.map((f) => f.col);

const census = {};
FIELDS.forEach((f) => {
    census[f.src] = {};
    TYPE_KEYS.forEach((k) => { census[f.src][k] = 0; });
});
const anomaly = { notObject: 0, noImg: 0, imgNotString: 0, tsBad: 0, tsCoerced: 0, textCoerced: 0 };
const tsBadSamples = [];
const keyCount = {};
const imgSeen = new Map();
const dupSamples = [];
let dupCount = 0;

for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) { anomaly.notObject++; continue; }

    Object.keys(rec).forEach((k) => { keyCount[k] = (keyCount[k] || 0) + 1; });

    for (let j = 0; j < FIELDS.length; j++) {
        const f = FIELDS[j];
        const has = Object.prototype.hasOwnProperty.call(rec, f.src);
        const v = rec[f.src];
        const c = census[f.src];
        if (!has) { c.missing++; }
        else if (v === null) { c.null++; }
        else if (Array.isArray(v)) { c.array++; }
        else if (typeof v === 'object') { c.object++; }
        else if (typeof v === 'string') { c.string++; }
        else if (typeof v === 'number') { c.number++; }
        else if (typeof v === 'boolean') { c.boolean++; }
        else { c.other++; }
    }

    // img：主键必须是非空字符串
    const img = rec.img;
    if (img === undefined || img === null) {
        anomaly.noImg++;
    } else if (typeof img !== 'string') {
        anomaly.imgNotString++;
    } else if (img.length === 0) {
        anomaly.noImg++;
    } else if (imgSeen.has(img)) {
        dupCount++;
        if (dupSamples.length < 5) dupSamples.push({ img: img, first: imgSeen.get(img), again: i });
    } else {
        imgSeen.set(img, i);
    }

    // timestamp：必须是数字，或可无损转成数字的字符串
    const ts = rec.timestamp;
    if (ts !== undefined && ts !== null) {
        if (typeof ts === 'number') {
            if (!Number.isFinite(ts)) {
                anomaly.tsBad++;
                if (tsBadSamples.length < 5) tsBadSamples.push({ i: i, ts: String(ts) });
            }
        } else if (typeof ts === 'string' && /^-?\d+$/.test(ts.trim())) {
            anomaly.tsCoerced++;
        } else {
            anomaly.tsBad++;
            if (tsBadSamples.length < 5) tsBadSamples.push({ i: i, ts: typeof ts + ':' + String(ts).slice(0, 40) });
        }
    }
}

// 字段类型表（列名用 ASCII，避免控制台宽度/编码问题）
line();
line('  ' + 'field'.padEnd(16) + TYPE_KEYS.map((k) => k.padStart(10)).join(''));
FIELDS.forEach((f) => {
    const c = census[f.src];
    line('  ' + (f.src === f.col ? f.src : f.src + '->' + f.col).padEnd(16)
        + TYPE_KEYS.map((k) => nf(c[k]).padStart(10)).join(''));
});

// 一级键分布
line();
line('  记录里出现过的一级键（按出现次数）：');
Object.keys(keyCount).sort((a, b) => keyCount[b] - keyCount[a]).forEach((k) => {
    line('    ' + k.padEnd(14) + nf(keyCount[k]).padStart(10)
        + '   ' + (keyCount[k] / records.length * 100).toFixed(2) + '%');
});

// 硬错误汇总
const hardErrors = [];
if (anomaly.notObject) hardErrors.push('非对象记录 ' + nf(anomaly.notObject) + ' 条');
if (anomaly.noImg) hardErrors.push('img 缺失/为空 ' + nf(anomaly.noImg) + ' 条');
if (anomaly.imgNotString) hardErrors.push('img 非字符串 ' + nf(anomaly.imgNotString) + ' 条');
if (dupCount) hardErrors.push('img 重复 ' + nf(dupCount) + ' 条（做主键会撞）');
if (anomaly.tsBad) hardErrors.push('timestamp 既非数字也非数字串 ' + nf(anomaly.tsBad) + ' 条');

line();
ok('img 唯一性：' + nf(imgSeen.size) + ' 个不同值 / 共 ' + nf(records.length) + ' 条');
if (anomaly.tsCoerced) warn('timestamp 是数字字符串 → 将转成数字：' + nf(anomaly.tsCoerced) + ' 条');
if (tsBadSamples.length) {
    warn('timestamp 异常样例：');
    tsBadSamples.forEach((s) => line('       i=' + s.i + '  ts=' + s.ts));
}
if (dupSamples.length) {
    warn('img 重复样例：');
    dupSamples.forEach((s) => line('       ' + s.img + '   first=' + s.first + ' again=' + s.again));
}
if (hardErrors.length) {
    warn('发现硬错误：');
    hardErrors.forEach((m) => line('       · ' + m));
} else {
    ok('硬错误：无');
}

// ---------------------------------------------------------------- 只读体检出口
if (DRY_RUN) {
    line(); hr();
    line('  --dry-run：只读体检结束 —— 未创建、未修改任何文件');
    line(hardErrors.length ? '  结论：有硬错误，先解决再导入（退出码 1）' : '  结论：可以导入（退出码 0）');
    hr(); line();
    process.exit(hardErrors.length ? 1 : 0);
}

if (hardErrors.length) {
    die('字段体检发现硬错误，拒绝导入：\n      · ' + hardErrors.join('\n      · '));
}

// ---------------------------------------------------------------- 【3】规范化成待写入的行
line(); line('【3】规范化字段（按 doc/viewer_db_plan.md §二 的存储规则）');
const toJsonText = (v) => (v === undefined || v === null ? null : JSON.stringify(v));
const toText = (v, srcName, i) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'string') return v;
    anomaly.textCoerced++;
    if (anomaly.textCoerced <= 3) warn('第 ' + i + ' 条的 ' + srcName + ' 不是字符串（' + typeof v + '），已转成字符串');
    return String(v);
};
const toInt = (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'number') return v;
    return parseInt(String(v).trim(), 10);   // 数字字符串的情况已在体检里统计
};
const rows = new Array(records.length);
for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    rows[i] = {
        img: rec.img,
        id: toText(rec.id, 'id', i),
        timestamp: toInt(rec.timestamp),
        d: toText(rec.d, 'd', i),
        code: toText(rec.code, 'code', i),
        tags: toJsonText(rec.tags),
        system: toJsonText(rec.system),
        trade_info: toJsonText(rec.tradeInfo)
    };
}
ok('已构造 ' + nf(rows.length) + ' 行待写入数据');
if (anomaly.textCoerced > 3) warn('共 ' + nf(anomaly.textCoerced) + ' 处文本字段被强制转成字符串');

// ---------------------------------------------------------------- 【4】打开库并导入
line(); line('【4】打开数据库并导入');
const Database = require('better-sqlite3');
const dbExisted = fs.existsSync(DB_PATH);
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
let db;
try {
    db = new Database(DB_PATH);
} catch (e) {
    die('打开/创建库失败：' + e.message + '\n    （若报 NODE_MODULE_VERSION 不匹配，说明是用 node 跑的，请改用 npx electron）');
}
ok('库文件：' + DB_PATH + (dbExisted ? '（已存在）' : '（本次新建）'));
db.pragma('journal_mode = WAL');
line('  journal_mode = ' + db.pragma('journal_mode', { simple: true }));

// 表非空 → 默认拒绝（防误清）
const hasTable = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='viewer'").get();
const existRows = hasTable ? db.prepare('SELECT COUNT(*) c FROM viewer').get().c : 0;
if (existRows > 0) {
    if (!RESET) {
        db.close();
        die('目标库里 viewer 表已有 ' + nf(existRows) + ' 行，默认拒绝导入。'
            + '\n    确认要清空重导请加 --reset；或换 --db=<file> 导到别的库。');
    }
    db.exec('DROP TABLE viewer');
    ok('--reset：已 DROP TABLE viewer（原 ' + nf(existRows) + ' 行）');
}

db.exec(fs.readFileSync(SCHEMA_FILE, 'utf8'));
ok('表结构就绪（执行 ' + path.basename(SCHEMA_FILE) + '）');

const insert = db.prepare('INSERT INTO viewer (img,id,timestamp,d,code,tags,system,trade_info)'
    + ' VALUES (@img,@id,@timestamp,@d,@code,@tags,@system,@trade_info)');
const t1 = Date.now();
let done = 0;
const runAll = db.transaction(() => {
    for (let i = 0; i < rows.length; i++) {
        insert.run(rows[i]);
        done++;
        if (done % 20000 === 0) line('    ... ' + nf(done) + ' / ' + nf(rows.length));
    }
});
try {
    runAll();
} catch (e) {
    db.close();
    die('写入失败（事务已回滚，库保持导入前状态）：' + e.message
        + '\n    若是 UNIQUE constraint failed: viewer.img ⇒ 源数据里 img 有重复。');
}
ok('写入 ' + nf(done) + ' 行（耗时 ' + ((Date.now() - t1) / 1000).toFixed(2) + 's）');

// ---------------------------------------------------------------- 【5】自校验
line(); line('【5】自校验');

// 5.1 行数
const dbCount = db.prepare('SELECT COUNT(*) c FROM viewer').get().c;
if (dbCount !== rows.length) {
    db.close();
    die('行数不一致：源 ' + nf(rows.length) + ' / 库 ' + nf(dbCount));
}
ok('行数一致：' + nf(dbCount));

// 5.2 逐条逐字段比对（读回来跟源对象比，不是跟 NULL 比）
const rowsByImg = new Map();
rows.forEach((r) => rowsByImg.set(r.img, r));
const dbImgs = new Set();
const mismatchSamples = [];
let fieldMismatch = 0;
let extraInDb = 0;
for (const row of db.prepare('SELECT ' + COLS.join(',') + ' FROM viewer').iterate()) {
    dbImgs.add(row.img);
    const exp = rowsByImg.get(row.img);
    if (!exp) {
        extraInDb++;
        if (mismatchSamples.length < 5) mismatchSamples.push({ img: row.img, why: '库里多出来的行' });
        continue;
    }
    for (let k = 0; k < COLS.length; k++) {
        const c = COLS[k];
        if (row[c] !== exp[c]) {
            fieldMismatch++;
            if (mismatchSamples.length < 5) mismatchSamples.push({ img: row.img, col: c, src: exp[c], db: row[c] });
            break;
        }
    }
}
let missingInDb = 0;
rows.forEach((r) => { if (!dbImgs.has(r.img)) missingInDb++; });

if (fieldMismatch || extraInDb || missingInDb) {
    warn('字段不一致 ' + nf(fieldMismatch) + ' 处 / 库里多出 ' + nf(extraInDb) + ' 行 / 库中缺失 ' + nf(missingInDb) + ' 行');
    mismatchSamples.forEach((s) => line('       ' + JSON.stringify(s)));
    db.close();
    die('自校验未通过，不要接线到 app。');
}
ok('逐条比对：0 处不一致（' + COLS.length + ' 列 × ' + nf(dbCount) + ' 行）');
ok('行集合一致：无多余行、无缺失行');

// 5.3 各列 NULL 计数 + 与体检结果交叉核对
const nulls = dbCount
    ? db.prepare('SELECT ' + COLS.map((c) => 'SUM(CASE WHEN ' + c + ' IS NULL THEN 1 ELSE 0 END) AS ' + c).join(',') + ' FROM viewer').get()
    : {};
line();
line('  各列 NULL 计数：');
COLS.forEach((c) => {
    const n = nulls[c] || 0;
    line('    ' + c.padEnd(12) + nf(n).padStart(10) + '   ' + (dbCount ? (n / dbCount * 100).toFixed(2) + '%' : '-'));
});
let crossBad = 0;
FIELDS.forEach((f) => {
    const expect = census[f.src].missing + census[f.src].null;
    const got = nulls[f.col] || 0;
    if (expect !== got) {
        crossBad++;
        warn(f.col + ' 的 NULL 数不符：体检(missing+null) ' + nf(expect) + ' / 库 ' + nf(got));
    }
});
if (!crossBad) ok('NULL 数交叉核对通过（体检 missing+null == 库 NULL 数）');

// 5.4 库体积
const pageCount = db.pragma('page_count', { simple: true });
const pageSize = db.pragma('page_size', { simple: true });
ok('库体积约 ' + (pageCount * pageSize / 1048576).toFixed(2) + ' MB（' + nf(pageCount) + ' page × ' + pageSize + ' B）');

// ---------------------------------------------------------------- 【6】源文件未被改动核对
line(); line('【6】源文件未被改动核对');
db.close();

const fpAfter = fingerprint(SRC);
if (fpAfter.size === fpBefore.size && fpAfter.md5 === fpBefore.md5) {
    ok('viewer.json 指纹一致（只读、未改、未删）：' + nf(fpAfter.size) + ' B / md5=' + fpAfter.md5);
} else {
    die('viewer.json 指纹发生变化！'
        + '\n    size ' + fpBefore.size + ' -> ' + fpAfter.size
        + '\n    md5  ' + fpBefore.md5 + ' -> ' + fpAfter.md5);
}

// ---------------------------------------------------------------- 完成
line(); hr();
line('  完成');
hr();
line('  库文件   : ' + DB_PATH + (dbExisted ? '' : '（本次新建）'));
line('  表       : viewer（' + nf(dbCount) + ' 行）');
line('  表结构   : ' + SCHEMA_FILE);
line('  源文件   : ' + SRC + '（未改）');
line();
line('  下一步：');
line('    · 本次只建库导数据，未动 src/**；接线到 app 之前先议清楚接口');
line('    · 重跑本脚本：表非空会被拒绝，要重导请加 --reset');
line('    · 换机器若需转换路径：用 UPDATE + 事务，改前改后各 COUNT(*) 核对');
hr(); line();
process.exit(0);




