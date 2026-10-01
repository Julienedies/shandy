/**
 * Created by j on 18/7/22.
 */

import jodbData from '../../../libs/jodb-data'
import _tags from './tags'

// tags 数据, 图片可选 (与 system.js:22-24 保持一致)
let getTagsDb = function (notBeforeGet) {
    return _tags.getDb(notBeforeGet);
}

let plans

// plans 惰性初始化: post/del 可能先于 get 到达, 不能依赖 data() 里那次赋值
function getPlansDb () {
    plans = plans || jodbData('plan', [])
    return plans
}

function data () {
    let plansDb = getPlansDb()
    return {plans: plansDb.get(), tags: getTagsDb().convert()};
}

export default {

    get: function (req, res) {
        res.json(data());
    },

    // 创建一个计划
    post: function (req, res) {
        let obj = req.body;
        obj['股票名称'] && getPlansDb().set(obj);  // 临时处理 jhandy 下无法通过get方法获取计划数据, 使用空post替代get获取数据
        res.json(data());
    },

    del: function (req, res) {
        let id = req.params.id;
        getPlansDb().find(id).remove();
        res.json(data());
    }
}
