/**
 * Created by j on 18/6/17.
 */

import path from 'path'
import http from 'http'
import express from 'express'
import socket from 'socket.io'
import _events from 'events'
import bodyParser from 'body-parser'

import route from './routes/route'

import config from '../libs/config'

import favicon from '../renderer/img/favicon.ico'

const SERVER_PORT = config.SERVER_PORT;

const app = express();
const httpServer = http.Server(app);
const io = socket(httpServer, {
    pingInterval: 1000 * 1000,
    pingTimeout: 1500 * 1000
});

const EventEmitter = _events.EventEmitter;
const events = new EventEmitter();

const staticDir = path.resolve(__dirname, './');
const webStaticDir = path.resolve(__dirname, '../web');

// 上行请求体解析
app.use(bodyParser.json({limit: '50mb'}));
app.use(bodyParser.urlencoded({limit: '50mb', extended: true}));
//////////////////////////////////////////////////////////////////////////////////////////////
// 这段js主要是为了处理web浏览器和electron renderer环境的兼容性，这段代码只会在electron renderer中正常运行
app.get('/set_node_modules_path.js', (req, res) => {
    res.send(`
        try{
            window.nodeintegration = true;
            require('module').globalPaths.push('${ path.resolve(__dirname, '../../node_modules') }');
            require('debug-menu').install();
        }catch(err){
            console.log(err);
        }
    `);
});

app.get('/msg/', (req, res) => {
    let info = req.query.info;
    console.log('/msg', info);
    io.emit('warn', info);
    events.emit('warn', info);
    res.send(`info: ${ info }`);
});

app.get('/message/', (req, res) => {
    let reqQuery = req.query;
    let info = reqQuery.info;
    console.log('/message', req.url);
    //io.emit(info, req.query);
    events.emit(info, reqQuery);
    res.send(`info: ${ info }`);
});

app.post('/cls_news/', (req, res) => {
    let data = req.body;
    let msg = data.msg;
    //console.log('/cls_news', msg);
    io.emit('cls_news', msg);
    res.send({msg: `cls_news: ok`});
});

// 接收tdxq python 脚本发送的 盘面变化信息， 转发给其它IO客户端
app.post('/tdxq/', (req, res) => {
    let data = req.body;                    // 结构化，bodyParser.json 已启用（:34-35）
    console.log('/tdxq', data);
    io.emit('tdxq_alert', data);            // 推给 news 页
    res.send({ok: 1});
});

app.use('/web/', express.static(webStaticDir));
app.use('/upload/', express.static(config.UPLOAD_DIR));
app.use(express.static(staticDir));
app.use(express.static(path.resolve(__dirname, '../z')));

route(app);
//////////////////////////////////////////////////////////////////////////////////////////////

io.on('connection', function (socket) {

    socket.on('disconnect', function () {
        console.log('socket on disconnect!!');
    });

    socket.on('cls_news', function (msg) {
        //socket.broadcast.emit('cls_news', msg);
        console.log('socket on cls_news =>', msg);
        io.emit('cls_news', msg);
    });

    socket.on('shandy', function (msg) {
        console.log('socket:', msg);
        let event = msg.event || 'msg';
        // 触发事件, 通过server.on订阅事件
        events.emit(event, msg);
    });

});


//////////////////////////////////////////////////////////////////////////////////////////////

function F () {
    this.httpServer = httpServer;
    this.io = io;
    this.start = function (port) {
        port = port || SERVER_PORT;
        httpServer.listen(port, function () {
            console.log(`============== server start on port:${ port } ${ new Date().toLocaleString() }====================`);
        });
    }
    this.close = function () {
        httpServer.close();
    };
    this.push = function (msg) {
        try {
            io.emit('rts_push', msg);
        } catch (err) {
            console.error(err);
        }
    };
}

F.prototype = events;

export default new F();


