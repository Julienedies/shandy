/**
 *
 * Created by j on 2019-08-18.
 */


import jodbData from '../../../libs/jodb-data'

import ViewerMap, { beforeGet } from '../../helper/viewerMap'

import tags from './tags'

const viewerMap = ViewerMap.getInstance();  // 全局单例

/*let systemJodb = dob('system', {
    beforeGet
});*/

// tags 数据， 图片可选
let getTagsDb = function (notBeforeGet) {
    return tags.getDb(notBeforeGet);
}

// system + 图片数据
let getDb = function (notBeforeGet) {
    let _beforeGet = notBeforeGet ? null : beforeGet;
    return jodbData('system', [],{beforeGet:_beforeGet});
}

// system + 图片数据 + tags + 图片数据
function getData (reverse) {
    viewerMap.get(reverse);
    let systemJodb = getDb();
    let tagsDb = getTagsDb();
    return {system: systemJodb.get2(), tags: tagsDb.convert()};
}


// system数据 + tags数据， 没有图片数据
function getData2 (reverse) {
    viewerMap.get(reverse);
    let systemJodb = getDb(true);
    let tagsDb = getTagsDb(true);
    return {system: systemJodb.get2(), tags: tagsDb.convert()};
}



export default {

    // 返回全部数据： system.json + 图片数据， tags.json +图片数据
    get (req, res) {
        let reverse = req.query.reverse;  // reverse 是 1 或 0; 主要定义图片排序方式; 1是反序; 缺省正序
        res.json(getData(reverse));
    },

    // 返回数据不包含图片： system.json数据 +  tags.json数据
    get2 (req, res) {
        let reverse = req.query.reverse;  // reverse 是 1 或 0; 主要定义图片排序方式; 1是反序; 缺省正序
        res.json(getData2(reverse));
    },


    // 修改某个system 项
    // 示例图片现在已经没用; 最早这个项是为了存储对应的图片，但后面已经改成了图片存储对应的system标签
    post (req, res) {
        let obj = req.body;
        //obj['示例图片'] = obj['示例图片'] || '';
        let systemJodb = getDb();
        let result = systemJodb.set(obj);
        res.json(getData());
    },


    // 删除 system.json 里的某条system项
    del (req, res) {
        let id = req.params.id;
        let systemJodb = getDb();
        systemJodb.remove(id);
        res.json(getData());
    },


    // 调整system.json 里 system项的位置
    move (req, res) {
        let id = req.params.id;
        let dest = req.params.dest;
        let systemJodb = getDb();
        systemJodb.move(id, dest);
        res.json(getData());
    }
    
    
}
