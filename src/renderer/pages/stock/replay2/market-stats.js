/**
 * 市场技术统计 → 列表项表头行的 3 个分面迷你条
 *
 * 设计要点（见 doc/replay2_market_stats_plan.md）：
 *  - 3 个分面横排成列：最高板 / 涨停数（内含连板紫段）/ 炸板数，纵向读趋势；
 *  - 固定基数（跨年可比，不随数据最大值漂移）：最高板 20 / 涨停 100 / 炸板 60；
 *  - 原始值是字符串（"5" / ""），空串或非数字 ⇒ 按 0 处理，并用灰色数字标记"无记录"；
 *  - 只算数据，不碰 DOM，模板只读 replay.mstat。
 *
 * Created by j on 2026/11/13.
 */

// 固定满量程基数：超过即截顶（数字仍照实显示）
export const MSTAT_BASE = {
    '最高板': 20,
    '涨停数': 100,
    '连板数': 100, // 连板是涨停条里的一段，必须与涨停共用同一刻度
    '炸板数': 60
};

/**
 * 读某天的某个统计值
 * @return {{n:number, raw:string, ok:boolean}} 缺值 / 非数字 ⇒ ok:false
 */
function readStat (replay, key) {
    const o = replay && replay['市场技术统计'];
    const v = o && typeof o === 'object' ? o[key] : null;
    if (v === null || v === undefined) return { n: 0, raw: '0', ok: false };
    const raw = String(v).trim();
    if (!raw) return { n: 0, raw: '0', ok: false };
    const n = parseFloat(raw);
    if (!isFinite(n)) return { n: 0, raw: '0', ok: false };
    return { n, raw, ok: true };
}

// 满量程 = 10em（= 条的最宽长度）；想让柱状图更长/更短，只改这一个数
const FULL_EM = 10;

/**
 * 数值 → 条的宽度（em 数值，超过基数截顶）
 */
function em (n, base) {
    if (!(base > 0)) return 0;
    const v = Math.min(1, Math.max(0, n / base));
    return Math.round(v * FULL_EM * 100) / 100;
}

/**
 * 把 3 个分面的绘制数据挂到每条 replay 上（属性名 mstat）
 * @param {Array} replays - fixData 之后的数组
 * @return {Array} 原数组
 */
export function attachMarketStats (replays) {
    if (!Array.isArray(replays)) return replays;

    replays.forEach((r) => {
        const maxboard = readStat(r, '最高板');
        const limitup = readStat(r, '涨停数');
        const streak = readStat(r, '连板数');
        const broken = readStat(r, '炸板数');

        const wLimitup = em(limitup.n, MSTAT_BASE['涨停数']);
        const wStreak = Math.min(wLimitup, em(streak.n, MSTAT_BASE['连板数']));

        r.mstat = [
            {
                code: 'limitup', // 红：涨停数，紫段为连板数
                w: wLimitup,
                seg: true,
                segW: wStreak,
                v1: limitup.raw,
                v1miss: !limitup.ok,
                v2: streak.ok ? streak.raw : '',
                v2miss: !streak.ok,
                miss: !limitup.ok
            },
            {
                code: 'broken', // 绿：炸板数
                w: em(broken.n, MSTAT_BASE['炸板数']),
                seg: false,
                segW: 0,
                v1: broken.raw,
                v1miss: !broken.ok,
                v2: '',
                v2miss: true,
                miss: !broken.ok
            },
            {
                code: 'maxboard', // 橙：最高板（放末尾）
                w: em(maxboard.n, MSTAT_BASE['最高板']),
                seg: false,
                segW: 0,
                v1: maxboard.raw,
                v1miss: !maxboard.ok,
                v2: '',
                v2miss: true,
                miss: !maxboard.ok
            }
        ];
    });

    return replays;
}
