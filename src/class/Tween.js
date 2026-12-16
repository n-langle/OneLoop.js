import MainLoopEntry from './MainLoopEntry.js'
import assign from '../function/assign.js'
import now from '../function/now.js'
import easings from '../object/easings.js'
import mainLoop from '../object/mainLoop.js'

class Tween extends MainLoopEntry {
    constructor(options) {
        super(assign({}, Tween.defaults, options))

        this._startTime = 0
        this._range = 1
        this._executed = 0
        this._direction = this.reverse ? 1 : 0
        this._pauseDuration = 0
        this._pauseTime = null
        this._loops = 0

        if (this.autoStart) {
            this.start()
        }
    }

    reset() {
        clearTimeout(this._timer)
        this._pauseTime = null
        this._loops = 0
        this._range = 1
        this._executed = 0
        this._direction = this.reverse ? 1 : 0

        mainLoop.remove(this)
        this.onUpdate(0, 0, 0)

        return this
    }

    pause() {
        // cancel a delayed start, and only record a pause for a running tween:
        // a tween paused before it started, or paused twice, must not resume
        // from a wrong position
        clearTimeout(this._timer)

        if (mainLoop.has(this)) {
            this._pauseTime = now()
            mainLoop.remove(this)
        }

        return this
    }

    stop() {
        clearTimeout(this._timer)
        return super.stop()
    }

    start(delay) {
        // a new call replaces any pending delayed start
        clearTimeout(this._timer)

        if (delay !== 0 && !delay) {
            // resuming a paused tween does not wait for the delay again
            delay = this._pauseTime ? 0 : this.delay
        }

        if (delay === 0) {
            if (!this._pauseTime) {
                if (this.reverse) {
                    this._range = compute[this._direction](this._executed)
                    this._direction = (this._direction + 1) % 2
                }

                this._pauseDuration = 0
                this._startTime = now()
                this.onStart(this._startTime, 0, 1 - this._range)
            } else {
                this._pauseDuration += now() - this._pauseTime
                this._pauseTime = null
            }

            mainLoop.add(this)
        } else {
            this._timer = setTimeout(this.start.bind(this, 0), delay)
        }

        return this
    }

    update(timestamp, tick) {
        const
            // easing is the name of one of the easings, or a function of its own
            // (typeof first: easings[fn] would turn the function source into a key every frame)
            easing = typeof this.easing === 'function' ? this.easing : easings[this.easing],
            result = (easing((timestamp - (this._startTime + this._pauseDuration)) / (this.duration * this._range)) * this._range) + 1 - this._range,
            percent = compute[this._direction](result)

        this._executed = percent

        this.onUpdate(timestamp, tick, percent)

        return this
    }

    complete(timestamp, tick) {
        const lastValue = (this._direction + 1) % 2

        this._executed = lastValue
        this._pauseTime = null

        this.onUpdate(timestamp, tick, lastValue)
        this.onComplete(timestamp, tick, lastValue)

        // count the laps apart from the loop option, which stays as set:
        // a tween started again runs all its loops again
        if (this._loops < this.loop) {
            this._loops++
            this.start()
        } else {
            this._loops = 0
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
}

// ----
// utils
// ----
const compute = [
    // forward
    value => value,
    // backward
    value => 1 - value
]

export default Tween
