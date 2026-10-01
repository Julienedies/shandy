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


// 清理异常退出残留的临时文件; 只清理"主人已死"或"已经很旧"的, 绝不碰其它进程正在写的文件
function cleanStaleTmp (file) {
    let dir = path.dirname(file);
    let prefix = `.${ path.basename(file) }.`;
    let now = Date.now();

    try {
        fs.readdirSync(dir).forEach(function (name) {
            if (name.indexOf(prefix) !== 0 || !/\.tmp$/.test(name)) return;

            let full = path.join(dir, name);
            let arr = name.match(/\.(\d+)\.tmp$/);
            let pid = arr && Number(arr[1]);

            try {
                let stale = (pid && !isAlive(pid)) || (now - fs.statSync(full).mtimeMs > TMP_MAX_AGE);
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

    // 备份旧文件; 备份也走"临时文件+改名", 保证 .bak 自身是完整的
    if (fs.existsSync(file)) {
        let bak = `${ file }.bak`;
        try {
            fs.copyFileSync(file, `${ bak }.tmp`);
            fs.renameSync(`${ bak }.tmp`, bak);
        } catch (e) {
            console.warn(`jsono: 备份 ${ bak } 失败, 继续写入 => ${ e.message }`);
        }
    }

    // 同一个磁盘卷内的改名是原子操作, 读方只会看到完整的旧文件或完整的新文件
    fs.renameSync(tmp, file);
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

        cleanStaleTmp(jsonPath);

        if (!fs.existsSync(jsonPath)) {

            // 文件丢失时优先从 .bak 恢复, 避免意外丢数据
            let bakJson = readBak(jsonPath);

            if (bakJson !== null) {
                console.warn(`jsono: ${ jsonPath } 不存在, 已从 .bak 恢复`);
                this.json = bakJson;
                atomicWrite(jsonPath, JSON.stringify(bakJson, null, '\t'));
            } else {
                this.json = initData;
                atomicWrite(jsonPath, JSON.stringify(initData));
            }

        } else {

            let str = fs.readFileSync(this.jsonPath, 'utf8');

            try {
                this.json = JSON.parse(str);
            } catch (e) {
                console.error(`new Jo error on => ${ jsonPath }`, e.message);

                // 保留损坏现场: 复制一份副本(不移动原文件, 便于人工排查)
                let corrupt = `${ jsonPath }.corrupt.${ Date.now() }`;
                try {
                    fs.writeFileSync(corrupt, str);
                } catch (e2) {
                    console.error(`jsono: 保存损坏文件的副本失败 => ${ e2.message }`);
                }

                let bakJson = readBak(jsonPath);

                // 无法自愈时保持原有行为: 抛错
                if (bakJson === null) {
                    console.error(`jsono: ${ jsonPath } 已损坏, 且没有可用的 .bak, 无法自动恢复`);
                    throw new Error(e);
                }

                console.warn(`jsono: ${ jsonPath } 已损坏, 已用 .bak 恢复; 损坏副本 => ${ corrupt }`);
                this.json = bakJson;
                atomicWrite(jsonPath, JSON.stringify(bakJson, null, '\t'));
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
        // 原子写入: 避免断电/崩溃/磁盘满导致json文件被截断
        atomicWrite(this.jsonPath, JSON.stringify(this.json, null, '\t'));
        return this;
    }

    merge (key, obj) {
        let args = [].slice.call(arguments);
        obj = args[1] || args[0];
        key = args[1] && args[0];
        let oldVal = this.get(key);

        if (!oldVal) {
            oldVal = _.isArray(obj) ? [] : {};
            this.set(key, oldVal);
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

        let keys = key.split('.');

        (function fx (namespace, keys) {
            let k = keys.shift()
            let o = namespace[k]

            if (keys.length) {

                o = namespace[k] = o || {}
                fx(o, keys)

            } else {
                namespace[k] = val
            }

        })(this.json, keys);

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
