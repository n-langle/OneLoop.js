import assign from '../function/assign.js'
import noop from '../function/noop.js'
import ThrottledEvent from './ThrottledEvent.js'

const 
    instances = [],
    whiteCharRegExp = /(\s)/,
    // Intl.Segmenter keeps a user-perceived character whole: emoji sequences
    // (ZWJ, skin tones, flags, keycaps), combining accents, Indic clusters
    segmenter = typeof Intl === 'object' && Intl.Segmenter && new Intl.Segmenter()
let resize = null
    
class SplittedText {
    constructor(element, options) {
        assign(this, SplittedText.defaults, options)

        this._originalInnerHTML = element.innerHTML
        this._originalText = element.textContent
        this._element = element
        let width = window.innerWidth
        this._onResize = () => {
            // lines only move when the viewport width changes: skip height-only
            // resizes (mobile address bar showing or hiding while scrolling)
            // and the frames where the width has not changed since last split
            if (width !== window.innerWidth) {
                width = window.innerWidth
                this.split()
            }
        }

        if (!resize) {
            resize = new ThrottledEvent(window, 'resize')
        }

        if (this.autoSplit) {
            this.split()
        }

        instances.push(this)
    }

    destroy() {
        const index = instances.indexOf(this)

        if (index > -1) {
            this.restore()

            instances.splice(index, 1)

            if (!instances.length) {
                resize.destroy()
                resize = null
            }
        }
    }

    restore() {
        this._element.innerHTML = this._originalInnerHTML
        resize.remove('resize', this._onResize)

        return this
    }

    split() {
        const 
            element = this._element,
            innerHTML = this._originalInnerHTML

        if (!innerHTML) {
            return this
        }

        // reset the markup only: restore() would also unregister the resize
        // callback, which byLine registers again just below
        if (element.innerHTML !== innerHTML) {
            element.innerHTML = innerHTML
        }

        if (this.byLine) {
            wrapByWord(element, getStringWrapper('st-word-temp'))
            
            const
                children = element.children,
                // wrap the line without the whitespace after its last word,
                // which goes back between this line and the next one
                lineWrapper = line => {
                    const content = line.trimEnd()
                    return content ? this.lineWrapper(content) + line.slice(content.length) : line
                }
            let line = '',
                html = '',
                lastOffsetTop = children[0].offsetTop

            resize.add('resize', this._onResize)

            for (let i = 0; i < children.length; i++) {
                const
                    child = children[i],
                    offsetTop = child.offsetTop,
                    isBR = child.tagName === 'BR',
                    next = child.nextSibling,
                    // the whitespace really written after this child: adding a
                    // space would split "<b>word</b>, " or "<b>word</b>s"
                    after = next && next.nodeType === 3 ? next.data : ''

                if (lastOffsetTop !== offsetTop || isBR) {
                    html += lineWrapper(line)
                    line = ''
                }

                if (!isBR) {
                    line += child.outerHTML + after
                } else {
                    html += '<br />' + after
                }

                lastOffsetTop = offsetTop
            }

            element.innerHTML = html + lineWrapper(line)
            element.innerHTML = unwrap(element, 'st-word-temp')
        }

        if (this.byWord) {
            wrapByWord(element, this.wordWrapper)
        }
    
        if (this.byChar) {
            element.innerHTML = split(
                element,
                '',
                char => !whiteCharRegExp.test(char) ? this.charWrapper(char) : char,
                this.preserve
            )
        }

        // accessibility, opt-in: screen readers read the original text from the
        // markup returned by srOnlyWrapper, and skip the split text. The nodes
        // are moved, not parsed again, and lines are already computed
        const srOnly = this.srOnlyWrapper(escapeHTML(this._originalText))

        if (srOnly) {
            const hidden = document.createElement('span')

            hidden.setAttribute('aria-hidden', 'true')
            hidden.append(...element.childNodes)
            element.append(hidden)
            element.insertAdjacentHTML('afterbegin', srOnly)
        }

        return this
    }
}

// ----
// statics
// ----
SplittedText.defaults = {
    autoSplit: true,
    byLine: false,
    byWord: false,
    byChar: false,
    preserve: 'st-char',
    lineWrapper: getStringWrapper('st-line'),
    wordWrapper: getStringWrapper('st-word'),
    charWrapper: getStringWrapper('st-char'),
    srOnlyWrapper: noop,
}

// ----
// utils
// ----
function getStringWrapper(className) {
    return (str) => '<span class="' + className + '">' + str + '</span>'
}

function traverseNode(element, textCallback, nodeCallback) {
    const 
        childNodes = element.childNodes
    let html = ''

    for (let i = 0; i < childNodes.length; i++) {
        let child = childNodes[i]

        if (child.nodeType === 3) {
            // child.data is decoded text: the callback escapes it before it goes
            // back through innerHTML, otherwise "&lt;img ...&gt;" would become a real element
            html += textCallback(child.data)
        } else if (child.nodeType === 1) {
            html += nodeCallback(child)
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
            const trimmedText = text.trim()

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

function wrapByWord(element, wrapper) {
    element.innerHTML = split(element, ' ', wrapper)
}

// ----
// static
// ----
SplittedText.destroy = function() {
    while (instances[0]) {
        instances[0].destroy()
    }
}

export default SplittedText
