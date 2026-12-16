export default {
    name: 'rollup-mangle-private-properties',
    renderChunk: function(code) {
        const 
            old = {}
        let i = 0

        return code.replace(/\._([a-zA-Z0-9]*)/g, function(match) {

            if (typeof old[match] === 'undefined') {
                old[match] = getName(i)
                i++
            }

            return '._' + old[match]
        })
    }
}

// a, b, ..., z, aa, ab, ...: one unique name per index, whatever the count
function getName(index) {
    return (index >= 26 ? getName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(97 + index % 26)
}
