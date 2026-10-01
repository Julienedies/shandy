/*!
 * Created by j on 18/9/23.
 * 个股资料查看编辑
 */

import stocksManager from '../../../libs/stocks-manager'
import sjo from '../../../libs/jsono-stock.js'

export default {

    get: function (req, res) {
        let code = req.params.code
        let dob = sjo(code)
        res.json(dob.get())
    },

    post: function (req, res) {
        let code = req.params.code
        let data = req.body
        let dob = sjo(code)
        dob.merge(data)   // sjo() 返回 Jo, merge 内部已自动落盘
        res.json(dob.get())
    },

    list: function (req, res) {
        res.json(stocksManager.get())
    },

    map: function (req, res) {
        res.json(stocksManager.get())
    }



}
