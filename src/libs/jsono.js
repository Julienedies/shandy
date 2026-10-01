/*!
 * 把json文件包装成对象进行增删改查及序列化 json object
 * Created by j on 18/11/9.
 */

import _ from 'lodash'
import fs from 'fs'
import path from 'path'
import fse from 'fs-extra'


// 残留临时文件的清理阈值(毫秒)
const TMP_MAX_AGE = 5 * 60 * 1000;


// 临时文件的路径, 带pid是为了避免多个进程写同一个文件时互相踩踏
function tmpPathOf (file) {
    return path.join(path.dirname(file), `.${ path.basename(file) }.${ process.pid }.tmp`);
}


// 判断某个pid是否还活着(用于判断临时文件的主人是否异常退出)
function isAlive (pid) {
    try {
        process.kill(pid, 0);
        return true;
    } catch (e) {
        return e.code === 'EPERM';
    }
}


/**
 * 按 'a.b.c' 路径写入内存(中间层不存在时自动补齐), 只改内存不落盘;
 * set() 与 merge() 共用同一份实现, 避免两处逻辑漂移
 * @param json {Object|Array} 根对象
 * @param key {String} 支持点号的多级键
 * @param val {*} 要写入的值
 */
function setIn (json, key, val) {

    let keys = String(key).split('.');

    (function fx (namespace, keys) {
        let k = keys.shift()
        let o = namespace[k]

        if (keys.length) {

            o = namespace[k] = o || {}
            fx(o, keys)

        } else {
            namespace[k] = val
        }

    })(json, keys);

    return json;
}


// 清理异常退出残留的临时文件; 只清理"主人已死"或"已经很旧"的, 绝不碰其它进程正在写的文件
function cleanStaleTmp (file) {
    let dir = path.dirname(file);
    let base = path.basename(file);
    let prefix = `.${ base }.`;
    let bakTmpName = `${ base }.bak.tmp`;       // 备份 .bak 时用的临时文件
    let now = Date.now();

    try {
        fs.readdirSync(dir).forEach(function (name) {
            let isWriteTmp = name.indexOf(prefix) === 0 && /\.tmp$/.test(name);
            let isBakTmp = name === bakTmpName;

            if (!isWriteTmp && !isBakTmp) return;

            let full = path.join(dir, name);
            let arr = name.match(/\.(\d+)\.tmp$/);
            let pid = arr && Number(arr[1]);

            try {
                // 备份临时文件只活一次 rename 的时间, 没有pid可查, 用时间阈值判断残留
                let stale = isBakTmp
                    ? (now - fs.statSync(full).mtimeMs > TMP_MAX_AGE)
                    : ((pid && !isAlive(pid)) || (now - fs.statSync(full).mtimeMs > TMP_MAX_AGE));

                if (stale) {
                    fs.unlinkSync(full);
                    console.warn(`jsono: 清理残留临时文件 => ${ full }`);
                }
            } catch (e) { /* 单个文件清理失败不影响其它 */ }
        });
    } catch (e) { /* 目录不存在等情况忽略 */ }
}


/**
 * 原子写入: 先写临时文件并落盘(fsync), 备份旧文件, 最后改名覆盖;
 * 目的是保证任何时刻磁盘上的文件都是完整可用的json, 不会因为断电/崩溃/磁盘满而被截断
 *
 * [停用中] 当前版本不再走这条路(改成直接覆盖写入, 见 writeJson) —— 去掉 fsync 后每次保存更快,
 * 代价是断电/崩溃时可能丢掉最近一次保存(接受这个代价);
 * 原子写这套代码(本函数及配套的 backupOld / readBak / cleanStaleTmp)原样保留, 需要时把
 * Jo._save() 和构造函数里的 writeJson() 换回 atomicWrite() 即可恢复, 两边都是逐行对应的写法
 * @param file {String} 目标文件(绝对路径)
 * @param str {String} 已经序列化好的内容
 */
function atomicWrite (file, str) {

    fse.ensureDirSync(path.dirname(file));

    let tmp = tmpPathOf(file);
    let fd = fs.openSync(tmp, 'w');

    try {
        fs.writeSync(fd, str);
        fs.fsyncSync(fd);               // 真正落盘, 不留在系统缓存里
    } finally {
        fs.closeSync(fd);
    }

    // 备份旧文件: 优先硬链接(零拷贝), 见 backupOld
    backupOld(file);

    // 同一个磁盘卷内的改名是原子操作, 读方只会看到完整的旧文件或完整的新文件
    fs.renameSync(tmp, file);
}


/**
 * 把旧文件备份成 <file>.bak;
 * 优先用硬链接: .bak 与旧文件共享同一份数据块, 不需要复制, 也不额外占磁盘,
 * 而且目标文件始终留在原地(不存在"文件短暂消失"的窗口);
 * 不支持硬链接的卷(跨卷/exFAT 等)自动退化为整份复制, 与历史行为一致
 * @param file {String} 目标文件(绝对路径)
 */
function backupOld (file) {

    if (!fs.existsSync(file)) return;            // 首次写入, 没有旧内容可备份

    let bak = `${ file }.bak`;
    let bakTmp = `${ bak }.tmp`;

    // 上次异常退出可能留下的备份临时文件; 必须先删掉才能建同名硬链接
    try {
        fs.unlinkSync(bakTmp);
    } catch (e) { /* 不存在, 忽略 */ }

    try {
        fs.linkSync(file, bakTmp);              // 零拷贝: 两个名字指向同一个数据块
        fs.renameSync(bakTmp, bak);             // 原子替换旧的 .bak
        return;
    } catch (e) {
        console.warn(`jsono: 硬链接备份不可用(${ e.code || e.message }), 退化为复制 => ${ bak }`);
        try {
            fs.unlinkSync(bakTmp);
        } catch (e2) { /* 忽略 */ }
    }

    try {
        fs.copyFileSync(file, bakTmp);
        fs.renameSync(bakTmp, bak);
    } catch (e) {
        console.warn(`jsono: 备份 ${ bak } 失败, 继续写入 => ${ e.message }`);
    }
}


// 读取备份文件的内容, 不可用时返回null
function readBak (file) {
    let bak = `${ file }.bak`;
    if (!fs.existsSync(bak)) return null;
    try {
        return JSON.parse(fs.readFileSync(bak, 'utf8'));
    } catch (e) {
        console.error(`jsono: 备份文件不可用 => ${ bak }, ${ e.message }`);
        return null;
    }
}


/**
 * 普通写入: 直接覆盖目标文件(当前实际使用的写盘方式, 取代 atomicWrite)
 * 与 atomicWrite 的差别: 不写临时文件、不 fsync、不备份 .bak;
 * 极端情况下(断电/崩溃)可能留下被截断的内容, 但每次保存少一次 fsync, 明显更快
 * @param file {String} 目标文件(绝对路径)
 * @param str {String} 已经序列化好的内容
 */
function writeJson (file, str) {
    fse.ensureDirSync(path.dirname(file));
    fs.writeFileSync(file, str);
}


class Jo {

    /**
     *
     * @param jsonPath {String} json file path
     * @param initData {*} 初始数据
     */
    constructor (jsonPath, initData = {}) {

        jsonPath = path.resolve(__dirname, `${ jsonPath }`);
        initData = initData || {};
        this.jsonPath = jsonPath;

        // 清理历史遗留的临时文件残渣(原子写停用后不再产生新残渣); 这只是打扫, 与写入方式无关
        cleanStaleTmp(jsonPath);

        if (!fs.existsSync(jsonPath)) {

            // 文件不存在: 直接用 initData 建库
            // [停用中] 原子写版本这里会先尝试从 .bak 自愈, 见 atomicWrite 的说明
            this.json = initData;
            writeJson(jsonPath, JSON.stringify(initData));

        } else {

            let str = fs.readFileSync(this.jsonPath, 'utf8');

            try {
                this.json = JSON.parse(str);
            } catch (e) {
                // 内容坏掉时不再尝试用 .bak 自愈, 直接抛错(与引入原子写之前的行为一致)
                console.error(`jsono: ${ jsonPath } 不是合法json => ${ e.message }`);
                throw e;
            }

        }
    }

    // 获取文件最新内容，避免多个对象实例写入操作被覆盖
    refresh () {
        let str = fs.readFileSync(this.jsonPath, 'utf8');
        let nowJson = JSON.parse(str);
        //this.json = _.merge(nowJson, this.json);
        this.json = nowJson;
        return this;
    }

    save () {
        //this.refresh();
        return this._save();
    }

    _save () {
        // 原子写已停用: 直接覆盖写入; 需要恢复原子写时把本行换成
        // atomicWrite(this.jsonPath, JSON.stringify(this.json));
        // 不缩进(紧凑格式): 体积小、序列化快, 对 viewer.json 这种 30MB 量级的效果很明显
        writeJson(this.jsonPath, JSON.stringify(this.json));
        return this;
    }

    merge (key, obj) {
        let args = [].slice.call(arguments);
        obj = args[1] || args[0];
        key = args[1] && args[0];
        let oldVal = this.get(key);

        if (!oldVal) {
            oldVal = _.isArray(obj) ? [] : {};

            // 与 set() 同一份内存写入逻辑(含 'a.b' 点号路径), 但不落盘: 末尾的 save() 会统一写一次
            if (key) {
                setIn(this.json, key, oldVal);
            } else {
                this.json = oldVal;
            }
        }

        // 数组合并或对象合并
        if (_.isArray(oldVal) && _.isArray(obj)) {
            obj.forEach((v, i) => {
                oldVal.push(v);
            });
        } else {
            Object.assign(oldVal, obj);
        }

        return this.save();
    }

    set (key, val = {}) {
        if (!key) return this;

        // 传对象/数组: 整体替换json内容; 和 set(key,val) / merge 一样自动落盘, 避免调用方漏掉save
        if (typeof key === 'object') {
            this.json = key
            return this.save();
        }

        setIn(this.json, key, val);

        return this.save();
    }

    get (key) {
        if (!key) return this.json

        let keys = key.split('.')

        return (function fx (namespace, keys) {
            let k = keys.shift()
            let o = namespace[k]
            if (o && keys.length) return fx(namespace[k], keys)
            return o
        })(this.json, keys);
    }

    match (key) {
        return this.get(key)
    }

}


// atomicWrite 同时导出, 供其它需要原子写的地方复用
export { Jo, atomicWrite }


export default function (jsonFile, initData) {

    return new Jo(jsonFile, initData)

}
