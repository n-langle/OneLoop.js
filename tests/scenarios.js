// Regression scenarios. Each one runs alone in a fresh frame.html (its own
// module state and virtual clock), receives the library and returns plain
// data, compared by index.html with the value saved in expected.json.
// A scenario must not depend on the fonts or the browser: what depends on
// the layout of the text (where lines break) is checked as an invariant
const V = window.V
const r = (x, d = 4) => typeof x === 'number' ? Math.round(x * 10 ** d) / 10 ** d : x
const stage = () => document.getElementById('stage')
const scrollTo = y => { window.scrollTo(0, y); window.dispatchEvent(new Event('scroll')) }
const resize = () => window.dispatchEvent(new Event('resize'))
const attempt = fn => { try { return fn() } catch (e) { return 'THROWS ' + e.name } }

// ----------------------------------------------------------------------------
// scenarios: (lib) => data
// ----------------------------------------------------------------------------
const S = {}

// ---- exports, easings, functions, Vector2
S.exports = lib => Object.keys(lib).sort().map(k => k + ':' + typeof lib[k])

S.easings = ({ easings }) => {
    const out = {}
    for (const k of Object.keys(easings).sort()) out[k] = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].map(t => r(easings[k](t), 10))
    return out
}

S.interpolateMapRange = ({ interpolate, mapRange }) => ({
    interpolate: [[0, 10, 0.5], [100, 200, 0.25], [10, 0, 0.3], [0, 10, 1.5], [0, 10, -0.5], [5, 5, 0.7]].map(a => r(interpolate(...a), 10)),
    mapRange: [[0, 10, 5], [100, 200, 125], [100, 200, 300], [100, 200, 50], [10, 0, 3], [0, 10, 10], [5, 5, 5], [5, 5, 6]].map(a => r(mapRange(...a), 10))
})

S.vector2 = ({ Vector2 }) => {
    const v = (x, y) => new Vector2(x, y), o = a => [r(a.x, 10), r(a.y, 10)]
    return {
        ctor: [o(new Vector2()), o(new Vector2(5)), o(new Vector2(3, 5)), o(new Vector2(0, 7)), o(new Vector2(3, 0))],
        set: o(v(1, 2).set(7, 8)),
        add: o(v(1, 2).add(v(3, 4))), addScalar: o(v(1, 2).addScalar(3)),
        subtract: o(v(1, 2).subtract(v(3, 5))), subtractScalar: o(v(1, 2).subtractScalar(3)),
        multiply: o(v(2, 3).multiply(v(4, 5))), multiplyScalar: o(v(2, 3).multiplyScalar(-2)),
        divide: o(v(8, 9).divide(v(2, 3))), divideScalar: o(v(8, 9).divideScalar(2)),
        magnitude: r(v(3, 4).magnitude(), 10), normalize: o(v(3, 4).normalize()), normalizeZero: o(v(0, 0).normalize()),
        reverse: o(v(1, -2).reverse()), copy: o(v(1, 2).copy(v(9, 8))),
        clone: (() => { const a = v(1, 2), b = a.clone(); b.x = 5; return [o(a), o(b), a !== b] })(),
        angle: [v(1, 0), v(0, 1), v(-1, 0), v(0, -1), v(1, 1), v(-1, -1)].map(a => r(a.angle(), 10)),
        rotate: o(v(1, 0).rotate(Math.PI / 2)),
        chain: o(v(3, 4).multiplyScalar(2).add(v(1, 1)).subtractScalar(1)),
        returnsThis: (() => { const a = v(1, 1); return ['set', 'add', 'subtract', 'multiply', 'divide'].map(m => a[m](m === 'set' ? 1 : v(1, 1), 1) === a) })()
    }
}

// ---- MainLoopEntry
S.mainLoopEntry = ({ MainLoopEntry }) => {
    const log = []
    const e = new MainLoopEntry({
        onStart(t, k) { log.push(['start', r(k), this === e]) },
        onUpdate(t, k) { log.push(['update', r(k)]) },
        onStop(t, k) { log.push(['stop', r(k), this === e]) },
        onComplete(t, k) { log.push(['complete', r(k)]) }
    })
    e.start(); V.advance(64); e.stop(); V.advance(48)
    log.push('--- second start')
    e.start(); e.start(); V.advance(32); e.stop()

    // an entry that ends by itself
    class Countdown extends MainLoopEntry {
        constructor(d, o) { super(o); this.end = performance.now() + d }
        needsUpdate(t) { return t < this.end }
    }
    const c = []
    new Countdown(50, { onUpdate: () => c.push('u'), onComplete: () => c.push('complete') }).start()
    V.advance(160)
    return { log, countdown: c.join(','), errors: V.errors.slice() }
}

// two entries, the first removes the second, then itself: no entry skipped
S.mainLoopRemoveDuringLoop = ({ MainLoopEntry }) => {
    const log = []
    let a, b, c, n = 0
    a = new MainLoopEntry({ onUpdate() { log.push('a'); if (++n === 2) a.stop() } })
    b = new MainLoopEntry({ onUpdate() { log.push('b') } })
    c = new MainLoopEntry({ onUpdate() { log.push('c') } })
    a.start(); b.start(); c.start()
    V.advance(64)
    b.stop(); c.stop()
    return log.join('')
}

// ---- Tween
function tweenLog(lib, options, drive) {
    const log = [], t0 = V.t
    // reset() reports a timestamp of 0, not a time
    const rel = t => t === 0 ? 'ZERO' : t - t0
    const tween = new lib.Tween(Object.assign({
        onStart(t, k, p) { log.push(['start', rel(t), r(p)]) },
        onUpdate(t, k, p) { log.push(['update', rel(t), r(p), r(k, 2)]) },
        onComplete(t, k, p) { log.push(['complete', rel(t), r(p)]) },
        onStop(t) { log.push(['stop', rel(t)]) }
    }, options))
    drive(tween, log)
    return { log, errors: V.errors.slice() }
}

S.tweenDefault = lib => tweenLog(lib, { duration: 100 }, () => V.advance(200))
S.tweenDefaultsObject = lib => {
    const d = Object.assign({}, lib.Tween.defaults)
    lib.Tween.defaults.duration = 64
    lib.Tween.defaults.easing = 'easeInQuad'
    const out = tweenLog(lib, {}, () => V.advance(150))
    Object.assign(lib.Tween.defaults, d)
    return { defaults: d, out }
}
S.tweenEasingName = lib => tweenLog(lib, { duration: 100, easing: 'easeOutBack' }, () => V.advance(150))
S.tweenEasingFunction = lib => tweenLog(lib, { duration: 100, easing: t => t * t }, () => V.advance(150))
S.tweenDelay = lib => tweenLog(lib, { duration: 64, delay: 50 }, () => V.advance(200))
S.tweenAutoStartFalse = lib => tweenLog(lib, { duration: 64, autoStart: false }, tw => { V.advance(64); tw.start(20); V.advance(150) })
S.tweenLoop = lib => tweenLog(lib, { duration: 48, loop: 2 }, (tw, log) => {
    V.advance(300); log.push('--- start again'); tw.start(); V.advance(300)
    log.push('--- reset then start'); tw.reset(); tw.start(); V.advance(300)
})
S.tweenLoopDelay = lib => tweenLog(lib, { duration: 48, loop: 1, delay: 30 }, () => V.advance(300))
S.tweenYoyo = lib => tweenLog(lib, { duration: 48, loop: 3, reverse: true }, () => V.advance(400))
S.tweenYoyoInfinite = lib => tweenLog(lib, { duration: 32, loop: Infinity, reverse: true }, tw => { V.advance(300); tw.stop(); V.advance(100) })
S.tweenReverseTurnaround = lib => tweenLog(lib, { duration: 160, reverse: true }, (tw, log) => {
    V.advance(64); log.push('--- start (turn around)'); tw.start(); V.advance(300)
    log.push('--- start (forward again)'); tw.start(); V.advance(300)
})
S.tweenPauseResume = lib => tweenLog(lib, { duration: 160 }, (tw, log) => {
    V.advance(48); tw.pause(); log.push('--- paused'); V.advance(200); log.push('--- resume'); tw.start(); V.advance(300)
})
S.tweenPauseTwice = lib => tweenLog(lib, { duration: 160 }, (tw, log) => {
    V.advance(48); tw.pause(); V.advance(100); tw.pause(); log.push('--- resume'); tw.start(); V.advance(300)
})
S.tweenPauseResumeWithDelay = lib => tweenLog(lib, { duration: 96, delay: 40 }, (tw, log) => {
    V.advance(96); tw.pause(); log.push('--- paused'); V.advance(100); log.push('--- resume'); tw.start(); V.advance(300)
})
S.tweenPauseDuringDelay = lib => tweenLog(lib, { duration: 64, delay: 100 }, (tw, log) => {
    V.advance(48); tw.pause(); log.push('--- paused during delay'); V.advance(300)
    log.push('--- start'); tw.start(); V.advance(300)
})
S.tweenStopDuringDelay = lib => tweenLog(lib, { duration: 64, delay: 100 }, (tw, log) => {
    V.advance(48); tw.stop(); log.push('--- stopped during delay'); V.advance(300)
})
S.tweenResetDuringDelay = lib => tweenLog(lib, { duration: 64, delay: 100 }, (tw, log) => {
    V.advance(48); tw.reset(); log.push('--- reset during delay'); V.advance(300)
})
S.tweenDoubleStartDuringDelay = lib => tweenLog(lib, { duration: 64, delay: 100, autoStart: false }, (tw, log) => {
    tw.start(); V.advance(48); tw.start(); V.advance(400)
})
S.tweenStopThenStart = lib => tweenLog(lib, { duration: 160 }, (tw, log) => {
    V.advance(64); tw.stop(); log.push('--- stopped'); V.advance(100); log.push('--- start'); tw.start(); V.advance(300)
})
S.tweenStopThenStartReverse = lib => tweenLog(lib, { duration: 160, reverse: true }, (tw, log) => {
    V.advance(64); tw.stop(); log.push('--- stopped'); V.advance(100); log.push('--- start'); tw.start(); V.advance(300)
})
S.tweenResetMidway = lib => tweenLog(lib, { duration: 160, reverse: true }, (tw, log) => {
    V.advance(64); tw.reset(); log.push('--- reset'); V.advance(100); log.push('--- start'); tw.start(); V.advance(300)
})
S.tweenStartWhileRunning = lib => tweenLog(lib, { duration: 160 }, (tw, log) => {
    V.advance(64); log.push('--- start while running'); tw.start(); V.advance(300)
})
S.tweenChangeOptions = lib => tweenLog(lib, { duration: 160, autoStart: false }, tw => {
    tw.duration = 64; tw.easing = 'easeInCubic'; tw.start(); V.advance(150)
})
S.tweenThisAndReturns = ({ Tween }) => {
    const seen = []
    const tw = new Tween({ duration: 32, autoStart: false, onStart() { seen.push(this === tw) }, onUpdate() { seen.push(this === tw) }, onComplete() { seen.push(this === tw) } })
    tw.start()
    V.advance(100)
    return { seen: [...new Set(seen)], returns: ['start', 'pause', 'stop', 'reset'].map(m => tw[m]() === tw) }
}
S.tweenManyParallel = ({ Tween }) => {
    const done = []
    for (let i = 0; i < 30; i++) new Tween({ duration: 16 * (1 + i % 5), delay: i % 3 * 10, onComplete() { done.push(i) } })
    V.advance(400)
    return done.join(',')
}

// ---- ThrottledEvent
function fire(target, type) { target.dispatchEvent(new Event(type)) }

S.throttledPhases = ({ ThrottledEvent }) => {
    const log = [], t0 = V.t, target = new EventTarget()
    const te = new ThrottledEvent(target, 'foo')
    let last = null
    te.add('foostart', e => log.push(['start', V.t - t0, e === last]))
    te.add('foo', e => log.push(['foo', V.t - t0, e === last]))
    te.add('fooend', e => log.push(['end', V.t - t0, e === last]))
    const send = () => { last = new Event('foo'); target.dispatchEvent(last) }
    send(); V.advance(32); send(); V.advance(48); send(); V.advance(300)
    log.push('--- second burst'); send(); V.advance(300)
    te.destroy()
    return { log, errors: V.errors.slice() }
}
S.throttledAddRemove = ({ ThrottledEvent }) => {
    const target = new EventTarget(), te = new ThrottledEvent(target, 'foo'), log = []
    const a = () => log.push('a'), b = () => log.push('b')
    const out = { hasEventEmpty: te.hasEvent() }
    out.addReturns = te.add('foo', a) === te
    te.add('foo', a); te.add('foo', b)
    out.hasEvent = te.hasEvent()
    fire(target, 'foo'); V.advance(16)
    out.afterDuplicate = log.join('')
    log.length = 0
    out.removeReturns = te.remove('foo', a) === te
    fire(target, 'foo'); V.advance(16)
    out.afterRemove = log.join('')
    te.remove('foo', b)
    out.hasEventAfterRemoveAll = te.hasEvent()
    out.unknownAdd = attempt(() => te.add('bar', a) === te)
    out.unknownRemove = attempt(() => te.remove('bar', a) === te)
    out.removeUnknownCallback = attempt(() => te.remove('foo', () => {}) === te)
    V.advance(300)
    te.destroy()
    log.length = 0
    te.add('foo', a)
    fire(target, 'foo'); V.advance(64)
    out.afterDestroy = log.join('')
    out.errors = V.errors.slice()
    return out
}
S.throttledRemoveDuringDispatch = ({ ThrottledEvent }) => {
    const target = new EventTarget(), te = new ThrottledEvent(target, 'foo'), log = []
    const b = () => log.push('b'), c = () => log.push('c')
    const a = () => { log.push('a'); te.remove('foo', a); te.remove('foo', b) }
    te.add('foo', a); te.add('foo', b); te.add('foo', c)
    fire(target, 'foo'); V.advance(16); fire(target, 'foo'); V.advance(16)
    const d = () => { log.push('d'); te.add('foo', () => log.push('new')) }
    te.add('foo', d)
    log.push('|'); fire(target, 'foo'); V.advance(16); fire(target, 'foo'); V.advance(16)
    te.destroy(); V.advance(300)
    return { log: log.join(''), errors: V.errors.slice() }
}
S.throttledGetInstance = ({ ThrottledEvent }) => {
    const t1 = new EventTarget(), t2 = new EventTarget()
    const a = ThrottledEvent.getInstance(t1, 'foo'), b = ThrottledEvent.getInstance(t1, 'foo'), c = ThrottledEvent.getInstance(t1, 'foo', 'x'),
        d = ThrottledEvent.getInstance(t2, 'foo'), e = ThrottledEvent.getInstance(t1, 'bar')
    const log = []
    a.add('foo', () => log.push('a')); c.add('foo', () => log.push('c')); d.add('foo', () => log.push('d'))
    fire(t1, 'foo'); V.advance(32)
    const out = { same: a === b, byName: a !== c, byTarget: a !== d, byType: a !== e, fired: log.join('') }
    ThrottledEvent.destroy()
    log.length = 0
    fire(t1, 'foo'); fire(t2, 'foo'); V.advance(32)
    out.afterStaticDestroy = log.join('')
    out.newAfterDestroy = ThrottledEvent.getInstance(t1, 'foo') !== a
    ThrottledEvent.destroy()
    out.errors = V.errors.slice()
    return out
}
S.throttledWindowScroll = ({ ThrottledEvent }) => {
    const te = new ThrottledEvent(window, 'scroll'), log = []
    te.add('scrollstart', () => log.push('s')); te.add('scroll', () => log.push('.')); te.add('scrollend', () => log.push('e'))
    window.dispatchEvent(new Event('scroll')); V.advance(64); window.dispatchEvent(new Event('scroll')); V.advance(300)
    te.destroy()
    return log.join('')
}

// ---- ScrollObserver
const TOPS = [0, 300, 700, 1300, 2000, 2700]
function buildScrollPage() {
    stage().innerHTML = TOPS.map((t, i) =>
        `<div class="so" data-i="${i}" style="position:absolute;left:${i === 5 ? 3000 : 0}px;top:${t}px;width:200px;height:150px"><i class="c"></i><i class="c"></i></div>`
    ).join('') + '<div style="height:3000px"></div>'
    window.scrollTo(0, 0)
    return [...stage().querySelectorAll('.so')]
}
function recorder(log, name, extra) {
    const rec = (type) => function(infos, p1, p2) {
        log.push([name || this.element.dataset.i, type, r(p1.x, 3), r(p1.y, 3), r(p2.x, 3), r(p2.y, 3), r(infos.scroll.y, 2), r(infos.delta.y, 2), infos.direction.y])
    }
    return Object.assign({
        onVisibilityStart: rec('start'), onVisible: rec('visible'), onVisibilityEnd: rec('end'), onAlways: rec('always')
    }, extra)
}
function scrollSequence(o, log, positions) {
    for (const y of positions) {
        log.push('--- scroll ' + y)
        scrollTo(y)
        V.advance(320)
    }
}

S.scrollObserverBasic = ({ ScrollObserver }) => {
    const els = buildScrollPage(), log = []
    const o = new ScrollObserver()
    log.push('--- observe')
    o.observe(els, recorder(log))
    scrollSequence(o, log, [200, 600, 1200, 2400, 99999, 0])
    const out = { log, entries: o.hasEntry(), infos: JSON.stringify(o.getScrollInfos()), errors: V.errors.slice() }
    o.destroy()
    return out
}
S.scrollObserverEntryProps = ({ ScrollObserver }) => {
    const els = buildScrollPage(), seen = {}
    const o = new ScrollObserver()
    window.scrollTo(0, 500)
    o.observe('.so', {
        children: '.c',
        onAlways() {
            seen[this.element.dataset.i] = [this.children.length, r(this.startRTW.y, 2), r(this.distanceRTW.y, 2), r(this.startRTE.y, 2), r(this.distanceRTE.y, 2), r(this.startRTW.x, 2), r(this.distanceRTW.x, 2)]
        }
    })
    o.destroy()
    window.scrollTo(0, 0)
    return seen
}
S.scrollObserverDisableAxis = ({ ScrollObserver }) => {
    const els = buildScrollPage(), out = {}
    for (const axis of ['', 'x', 'y']) {
        const log = [], o = new ScrollObserver()
        o.observe(els, recorder(log, null, { disableCheckOnAxis: axis }))
        scrollTo(2600); V.advance(320); scrollTo(0); V.advance(320)
        out['axis_' + (axis || 'none')] = log.filter(l => typeof l === 'string' || l[1] !== 'always').map(l => typeof l === 'string' ? l : l.slice(0, 2).join(':')).join(' ')
        o.destroy()
    }
    return out
}
S.scrollObserverDivider = ({ ScrollObserver }) => {
    const els = buildScrollPage(), log = []
    const o = new ScrollObserver({ scrollDivider: 4 })
    o.observe(els[1], recorder(log, 'e1'))
    scrollTo(800)
    for (let i = 0; i < 12; i++) { V.frame(16); log.push('f' + i) }
    V.advance(1500)
    log.push('--- synchronise')
    window.scrollTo(0, 100); o.synchronise(); window.dispatchEvent(new Event('scroll')); V.advance(200)
    const out = { log: log.map(l => typeof l === 'string' ? l : [l[1], l[3], l[6], l[7]].join(':')), errors: V.errors.slice() }
    o.destroy()
    return out
}
S.scrollObserverRefresh = ({ ScrollObserver }) => {
    const els = buildScrollPage(), log = []
    let refreshed = 0
    const o = new ScrollObserver({ onRefresh(infos) { refreshed++; log.push(['onRefresh', this === o, r(infos.scroll.y)]) } })
    o.observe(els.slice(0, 3), recorder(log))
    scrollTo(400); V.advance(320)
    log.push('--- move element 2 then refresh()')
    els[2].style.top = '420px'
    const ret = o.refresh() === o
    log.push('--- resize event')
    resize(); V.advance(320)
    log.push('--- document grows, wait autoRefreshDelay')
    stage().lastElementChild.style.height = '4000px'
    V.advance(1100)
    log.push('--- unobserve 0 and 1')
    o.unobserve([els[0], els[1]])
    scrollTo(0); V.advance(320)
    const out = { log, ret, refreshed, hasEntry: o.hasEntry(), errors: V.errors.slice() }
    o.unobserve(els[2])
    out.hasEntryAfter = o.hasEntry()
    o.destroy()
    return out
}
S.scrollObserverObserveTwice = ({ ScrollObserver }) => {
    const els = buildScrollPage(), log = []
    const o = new ScrollObserver()
    o.observe(els[1], recorder(log, 'first'))
    o.observe(els[1], recorder(log, 'second'))
    o.observe(els[1].parentNode.querySelector('[data-i="1"]'), recorder(log, 'third'))
    scrollTo(300); V.advance(320)
    o.destroy()
    return log.filter(l => typeof l === 'string' || l[1] !== 'always').map(l => typeof l === 'string' ? l : l[0] + ':' + l[1])
}
S.scrollObserverUnobserveInCallback = ({ ScrollObserver }) => {
    buildScrollPage()
    const els = [...stage().querySelectorAll('.so')].slice(0, 4), log = []
    const o = new ScrollObserver()
    let armed = false
    o.observe(els, {
        onAlways() {
            log.push(this.element.dataset.i)
            if (armed && this.element === els[0]) { armed = false; o.unobserve(els[0]) }
        }
    })
    log.push('|'); armed = true
    scrollTo(10); V.frame(16); log.push('|'); V.frame(16); log.push('|')
    V.advance(300)
    o.destroy()
    return log.join('')
}
S.scrollObserverObserveInCallback = ({ ScrollObserver }) => {
    buildScrollPage()
    const els = [...stage().querySelectorAll('.so')], log = []
    const o = new ScrollObserver()
    let armed = false
    o.observe(els.slice(0, 2), {
        onAlways() {
            log.push(this.element.dataset.i)
            if (armed && this.element === els[0]) { armed = false; o.observe(els[2], { onAlways() { log.push('new') } }) }
        }
    })
    log.push('|'); armed = true
    scrollTo(10); V.frame(16); log.push('|'); V.frame(16); log.push('|')
    V.advance(300)
    o.destroy()
    return log.join('')
}
S.scrollObserverMultiple = ({ ScrollObserver }) => {
    const els = buildScrollPage(), log = []
    const a = new ScrollObserver(), b = new ScrollObserver({ scrollDivider: 2 })
    a.observe(els[1], recorder(log, 'a')); b.observe(els[1], recorder(log, 'b'))
    scrollTo(500); V.advance(600)
    a.destroy()
    log.push('--- a destroyed')
    scrollTo(0); V.advance(600)
    ScrollObserver.destroy()
    log.push('--- static destroy')
    scrollTo(300); V.advance(320)
    const c = new ScrollObserver()
    c.observe(els[1], recorder(log, 'c'))
    scrollTo(900); V.advance(320)
    ScrollObserver.destroy()
    return { log: log.filter(l => typeof l === 'string' || l[1] !== 'always').map(l => typeof l === 'string' ? l : l.slice(0, 2).join(':') + ':' + l[3]), errors: V.errors.slice() }
}
S.scrollObserverStatics = ({ ScrollObserver }) => {
    const out = { defaults: Object.keys(ScrollObserver.defaults).sort(), autoRefreshDelay: ScrollObserver.autoRefreshDelay }
    out.startReturns = attempt(() => ScrollObserver.startAutoRefresh() === ScrollObserver)
    out.stopReturns = attempt(() => ScrollObserver.stopAutoRefresh() === ScrollObserver)
    out.methods = ['observe', 'unobserve', 'refresh', 'hasEntry', 'getScrollInfos', 'synchronise', 'destroy'].map(m => m + ':' + typeof ScrollObserver.prototype[m])
    return out
}
S.scrollObserverManyElements = ({ ScrollObserver }) => {
    stage().innerHTML = Array.from({ length: 300 }, (_, i) => `<div class="m" style="height:40px">${i}</div>`).join('')
    const counts = {}, o = new ScrollObserver()
    o.observe('.m', {
        onVisibilityStart() { counts.start = (counts.start || 0) + 1 },
        onVisibilityEnd() { counts.end = (counts.end || 0) + 1 },
        onVisible() { counts.visible = (counts.visible || 0) + 1 }
    })
    for (const y of [0, 1000, 5000, 11000, 0]) { scrollTo(y); V.advance(320) }
    o.destroy()
    return counts
}

// ---- SplitText
// SplittedText is the name of SplitText before 5.4.2, kept as an alias
S.splitTextAlias = lib => {
    stage().innerHTML = '<p>a b</p>'
    const s = new lib.SplittedText(stage().firstChild, { byWord: true })
    const out = { same: lib.SplittedText === lib.SplitText, instance: s instanceof lib.SplitText, sharedDefaults: lib.SplittedText.defaults === lib.SplitText.defaults, html: stage().firstChild.innerHTML }
    lib.SplitText.destroy()
    return out
}

const TEXTS = {
    plain: 'Le petit chat dort sur le canapé rouge pendant que la pluie tombe doucement sur la ville endormie et silencieuse',
    inline: 'Un <strong>mot fort</strong>, un <em>autre</em> et un <a href="#x" title="t">lien <b>imbriqué</b></a> enfin.',
    br: 'Première ligne<br>Deuxième ligne<br/>Troisième',
    spaces: '  Des   espaces\n\tet des\n    retours  ',
    nbsp: 'Prix&nbsp;:&nbsp;10&nbsp;€ et suite',
    entities: 'A &amp; B &lt;tag&gt; « quotes » \' "',
    dollars: 'Coût $& et $$ et $1 et $\' fin <b>gras $&</b>',
    emoji: 'Hey 👍🏽 famille 👨‍👩‍👧 drapeau 🇫🇷 é accent é',
    preserve: 'Garde <span class="st-char">ﬁ</span> et <span class="keep">ab</span> ici',
    punctuation: '<b>mot</b>, suite <i>x</i>s et (<em>paren</em>) fin.',
    single: 'Unique',
    empty: '',
    whitespace: '   ',
    nested: '<span>a <span>b <span>c d</span></span> e</span> f',
    longText: Array.from({ length: 6 }, () => 'Lorem ipsum dolor sit amet, <em>consectetur</em> adipiscing elit, sed do eiusmod tempor incididunt.').join(' ')
}
const MODES = {
    line: { byLine: true }, word: { byWord: true }, char: { byChar: true },
    lineWord: { byLine: true, byWord: true }, lineChar: { byLine: true, byChar: true }, wordChar: { byWord: true, byChar: true },
    all: { byLine: true, byWord: true, byChar: true },
    custom: { byLine: true, byWord: true, byChar: true, lineWrapper: s => '<div class="L">' + s + '</div>', wordWrapper: s => '<em class="W">' + s + '</em>', charWrapper: s => '<u>' + s + '</u>' },
    preserveKeep: { byChar: true, preserve: 'keep' },
    // characters wider than in the text: lines measured on whole words overflow
    wideChars: { byLine: true, byWord: true, byChar: true, charWrapper: c => '<span class="st-char" style="margin-right:3px">' + c + '</span>' },
    wideWords: { byLine: true, byWord: true, wordWrapper: w => '<span class="st-word" style="padding:0 6px">' + w + '</span>' },
    none: {}
}
function splitOne(lib, html, opts) {
    stage().innerHTML = '<p style="width:260px">' + html + '</p>'
    const p = stage().firstChild, before = p.textContent
    let error = null, s = null
    try { s = new lib.SplitText(p, opts) } catch (e) { error = e.name }
    const out = { textKept: p.textContent === before }
    if (!error && opts.byLine) {
        const lines = [...p.querySelectorAll('.st-line, .L')]
        // where lines break depends on the fonts: check that every word of a
        // line is on the same row, then compare the markup without the lines
        out.linesAligned = lines.every(l => {
            const tops = [...l.querySelectorAll('.st-word, .st-word-temp, .W, .st-char, u')].map(w => w.getBoundingClientRect().top)
            return tops.length === 0 || Math.max(...tops) - Math.min(...tops) < 2
        })
        out.noTempWord = !p.querySelector('.st-word-temp')
        lines.forEach(l => l.replaceWith(...l.childNodes))
    }
    out.html = error || p.innerHTML
    if (s) {
        s.restore()
        const t = document.createElement('p')
        t.innerHTML = html
        out.restored = p.innerHTML === t.innerHTML
        lib.SplitText.destroy()
    }
    return out
}
for (const [tk, html] of Object.entries(TEXTS)) {
    S['split_' + tk] = lib => {
        const out = {}
        for (const [mk, opts] of Object.entries(MODES)) out[mk] = splitOne(lib, html, opts)
        return out
    }
}
S.splitLifecycle = ({ SplitText }) => {
    stage().innerHTML = '<p style="width:260px">' + TEXTS.inline + '</p>'
    const p = stage().firstChild, orig = p.innerHTML, out = {}
    const s = new SplitText(p, { byWord: true, autoSplit: false })
    out.autoSplitFalse = p.innerHTML === orig
    out.splitReturns = s.split() === s
    const once = p.innerHTML
    s.split()
    out.splitTwiceSame = p.innerHTML === once
    out.restoreReturns = s.restore() === s
    out.restored = p.innerHTML === orig
    s.split()
    out.destroyReturns = s.destroy()
    out.destroyed = p.innerHTML === orig
    out.destroyTwice = attempt(() => { s.destroy(); return 'ok' })
    out.defaults = Object.keys(SplitText.defaults).sort()
    out.staticDestroy = attempt(() => {
        stage().innerHTML = '<p>a b</p><p>c d</p>'
        new SplitText(stage().children[0], { byChar: true }); new SplitText(stage().children[1], { byLine: true })
        SplitText.destroy()
        return stage().innerHTML
    })
    out.errors = V.errors.slice()
    return out
}
S.splitDefaultsObject = ({ SplitText }) => {
    const d = Object.assign({}, SplitText.defaults)
    SplitText.defaults.byWord = true
    stage().innerHTML = '<p>a b c</p>'
    new SplitText(stage().firstChild)
    const html = stage().firstChild.innerHTML
    Object.assign(SplitText.defaults, d)
    SplitText.destroy()
    return html
}
S.splitResize = ({ SplitText }) => {
    stage().innerHTML = `<p id="a" style="width:260px">${TEXTS.longText}</p><p id="b" style="width:260px">${TEXTS.inline}</p><p id="c">${TEXTS.plain}</p>`
    const [a, b, c] = stage().children, out = {}
    new SplitText(a, { byLine: true, byWord: true })
    new SplitText(b, { byLine: true }).restore()
    new SplitText(c, { byWord: true })
    // line counts depend on the fonts: compare them with each other
    const lines = () => [a, b, c].map(e => e.querySelectorAll('.st-line').length)
    const initial = lines()
    out.initial = { severalLines: initial[0] > 1, restoredHasNoLine: initial[1] === 0, byWordHasNoLine: initial[2] === 0 }
    a.style.width = '400px'
    resize(); V.advance(64)
    out.sameViewportWidthKeepsLines = lines().join() === initial.join()
    // a viewport width change: innerWidth is faked
    const desc = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => 777 })
    resize(); V.advance(64)
    const after = lines()
    out.widerGivesFewerLines = after[0] < initial[0]
    out.othersUntouched = after[1] === 0 && after[2] === 0
    resize(); V.advance(64)
    out.secondResizeSame = lines().join() === after.join()
    Object.defineProperty(window, 'innerWidth', desc)
    const fresh = document.createElement('p'); fresh.style.width = '400px'; fresh.innerHTML = TEXTS.longText; stage().append(fresh)
    new SplitText(fresh, { byLine: true, byWord: true })
    out.sameAsFreshSplit = fresh.innerHTML === a.innerHTML
    out.restoredUntouched = !b.querySelector('span')
    SplitText.destroy()
    out.errors = V.errors.slice()
    return out
}


// ---- coverage: the API paths the scenarios above do not reach

// a subclass that overrides update() and complete() and calls super, as the README shows
S.mainLoopEntrySubclass = ({ MainLoopEntry }) => {
    const log = []
    class Counter extends MainLoopEntry {
        constructor(options) { super(options); this.count = 0 }
        update(timestamp, tick) { this.count++; log.push('update:' + this.count + ':' + r(tick, 2)); return super.update(timestamp, tick) }
        complete(timestamp, tick) { log.push('complete:' + this.count); return super.complete(timestamp, tick) }
        needsUpdate() { return this.count < 3 }
    }
    const c = new Counter({
        onStart() { log.push('onStart:' + (this === c)) },
        onUpdate() { log.push('onUpdate:' + this.count) },
        onComplete() { log.push('onComplete:' + (this === c)) },
        onStop() { log.push('onStop') }
    })
    const returns = { start: c.start() === c }
    V.advance(100)
    returns.update = c.update(0, 1) === c
    returns.complete = c.complete(0, 1) === c
    returns.stop = c.stop() === c
    return { log, returns, errors: V.errors.slice() }
}

// start() and stop() called directly on a ThrottledEvent (inherited from MainLoopEntry)
S.throttledStartStop = ({ ThrottledEvent }) => {
    const target = new EventTarget(), te = new ThrottledEvent(target, 'foo'), log = []
    te.add('foostart', () => log.push('start')); te.add('foo', () => log.push('foo')); te.add('fooend', e => log.push('end:' + (e === null)))
    log.push('--- start() without event'); te.start(); V.advance(64)
    log.push('--- event, then stop()'); fire(target, 'foo'); V.advance(32); te.stop(); V.advance(300)
    log.push('--- event after stop()'); fire(target, 'foo'); V.advance(300)
    te.destroy()
    return { log, errors: V.errors.slice() }
}

// horizontal scroll: positions, delta and direction on the x axis
S.scrollObserverHorizontal = ({ ScrollObserver }) => {
    const LEFTS = [0, 900, 1800, 3000]
    stage().innerHTML = LEFTS.map((l, i) =>
        `<div class="h" data-i="${i}" style="position:absolute;top:100px;left:${l}px;width:300px;height:150px"></div>`
    ).join('') + '<div style="width:4500px;height:10px"></div>'
    window.scrollTo(0, 0)
    const log = [], rec = type => function(infos, p1, p2) {
        log.push([this.element.dataset.i, type, r(p1.x, 3), r(p2.x, 3), r(p1.y, 3), r(infos.scroll.x, 2), r(infos.delta.x, 2), infos.direction.x])
    }
    const o = new ScrollObserver()
    o.observe('.h', { onVisibilityStart: rec('start'), onVisible: rec('visible'), onVisibilityEnd: rec('end'), onAlways: rec('always') })
    for (const x of [400, 1200, 2600, 99999, 0]) {
        log.push('--- scroll x ' + x)
        window.scrollTo(x, 0); window.dispatchEvent(new Event('scroll'))
        V.advance(320)
    }
    const out = { log, infos: JSON.stringify(o.getScrollInfos()), errors: V.errors.slice() }
    o.destroy()
    return out
}

// this.refresh(scrollInfos) of an entry, after its element moved
S.scrollObserverEntryRefresh = ({ ScrollObserver }) => {
    const els = buildScrollPage(), log = []
    let entry = null
    const o = new ScrollObserver()
    o.observe(els[2], recorder(log, 'e2', { onAlways(infos, p1) { entry = this; log.push(['e2', 'always', r(p1.y, 3)]) } }))
    scrollTo(500); V.advance(320)
    const before = [r(entry.startRTW.y, 2), r(entry.startRTE.y, 2), r(entry.distanceRTE.y, 2)]
    log.push('--- element moved down, entry.refresh()')
    els[2].style.top = '1500px'
    const returns = entry.refresh(o.getScrollInfos()) === entry
    const after = [r(entry.startRTW.y, 2), r(entry.startRTE.y, 2), r(entry.distanceRTE.y, 2)]
    log.push('--- scroll to it')
    scrollTo(1200); V.advance(320)
    o.destroy()
    return { log: log.map(l => typeof l === 'string' ? l : l.slice(0, 4).join(':')), before, after, returns, errors: V.errors.slice() }
}

// stopAutoRefresh(), startAutoRefresh() and ScrollObserver.autoRefreshDelay
S.scrollObserverAutoRefresh = ({ ScrollObserver }) => {
    const els = buildScrollPage(), spacer = stage().lastElementChild, out = {}
    let refreshed = 0
    const grow = () => { spacer.style.height = (parseInt(spacer.style.height) + 500) + 'px' }
    const o = new ScrollObserver({ onRefresh() { refreshed++ } })
    o.observe(els[1], {})
    const count = (fn, wait) => { refreshed = 0; fn(); V.advance(wait); return refreshed }

    out.defaultDelay = count(grow, 1100)
    out.unchangedSize = count(() => {}, 3000)
    ScrollObserver.stopAutoRefresh()
    out.afterStop = count(grow, 3000)
    ScrollObserver.startAutoRefresh()
    out.afterStart = count(() => {}, 1100)
    ScrollObserver.stopAutoRefresh()
    ScrollObserver.autoRefreshDelay = 300
    ScrollObserver.startAutoRefresh()
    out.delay300 = [count(grow, 320), count(grow, 320)]
    out.startTwice = count(() => { ScrollObserver.startAutoRefresh(); grow() }, 320)
    ScrollObserver.stopAutoRefresh()
    ScrollObserver.autoRefreshDelay = null
    ScrollObserver.startAutoRefresh()
    out.delayNull = count(grow, 3000)
    out.newObserverWithNullDelay = count(() => { new ScrollObserver(); grow() }, 3000)
    ScrollObserver.autoRefreshDelay = 1000
    ScrollObserver.destroy()
    out.afterStaticDestroy = count(() => { ScrollObserver.startAutoRefresh(); ScrollObserver.stopAutoRefresh(); grow() }, 3000)
    out.errors = V.errors.slice()
    return out
}

// srOnlyWrapper: a copy of the original text for screen readers, the split text hidden from them
S.splitSrOnly = ({ SplitText }) => {
    const sr = text => '<span class="sr">' + text + '</span>', out = {}
    const texts = { plain: TEXTS.plain, inline: TEXTS.inline, entities: TEXTS.entities, br: TEXTS.br, empty: TEXTS.empty }
    const modes = { char: { byChar: true }, word: { byWord: true }, all: { byLine: true, byWord: true, byChar: true }, emptyString: { byWord: true, srOnlyWrapper: () => '' } }
    for (const [tk, html] of Object.entries(texts)) {
        for (const [mk, opts] of Object.entries(modes)) {
            stage().innerHTML = '<p style="width:260px">' + html + '</p>'
            const p = stage().firstChild, text = p.textContent
            const s = new SplitText(p, Object.assign({ srOnlyWrapper: sr }, opts))
            const copy = p.querySelector('.sr'), hidden = p.querySelector('[aria-hidden="true"]')
            const res = {
                srText: copy ? copy.textContent === text : null,
                srFirst: copy ? p.firstChild === copy : null,
                hiddenHoldsSplit: hidden ? hidden.textContent === text : null,
                childCount: p.childNodes.length
            }
            p.querySelectorAll('.st-line').forEach(l => l.replaceWith(...l.childNodes))
            res.html = p.innerHTML
            s.split()
            res.splitAgainOneCopy = p.querySelectorAll('.sr').length <= 1 && p.querySelectorAll('[aria-hidden="true"]').length <= 1
            s.restore()
            const t = document.createElement('p')
            t.innerHTML = html
            res.restored = p.innerHTML === t.innerHTML
            out[tk + '_' + mk] = res
            SplitText.destroy()
        }
    }
    // lines computed again on resize: still one copy for screen readers
    stage().innerHTML = '<p style="width:260px">' + TEXTS.longText + '</p>'
    const p = stage().firstChild
    new SplitText(p, { byLine: true, byWord: true, srOnlyWrapper: sr })
    const desc = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => 777 })
    resize(); V.advance(64)
    Object.defineProperty(window, 'innerWidth', desc)
    out.afterResize = {
        oneCopy: p.querySelectorAll('.sr').length === 1 && p.querySelectorAll('[aria-hidden="true"]').length === 1,
        linesInHidden: p.querySelectorAll('[aria-hidden="true"] .st-line').length > 0 && !p.querySelector('.sr .st-line')
    }
    SplitText.destroy()
    out.errors = V.errors.slice()
    return out
}

export default S
