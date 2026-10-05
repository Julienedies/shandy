/**
 * viewer2 目录清单: fs 列图 + 文件名解析 + 排序, 并合并 DB 里的 viewer 记录
 * Created by j on 2026-10-02.
 *
 * 逻辑从 renderer/pages/viewer2/helper.js 搬来(supplement / _sort / _sortByCodeAndDate),
 * 与旧实现逐字一致 —— 排序算法是历史调出来的, 顺序一改页面就"乱"。
 *
 * 与旧实现刻意的两点差异:
 *   · 不再用 _R 磁盘缓存(.user/viewer/<key>.json): 每次请求重扫目录(readdirSync 毫秒级)
 *   · 文件名解析失败不再 alert(服务端没有 alert): 跳过 + 记日志 + 在响应里返回 bad 列表
 */

import fs from 'fs';
import path from 'path';

import _ from 'lodash';
import moment from 'moment';

import viewerDb from './viewerDb';

// 目录路径 -> 最后两段 {name, date}
function dirNames (dirPath) {
    let d = String(dirPath).replace(/[\\/]+$/, '');
    let arr = d.split(/[\\/]+/img);
    let date = arr.pop();
    let name = arr.pop();
    return { name, date };
}

// 图片路径 -> 只含文件名的键; 客户端用同一规则(src/renderer/pages/viewer2/imgKey.js)
function getImgKey (imgPath) {
    return String(imgPath).split(/[\\/]+/img).pop().replace(/\s+|\./img, '_').replace(/_png$/, '');
}

// 文件名数组 -> {list: [{f,c,d,code}], bad: [文件名]}
function supplement (files, dir) {
    let list = [];
    let bad = [];

    files.forEach(function (f) {
        let fullPath = path.join(dir, f);
        let arr = f.match(/\d{6}(?=\.png$)/) || [];
        let code = arr[0];
        let f2 = f.replace('上午', 'am').replace('下午', 'pm');

        try {
            let arr2 = f2.match(/(\d{4}-\d{2}-\d{2})\s*[ap]m\d{1,2}\.\d{1,2}\.\d{1,2}/);
            if (!arr2) throw new Error(`文件名里找不到 日期+时间 => ${ f }`);
            let m = moment(arr2[0], "YYYY-MM-DD Ah.m.s");
            list.push({ f: fullPath, c: +m, d: arr2[1], code });
        } catch (err) {
            bad.push(f);
            console.error('viewerDir.supplement:', err.message);
        }
    });

    return { list, bad };
}

// 图片排序: 按日分组 -> 每 chunkSize 天一块 -> 相邻块合并同 code -> 块内按 code+日期 -> 整块反转
function _sort (images, isReverse, chunkSize, isMerge = true) {
    chunkSize = chunkSize || 4;

    // 先按时间排序
    images.sort((a, b) => {
        // d 恒为 "YYYY-MM-DD"(supplement 从文件名捕获) —— 定长 ISO 字符串的字典序 = 时间序,
        // 故这里直接比字符串。原写法在比较器里构造 moment(O(n log n) 次),
        // 实测 n=7195 时 440ms → 1ms(2026-10-04, 见 log.md)。
        return a.d < b.d ? -1 : (a.d > b.d ? 1 : 0);
    });

    // 按照日期分组
    let dateMap = _.groupBy(images, function (o) {
        return o.d;
    });

    // 获取日期key数组，按照4个4个截取分组, 等于先按时间大致排序
    let dateKeyArr = _.keys(dateMap);
    let dateKeyChunkArr = _.chunk(dateKeyArr, chunkSize);

    let dateMap2 = {};
    dateKeyChunkArr.forEach((chunks, index) => {
        chunks.forEach((dateKey) => {
            let arr = dateMap[dateKey];
            let arr2 = dateMap2[index] = dateMap2[index] || [];
            dateMap2[index] = arr2.concat(arr);
        });
    });

    let dateMapArr = _.values(dateMap2);

    // 处理相邻日期chunk数组里相同code被分割在两个chunk数组里的情况, 移动相同code的imgObj到同一个chunk数组
    if (isMerge) {
        _.reduceRight(dateMapArr, function (currentArr, prevArr) {
            prevArr.forEach((imgObj) => {
                for (let i = currentArr.length - 1; i >= 0; i--) {
                    let imgObj2 = currentArr[i];
                    if (imgObj2.code === imgObj.code) {
                        let arr = currentArr.splice(i, 1);
                        prevArr.push(arr[0]);
                    }
                }
            });
            return prevArr;
        });
    }

    let resultArr = [];

    for (let i = 0; i < dateMapArr.length; i++) {
        resultArr.push(_sortByCodeAndDate(dateMapArr[i]));
    }

    resultArr = isReverse ? resultArr.reverse() : resultArr;
    return _.flatten(resultArr, true);
}

// 对imgObj数组按照相同code分组, 再按日期排序
function _sortByCodeAndDate (images) {
    // @step1: 按照code分组
    let map = _.groupBy(images, function (o) {
        return o.code;
    });
    let arr = _.values(map);

    // @step2: 对code数组内部按日期排序
    arr.forEach(arr => {
        arr.sort(function (a, b) {
            return a.c - b.c;
        });
        let start = arr[0];
        let end = arr[arr.length - 1];
        if (start) start.start = 1;
        if (end) end.end = 1;
    });

    // @step3: 对code数组排序
    arr.sort(function (a, b) {
        return a[0].c - b[0].c;
    });

    return _.flatten(arr, true);
}

// 列目录: 过滤 .png -> 解析文件名 -> 排序; isOrigin 时改为按原始时间升序
function listDir (dir, conf = {}) {
    let files = fs.readdirSync(dir).filter(function (f) {
        return /\.png$/img.test(f);
    });

    let result = supplement(files, dir);
    let list = _sort(result.list, conf.isReverse !== false);

    if (conf.isOrigin) {
        list = list.slice().sort((a, b) => {
            return a.c - b.c;
        });
    }

    return { list, bad: result.bad };
}

// 可添加的类型目录白名单(用户 2026-10-04 要求): simg 下只允许这两个类型目录里的月目录
// 进入"添加图片目录"下拉; 其它类型(如"竞价系统", 以及 simg 里可能存在的其它杂项目录)不进候选。
// (v3.9 曾把白名单写成多级路径并追加 X归档\X交割单学习, v3.10 已整体回退 —— 见 doc/VIEWER_HTTP_PLAN.md §11)
// 只影响"可添加"这一路: 已登记在 history 里的目录照常显示 / 切换 / 删除。
const CANDIDATE_TYPES = ['目标行情', '交易记录'];

// 可添加的图片目录: 扫 root 下两级(<类型>/<YYYY-MM>), 只取白名单类型, 排除已在 history 里的
// 返回 { <类型>: [月目录绝对路径, ...] }, 按月倒序(与 historyModel._group 的排序口径一致)
// 供"添加图片目录"用(客户端原来是 @electron/remote 的系统目录对话框)
function listCandidates (root, history) {
    let known = new Set(history || []);
    let result = {};

    fs.readdirSync(root).forEach(function (type) {
        if (CANDIDATE_TYPES.indexOf(type) < 0) return;      // 白名单之外的类型直接跳过

        let typeDir = path.join(root, type);

        try {
            if (!fs.statSync(typeDir).isDirectory()) return;
        } catch (err) {
            return;                 // 单项读不到(权限/竞态)就跳过, 不影响其它
        }

        let arr = [];

        try {
            fs.readdirSync(typeDir).forEach(function (date) {
                let dir = path.join(typeDir, date);
                try {
                    if (!fs.statSync(dir).isDirectory()) return;
                } catch (err) {
                    return;
                }
                if (known.has(dir)) return;
                arr.push(dir);
            });
        } catch (err) {
            return;
        }

        if (!arr.length) return;

        arr.sort(function (a, b) {
            let f = function (s) {
                return s.split(/[\\/]+/).pop().replace('-', '.') * 1 || 0;
            };
            return f(b) - f(a);
        });

        result[type] = arr;
    });

    return result;
}

export default {

    // 目录清单 + 该目录(含子目录)全部 DB 记录的 map
    getDir (dir, conf = {}) {
        let { name, date } = dirNames(dir);
        if (!name || !date) {
            throw new Error(`viewerDir.getDir: 目录路径至少需要两级 => ${ dir }`);
        }

        // 目录不存在: 不抛错, 让前端能显示具体原因(浏览器里没法做 fs.existsSync)
        if (!fs.existsSync(dir)) {
            return { urlPrefix: '', urls: [], map: {}, bad: [], error: `目录不存在: ${ dir }` };
        }

        let { list, bad } = listDir(dir, conf);

        // 该目录下的全部记录 -> { "<getImgKey(img)>": {tags, system, tradeInfo} }
        // (等价于旧的 _V 本地缓存; 没标记过的图片库里没有行, 客户端按空值处理)
        let map = {};
        viewerDb.getByDir(dir).forEach(function (rec) {
            map[getImgKey(rec.img)] = {
                tags: rec.tags || [],
                system: rec.system || [],
                tradeInfo: rec.tradeInfo
            };
        });

        // 把记录直接挂到每条图片项上(用户 2026-10-04 要求): 客户端不必再算 getImgKey + 查 map;
        // `_` 前缀 = 不与客户端加工后的 tags/system 撞名(客户端只读这三个字段, 不写)
        list.forEach(function (item) {
            let rec = map[getImgKey(item.f)];
            item._tags = (rec && rec.tags) || [];
            item._system = (rec && rec.system) || [];
            item._tradeInfo = rec && rec.tradeInfo;
        });

        return {
            urlPrefix: `/img/${ name }/${ date }/`,   // 预留给将来的 /img 静态路由; 现在客户端仍用 file://
            urls: list,
            bad
            // 顶层 map 已取消: 数据已挂到 urls 每项上, 不再重复发一份(用户 2026-10-04 确认)
        };
    },

    listDir,
    listCandidates,
    getImgKey
};

