/**
 * pan-x.js —— 横向拖动平移组件（零依赖 / Pointer Events + transform）
 *
 * 三个硬指标：
 *   1) 只横向：axisLock 保证纵向位移更大时不进入拖动
 *   2) 无横向滚动条：位移用 transform（不产生滚动条），父级 overflow-x:clip 裁掉溢出
 *   3) 可独立开关：enable()/disable() 只挂卸自身监听，不影响页面其它交互
 *
 * 用法：
 *   import { createPanX } from './pan-x';
 *   scope.panX = createPanX(document.querySelector('#list'), { inertia: 0.92 });
 *   // 渲染完成后（例如 scope.render('replays', arr) 之后）
 *   scope.panX.refresh();
 */

const DEFAULTS = {
    enabled: true,
    threshold: 5,          // px：水平位移超过它才算拖动
    axisLock: true,        // 纵向位移 > 横向位移时放弃本次拖动
    inertia: 0.92,         // 松手衰减系数，0 = 不滑
    minVelocity: 0.02,     // px/ms：低于此速度停止滑动
    maxVelocity: 1.6,      // px/ms：惯性速度上限
    suppressClick: true,   // 拖动结束后吞掉那一次 click
    cursor: true,
    clipParent: true,
    resetOnDisable: true,
    exclude: 'a,button,input,textarea,select,label,[data-no-pan]',
    onStart: null,         // (offset) => {}
    onEnd: null,           // (offset) => {}
    onOffset: null         // (offset, minOffset) => {}
};

const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export function createPanX (el, options) {

    if (!el) throw new Error('[pan-x] el 不能为空');

    const opt = Object.assign({}, DEFAULTS, options || {});

    let enabled = false;
    let dragging = false;
    let pointerId = null;
    let x = 0;                 // 当前位移，范围 [minX, 0]
    let minX = 0;              // 最小位移（负数）
    let startClientX = 0;
    let startClientY = 0;
    let startOffset = 0;
    let samples = [];          // 速度采样：{ t, x }
    let rafId = 0;
    let lastApplied = null;
    let prevCursor = '';
    let prevUserSelect = '';
    let prevParentOverflow = null;

    /* ---------------- 位移与范围 ---------------- */

    function measure () {
        // 自身 transform 不影响 scrollWidth，但归零后再量最稳（只在 refresh/enable 时执行）
        const saved = el.style.transform;
        el.style.transform = 'none';
        const contentW = Math.max(el.scrollWidth, el.offsetWidth);
        const viewW = el.clientWidth;
        el.style.transform = saved;

        minX = Math.min(0, Math.round(viewW - contentW));
        lastApplied = null;    // 强制下一次 apply 重写
        return minX;
    }

    function clamp (v) {
        if (v > 0) return 0;
        if (v < minX) return minX;
        return v;
    }

    function apply () {
        if (lastApplied === x) return;
        lastApplied = x;
        el.style.transform = x === 0 ? '' : 'translate3d(' + x + 'px,0,0)';
        if (typeof opt.onOffset === 'function') opt.onOffset(x, minX);
    }

    function setX (v) {
        x = clamp(v);
        apply();
        return x;
    }

    /* ---------------- 惯性 ---------------- */

    function velocity () {
        if (samples.length < 2) return 0;
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dt = last.t - first.t;
        if (dt <= 0) return 0;
        return (last.x - first.x) / dt;      // px/ms
    }

    function stopInertia () {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
    }

    function startInertia () {
        if (!opt.inertia) return;

        let v = velocity();
        if (Math.abs(v) < opt.minVelocity * 2) return;      // 太慢不滑，避免"点一下就飘"
        v = Math.max(-opt.maxVelocity, Math.min(opt.maxVelocity, v));

        let prev = now();

        const step = () => {
            const t = now();
            const dt = Math.min(32, t - prev);
            prev = t;

            setX(x + v * dt);

            const atEdge = (x === 0 && v > 0) || (x === minX && v < 0);
            v = v * Math.pow(opt.inertia, dt / 16.7);

            if (atEdge || Math.abs(v) < opt.minVelocity) {
                rafId = 0;
                return;
            }
            rafId = requestAnimationFrame(step);
        };

        rafId = requestAnimationFrame(step);
    }

    /* ---------------- 事件 ---------------- */

    function isExcluded (target) {
        if (!opt.exclude || !target || !target.closest) return false;
        const hit = target.closest(opt.exclude);
        return !!(hit && el.contains(hit));
    }

    function suppressNextClick () {
        const onClick = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            cleanup();
        };
        const cleanup = () => document.removeEventListener('click', onClick, true);
        document.addEventListener('click', onClick, true);
        setTimeout(cleanup, 350);       // 兜底：350ms 内没 click 就撤掉，避免误吞后续点击
    }

    function onPointerDown (e) {
        if (!enabled) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (isExcluded(e.target)) return;
        measure();                          // 内容宽度随时会变（渲染 / 开关市场统计），按下时重测一次最省事
        setX(x);                            // 宽度变了就把旧位移夹回新范围
        if (minX >= 0) return;              // 没有可拖动余量，直接放行

        stopInertia();

        dragging = false;
        pointerId = e.pointerId;
        startClientX = e.clientX;
        startClientY = e.clientY;
        startOffset = x;
        samples = [{ t: now(), x: x }];

        window.addEventListener('pointermove', onPointerMove, true);
        window.addEventListener('pointerup', onPointerUp, true);
        window.addEventListener('pointercancel', onPointerUp, true);
    }

    function onPointerMove (e) {
        if (!enabled || pointerId === null || e.pointerId !== pointerId) return;

        const dx = e.clientX - startClientX;
        const dy = e.clientY - startClientY;

        if (!dragging) {
            if (Math.abs(dx) < opt.threshold) return;
            if (opt.axisLock && Math.abs(dy) > Math.abs(dx)) {   // 更像纵向手势 → 放弃
                endGesture();
                return;
            }

            dragging = true;
            el.classList.add('is-panning');
            prevUserSelect = document.body.style.userSelect;
            document.body.style.userSelect = 'none';
            if (opt.cursor) el.style.cursor = 'grabbing';
            if (el.setPointerCapture) {
                try { el.setPointerCapture(pointerId); } catch (err) { /* ignore */ }
            }
            if (typeof opt.onStart === 'function') opt.onStart(x);
        }

        setX(startOffset + dx);

        samples.push({ t: now(), x: x });
        if (samples.length > 6) samples.shift();

        e.preventDefault();
    }

    function onPointerUp (e) {
        if (pointerId === null) return;
        if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;

        const wasDragging = dragging;
        endGesture();

        if (!wasDragging) return;

        if (opt.suppressClick) suppressNextClick();     // 拖完不能误触筛选/编辑/双击
        startInertia();
        if (typeof opt.onEnd === 'function') opt.onEnd(x);
    }

    function endGesture () {
        window.removeEventListener('pointermove', onPointerMove, true);
        window.removeEventListener('pointerup', onPointerUp, true);
        window.removeEventListener('pointercancel', onPointerUp, true);

        if (pointerId !== null && el.releasePointerCapture) {
            try { el.releasePointerCapture(pointerId); } catch (err) { /* ignore */ }
        }

        pointerId = null;
        dragging = false;
        samples = [];
        el.classList.remove('is-panning');

        document.body.style.userSelect = prevUserSelect;
        if (opt.cursor) el.style.cursor = enabled ? 'grab' : prevCursor;
    }

    function onDragStart (e) {
        e.preventDefault();       // 防止 <a> 触发浏览器原生拖拽，把平移打断
    }

    function onResize () {
        refresh();
    }

    /* ---------------- 父级裁剪（无滚动条） ---------------- */

    function clipParent (on) {
        const parent = el.parentElement;
        if (!parent) return;

        if (on) {
            if (!prevParentOverflow) {
                prevParentOverflow = {
                    overflowX: parent.style.overflowX,
                    overflowY: parent.style.overflowY
                };
            }
            const clipOk = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('overflow-x', 'clip');
            parent.style.overflowX = clipOk ? 'clip' : 'hidden';
        } else if (prevParentOverflow) {
            parent.style.overflowX = prevParentOverflow.overflowX;
            parent.style.overflowY = prevParentOverflow.overflowY;
            prevParentOverflow = null;
        }
    }

    /* ---------------- 对外 API ---------------- */

    function enable () {
        if (enabled) return api;

        enabled = true;
        measure();

        el.addEventListener('pointerdown', onPointerDown, true);
        el.addEventListener('dragstart', onDragStart, true);
        window.addEventListener('resize', onResize);

        el.classList.add('pan-x');
        el.style.willChange = 'transform';
        if (opt.cursor) {
            prevCursor = el.style.cursor;
            el.style.cursor = 'grab';
        }
        if (opt.clipParent) clipParent(true);

        return api;
    }

    function disable () {
        if (!enabled) return api;

        enabled = false;
        stopInertia();
        endGesture();

        el.removeEventListener('pointerdown', onPointerDown, true);
        el.removeEventListener('dragstart', onDragStart, true);
        window.removeEventListener('resize', onResize);

        el.classList.remove('pan-x', 'is-panning');
        el.style.willChange = '';
        if (opt.cursor) el.style.cursor = prevCursor;
        if (opt.clipParent) clipParent(false);
        if (opt.resetOnDisable) reset();

        return api;
    }

    function toggle () {
        if (enabled) {
            disable();
            return false;
        }
        enable();
        return true;
    }

    function refresh () {
        const old = x;
        measure();
        setX(old);            // 内容变短后把旧位移夹回合法范围
        return minX;
    }

    function reset () {
        return setX(0);
    }

    const api = {
        el,
        enable,
        disable,
        toggle,
        isEnabled: () => enabled,
        isPanning: () => dragging,
        refresh,
        reset,
        getOffset: () => x,
        setOffset: (v) => setX(v),
        getBounds: () => ({ min: minX, max: 0 }),
        destroy () {
            disable();
            el.classList.remove('pan-x', 'is-panning');
            lastApplied = null;
        }
    };

    if (opt.enabled) enable();

    return api;
}

export default createPanX;
