/**
 *
 * Created by j on 2020-01-01.
 */

/*import 'babel-polyfill'*/
import $ from 'jquery'

import utils from '../../../libs/utils'
import brick from '@julienedies/brick'
import api from './viewer-api'   // viewer 记录读写只走 HTTP(/stock/viewer2*)


export default function (scope) {

    // 标记错误, 已经废弃
    scope.markMistake = () => {
    };

    // 标记行情，把竞价系统获交易记录里的图片复制到对应的行情记录文件夹
    // (拷图 + 记录 img 改写都在服务端: POST /stock/viewer2/mark-quotation)
    scope.markQuotation = () => {
        let imgObj = scope.viewerCurrentImg;
        let imgFullPath = imgObj.f;

        // 先干跑取目标路径(服务端用 node path 计算, 客户端不碰 path / fs), 用户确认后再执行
        api.markQuotation(imgFullPath, false)
            .then((data) => {
                let distPath = data && data.distPath;
                if (!distPath) throw new Error('服务端未返回 distPath');
                if (!confirm(`是否复制\r\n ${ imgFullPath } \r\n到\r\n ${ distPath }?`)) return;
                return api.markQuotation(imgFullPath, true)
                    .then((ret) => {
                        $.icMessage(`${ imgFullPath } \r\n已经拷贝到 =>\r\n ${ (ret && ret.distPath) || distPath }.`);
                    });
            })
            .catch(err => {
                utils.err('error, 查看控制台.');
                console.error(err);
            });
    };

    // 回收站， 移动图片到对应目录的C文件夹
    // (搬文件在服务端: POST /stock/viewer2/move-to-trash; 记录删除仍走 api.del, 与改动前两步行为一致)
    scope.moveToTrash = () => {
        let imgObj = scope.viewerCurrentImg;
        api.moveToTrash(imgObj.f)
            .then(() => {
                return api.del(imgObj.f)
                    .catch((err) => {
                        console.error('moveToTrash: 删除 viewer 记录失败 =>', err);
                    });
            })
            .then(() => {
                $.icMessage('ok!');
            })
            .catch(err => {
                utils.err('error, 查看控制台.');
                console.error(err);
            });
    };


    // 编辑图片， windows还没有完成
    scope.editImg = () => {
        let imgObj = scope.viewerCurrentImg;
        //utils.preview(imgObj.f);
    };

    // 打开图片所在文件夹
    scope.viewItemInFolder = () => {
        utils.showItemInFolder(scope.viewerCurrentImg.f);
    };

    // 通达信中查看
    scope.viewInTdx = () => {
        console.log(scope.viewerCurrentImg);
        utils.viewInTdx(scope.viewerCurrentImg.code);
    };

    // 富途牛牛中查看
    scope.viewInFtnn = () => {
        utils.viewInFtnn(scope.viewerCurrentImg.code);
    };


    // 标记图片
    scope.viewerMarkTag = () => {
        brick.emit('viewer-markTag', scope.viewerCurrentImg);
    };


}
