/*!
 * Created by j on 18/9/14.
 */

import "babel-polyfill";

import "./index.html";
import "../../css/common/common.scss";
import "./icViewer.scss";
import "./style.scss";

import $ from "jquery";

import brick from "@julienedies/brick";
import "@julienedies/brick/dist/brick.css";

import "../../js/common.js";

import api from "./viewer-api";
import utils from "../../../libs/utils";

import backTop from "../../js/back-top";

import historyModel from "./historyModel";

import markTagCtrl from "./markTag-ctrl";
import listCtrl from "./list-ctrl";
import attachCtrl from "./attach-ctrl";


// viewer 记录 / tags / system 全部只走 HTTP: ./viewer-api 封装 /stock/viewer2* 与 /stock/system2

window.$ = $;
window.brick = brick;

window.TAGS_FILTER = [
	"交易错误",
	"交易统计",
	"交易风险",
	"行情类型",
	"目标行情",
	"行情驱动因素",
];


// 播放间隔(ic-viewer-interval)原来在这里同步读本地 setting, 浏览器里没有 fs
// (libs/setting -> jsono -> fs), 改为在 mainCtrl 里等到 GET /stock/setting 之后再 brick.set

brick.services.reg("historyModel", historyModel);

brick.reg("mainCtrl", async function (scope) {
	backTop();

	const historyModel = brick.services.get("historyModel");

	let $elm = scope.$elm;
	let $list = $("#list");
	let $imgDir = $("input[name=imgDir]");
	let $countShow;

	let isReverse = true; // 图片顺序反转
	let isRefresh = false; // 是否刷新
	let isOrigin = true; // 按图片原始时间排序
	let isFilterByMark = false; // 根据图片是否被标记进行过滤
	let filterInput = ""; // 过滤关键词
	// 当前目录的全量数据(未过滤): 过滤态变化时用它本地重算, 免去重发 api.getDir
	// 注意 scope.urls 始终是"当前显示的那一份"(list-ctrl.js:29 按索引取用), 两者不要混用

	let urlsByDayMap = {}; // 图片按日期分组map
	let viewDate; // 要查看的日期
	
	let viewerVm = {};

	let tagsMap = {}; // 以tag id 为Key 生成 tags Map
	let systemMap = {}; // 以system id 为key 生成 system Map

	// tags/system 只走 HTTP(/stock/system2 => {system:[...], tags:{<类型名>:[...]}}), 不再读本地 json;
	// 必须在首次 scope.init(imgDir) 之前完成, 否则 bindViewerData 里 tagsMap[id]/systemMap[id] 取不到对象
	try {
		let sysRes = await api.getSystem2();
		(sysRes.system || []).forEach((item) => {
			systemMap[item.id] = item;
		});
		Object.keys(sysRes.tags || {}).forEach((type) => {
			(sysRes.tags[type] || []).forEach((item) => {
				tagsMap[item.id] = item;
			});
		});
	} catch (err) {
		console.error("加载 system/tags 数据失败 =>", err);
	}

	// setting 也走 HTTP(GET /stock/setting): 浏览器里没有 fs
	// (原来是在模块顶层同步读本地 setting, 见本文件顶部说明)
	try {
		let settingRes = await api.getSetting();
		viewerVm = settingRes.viewer || {};
		brick.set("ic-viewer-interval", viewerVm.interval || 10);
	} catch (err) {
		console.error("加载 setting 失败 =>", err);
	}

	// 设置viewer播放间隔
	scope.setViewerInterval = function (e) {
		let val = $(this).val() * 1;
		brick.icViewer.set("interval", val);
		api.saveSetting("viewer.interval", val).catch((err) => {
			console.error("保存 viewer.interval 失败 =>", err);
		});
		$.icMsg(val);
	};

	// 特定临时操作
	scope.ls = function () {
		if (confirm("确定此次临时操作？？？ 记得先备份数据，避免数据损坏！")) {
			//helper2.setTo(viewerJodb); // 更改热点系统
		}
	};

	// 检查 DB 里的图片记录是否存在于文件系统，不存在的话删掉 DB 里的记录
	// 校验在服务端(接口 10: POST /stock/viewer2/clean), 浏览器里没有 fs.existsSync
	scope.clean = async function (e) {
		$.icSetLoading(); // brick 全局遮罩(全屏 div, 顺带挡住重复点击)
		let res;
		try {
			res = await api.clean(); // 干跑: 服务端校验, 只返回坏记录(不删)
		} catch (err) {
			console.error(err);
			return $.icMsg("读取 viewer 数据失败, 查看控制台.");
		} finally {
			$.icClearLoading(); // 必须在 confirm 之前清掉, 否则确认框会蒙着灰
		}

		let resultArr = res.bad || [];

		if (!resultArr.length) {
			return $.icMsg("没有错误图片记录.");
		}

		if (
			confirm(
				`是否删除以下 ${resultArr.length} 项：\r\n ${JSON.stringify(
					resultArr,
					null,
					"\t"
				)}`
			)
		) {
			// 带上坏记录清单再调一次 => 服务端不再全表扫描
			$.icSetLoading();
			let delRes;
			try {
				delRes = await api.clean(true, resultArr.map((r) => r.img));
			} catch (err) {
				console.error(err);
				return $.icMsg("删除失败, 查看控制台.");
			} finally {
				$.icClearLoading();
			}
			$.icMsg(`已删除 ${delRes.removed} 项${delRes.failed ? `, ${delRes.failed} 项失败` : ""}.`);
		}

		console.info("scope.clean", resultArr);
	};

	// 刷新page
	scope.reload = function (e) {
		location.reload();
	};

	// 刷新目录数据(服务端已无 _R/_V 磁盘缓存, 这里只需重新拉取)
	scope.refresh = function (e) {
		isRefresh = true;
		isFilterByMark = false;
		scope.init();
		setTimeout(() => {
			isRefresh = false;
		}, 200);
	};

	// 反转图片列表排序
	scope.reverse = function (e) {
		//scope.urls.reverse();
		//$list.icRender('list', scope.urls);
		isReverse = !isReverse;
		scope.init();
	};

	// 按原始顺序排序显示
	scope.toggleOrigin = function (e) {
		isOrigin = $(this).prop("checked");
		scope.init();
	};

	// 过滤图片是否已经标记
	scope.onFilterByMarked = function (e) {
		isFilterByMark = $(this).prop("checked");
		_applyFilter();
	};

	// 按照点击的tag过滤图片urls
	scope.onFilterByTag = function (e, tag) {
		console.log(tag);
		e.stopPropagation();
		let $input = $elm.find("#filterInput");
		
		if (filterInput === tag) {
			filterInput = "";
			$input.val(filterInput);
		} else {
			filterInput = tag;
			$input.val(filterInput);
		}
		_applyFilter();
	};

	// 根据输入的关键词过滤图片urls
	scope.onFilterByInput = function (e) {
		filterInput = $(this).val();
		_applyFilter();
	};

	// 搜索按钮点击触发
	scope.search = function (e) {
		filterInput = $(this).prev().val();
		_applyFilter();
	};
	
	// 重置按钮点击回调
	scope.resetTheFilter = function (e) {
		let $input = $(this).prevAll('input[type="search"]');
		$input.val('');
		scope.onFilterByInput.apply($input);
	};

	// 预设按钮点击回调
	scope.setFilterInput = function (e) {
		let $input = $(this).prevAll('input[type="search"]');
		$input.val("焦点or龙头or昨日or最近");
		scope.onFilterByInput.apply($input);
	};
	
	// 预设标签点击回调，过滤显示
	scope.searchForSelf = function (e) {
		let $th = $(this);
		let $input = $th.prevAll('input[type="search"]');
		$input.val($(e.target).text());
		scope.onFilterByInput.apply($input);
	};

	/**
	 * 根据输入的关键词过滤图片urls
	 * @param {Array} urls
	 * @param {String} filterInput
	 * @returns {Array}
	 */
	function _filterByInput(urls, filterInput) {
		String.prototype.J_includes = function (input) {
			let arr = input.split(/or/gim);
			for (let i = 0; i < arr.length; i++) {
				let val = arr[i];
				if (this.includes(val)) {
					return true;
				}
			}
		};

		return urls.filter((v, i) => {
			let a = [];
			let b = [];
			if (v.f.J_includes(filterInput)) {
				return true;
			}
			if (v.system.length) {
				a = v.system.filter((v) => {
					return v.name.J_includes(filterInput);
				});
				if (a.length) {
					return true;
				}
			}
			if (v.tags.length) {
				b = v.tags.filter((v) => {
					return v.text.J_includes(filterInput);
				});
				if (b.length) {
					return true;
				}
			}
		});
	}

	/**
	 * 按"当前过滤态"(是否按标记过滤 + 关键词)用本地全量重算列表并渲染 —— 不发请求。
	 * 全量 = scope.allUrls(_init 目录分支里 bindViewerData 之后、过滤之前的那份);
	 * "按原始时间排序 + 已选某日"时只在该日切片内过滤(与 _init 数组分支 :422 的行为一致)。
	 * 旧实现下这几个入口都调 scope.init() => 用当前目录再发一次 api.getDir, 而过滤纯属本地逻辑
	 * (见 doc/viewer2_optimize_plan.md §7.3-5/6)。
	 */
	function _applyFilter() {
		let base = scope.allUrls || scope.urls || [];
		if (isOrigin && viewDate) {
			base = base.filter((v) => {
				return v.d === viewDate;
			});
		}
		let urls = base;
		if (isFilterByMark) {
			urls = urls.filter((v) => {
				return v.system.length || v.tags.length;
			});
		}
		if (filterInput) {
			urls = _filterByInput(urls, filterInput);
		}
		scope._init(urls);
	}

	// 换目录时的重置: 搜索关键词 + 单日视图(集中一处, 只在"目录改变"的入口调用)
	// 原来 filterInput 是在 _init 里被无差别清空 => 关大图重拉(viewer-close => _init())也会误清
	function _resetForDirChange() {
		filterInput = "";
		viewDate = undefined;
		$elm.find("#filterInput").val(""); // 同步搜索框显示(与 onFilterByTag :210/:213 同法)
	}

	// 把服务端挂在每条图片项上的裸记录加工成页面要用的形态(取代原来的本地 _V 缓存 map 查找)
	// 来源 = 服务端写在项上的 _tags / _system / _tradeInfo(裸 id, 见 doc/viewer2_optimize_plan.md §7.5);
	// 这里只读 _*、不写 _* => 同一批 item 被重复调用(传数组的 _init / viewer-close 重拉后)结果一致
	function bindViewerData(urls) {
		urls = urls || scope.urls;

		urls.forEach((o) => {
			// 附加标签信息 和 交易系统信息; 库里没有该图(没标记过)时服务端给的是空数组
			o.tradeInfoText = o._tradeInfo;
			o.tags = (o._tags || []).map((v) => {
				return tagsMap[v];
			});
			o.system = (o._system || []).map((v) => {
				return systemMap[v];
			});
		});
	}

	// viewer mark change: 打标签(接口 1 POST /stock/viewer2)是服务端先落库再响应,
	// 这里不再需要原来的"1 秒后刷新本地 _V 缓存"补偿
	// scope.on("viewer-change", function (e, obj) {
	// 	console.log("viewer-change", e, obj);
	// });

	// viewer关闭后，因为markTag标签改变，需要重新拉取本目录的 DB 记录并更新urls数据
	// 注意"viewer-close"回调函数这里，改变的情况是1.标签改变; 2. 图片删除操作; 3: 行情标记
	scope.on("viewer-close", function () {
		scope._init();
	});

	// 按单日分类图片
	function viewByDay(urls) {
		urlsByDayMap = {}; // 清空上次月份的单日数据
		urls.forEach((v, i) => {
			let d = v.d;
			let arr = (urlsByDayMap[d] = urlsByDayMap[d] || []);
			arr.push(v);
		});
		scope.render("viewByDay", { model: { map: urlsByDayMap, date: viewDate } });
	}

	// 点击后显示单日的股票
	scope.viewForDay = function (e, day) {
		viewDate = day;
		scope._init(urlsByDayMap[day]);
	};

	// 当查看日期选择改变
	scope.onChangeOfViewDay = function (msg) {
		console.log(msg);
		viewDate = msg.value;
		if (viewDate) {
			scope._init(urlsByDayMap[viewDate]);
		} else {
			scope._init();
		}
	};
	

	// 拉取某目录的图像清单 + 该目录全部 DB 记录(取代 helper.getImages + helper.getViewerCacheJo)
	// res 形态: {urlPrefix, urls, bad, error}; 每项自带 _tags/_system/_tradeInfo(裸值, 见 doc/viewer2_optimize_plan.md §7.5)
	async function loadDirData (dir) {
		let res = await api.getDir(dir, { isReverse, isOrigin });

		// 图片地址统一走 HTTP: 复用既有的 /file/?path= 路由(renderer/js/utils.js:8 的 FILE_PATH 惯例)
		// 页面是 http://localhost:3300 加载, file:// 在浏览器里不可用; 服务端 file.js:22 会 decodeURIComponent
		// (不新增 /img/ 收窄路由: 见 doc/VIEWER_HTTP_PLAN.md §7.0"接口 12 已取消" / §11 v3.11)
		(res.urls || []).forEach((v) => {
			v.src = `/file/?path=${ encodeURIComponent(v.f) }`;
		});

		// 文件名解析失败: 旧版会逐个 alert 后跳过(中断式), 这里改成一次性提示 + 控制台明细
		if (res.bad && res.bad.length) {
			console.warn("viewer2: 以下图片文件名无法解析日期/代码, 已跳过 =>", res.bad);
			$.icMsg(`有 ${ res.bad.length } 个图片文件名无法解析, 已跳过(见控制台)`);
		}

		return res;
	}	

	/**
	 *
	 * @param {*} [dir]
	 */
	scope.init = function (dir) {
		$.icSetLoading();
		// 为什么这里使用定时器？因为 $.icSetLoading
		setTimeout(() => {
			scope._init(dir);
			$.icClearLoading();
			isRefresh = false;
		}, 40);
	};

	/**
	 * 显示目录下图片列表
	 * @param [dir] {Array| String} 图片数组或图片目录路径
	 * @returns {Promise<*>}
	 * @private
	 */
	scope._init = async function (dir) {
		let urls;
		// 如果直接传递一个图片数组, 通常是查看某天图片
		if (Array.isArray(dir)) {
			urls = dir;
			console.log("init调用参数 传递了一个数组，而不是一个目录");
			console.log("urls =>", urls);
			scope.urls = urls;

			// 数组来自当前目录, 用已取回的 DB 记录重新绑定
			bindViewerData(urls);

			if (isOrigin && !viewDate) {
				viewByDay(urls);
			}
		} else {
			dir = dir || scope.imgDir;
			scope.imgDir = dir;
			// 目录是否存在交给服务端判断: GET /stock/viewer2/dir 会返回
			// {urls:[], error:"目录不存在: ..."}, 由下面的 if (!urls.length) 统一提示
			// (浏览器里没有 fs.existsSync)
			$imgDir.val(dir);
			
			console.log('api.getDir start');
			let res;
			try {
				res = await loadDirData(dir);
			} catch (err) {
				console.error(err);
				return $.icMsg(`读取目录数据失败 => ${ dir }`);
			}
			console.log('api.getDir end');

			urls = res.urls || [];

			if (!urls.length) {
				return $.icMsg(res.error || "no images.");
			}

			// 绑定附加viewer数据(来自 DB 记录, 取代 _V 本地缓存)
			bindViewerData(urls);

			// 记下"当前目录 + 当前排序"的全量(过滤前): 过滤态变化时本地重算用
			scope.allUrls = urls;

			// 如果按是否标记对图片进行过滤
			if (isFilterByMark) {
				urls = urls.filter((v, i) => {
					return v.system.length || v.tags.length;
				});
			}

			// 如果有过滤关键词
			if (filterInput) {
				urls = _filterByInput(urls, filterInput);
			}

			console.log("urls =>", urls);
			scope.urls = urls;

			// 原始顺序模式下显示日列表
			// 需要清空上次的数据
			if (isOrigin) {
				viewByDay(urls); // 按单日分类图片
				if (viewDate) {
					urls = urlsByDayMap[viewDate];
					scope.urls = urls;
				}
			} else {
				urlsByDayMap = {}; // 清空上次月份的单日数据
				scope.render("viewByDay", { model: { map: {}, date: "" } });
			}

			// 当前目录改由服务端记录(GET /stock/viewer2/dir 内写 setting.viewer.imgDir, 该写副作用刻意保留),
			// 见 doc/VIEWER_HTTP_PLAN.md §3.1 接口 2; 客户端不再写本地 setting
		}

		$list.icRender("list", urls);
		$("#countShow").text(`共有 ${urls.length} 项.`);
	};
	


	// 下拉里选一个图片目录(取代原来的系统目录对话框回调 onSelectImgDirDone) ic-click=addDir方式用
	// scope.addDir = function (e) {
	// 	// 走 brick 的 ic-change: src/core/directives/event.js:32 $doc.on('change','[ic-change]',_call),
	// 	// :41 fn.apply(this, [e]) => this 就是 select 元素, 所以这里用 $(this).val() 取值
	// 	let dir = $(this).val();
	// 	$(this).val("");            // 选完复位到占位项, 便于连续添加
	// 	if (!dir) return;
	// 	_resetForDirChange();       // 换目录 => 重置搜索关键词 + 单日视图
	// 	historyModel.add(dir);      // 登记 => 触发 change => render("history") + saveSetting + loadDirs()
	// 	scope.init(dir);            // init 内部会 scope.imgDir = dir 并 $imgDir.val(dir)
	// };

	// 下拉里选一个图片目录添加(取代原来的系统目录对话框回调 onSelectImgDirDone)
	scope.on('candidates-change', function(e, event) {
		console.log(e, event);
		let $select = $(event.target);
		let dir = $select.val();
		$select.val("");            // 选完复位到占位项, 便于连续添加
		if (!dir) return;
		_resetForDirChange();       // 换目录 => 重置搜索关键词 + 单日视图
		historyModel.add(dir);
		scope.init(dir);
	});

	// 显示某个历史目录
	scope.show = function (e, dir) {
		//let $th = $(this).icSetLoading();
		dir = $(this).data("dir"); // 目录字符里包含 : , 所以没有使用事件参数
		_resetForDirChange();       // 换目录 => 重置搜索关键词 + 单日视图
		scope.init(dir);
		/*        $.icSetLoading();
                setTimeout(() => {
                    scope.init(dir);
                    $.icClearLoading();
                }, 40);*/
		//$.icClearLoading();
		//$th.icClearLoading();
	};

	// 删除历史目录
	scope.remove = function (e, dir) {
		dir = $(this).data("dir");
		confirm("确认删除?") && historyModel.remove(dir);
	};

	// ------------------------------------------------------------------------------------------------
	// 可添加目录列表(服务端扫盘候选): 全部走 HTTP
	// ------------------------------------------------------------------------------------------------

	scope.candidates = {};  // 候选添加目录

	scope.loadDirs = async function () {
		let res;
		try {
			res = await api.listDirs();
		} catch (err) {
			console.error("读取目录清单失败 =>", err);
			return;
		}
		scope.candidates = res.candidates || {};

		// 拼成两级下拉(optgroup = 类型, option = 月目录); 用 DOM 构建, 避免路径里的 & " 破坏 HTML
		let $sel = $("select[name=candidates]").empty();
		$sel.append($("<option>").val("").text("— 添加图片目录 —"));
		Object.keys(scope.candidates).forEach((type) => {
			let $group = $("<optgroup>").attr("label", type);
			scope.candidates[type].forEach((dir) => {
				$group.append($("<option>").val(dir).text(dir.split(/[\\/]+/).pop()));
			});
			$sel.append($group);
		});

		if (res.error) $.icMsg(res.error);
	};

	historyModel.on("change", () => {
		scope.render("history", {
			model: { dirs: historyModel.get2(), dir: scope.imgDir },
		});
		api.saveSetting("viewer.history", historyModel.get()).catch((err) => {
			console.error("保存 viewer.history 失败 =>", err);
		});
		scope.loadDirs();           // 登记/移除后刷新"可添加候选"
	});

	//////////////////////////////////////////////////////////////////////////////////////////////////////
	// main 程序入口
	//////////////////////////////////////////////////////////////////////////////////////////////////////

	let imgDir = viewerVm.imgDir;
	scope.imgDir = imgDir;

	historyModel.init(viewerVm.history || []);

	if (imgDir) {
		scope.init(imgDir);
	}

	scope.viewerVm = viewerVm;
	scope.render("crop", { model: scope.viewerVm || {} }, () => {
		scope.$elm.find("#interval").val(scope.viewerVm.interval);
	});

	//scope.loadDirs();           // 首次拉"根 + 可添加候选"
});

brick.reg("viewerListCtrl", listCtrl);

brick.reg("viewerAttachCtrl", attachCtrl);

brick.reg("viewerMarkTagCtrl", markTagCtrl);
