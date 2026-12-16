import now from '../function/now.js'

const 
    entries = []
let raf = null,
    lastTime = null,
    // index of the entry being updated: remove() moves it back when it takes
    // out an entry already visited, so the next one is not skipped
    current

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
        
    for (current = 0; current < entries.length; current++) {
        const entry = entries[current]

        if (entry.needsUpdate(timestamp)) {
            entry.update(timestamp, tick)
        } else {
            mainLoop.remove(entry)
            entry.complete(timestamp, tick)
        }
    }

    if (entries.length) {
        lastTime = timestamp
        raf = requestAnimationFrame(loop)
    } else {
        raf = null
    }
}

const mainLoop = {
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

            if (index <= current) {
                current--
            }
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

export default mainLoop
