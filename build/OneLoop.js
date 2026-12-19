/**
* @license
* Copyright 2022 OneLoop.js
* Author: Nicolas Langle
* Repository: https://github.com/n-langle/OneLoop.js
* Version: 5.4.1
* SPDX-License-Identifier: MIT
* 
* Credit for easing functions goes to : https://github.com/ai/easings.net/blob/master/src/easings/easingsFunctions.ts
*/
var easings = (function() {
    const
        c1 = 1.70158,
        c2 = c1 * 1.525,
        c3 = c1 + 1,
        c4 = (2 * Math.PI) / 3,
        c5 = (2 * Math.PI) / 4.5,
        bounceOut = x => {
            const
                n1 = 7.5625,
                d1 = 2.75;

            return x < 1 / d1
                ? n1 * x * x
                : x < 2 / d1
                    ? n1 * (x -= 1.5 / d1) * x + 0.75
                    : x < 2.5 / d1
                        ? n1 * (x -= 2.25 / d1) * x + 0.9375
                        : n1 * (x -= 2.625 / d1) * x + 0.984375
        };

    return {
        linear: x => x,

        easeInQuad: x => x * x,

        easeOutQuad: x => 1 - (1 - x) * (1 - x),

        easeInOutQuad: x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2,

        easeInCubic: x => x * x * x,

        easeOutCubic: x => 1 - Math.pow(1 - x, 3),

        easeInOutCubic: x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,

        easeInQuart: x => x * x * x * x,

        easeOutQuart: x => 1 - Math.pow(1 - x, 4),

        easeInOutQuart: x => x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2,

        easeInQuint: x => x * x * x * x * x,

        easeOutQuint: x => 1 - Math.pow(1 - x, 5),

        easeInOutQuint: x => x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2,

        easeInSine: x => 1 - Math.cos((x * Math.PI) / 2),

        easeOutSine: x => Math.sin((x * Math.PI) / 2),

        easeInOutSine: x => -(Math.cos(Math.PI * x) - 1) / 2,

        easeInExpo: x => x === 0 ? 0 : Math.pow(2, 10 * x - 10),

        easeOutExpo: x => x === 1 ? 1 : 1 - Math.pow(2, -10 * x),

        easeInOutExpo: x => x === 0
            ? 0
            : x === 1
                ? 1
                : x < 0.5
                    ? Math.pow(2, 20 * x - 10) / 2
                    : (2 - Math.pow(2, -20 * x + 10)) / 2,

        easeInCirc: x => 1 - Math.sqrt(1 - Math.pow(x, 2)),

        easeOutCirc: x => Math.sqrt(1 - Math.pow(x - 1, 2)),

        easeInOutCirc: x => x < 0.5
            ? (1 - Math.sqrt(1 - Math.pow(2 * x, 2))) / 2
            : (Math.sqrt(1 - Math.pow(-2 * x + 2, 2)) + 1) / 2,

        easeInBack: x => c3 * x * x * x - c1 * x * x,

        easeOutBack: x => 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2),

        easeInOutBack: x => x < 0.5
            ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
            : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2,

        easeInElastic: x => x === 0
            ? 0
            : x === 1
                ? 1
                : -Math.pow(2, 10 * x - 10) * Math.sin((x * 10 - 10.75) * c4),

        easeOutElastic: x => x === 0
            ? 0
            : x === 1
                ? 1
                : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1,

        easeInOutElastic: x => x === 0
            ? 0
            : x === 1
                ? 1
                : x < 0.5
                    ? -(Math.pow(2, 20 * x - 10) * Math.sin((20 * x - 11.125) * c5)) / 2
                    : (Math.pow(2, -20 * x + 10) * Math.sin((20 * x - 11.125) * c5)) / 2 + 1,

        easeInBounce: x => 1 - bounceOut(1 - x),

        easeOutBounce: bounceOut,

        easeInOutBounce: x => x < 0.5
            ? (1 - bounceOut(1 - 2 * x)) / 2
            : (1 + bounceOut(2 * x - 1)) / 2
    }

})();

var now = () => performance.now();

const 
    // entries in update order; an entry removed during the loop leaves an
    // empty slot, and the list is compacted once at the end of the frame:
    // removing them one by one shifted the whole list each time, which made
    // the frame where thousands of tweens end take several milliseconds
    entries = [],
    // the same entries, to know in constant time if one is in the loop
    members = new Set();
let raf = null,
    lastTime = null,
    // index of the entry being updated, -1 outside the loop
    current = -1,
    hasEmptySlots = false;

// ----
// the loop
// ----
function loop() {
    // read the same clock as start(), pause() and resume: the rAF timestamp is
    // the frame start, often earlier than a now() taken during that frame,
    // which gave a negative progress and tick on the first update
    const
        timestamp = now(),
        tick = (timestamp - lastTime) / 16.66;

    // an entry added during the loop (a looping tween that restarts, a tween
    // started in a callback) is updated from the next frame, as its start time
    // is later than this frame's timestamp and would give it a progress below 0
    for (let i = 0, end = entries.length; i < end; i++) {
        const entry = entries[current = i];

        if (entry) {
            if (entry.needsUpdate(timestamp)) {
                entry.update(timestamp, tick);
            } else {
                mainLoop.remove(entry);
                entry.complete(timestamp, tick);
            }
        }
    }

    current = -1;

    if (hasEmptySlots) {
        let length = 0;

        for (let i = 0; i < entries.length; i++) {
            if (entries[i]) {
                entries[length++] = entries[i];
            }
        }

        entries.length = length;
        hasEmptySlots = false;
    }

    if (entries.length) {
        lastTime = timestamp;
        raf = requestAnimationFrame(loop);
    } else {
        raf = null;
    }
}

const mainLoop = {
    add(entry) {
        if (!members.has(entry)) {
            members.add(entry);
            entries.push(entry);
            
            if (raf === null) {
                this.start();
            }
        }

        return this
    },

    has(entry) {
        return members.has(entry)
    },

    remove(entry) {
        if (members.delete(entry)) {
            // the entry ending in the loop is the current one: no lookup
            const index = entries[current] === entry ? current : entries.indexOf(entry);

            if (current > -1) {
                entries[index] = null;
                hasEmptySlots = true;
            } else {
                entries.splice(index, 1);
            }
        }

        return this
    },

    start() {
        if (raf === null) { 
            lastTime = now();
            raf = requestAnimationFrame(loop);
        }

        return this
    },

    stop() {
        cancelAnimationFrame(raf);
        raf = null;
        return this
    },

    destroy() {
        entries.length = 0;
        members.clear();
        this.stop();
    }
};

function assign() {
    const
        args = arguments,
        rt = args[0];
        

    for (let i = 1; i < args.length; i++) {
        for (let prop in args[i]) {
            if (typeof args[i][prop] !== 'undefined') {
                rt[prop] = args[i][prop];
            }
        }
    }

    return rt
}

var noop = () => {};

class MainLoopEntry {
    constructor(options) {
        assign(this, MainLoopEntry.defaults, options);
    }

    start() {
        mainLoop.add(this);
        this.onStart.call(this, now(), 0);
        return this
    }

    stop() {
        mainLoop.remove(this);
        this.onStop.call(this, now(), 0);
        return this
    }

    update(timestamp, tick) {
        this.onUpdate.call(this, timestamp, tick);
        return this
    }

    complete(timestamp, tick) {
        this.onComplete.call(this, timestamp, tick);
        return this
    }

    needsUpdate() {
        return true
    }
}

// ----
// statics
// ----
MainLoopEntry.defaults = {
    onStart: noop,
    onUpdate: noop,
    onStop: noop,
    onComplete: noop,
};

class Tween extends MainLoopEntry {
    constructor(options) {
        super(assign({}, Tween.defaults, options));

        this._startTime = 0;
        this._range = 1;
        this._executed = 0;
        this._direction = this.reverse ? 1 : 0;
        this._pauseDuration = 0;
        this._pauseTime = null;
        this._loops = 0;

        if (this.autoStart) {
            this.start();
        }
    }

    reset() {
        clearTimeout(this._timer);
        this._pauseTime = null;
        this._loops = 0;
        this._range = 1;
        this._executed = 0;
        this._direction = this.reverse ? 1 : 0;

        mainLoop.remove(this);
        this.onUpdate(0, 0, 0);

        return this
    }

    pause() {
        // cancel a delayed start, and only record a pause for a running tween:
        // a tween paused before it started, or paused twice, must not resume
        // from a wrong position
        clearTimeout(this._timer);

        if (mainLoop.has(this)) {
            this._pauseTime = now();
            mainLoop.remove(this);
        }

        return this
    }

    stop() {
        clearTimeout(this._timer);
        return super.stop()
    }

    start(delay) {
        // a new call replaces any pending delayed start
        clearTimeout(this._timer);

        if (delay !== 0 && !delay) {
            // resuming a paused tween does not wait for the delay again
            delay = this._pauseTime ? 0 : this.delay;
        }

        if (delay === 0) {
            if (!this._pauseTime) {
                if (this.reverse) {
                    this._range = compute[this._direction](this._executed);
                    this._direction = (this._direction + 1) % 2;
                }

                this._pauseDuration = 0;
                this._startTime = now();
                this.onStart(this._startTime, 0, 1 - this._range);
            } else {
                this._pauseDuration += now() - this._pauseTime;
                this._pauseTime = null;
            }

            mainLoop.add(this);
        } else {
            this._timer = setTimeout(this.start.bind(this, 0), delay);
        }

        return this
    }

    update(timestamp, tick) {
        const
            // easing is the name of one of the easings, or a function of its own
            // (typeof first: easings[fn] would turn the function source into a key every frame)
            easing = typeof this.easing === 'function' ? this.easing : easings[this.easing],
            result = (easing((timestamp - (this._startTime + this._pauseDuration)) / (this.duration * this._range)) * this._range) + 1 - this._range,
            percent = compute[this._direction](result);

        this._executed = percent;

        this.onUpdate(timestamp, tick, percent);

        return this
    }

    complete(timestamp, tick) {
        const lastValue = (this._direction + 1) % 2;

        this._executed = lastValue;
        this._pauseTime = null;

        this.onUpdate(timestamp, tick, lastValue);
        this.onComplete(timestamp, tick, lastValue);

        // count the laps apart from the loop option, which stays as set:
        // a tween started again runs all its loops again
        if (this._loops < this.loop) {
            this._loops++;
            this.start();
        } else {
            this._loops = 0;
        }

        return this
    }

    needsUpdate(timestamp) {
        return timestamp - (this._startTime + this._pauseDuration) < this.duration * this._range
    }
}

// ----
// statics
// ----
Tween.defaults = {
    delay: 0,
    duration: 1000,
    easing: 'linear',
    loop: 0,
    reverse: false,
    autoStart: true
};

// ----
// utils
// ----
const compute = [
    // forward
    value => value,
    // backward
    value => 1 - value
];

var getElements = (element, context) => typeof element === 'string' ? 
    (context || document).querySelectorAll(element) 
    : 
    element.length >= 0 ? element : [element];

const instances$2 = [];

class ThrottledEvent extends MainLoopEntry {
    constructor(target, eventType, name) {
        super();
        
        const events = {};

        events[eventType + 'start'] = [];
        events[eventType] = [];
        events[eventType + 'end'] = [];

        this._events = events;
        this._needsUpdate = false;
        this._timer = null;
        this._target = target;
        this._eventType = eventType;
        this._event = null;
        this._name = name || '';
        this._reset = () => { this._needsUpdate = false; };
        this._onEvent = (e) => {
            this._event = e;

            if (!this._needsUpdate) {
                this._needsUpdate = true;
                this.start();
                dispatch(this._events[this._eventType + 'start'], e);
            }

            clearTimeout(this._timer);
            this._timer = setTimeout(this._reset, 128);
        };

        this._target.addEventListener(this._eventType, this._onEvent, {passive: true});
    }

    destroy() {
        const index = instances$2.indexOf(this);

        if (index > -1) {
            instances$2.splice(index, 1);
        }

        clearTimeout(this._timer);
        this.stop();
        this._target.removeEventListener(this._eventType, this._onEvent);
    }

    // an unknown "when" is ignored, as addEventListener does with an unknown type
    add(when, callback) {
        const callbacks = this._events[when];

        if (callbacks && callbacks.indexOf(callback) === -1) {
            callbacks.push(callback);
        }

        return this
    }

    remove(when, callback) {
        const
            callbacks = this._events[when] || [],
            index = callbacks.indexOf(callback);

        if (index > -1) {
            callbacks.splice(index, 1);
        }

        return this
    }

    hasEvent() {
        const
            events = this._events,
            eventType = this._eventType;

        return events[eventType + 'start'].length + events[eventType].length + events[eventType + 'end'].length > 0
    }

    update(timestamp, tick) {
        dispatch(this._events[this._eventType], this._event);
        super.update(timestamp, tick);
        return this
    }

    complete(timestamp, tick) {
        dispatch(this._events[this._eventType + 'end'], this._event);
        super.complete(timestamp, tick);
        return this
    }

    needsUpdate() {
        return this._needsUpdate
    }

    // ----
    // statics
    // ----
    static getInstance(target, eventType, name) {
        let found;

        name = name || '';

        for (let i = 0; i < instances$2.length; i++) {
            let instance = instances$2[i];
            if (instance._eventType === eventType && instance._target === target && instance._name === name) {
                found = instances$2[i];
                break
            }
        }

        if (!found) {
            found = new ThrottledEvent(target, eventType, name);
            instances$2.push(found);
        }

        return found
    }

    static destroy() {
        while (instances$2[0]) {
            instances$2[0].destroy();
        }
    }
}

// ----
// utils
// ----
function dispatch(array, e) {
    // iterate over a snapshot: a callback may add or remove callbacks (itself included)
    // while we loop. Like EventTarget, a callback removed during dispatch is not called
    const callbacks = array.slice();

    for (let i = 0; i < callbacks.length; i++) {
        if (array.indexOf(callbacks[i]) > -1) {
            callbacks[i](e);
        }
    }
}

class Vector2 {
    constructor(x, y) {
        this.x = x || 0;
        this.y = typeof y === 'number' ? y : this.x;
    }

    set(x, y) {
        this.x = x;
        this.y = y;
        return this
    }

    add(v) {
        this.x += v.x;
        this.y += v.y;
        return this
    }

    addScalar(s) {
        this.x += s;
        this.y += s;
        return this
    }

    subtract(v) {
        this.x -= v.x;
        this.y -= v.y;
        return this
    }

    subtractScalar(s) {
        this.x -= s;
        this.y -= s;
        return this
    }

    multiply(v) {
        this.x *= v.x;
        this.y *= v.y;
        return this
    }

    multiplyScalar(s) {
        this.x *= s;
        this.y *= s;
        return this
    }

    divide(v) {
        this.x /= v.x;
        this.y /= v.y;
        return this
    }

    divideScalar(s) {
        this.x /= s;
        this.y /= s;
        return this
    }

    magnitude() {
        return Math.sqrt(this.x * this.x + this.y * this.y)
    }

    normalize() {
        return this.divideScalar(this.magnitude())
    }

    reverse() {
        return this.multiplyScalar(-1)
    }

    copy(v) {
        this.x = v.x;
        this.y = v.y;
        return this
    }

    clone() {
        return new Vector2(this.x, this.y)
    }

    angle() {
        var angle = Math.atan2(this.y, this.x);

        if (angle < 0) angle += 2 * Math.PI;

        return angle
    }

    rotate(angle) {
        var x = this.x;
        this.x = x * Math.cos(angle) - this.y * Math.sin(angle);
        this.y = x * Math.sin(angle) + this.y * Math.cos(angle);
        return this
    }
}

var getDocumentScrollSize = () => new Vector2(document.documentElement.scrollWidth, document.documentElement.scrollHeight);

var getWindowScroll = () => new Vector2(window.pageXOffset, window.pageYOffset);

class ScrollObserverEntry {
    constructor(element, options, scrollInfos) {
        assign(this, ScrollObserverEntry.defaults, options);

        this.element = element;
        this._isInitialised = false;
        this._isVisible = false;
        this.children = this.children ? getElements(this.children, this.element) : [];

        // measure only: the observer controls its new entries once all of them
        // are measured, so that no callback write forces a layout between two reads
        this.refresh(scrollInfos, true);
    }

    refresh(scrollInfos, measureOnly) {
        const
            bounding = this.element.getBoundingClientRect(),
            elementHeight = bounding.height,
            elementWidth = bounding.width,
            elementRight = bounding.right,
            elementBottom = bounding.bottom,
            windowHeight = window.innerHeight,
            windowWidth = window.innerWidth,
            windowScroll = getWindowScroll(),
            scrollX = windowScroll.x,
            scrollY = windowScroll.y,
            documentScrollSize = getDocumentScrollSize();
        
        // start and distance Relative To Window 
        this.distanceRTW = new Vector2(
            windowWidth + elementWidth,
            windowHeight + elementHeight
        );
        this.startRTW = new Vector2(
            elementRight - this.distanceRTW.x + scrollX,
            elementBottom - this.distanceRTW.y + scrollY
        );

        // start end distance Relative To Element
        this.startRTE = new Vector2(
            Math.max(bounding.left + scrollX - windowWidth, 0),
            Math.max(bounding.top + scrollY - windowHeight, 0)
        );
        this.distanceRTE = new Vector2(
            // Math.min( in header, in footer, without scroll )
            Math.min(elementRight + scrollX - this.startRTE.x, documentScrollSize.x - elementRight - scrollX + elementWidth, documentScrollSize.x - windowWidth),
            Math.min(elementBottom + scrollY - this.startRTE.y, documentScrollSize.y - elementBottom - scrollY + elementHeight, documentScrollSize.y - windowHeight)
        );

        if (!measureOnly) {
            this.control(scrollInfos);
        }

        return this
    }

    control(scrollInfos) {
        const
            scroll = scrollInfos.scroll,
            p1 = scroll.clone().subtract(this.startRTW).divide(this.distanceRTW),
            p2 = scroll.clone().subtract(this.startRTE).divide(this.distanceRTE);

        // prevent NaN error
        // if scrollX or scrollY is equal to window width or height
        p2.set(p2.x || 0, p2.y || 0);

        if ((this.disableCheckOnAxis === 'x' || p1.x >= 0 && p1.x <= 1) && (this.disableCheckOnAxis === 'y' || p1.y >= 0 && p1.y <= 1)) {
            if (!this._isVisible) {
                this._isVisible = true;
                this.onVisibilityStart.call(this, scrollInfos, getMinOrMax(p1), getMinOrMax(p2));
                this.onVisible.call(this, scrollInfos, getMinOrMax(p1), getMinOrMax(p2));
            }

            this.onVisible.call(this, scrollInfos, p1, p2);

        } else if (this._isVisible || !this._isInitialised) {
            this._isVisible = false;
            
            this.onVisible.call(this, scrollInfos, getMinOrMax(p1), getMinOrMax(p2));
            this.onVisibilityEnd.call(this, scrollInfos, getMinOrMax(p1), getMinOrMax(p2));
        }

        this._isInitialised = true;
        this.onAlways.call(this, scrollInfos, p1, p2);

        return this
    }
}

// ----
// statics
// ----
ScrollObserverEntry.defaults = {
    children: '',
    disableCheckOnAxis: '',
    onVisible: noop,
    onVisibilityStart: noop,
    onVisibilityEnd: noop,
    onAlways: noop
};

// ----
// utils
// ----
function getMinOrMax(v) {
    return new Vector2(
        Math.min(Math.max(0, Math.round(v.x)), 1),
        Math.min(Math.max(0, Math.round(v.y)), 1)
    )
}

const
    instances$1 = [];
let autoRefreshTimer = null,
    resize$1 = null,
    scroll = null;

class ScrollObserver extends MainLoopEntry {
    constructor(options) {
        super(assign({}, ScrollObserver.defaults, options));

        this._elements = [];
        this._entries = [];
        this._onScroll = () => this.start();
        this._onResize = () => this.refresh();
        this._lastScroll = getWindowScroll();
        this._needsUpdate = true;

        resize$1 = resize$1 || new ThrottledEvent(window, 'resize');
        scroll = scroll || new ThrottledEvent(window, 'scroll');

        resize$1.add('resize', this._onResize);
        scroll.add('scrollstart', this._onScroll);

        instances$1.push(this);
        ScrollObserver.startAutoRefresh();
    }

    destroy() {
        if (this._needsUpdate) {
            this._needsUpdate = false;
            this.stop();

            instances$1.splice(instances$1.indexOf(this), 1);

            if (instances$1.length === 0) {
                ScrollObserver.stopAutoRefresh();
                resize$1.destroy();
                scroll.destroy();
                resize$1 = scroll = null;
            } else {
                resize$1.remove('resize', this._onResize);
                scroll.remove('scrollstart', this._onScroll);
            }
        }
    }

    observe(element, options) {
        const
            els = getElements(element),
            scrollInfos = this.getScrollInfos(),
            entries = [];

        // copy on write: a frame running the callbacks keeps its own arrays
        this._elements = this._elements.slice();
        this._entries = this._entries.slice();

        for (let i = 0; i < els.length; i++) {
            if (this._elements.indexOf(els[i]) === -1) {
                entries.push(new ScrollObserverEntry(els[i], options, scrollInfos));
                this._entries.push(entries[entries.length - 1]);
                this._elements.push(els[i]);
            }
        }

        // all the new entries are measured: now run their callbacks
        controlAll(entries, scrollInfos);

        return this
    }

    unobserve(element) {
        const els = getElements(element);

        // copy on write: a frame running the callbacks keeps its own arrays,
        // and skips the entries removed meanwhile
        this._elements = this._elements.slice();
        this._entries = this._entries.slice();

        for (let i = 0; i < els.length; i++) {
            let index = this._elements.indexOf(els[i]);
            if (index > -1) {
                this._elements.splice(index, 1);
                this._entries.splice(index, 1)[0]._isUnobserved = true;
            }
        }

        return this
    }

    update(timestamp, tick) {
        super.update(timestamp, tick);

        const infos = this.getScrollInfos();

        controlAll(this._entries, infos);

        this._lastScroll.copy(infos.scroll);

        return this
    }

    needsUpdate() {
        return this._needsUpdate && (
            scroll.needsUpdate() ||
            this.scrollDivider > 1 &&
            getWindowScroll().subtract(this._lastScroll).magnitude() > 1
        )
    }

    hasEntry() {
        return this._entries.length > 0
    }

    getScrollInfos() {
        const
            lastScroll = this._lastScroll,
            scroll = getWindowScroll()
                .subtract(lastScroll)
                .divideScalar(this.scrollDivider)
                .add(lastScroll),
            delta = scroll
                .clone()
                .subtract(lastScroll);
        
        return {
            scroll: scroll,
            delta: delta,
            direction: new Vector2(delta.x / Math.abs(delta.x) || 0, delta.y / Math.abs(delta.y) || 0)
        }
    }

    refresh() {
        const
            scrollInfos = this.getScrollInfos(),
            entries = this._entries;

        // measure every entry first, then run the callbacks: a callback that
        // writes a style would otherwise force a layout on the next measure
        for (let i = 0; i < entries.length; i++) {
            entries[i].refresh(scrollInfos, true);
        }

        controlAll(entries, scrollInfos);

        this.onRefresh.call(this, scrollInfos);

        return this
    }

    synchronise() {
        this._lastScroll = getWindowScroll();
        return this
    }

    // ----
    // statics
    // ----
    static startAutoRefresh() {
        let lastSize = getDocumentScrollSize();

        if (autoRefreshTimer === null && ScrollObserver.autoRefreshDelay !== null) {
            autoRefreshTimer = setInterval(() => {
                const size = getDocumentScrollSize();

                if (lastSize.x !== size.x || lastSize.y !== size.y) {
                    for (let i = 0; i < instances$1.length; i++) {
                        instances$1[i].refresh();
                    }

                    lastSize = size;
                }
            }, ScrollObserver.autoRefreshDelay);
        }
        return this
    }

    static stopAutoRefresh() {
        clearInterval(autoRefreshTimer);
        autoRefreshTimer = null;
        return this
    }

    static destroy() {
        while(instances$1[0]) {
            instances$1[0].destroy();
        }
    }
}

// ----
// statics
// ----
ScrollObserver.defaults = {
    scrollDivider: 1,
    onRefresh: noop
};

ScrollObserver.autoRefreshDelay = 1000;

// ----
// utils
// ----
function controlAll(entries, scrollInfos) {
    for (let i = 0; i < entries.length; i++) {
        if (!entries[i]._isUnobserved) {
            entries[i].control(scrollInfos);
        }
    }
}

const 
    instances = [],
    whiteCharRegExp = /(\s)/,
    // Intl.Segmenter keeps a user-perceived character whole: emoji sequences
    // (ZWJ, skin tones, flags, keycaps), combining accents, Indic clusters
    segmenter = typeof Intl === 'object' && Intl.Segmenter && new Intl.Segmenter();
let resize = null,
    width = 0;
    
class SplitText {
    constructor(element, options) {
        assign(this, SplitText.defaults, options);

        this._originalInnerHTML = element.innerHTML;
        this._originalText = element.textContent;
        this._element = element;

        if (!resize) {
            resize = new ThrottledEvent(window, 'resize');
            resize.add('resize', onResize);
            width = window.innerWidth;
        }

        if (this.autoSplit) {
            this.split();
        }

        instances.push(this);
    }

    destroy() {
        const index = instances.indexOf(this);

        if (index > -1) {
            this.restore();

            instances.splice(index, 1);

            if (!instances.length) {
                resize.destroy();
                resize = null;
            }
        }
    }

    restore() {
        this._element.innerHTML = this._originalInnerHTML;
        this._isSplit = false;

        return this
    }

    split() {
        if (this._originalInnerHTML) {
            this._isSplit = true;
            prepare(this);
            measure(this);
            finish(this);
        }

        return this
    }
}

// ----
// statics
// ----
SplitText.defaults = {
    autoSplit: true,
    byLine: false,
    byWord: false,
    byChar: false,
    preserve: 'st-char',
    lineWrapper: getStringWrapper('st-line'),
    wordWrapper: getStringWrapper('st-word'),
    charWrapper: getStringWrapper('st-char'),
    srOnlyWrapper: noop,
};

// ----
// utils
// ----
// split() runs in three steps, so that a resize can run each step on every
// instance before the next one: all the writes, then all the reads, then
// all the writes. The browser computes the layout once, at the first read,
// instead of once per instance

// writes: the original markup, and a span around each word to measure lines
function prepare(instance) {
    const 
        element = instance._element,
        innerHTML = instance._originalInnerHTML,
        tempWrapper = getStringWrapper('st-word-temp');

    if (element.innerHTML !== innerHTML) {
        element.innerHTML = innerHTML;
    }

    if (instance.byLine) {
        // measure the lines on the final words and characters: splitting the
        // characters drops the kerning and the CSS of the wrappers may change
        // their width, so lines measured on whole words could overflow. The
        // temporary span keeps one element per word, whatever the wrappers
        wrapByWord(element, word => tempWrapper(instance.byWord ? instance.wordWrapper(word) : word));

        if (instance.byChar) {
            splitChars(element, instance);
        }
    }
}

// reads only: the position of each word gives the lines
function measure(instance) {
    if (instance.byLine) {
        const
            element = instance._element,
            children = element.children,
            // wrap the line without the whitespace after its last word,
            // which goes back between this line and the next one
            lineWrapper = line => {
                const content = line.trimEnd();
                return content ? instance.lineWrapper(content) + line.slice(content.length) : line
            };
        let line = '',
            html = '',
            lastOffsetTop;

        // no word (empty or whitespace only content): no line to wrap
        if (!children.length) {
            instance._linesHTML = element.innerHTML;
            return
        }

        lastOffsetTop = children[0].offsetTop;

        for (let i = 0; i < children.length; i++) {
            const
                child = children[i],
                offsetTop = child.offsetTop,
                isBR = child.tagName === 'BR',
                next = child.nextSibling,
                // the whitespace really written after this child: adding a
                // space would split "<b>word</b>, " or "<b>word</b>s"
                after = next && next.nodeType === 3 ? next.data : '';

            if (lastOffsetTop !== offsetTop || isBR) {
                html += lineWrapper(line);
                line = '';
            }

            if (!isBR) {
                line += child.outerHTML + after;
            } else {
                html += '<br />' + after;
            }

            lastOffsetTop = offsetTop;
        }

        instance._linesHTML = html + lineWrapper(line);
    }
}

// writes: the lines, then the words, the characters and the copy for screen readers
function finish(instance) {
    const element = instance._element;

    if (instance.byLine) {
        // words and characters are already split, inside the lines
        element.innerHTML = instance._linesHTML;
        element.innerHTML = unwrap(element, 'st-word-temp');
    } else {
        if (instance.byWord) {
            wrapByWord(element, instance.wordWrapper);
        }

        if (instance.byChar) {
            splitChars(element, instance);
        }
    }

    // accessibility, opt-in: screen readers read the original text from the
    // markup returned by srOnlyWrapper, and skip the split text. The nodes
    // are moved, not parsed again, and lines are already computed
    const srOnly = instance.srOnlyWrapper(escapeHTML(instance._originalText));

    if (srOnly) {
        const hidden = document.createElement('span');

        hidden.setAttribute('aria-hidden', 'true');
        hidden.append(...element.childNodes);
        element.append(hidden);
        element.insertAdjacentHTML('afterbegin', srOnly);
    }
}

function onResize() {
    // lines only move when the viewport width changes: skip height-only
    // resizes (mobile address bar showing or hiding while scrolling) and the
    // frames where the width has not changed since the last split
    if (width !== window.innerWidth) {
        width = window.innerWidth;

        const list = instances.filter(instance => instance._isSplit && instance.byLine);

        list.forEach(prepare);
        list.forEach(measure);
        list.forEach(finish);
    }
}

function getStringWrapper(className) {
    return (str) => '<span class="' + className + '">' + str + '</span>'
}

function traverseNode(element, textCallback, nodeCallback) {
    const 
        childNodes = element.childNodes;
    let html = '';

    for (let i = 0; i < childNodes.length; i++) {
        let child = childNodes[i];

        if (child.nodeType === 3) {
            // child.data is decoded text: the callback escapes it before it goes
            // back through innerHTML, otherwise "&lt;img ...&gt;" would become a real element
            html += textCallback(child.data);
        } else if (child.nodeType === 1) {
            html += nodeCallback(child);
        }
    }
    
    return html
}

function graphemes(text) {
    // without Intl.Segmenter (Firefox before 125), keep at least surrogate pairs whole
    return segmenter ? Array.from(segmenter.segment(text), s => s.segment) : Array.from(text)
}

function escapeHTML(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function split(element, separator, wrapper, preserve) {
    return traverseNode(
        element,
        text => {
            const trimmedText = text.trim();

            // keep the whitespace around the text as it is: it separates the text
            // from the elements next to it. Words are split on any run of HTML
            // whitespace (not on a non-breaking space), so a line break followed
            // by an indentation does not give empty words. Characters are split
            // on decoded text, so "&amp;" stays one character
            return trimmedText ?
                text.replace(trimmedText, () => (separator ? trimmedText.split(/[ \t\n\r\f]+/) : graphemes(trimmedText))
                    .map(part => wrapper(escapeHTML(part)))
                    .join(separator))
                :
                text
        },
        child => {
            return preserve && child.classList.contains(preserve) ?
                child.outerHTML
                :
                getNewOuterHTML(child, split(child, separator, wrapper, preserve))
        }
    )
}

function unwrap(element, className) {
    return traverseNode(
        element,
        escapeHTML,
        child => child.classList.contains(className) ?
            child.innerHTML
            :
            getNewOuterHTML(child, unwrap(child, className))
    )
}

function getNewOuterHTML(node, strReplacement) {
    // a function replacement: a string one would read "$&", "$$"... in the text as patterns
    return node.outerHTML.replace('>' + node.innerHTML + '<', () => '>' + strReplacement + '<')
}

function splitChars(element, instance) {
    element.innerHTML = split(
        element,
        '',
        char => !whiteCharRegExp.test(char) ? instance.charWrapper(char) : char,
        instance.preserve
    );
}

function wrapByWord(element, wrapper) {
    element.innerHTML = split(element, ' ', wrapper);
}

// ----
// static
// ----
SplitText.destroy = function() {
    while (instances[0]) {
        instances[0].destroy();
    }
};

var interpolate = (start, end, percent) => start + (end - start) * percent;

var mapRange = (start, end, percent) => Math.min(Math.max(0, (percent - start) / (end - start)), 1);

export { MainLoopEntry, ScrollObserver, SplitText, SplitText as SplittedText, ThrottledEvent, Tween, Vector2, easings, interpolate, mapRange };
