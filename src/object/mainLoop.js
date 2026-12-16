import now from '../function/now'

const 
    entries = []
let raf = null,
    lastTime = null

// ----
// the loop
// ----
function loop() {
    // read the same clock as start(), pause() and resume: the rAF timestamp is
    // the frame start, often earlier than a now() taken during that frame,
    // which gave a negative progress and tick on the first update
    const
        timestamp = now(),
        tick = (timestamp - lastTime) / 16.66
        
    for (let i = 0; i < entries.length; i++) {					
        if (entries[i].needsUpdate(timestamp)) {
            entries[i].update(timestamp, tick)
        } else {
            entries.splice(i, 1)[0].complete(timestamp, tick)
            i--
        }
    }

    if (entries.length) {
        lastTime = timestamp
        raf = requestAnimationFrame(loop)
    } else {
        raf = null
    }
}

export default {
    add(entry) {
        if (entries.indexOf(entry) === -1) {
            entries.push(entry)
            
            if (raf === null) {
                this.start()
            }
        }

        return this
    },

    has(entry) {
        return entries.indexOf(entry) > -1
    },

    remove(entry) {
        const index = entries.indexOf(entry)

        if (index > -1) {
            entries.splice(index, 1)
        }

        return this
    },

    start() {
        if (raf === null) { 
            lastTime = now()
            raf = requestAnimationFrame(loop)
        }

        return this
    },

    stop() {
        cancelAnimationFrame(raf)
        raf = null
        return this
    },

    destroy() {
        entries.length = 0
        this.stop()
    }
}
