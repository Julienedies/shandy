/*!
 * viewer.json 页面级共用实例
 * Created by j on 2026-10-01.
 *
 * 每次 ju('viewer', [], {key:'img'}) 都会整份读盘 + JSON.parse(viewer.json 是 30MB 级),
 * 所以 viewer2 页面内(main.js 与 attach-ctrl.js)共用这一个实例:
 *   1) 省掉重复的读盘 + 解析;
 *   2) 两边操作的是同一份内存数据, attach-ctrl 的改动不用等 refresh 就能被 main 看到。
 * 注意: 这只是页面(进程)内共用, 跨窗口仍是各自一份, 重读靠 scope.refresh();
 *       以后可以改成服务器端单例。
 */

import ju from '../../../libs/jodb-user'

export default ju('viewer', [], { key: 'img' });
