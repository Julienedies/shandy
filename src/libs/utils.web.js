/**
 * libs/utils 的 web(浏览器)版实现 —— 仅用于 webpack target=web 构建。
 *
 * 替换机制(构建期条件判断, 与本仓库 e-bridge 的"同模块名 / 双构建不同实现"同一思路):
 *   .build/webpack/web.config.js -> plugins -> webpack.NormalModuleReplacementPlugin
 *   web 构建时把 'libs/utils' 命中为 'libs/utils.web.js';
 *   renderer(electron-renderer) 构建不替换 -> Electron 端能力(shell / dialog / 通达信 / 富途 ...)保持原样。
 *
 * 硬约束: 本文件不得 import 任何 node 内置模块 / electron / @electron/remote / shelljs / fs-extra,
 *         否则 target=web 会再次 resolve 失败。
 *
 * 约定: Electron 独有能力在此 no-op + console.warn(web 端不实现);
 *       需要返回值的给安全退化值, 避免调用方报 "undefined is not a function"。
 */

import _utils from './_utils.js'   // 纯前端(只依赖 moment): isTradingDate / isTradingTime / isTrading

function notImplemented (name) {
    return function () {
        console.warn(`[libs/utils.web] "${ name }" 只在 Electron 端可用, web 端未实现.`);
    };
}

export default {
    ..._utils,

    /* ---------- 浏览器里可正确实现 ---------- */

    err (msg, title = '') {
        console.error(title ? `[${ title }] ${ msg }` : msg);
        if (typeof window !== 'undefined' && typeof window.alert === 'function') {
            window.alert(title ? `${ title }\n${ msg }` : String(msg));
        }
    },

    msg (msg, title = '') {
        console.log(title ? `[${ title }] ${ msg }` : msg);
        if (typeof window !== 'undefined' && typeof window.alert === 'function') {
            window.alert(title ? `${ title }\n${ msg }` : String(msg));
        }
    },

    openExternal (url) {
        if (typeof window !== 'undefined' && window.open) window.open(url);
    },

    getIp () {
        return null;   // 原实现走 os.networkInterfaces, 浏览器拿不到本机内网 IP
    },

    sortByPinYin (arr) {
        return arr.sort((a, b) => String(a).localeCompare(String(b), 'zh'));
    },

    /* ---------- Electron 独有能力: web 端不实现(no-op) ---------- */

    preview: notImplemented('preview'),
    showItemInFolder: notImplemented('showItemInFolder'),   // 按需求: 该能力仅在 Electron 端保留
    openItem: notImplemented('openItem'),
    open: notImplemented('open'),
    select: notImplemented('select'),
    selectDir: notImplemented('selectDir'),
    timer: notImplemented('timer'),
    activeTdx: notImplemented('activeTdx'),
    activeFtnn: notImplemented('activeFtnn'),
    viewInTdx: notImplemented('viewInTdx'),
    viewInFtnn: notImplemented('viewInFtnn'),
    toggleApp: notImplemented('toggleApp'),
    addStock: notImplemented('addStock'),

    /* ---------- 需要返回值 / 有副作用的, 给安全退化值 ---------- */

    setting () {
        console.warn('[libs/utils.web] "setting()" 只在 Electron 端可用, web 端返回空对象.');
        return {};
    },
    fetch () {
        return Promise.reject(new Error('[libs/utils.web] "fetch()" 只在 Electron 端可用.'));
    },
    copy () {
        return Promise.reject(new Error('[libs/utils.web] "copy()" 只在 Electron 端可用.'));
    },
    move () {
        return Promise.reject(new Error('[libs/utils.web] "move()" 只在 Electron 端可用.'));
    },
    getStock () {
        return Promise.reject(new Error('[libs/utils.web] "getStock()" 只在 Electron 端可用.'));
    },
    getStockNameFromScreen () {
        return Promise.reject(new Error('[libs/utils.web] "getStockNameFromScreen()" 只在 Electron 端可用.'));
    },
};
