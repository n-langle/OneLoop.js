import mainLoop from '../object/mainLoop.js'
import assign from '../function/assign.js'
import noop from '../function/noop.js'
import now from '../function/now.js'

class MainLoopEntry {
    constructor(options) {
        assign(this, MainLoopEntry.defaults, options)
    }

    start() {
        mainLoop.add(this)
        this.onStart.call(this, now(), 0)
        return this
    }

    stop() {
        mainLoop.remove(this)
        this.onStop.call(this, now(), 0)
        return this
    }

    update(timestamp, tick) {
        this.onUpdate.call(this, timestamp, tick)
        return this
    }

    complete(timestamp, tick) {
        this.onComplete.call(this, timestamp, tick)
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
}

export default MainLoopEntry
