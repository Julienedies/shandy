/**
 * 图片 -> 记录 map 的键规则
 * Created by j on 2026-10-02.
 *
 * 必须与服务端 src/server/helper/viewerDir.js 的 getImgKey 逐字一致, 否则绑不上数据:
 *   取文件名 -> 空格与 "." 全换 "_" -> 去掉尾部 "_png"
 * 例: "...\\浙文互联 2025-05-06下午3.20.41 -浙文互联-600986.png"
 *     => "浙文互联_2025-05-06下午3_20_41_-浙文互联-600986"
 * 注意: 只按文件名取键, 同目录树里同名文件会撞键(与旧 _V 缓存行为一致)。
 */

export default function getImgKey (imgPath) {
    return String(imgPath).split(/[\\/]+/img).pop().replace(/\s+|\./img, '_').replace(/_png$/, '');
}
