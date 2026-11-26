/**
 *
 * Created by j on 2021/12/4.
 */

import "./index.html";
import "../../css/common/common.scss";
import "./style.scss";

import $ from "jquery";
import brick from "@julienedies/brick";
import "@julienedies/brick/dist/brick.css";
import "@julienedies/brick/dist/brick.transition.js";

import "@fortawesome/fontawesome-free/css/all.css";
import "froala-editor/css/froala_editor.pkgd.css";
import "froala-editor/css/froala_style.min.css";
import "froala-editor/js/froala_editor.pkgd.min.js";

import voice from "../../../libs/voice.js"


import {
	GET_TAGS_DONE,
	DEL_TAG,
	TAG_SELECT_CHANGE,
	READY_SELECT_TAGS,
	ADD_TAG,
	TAGS_CHANGE,
	FroalaEditorConfig,
} from "../../js/constants";

import "../../js/utils.js";
import "../../js/common-stock.js";

import setTagCtrl from "../tags/set-tag-ctrl";
import selectTagsCtrl from "../tags/select-tags-ctrl";

import setRpCtrl from "./set-rp-ctrl";
import setLineCtrl from "./set-line-ctrl";

import replayCtrl from "./replayCtrl";

//brick.set('ic-event.extend', 'click,change,dblclick,focus,hover');
brick.set("ic-select-cla", "is-info");

brick.reg("setTagCtrl", setTagCtrl);
brick.reg("selectTagsCtrl", selectTagsCtrl);

brick.reg("setRpCtrl", setRpCtrl);
brick.reg("setLineCtrl", setLineCtrl);
brick.reg("replayCtrl", replayCtrl);

window.brick = brick;

brick.reg("rpListCtrl", function (scope) {
	let filterByType = "复盘&计划"; // 默认要显示的类型
	let filterByGroup = ""; // 编组过滤
	let dragOverCla = "onDragOver";
	//let rpMap = window.RPMQS_MAP = {};
	let rpMapByType = {};

	let $elm = this.$elm;
	let $title = $("title");

	let rpForm = {}; // 存储rp 表单数据
	let lines = [];

	let isFilterLine = 0;

	let _setRpBefore = null; // 修改的rp，用于渲染列表后的定位

	let listManager = brick.services.get("recordManager")();

	let forDate = brick.utils.getQuery("date");

	if (forDate) {
		$.icMsg(`当前针对的是特定日期: ${forDate}`);
	}

	scope.listManager = listManager;


	// 创建标签key
	window._GET_RP_KEY = function (rp, tagType) {
		let key = "";

		const getAliasMap = function (str) {
			let result = {};
			let arr = str.split(/[;||；]/gim);
			arr.map((v) => {
				let a = v.split(/[:：]/);
				result[a[0]] = a[1];
			});
			return result;
		};

		if (rp.line) {
			key = "line." + (rp.alias || rp.title) + "." + tagType;
		} else {
			if (rp.alias2) {
				// 别名2 是 一个 map结构， 用映射处理复杂输出
				let map = getAliasMap(rp.alias2);
				key = rp.alias + "." + (map[tagType] || tagType);
				key = key.replace("..", ".");
			} else if (/[.]$/gim.test(rp.alias)) {
				// 如果别名以.结尾，则别名为前缀， 别名 + 标签类型
				key = rp.alias + tagType;
			} else if (/-/gim.test(rp.alias)) {
				key = rp.alias.replace("-", tagType);
			} else {
				key = rp.alias;
			}
		}
		//let key = rp.line ? ('line.' + rp.title + '.' + tagType) : (/[.]/img.test(rp.alias) ? rp.alias : (rp.alias + '.' + tagType));
		key = key || "";
		return key.replace(/\.-/gim, "");
	};

	// 创建输入key
	window._GET_RP_KEY2 = function (rp, input) {
		//console.log(input);
		let key = "";
		if (rp.line) {
			key = "line." + rp.title + "." + input;
		} else {
			if (/\^/gim.test(input)) {
				console.log(input);
				key = input.replace("^", ""); // 如果input里含有^, 则使用input为key
			} else if (/[.]/gim.test(input)) {
				key = input; // 如果input里含有.,则使用input为key
			} else if (/[.]$/gim.test(rp.alias)) {
				key = rp.alias + input; // 如果以.结尾，
			} else if (/-/gim.test(rp.alias)) {
				key = rp.alias.replace("-", input);
			} else {
				key = rp.alias + "." + input;
			}
		}
		key = key || "";
		return key.replace(/\.-/gim, "");
	};

	// 是不是 复盘&计划 标签
	window._IS_PLAN = function (text, type) {
		type = type || "复盘&计划";
		return text === type;
	};

	// tag是不是有子标题选项
	window._HAS_SUB = function (text) {
		let tagObj = TAGS_MAP_BY_TEXT[text];
		return tagObj ? tagObj.sub : null;
	};

	// 把rp里的options选项里的 type tag ID，换成对应tag元素组
	function getTagsForRp(arr) {
		let map = {};
		if (Array.isArray(arr)) {
			arr.forEach((typeTagId) => {
				//console.log(typeTagId);
				let tag = window.TAGS_MAP_BY_ID[typeTagId];
				let type = tag.text;
				map[type] = window.TAGS_MAP[type] || []; // 对应的标签数组
			});
			return map;
		} else {
			return arr;
		}
	}

	// 把rp.json这个数组按type进行分组，生成一个map；
	function getRpMapByType(arr) {
		rpMapByType = {};
		arr.forEach((v, i) => {
			let type = v.type || "_null";
			let arr2 = (rpMapByType[v.type || "_null"] =
				rpMapByType[v.type || "_null"] || []);
			arr2.push(v);
		});
		return rpMapByType;
	}
	
	// 
	function createLineLinks(hotPoint) {
		hotPoint = hotPoint || rpForm['日内.资金方向'];
		let arr = [...lines, ...hotPoint];
		let uniqueArr = [...new Set(arr)];
		scope.render("lineLinks", { model: uniqueArr });
	}
	
	//
	function createRpSummary(val) {
		console.log(val);
		scope.render("rpSummary", { model: rpForm });
	}

	// 渲染rpList
	function render() {
		//$.icMsg("render rpList");
		let rpList = listManager.get();
		lines = [];
		rpList.sort((a, b) => {
			let al = a.level || 0;
			let bl = b.level || 0;
			return bl - al;
		});

		rpMapByType = getRpMapByType(rpList);

		// 根据类型过滤
		if (filterByType) {
			if (filterByType === "Re") {
				rpList = rpList.filter((v, i) => {
					return v.re === "true";
				});
			} else {
				rpList = rpMapByType[filterByType] || []; // 某些类型因为没有添加项，rpMapByType里不存在
			}
		}

		// 编组过滤
		/* if(filterByGroup) {
             rpList = rpList.filter((v, i) => {
                 return v.group === filterByGroup;
             });
         }*/

		//console.log(333, rpMapByType, rpList);
		// 对rpList数据进行处理，以方便显示
		rpList = rpList.map((item) => {
			let options = item.options;
			item._options = getTagsForRp(options);
			if (item.line && !item.freeze) {
				lines.push(item.title);
			}
			return item;
		});

		scope.render("types", {
			model: {
				rpMapByType: rpMapByType,
				filterByType: filterByType,
				date: rpForm.date,
			},
		});

		scope.render(
			"rpList",
			{ model: { rpList, rpForm, filterByType } },
			function () {
				/*$(this).find('li').on('dragstart', scope.dragstart)
                .on('dragover', scope.dragover)
                .on('dragleave', scope.dragleave)
                .on('drop', scope.drop);*/

				// 是否只显示line rp
				if (isFilterLine % 2) {
					isFilterLine = 0;
					scope.filterLine();
				}

				// 每次添加rp，重新render后定位到新添加的rp, 必须延迟，否则dom元素没有准备好
				if (_setRpBefore) {
					setTimeout(() => {
						goToRp(_setRpBefore);
						_setRpBefore = null;
					}, 900);
				}
			}
		);

		// 渲染页面时，生成对应的大局观摘要和主线热点
		if(filterByType === '复盘&计划'){
			createLineLinks();
			createRpSummary();
		} else {
			scope.render("lineLinks", { model: [] });
			scope.render("rpSummary", { model: [] });
		}
		

		// 修改document.title, 主要用于save2Text chrome插件;
		$title.text(`rp_${filterByType}_${formatDate()}`);
	}

	// 滚动到相关rp位置
	function goToRp(title) {
		//$.icMsg(title);
		let escapedVal = $.escapeSelector(title); // 转义特殊字符
		let $target = $(`ul li[data-title="${escapedVal}"]`);
		console.log(`ul li[data-title*="${escapedVal}"]`);
		if ($target.length) {
			let targetPosition = $target.position().top + $elm.scrollTop();
			$elm.animate({ scrollTop: targetPosition - 90 }, 300);
		}
	}

	//-----------------------------------------------------------
	window.GET_TAGS_DEF = window.GET_TAGS_DEF || $.Deferred();
	let getRpDef = $.Deferred();
	let getReplayDef = $.Deferred();

	function getRpData() {
		$.get("/stock/rp").done((data) => {
			getRpDef.resolve(data);
		});
	}

	// 获取特定日期的replay数据
	function getRpForm(date, callback) {
		date = date || J_FORMAT_DATE2();
		callback =
			callback ||
			function (data) {
				getReplayDef.resolve(data);
			};
		$.get(`/stock/replay?date=${date}`).done(callback);
	}

	// 设置和更新rp数据和replay数据会render
	function setList(rpData, replayData) {
		rpData = rpData || [];
		rpForm = replayData || rpForm;
		console.log(replayData, rpData);

		// 在这里整合一下rp 和 replay, 添加没有rp项的line
		// 筛选对象属性名是否包含特定字符
		const filterKeys = (object, searchString) => {
			return Object.keys(object).filter((key) => key.includes(searchString));
		};

		// 筛选出 line
		let filteredKeys = filterKeys(rpForm, "line.");
		console.log(filteredKeys); // 输出: ['line.**.**']
		filteredKeys = filteredKeys.map((v) => {
			return v.split(".")[1]; // 只要 line的名称部分，譬如"line.核聚变.个股序列"只要 核聚变
		});
		filteredKeys = [...new Set(filteredKeys)]; // 去重

		let linePla; // line占位模板引用
		rpData.forEach((v, i) => {
			if (v.type === "复盘&计划" && v.line) {
				let title = v.title;
				let index = filteredKeys.indexOf(title);
				// 准备使用的填充模板
				if (!linePla && title === "占位模板") {
					linePla = v;
				}
				// 如果rp里面包含了此line，则从列表里移除，不用填充
				if (index > -1) {
					filteredKeys.splice(index, 1);
				}
			}
		});

		// 填充不在rp里的line
		filteredKeys.map((v, i) => {
			let lineObj = JSON.parse(JSON.stringify(linePla));
			lineObj.title = v;
			lineObj.level = lineObj.level * 1 + 1;
			lineObj._TEMP_FILL = true; // 临时填充标记，表示这个line并不是当前真的在rp list里
			delete lineObj.id;
			console.log(i, v, lineObj);
			rpData.push(lineObj);
		});

		listManager.init(rpData);

		render();
		createRpMap(rpData); //replay2里依然有在用
	}

	// 创建 replay 里使用, 废弃，之前是因为表单字段都是Rp id, 现在直接是文字; replay2里依然有在用
	function createRpMap(rpArr) {
		window.RP_MAP = {};
		rpArr = rpArr || [];
		rpArr.forEach((v) => {
			RP_MAP[v.id + ""] = v;
		});
	}

	// 当二级标题改变后，显示一个提醒，为何我错过所有的大行情？
	function reminder(msg) {
		switch (msg) {
			case '大局观':
				return $.icMsg('没有大局观，着眼于小波动');
			case '周期节奏':
				return $.icMsg(msg);
			case '主线热点龙头':
				return $.icMsg('围绕主流热点龙头，不要因为分歧就线性看空，除非有明显的结束信号，否则永远不要主观看空');
			default:
				return $.icMsg('为何我依然错过所有的大行情？');
		}
	}

	// 等待标签数据获取后，否则 TAGS_MAP_BY_ID 不存在
	//scope.on(GET_TAGS_DONE, function (e, data) {
	$.when(window.GET_TAGS_DEF, getRpDef, getReplayDef).done((d1, d2, d3) => {
		console.log("when", d1, d2, d3);
		setList(d2, d3);
	});
	// });

	// 处理tag数据改变事件, 这些都是setTagCtrl广播的事件
	scope.on(TAGS_CHANGE, function (e, data) {
		console.log("on TAGS_CHANGE");
		render();
	});

	// main
	getRpData();
	getRpForm(forDate);

	// 删除一个标签，通过setTagCtrl全局统一处理
	scope.delTag = function (e, id) {
		scope.emit(DEL_TAG, id);
	};

	scope.reset = function () {
		$elm.find("#rpPlanItem").text("");
	};

	scope.filter = scope.onFilterKeyChange2 = function (e, type) {
		_onFilter(type);
	};

	scope.onFilterKeyChange = function (msg) {
		_onFilter(msg.value);
	};

	function _onFilter(type) {
		filterByType = type;
		render();
	}

	// 编组过滤
	scope.filterByGroup = function (e, group) {
		let escapedVal = $.escapeSelector(group); // 转义特殊字符
		let $target = $elm.find(`ul li`).not(`[tabindex=${escapedVal}]`).toggle();
	};

	// 定位页面到编组RP
	function _goToRp2(val) {
		if (val) {
			let escapedVal = $.escapeSelector(val); // 转义特殊字符
			let $target = $(`ul li[tabindex=${escapedVal}]`);
			let text = $target.first().find('header').text();
			if ($target.length) {
				let targetPosition = $target.position().top + $elm.scrollTop();
				$elm.animate({ scrollTop: targetPosition - 90 }, 300);
				//$.icMsg(text)
				//voice(text);
			}
		}
	}

	// 当二级标题选项被点击, 滚动页面到对应的rp 项
	scope.onGroupsChange = function (msg) {
		console.log(msg);
		let val = msg.value || msg.change;
		if (val) {
			_goToRp2(val);
			//reminder(val);
		}
	};

	// replayCtrl会广播事件
	scope.on("_goToRp", function (e, msg) {
		//console.info(3333, e, msg);
		_goToRp2(msg);
	});

	scope.on("_setRpBefore", function (e, msg) {
		_setRpBefore = msg.title;
	});

	// 筛选line
	scope.filterLine = function () {
		++isFilterLine;
		$elm.find("li.box").not(".line").toggle();
	};

	scope.toggleForm = function (e) {
		$elm.find("#mainFooter").toggle();
	};

	scope.toggleText = function (e) {
		let cla = "shrink";
		$elm.toggleClass(cla);
		let $th = $(this).text($elm.hasClass(cla) ? "收缩模式" : "展开模式");
	};

	scope.toggleWrap = function (e) {
		let cla = "shrink";
		$(this).next().toggleClass(cla);
		return false;
	};

	scope.togglePre = function (e) {
		let cla = "shrink";
		$(this).toggleClass(cla);
		return false;
	};

	// 根据rp去创建tag
	scope.createTagByRp = function (e, id) {
		let rp = listManager.get(id);
		scope.emit(ADD_TAG, { type: rp.type, text: rp.title });
		return false;
	};

	// 刷新页面标签数据，主要是处理 electron里修改了标签; 目前好像没有使用
	/*scope.refreshTags = function (e) {
        scope.emit(TAGS_CHANGE);
    };*/

	scope.addRp = function (e) {
		scope.emit("setRp", { type: filterByType });
	};

	// 编辑一个rp
	scope.edit = function (e, id) {
		scope.emit("setRp", listManager.get(id));
	};

	// 拷贝一个rp
	scope.copy = function (e, id, isLine) {
		let item = listManager.get(id);
		delete item.id;
		scope.emit(isLine ? "SET_LINE" : "setRp", item);
	};

	// 删除rp前确认
	scope.delBeforeConfirm = function (e) {
		return confirm("确认删除？");
	};

	// 当删除一个rp以后
	scope.onDelRpDone = function (data) {
		setList(data);
	};

	// 添加或修改一个line
	scope.setLine = function (e, id) {
		let line = id ? listManager.get(id) : null;
		scope.emit("SET_LINE", line);
	};

	// re rp
	scope.re = function (e, id) {
		let item = listManager.get(id);
		item.re = item.re === "true" ? "false" : "true";
		$.post("/stock/rp", item).done((data) => {
			$.icMsg(data && data.length);
			setList(data);
		});
	};

	// 置顶 rp
	scope.focus = function (e, id) {
		// scope.emit('move', {id});
	};

	// 加权 rp
	scope.plus = function (e, id) {
		let item = listManager.get(id);
		let level = (item.level || 1) * 1;
		item.level = level + 1;
		$.post("/stock/rp", item).done((data) => {
			setList(data);
		});
	};

	// 降权 rp
	scope.minus = function (e, id) {
		let item = listManager.get(id);
		let level = (item.level || 1) * 1;
		item.level = level - 1;
		$.post("/stock/rp", item).done((data) => {
			setList(data);
		});
	};

	// 创建复盘&交易计划的表格
	scope.createReplay = function (e) {
		scope.emit("createReplay", rpForm);
	};

	// 快捷方式到line
	scope.linkToLine = function (e, msg) {
		let escapedVal = $.escapeSelector(msg); // 转义特殊字符
		let selectors = `ul li[data-title="${escapedVal}"]`;
		//let arr = escapedVal.split(/[-_:：]+/gim);
		// arr.forEach((v, i) => {
		// 	selectors += `,ul li[data-title*="${v}"]`;
		// });
		let $target = $(selectors);
		if ($target.length) {
			let targetPosition = $target.position().top + $elm.scrollTop();
			//console.log($target[0], $target.offset().top, targetPosition);
			$elm.animate({ scrollTop: targetPosition - 90 }, 300);
		} else {
			scope.emit("SET_LINE", { title: escapedVal });
		}
	};

	// ---------------------------------------------------------------------------------------

	// 当rp item 数据增删改
	scope.on("rp.change", function (e, data) {
		console.log('rp.change callback');
		setList(data);
	});

	$(document.body).on("dblclick", () => {
		console.log("dblclick");
		scope.toggleForm();
	}).on('mouseenter', '#rpSummary', function (e) {
  		// jQuery 帮你处理了不冒泡问题，委托下可用
		let $th = $(this).addClass('hide');
		setTimeout(() => {
			$th.removeClass('hide');
		}, 1000 * 9);
	});

	// 提交复盘表单数据的ajax回调函数  post  /stock/replay
	scope.replay = {
		before: function (fields) {
			console.info("rpForm 提交前check =》", fields);
			if (checkFrom()) {
				for (let key in fields) {
					if (fields.hasOwnProperty(key)) {
						let value = fields[key];
						// 检查属性值是否为空
						if (
							value === null ||
							value === undefined ||
							value === "" ||
							(Array.isArray(value) && value.length === 0)
						) {
							delete fields[key];
						}
					}
				}
				return fields;
			}
			return false;
		},
		done: function (data) {
			rpForm = data || rpForm;
		},
	};

	// 提交表单需要查看是否处在 '复盘&计划' 状态中
	function checkFrom() {
		if (filterByType === "复盘&计划") {
			return true;
		} else {
			alert("必须切换到 复盘&计划 选项中，才能提交复盘数据，否则会损坏数据.");
			return false;
		}
	}

	// 提交复盘表单
	function submit() {
		console.log('持续对Rp表单数据进行保存');
		if (checkFrom()) {
			$elm.find('#rpForm[ic-form="rp"]').icFormSubmit();
		}
	}

	// 当表单日期改变，可以查看修改对应日期的复盘表单
	scope.onDateChange = function (e) {
		return alert("没有确定");
		/* let date = $(this).val();
         getRpForm(date, (data) => {
             setList(null, data);
             $('#dateTag').text(date);
         });*/
	};

	// 根据键盘输入，随时提交数据进行保存；
	$elm.on("keyup", "textarea", _.throttle(submit, 4900));

	// 根据复盘表单选项改变， 随时提交表单数据保存
	$elm.on("ic-select.change", "[ic-select][ic-form-field]", function (e, msg) {
		console.log("on ic-select.change, to submit();", msg);
		submit();  // ajax post  /stock/replay 提交 表单数据
		if (msg.name === "日内.资金方向") {
			createLineLinks(msg.value);
		}
		if (/^(大局观|主线|日内)/.test(msg.name)){
			setTimeout( function() {
				createRpSummary();
			}, 1000 * 2);
		}
		// let data = $elm.find('[ic-form="rp"]').icForm();
		// let $th = $(this);
		// let name = $th.attr('ic-form-field');
		// console.log('form => ',data);
		//model.replay[name] = $th.attr('ic-val');
	});

	// ---------------------------------------------------------------------------------------
	// 拖动排序是通过修改level实现的
	scope.on("move", function (e, data) {
		console.log("move", data);
		let id = data.id;
		let dest = data.dest;
		let a = listManager.get(id);
		let b = listManager.get(dest);
		a.level = b.level * 1 + 1;
		$.post("/stock/rp", a).done((data) => {
			setList(data);
		});
	});

	scope.dragstart = function (e) {
		let id = $(this).data("id");
		e.originalEvent.dataTransfer.setData("Text", id);
		console.log("dragstart", id);
	};

	scope.dragover = function (e) {
		e.preventDefault();
		//e.stopPropagation();
		e.originalEvent.dataTransfer.dropEffect = "move";
		$(e.target).addClass(dragOverCla);
		return false;
	};

	scope.dragleave = function (e) {
		$(e.target).removeClass(dragOverCla);
	};

	scope.drop = function (e) {
		e.preventDefault();
		e.stopPropagation();
		let $target = $(e.target);
		let id = e.originalEvent.dataTransfer.getData("Text");
		let destId =
			$target.data("id") || $target.closest("li[data-id]").data("id");
		if (!destId || destId === id) {
			$(e.target).removeClass(dragOverCla);
			return console.log("not dist");
		}

		//console.log('drop', id, destId + '', e.target);
		scope.emit("move", { id, dest: destId + "" });
		return false;
	};
});

/*brick.reg('planCtrl', function (scope) {

    $.get({
        url: '/stock/replay'
    }).done((data) => {
        //console.info(data);
        scope.render('replay', {model: data.replay});
    });

    $.get({
        url: '/stock/plan'
    }).done((data) => {
        //console.info(data);
        data.plans && data.plans.length && scope.render('plans', {model: data.plans});
    });

    scope.on('plan', function (e, _todoItem) {
        brick.view.to('plan');
    });

});*/

/*brick.reg('tagsCtrl', function (scope) {

    alert(1);
    console.log(222);

    let model = {tags: {}, rp: {}};

    // tags数据保存在setTagCtrl
    scope.on(GET_TAGS_DONE, function (e, data) {
        //console.log(data);
        model.options = data;
        render();
    });

    scope.on('setRp', function (e, data) {
        model.rp = data || {};
        render();
    });

    // tag select change
    scope.onChange = function (data) {
        model.rp.tags = data.value;
        scope.emit(TAG_SELECT_CHANGE, data);
    };

    function render () {
        scope.render('tags', {model});
    }

});*/

/*brick.reg('replayCtrl', function () {

    let scope = this;
    let $elm = this.$elm;

    let list = brick.services.get('recordManager')();
    let model;

    scope.onGetReplayDone = function (data) {
        console.info(data);
        list.init(scope.tags_convert(data.tags));
        model = data;
        scope.render('replay', data);
    };

    scope.replay = {
        before: function (fields) {
            console.info(fields);
            return fields;
        },
        done: function (data) {
            scope.onGetReplayDone(data);
            $.icMsg(JSON.stringify(data.replay));
        }
    };

    scope.tag_edit = function (e, id) {
        scope.emit('tag.edit', list.get(id));
    };

    scope.tag_remove_done = function (data) {
        model.replay = $elm.find('[ic-form="replay"]').icForm();
        model.tags = data;
        scope.onGetReplayDone(model);
    };


    scope.on('tag.edit.done', function (e, msg) {
        console.info(e, msg);
        scope.tag_remove_done(msg);
    });


    $elm.on('ic-select.change', '[ic-select][ic-form-field]', function (e) {
        let $th = $(this)
        let name = $th.attr('ic-form-field')
        model.replay[name] = $th.attr('ic-val')
    });

    $.get(`/stock/replay?date=${ formatDate() }`).done(scope.onGetReplayDone);

});*/

/*brick.reg('prepareCtrl', function (scope) {
    scope.on('prepare', function (e, _todoItem) {
        brick.view.to('prepare');
    });
});*/

/*brick.reg('mistakeCtrl', function (scope) {
    scope.on('mistake', function (e, _todoItem) {
        brick.view.to('mistake');
    });
});*/
