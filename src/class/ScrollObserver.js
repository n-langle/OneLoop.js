import assign from '../function/assign.js'
import getElements from '../function/getElements.js'
import MainLoopEntry from '../class/MainLoopEntry.js'
import ThrottledEvent from '../class/ThrottledEvent.js'
import ScrollObserverEntry from '../class/ScrollObserverEntry.js'
import Vector2 from '../class/Vector2.js'
import getWindowScroll from '../function/getWindowScroll.js'
import getDocumentScrollSize from '../function/getDocumentScrollSize.js'
import noop from '../function/noop.js'

const
    instances = []
let autoRefreshTimer = null,
    resize = null,
    scroll = null

class ScrollObserver extends MainLoopEntry {
    constructor(options) {
        super(assign({}, ScrollObserver.defaults, options))

        this._elements = []
        this._entries = []
        this._onScroll = () => this.start()
        this._onResize = () => this.refresh()
        this._lastScroll = getWindowScroll()
        this._needsUpdate = true

        resize = resize || new ThrottledEvent(window, 'resize')
        scroll = scroll || new ThrottledEvent(window, 'scroll')

        resize.add('resize', this._onResize)
        scroll.add('scrollstart', this._onScroll)

        instances.push(this)
        ScrollObserver.startAutoRefresh()
    }

    destroy() {
        if (this._needsUpdate) {
            this._needsUpdate = false
            this.stop()

            instances.splice(instances.indexOf(this), 1)

            if (instances.length === 0) {
                ScrollObserver.stopAutoRefresh()
                resize.destroy()
                scroll.destroy()
                resize = scroll = null
            } else {
                resize.remove('resize', this._onResize)
                scroll.remove('scrollstart', this._onScroll)
            }
        }
    }

    observe(element, options) {
        const
            els = getElements(element),
            scrollInfos = this.getScrollInfos(),
            entries = []

        // copy on write: a frame running the callbacks keeps its own arrays
        this._elements = this._elements.slice()
        this._entries = this._entries.slice()

        for (let i = 0; i < els.length; i++) {
            if (this._elements.indexOf(els[i]) === -1) {
                entries.push(new ScrollObserverEntry(els[i], options, scrollInfos))
                this._entries.push(entries[entries.length - 1])
                this._elements.push(els[i])
            }
        }

        // all the new entries are measured: now run their callbacks
        controlAll(entries, scrollInfos)

        return this
    }

    unobserve(element) {
        const els = getElements(element)

        // copy on write: a frame running the callbacks keeps its own arrays,
        // and skips the entries removed meanwhile
        this._elements = this._elements.slice()
        this._entries = this._entries.slice()

        for (let i = 0; i < els.length; i++) {
            let index = this._elements.indexOf(els[i])
            if (index > -1) {
                this._elements.splice(index, 1)
                this._entries.splice(index, 1)[0]._isUnobserved = true
            }
        }

        return this
    }

    update(timestamp, tick) {
        super.update(timestamp, tick)

        const infos = this.getScrollInfos()

        controlAll(this._entries, infos)

        this._lastScroll.copy(infos.scroll)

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
                .subtract(lastScroll)
        
        return {
            scroll: scroll,
            delta: delta,
            direction: new Vector2(delta.x / Math.abs(delta.x) || 0, delta.y / Math.abs(delta.y) || 0)
        }
    }

    refresh() {
        const
            scrollInfos = this.getScrollInfos(),
            entries = this._entries

        // measure every entry first, then run the callbacks: a callback that
        // writes a style would otherwise force a layout on the next measure
        for (let i = 0; i < entries.length; i++) {
            entries[i].refresh(scrollInfos, true)
        }

        controlAll(entries, scrollInfos)

        this.onRefresh.call(this, scrollInfos)

        return this
    }

    synchronise() {
        this._lastScroll = getWindowScroll()
        return this
    }

    // ----
    // statics
    // ----
    static startAutoRefresh() {
        let lastSize = getDocumentScrollSize()

        if (autoRefreshTimer === null && ScrollObserver.autoRefreshDelay !== null) {
            autoRefreshTimer = setInterval(() => {
                const size = getDocumentScrollSize()

                if (lastSize.x !== size.x || lastSize.y !== size.y) {
                    for (let i = 0; i < instances.length; i++) {
                        instances[i].refresh()
                    }

                    lastSize = size
                }
            }, ScrollObserver.autoRefreshDelay)
        }
        return this
    }

    static stopAutoRefresh() {
        clearInterval(autoRefreshTimer)
        autoRefreshTimer = null
        return this
    }

    static destroy() {
        while(instances[0]) {
            instances[0].destroy()
        }
    }
}

// ----
// statics
// ----
ScrollObserver.defaults = {
    scrollDivider: 1,
    onRefresh: noop
}

ScrollObserver.autoRefreshDelay = 1000

// ----
// utils
// ----
function controlAll(entries, scrollInfos) {
    for (let i = 0; i < entries.length; i++) {
        if (!entries[i]._isUnobserved) {
            entries[i].control(scrollInfos)
        }
    }
}

export default ScrollObserver
