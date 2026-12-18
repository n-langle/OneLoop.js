import now from '../function/now.js'

const 
    // entries in update order; an entry removed during the loop leaves an
    // empty slot, and the list is compacted once at the end of the frame:
    // removing them one by one shifted the whole list each time, which made
    // the frame where thousands of tweens end take several milliseconds
    entries = [],
    // the same entries, to know in constant time if one is in the loop
    members = new Set()
let raf = null,
    lastTime = null,
    // index of the entry being updated, -1 outside the loop
    current = -1,
    hasEmptySlots = false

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

    // an entry added during the loop (a looping tween that restarts, a tween
    // started in a callback) is updated from the next frame, as its start time
    // is later than this frame's timestamp and would give it a progress below 0
    for (let i = 0, end = entries.length; i < end; i++) {
        const entry = entries[current = i]

        if (entry) {
            if (entry.needsUpdate(timestamp)) {
                entry.update(timestamp, tick)
            } else {
                mainLoop.remove(entry)
                entry.complete(timestamp, tick)
            }
        }
    }

    current = -1

    if (hasEmptySlots) {
        let length = 0

        for (let i = 0; i < entries.length; i++) {
            if (entries[i]) {
                entries[length++] = entries[i]
            }
        }

        entries.length = length
        hasEmptySlots = false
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
        if (!members.has(entry)) {
            members.add(entry)
            entries.push(entry)
            
            if (raf === null) {
                this.start()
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
            const index = entries[current] === entry ? current : entries.indexOf(entry)

            if (current > -1) {
                entries[index] = null
                hasEmptySlots = true
            } else {
                entries.splice(index, 1)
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
        members.clear()
        this.stop()
    }
}

export default mainLoop
