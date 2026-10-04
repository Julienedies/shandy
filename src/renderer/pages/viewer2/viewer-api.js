/**
 * viewer2 数据访问层: 记录读写全部走 HTTP(/stock/viewer2*)
 * Created by j on 2026-10-02.
 *
 * 页面(main.js / attach-ctrl.js / markTag-ctrl.js)不再直接读写 viewer.json / 本地 _V 缓存,
 * 记录一律由服务端(action/viewer2.js -> helper/viewerDb.js, 落 .user/shandy.db)负责。
 * 只依赖 jquery, 不碰 fs / node, 以后可以在纯浏览器里跑。
 */

import $ from 'jquery';

const BASE = '/stock/viewer2';

function request (opt) {
    return new Promise((resolve, reject) => {
        $.ajax(opt).done(resolve).fail(reject);
    });
}

export default {

    /**
     * 列目录: 服务端 fs 列图 + 该目录(含子目录)全部 DB 记录
     * @param dir {String} 月目录绝对路径
     * @param [conf] {Object} {isReverse, isOrigin}
     * @returns {Promise<{urlPrefix, urls, map, bad, error}>}
     */
    getDir (dir, conf = {}) {
        return request({
            url: `${ BASE }/dir`,
            type: 'post',
            contentType: 'application/json',
            data: JSON.stringify({
                dir: dir,
                isReverse: conf.isReverse !== false,
                isOrigin: !!conf.isOrigin
            })
        });
    },

    /**
     * 单张图片的记录; 库里没有该图(没标记过)时返回 []
     * @returns {Promise<Array>}
     */
    getOne (img) {
        return request({ url: `${ BASE }?img=${ encodeURIComponent(img) }` });
    },

    /**
     * 整份记录(只在"清理数据"这种全量操作里用, 数据量大)
     * @returns {Promise<Array>}
     */
    getAll () {
        return request({ url: BASE });
    },

    /**
     * 单条 upsert(服务端先落库再响应)
     * @returns {Promise<Array>} [记录]
     */
    upsert (item) {
        return request({
            url: BASE,
            type: 'post',
            contentType: 'application/json',
            data: JSON.stringify(item)
        });
    },

    /**
     * 按 img(绝对路径)删
     * @returns {Promise<{ok, removed}>}
     */
    del (img) {
        return request({ url: `${ BASE }?img=${ encodeURIComponent(img) }`, type: 'delete' });
    },

    /**
     * 月份目录列表(服务端读 setting.viewer.history); 本阶段客户端未使用, 留给阶段 4
     * @returns {Promise<{list: Array}>}
     */
    listDirs () {
        return request({ url: `${ BASE }/dirs` });
    },

    /**
     * 交易系统 + 标签(不附图片数据): GET /stock/system2 (action/system.js 的 get2)
     * 与 viewer2/markTag.html 的 ic-submit-action="/stock/system2" 是同一个接口
     * @returns {Promise<{system: Array, tags: Object}>} tags 形如 { <类型名>: [{id,text,...}] }
     */
    getSystem2 () {
        return request({ url: '/stock/system2' });
    },

    /**
     * 接口 10: 服务端校验图片是否还在文件系统 + 批量删坏记录(浏览器里没有 fs.existsSync)
     * @param [apply] {Boolean} 不传只校验(干跑, 供确认框展示); true = 校验后真删
     * @param [imgs] {Array<String>} apply 时传干跑返回的坏 img 清单 => 服务端不再全表扫描
     * @returns {Promise<{ok, apply, bad, removed, failed}>}
     */
    clean (apply, imgs) {
        return request({
            url: `${ BASE }/clean`,
            type: 'post',
            contentType: 'application/json',
            data: JSON.stringify(apply ? { apply: true, imgs: imgs || [] } : {})
        });
    }
};
