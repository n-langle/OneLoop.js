<a href="https://oneloopjs.com/"><img src=".github/banner.svg" alt="OneLoop, go to oneloopjs.com" width="100%"></a>

OneLoop.js
==========

[npm]: https://img.shields.io/npm/v/oneloop.js
[npm-url]: https://www.npmjs.com/package/oneloop.js
[build-size]: https://img.shields.io/bundlephobia/minzip/oneloop.js
[build-size-url]: https://bundlephobia.com/result?p=oneloop.js

[![NPM Package][npm]][npm-url]
[![Build Size][build-size]][build-size-url]

OneLoop.js is a lightweight JavaScript animation toolkit for the browser: scroll-driven animations, tweens, throttled events and text splitting, all driven by a single `requestAnimationFrame` loop. The whole library is under 5 kB gzipped, has no dependencies, and bundlers keep only what you import.

OneLoop.js does not touch your styles: every tool gives you numbers (a progress between 0 and 1, a scroll position, a time) in a callback, and you decide what to write to the DOM. There is no timeline, no CSS property interpolation and no plugin system.

Website: [oneloopjs.com](https://oneloopjs.com/). Examples on [CodePen](https://codepen.io/collection/zxWBGm).

## Contents

- [At a glance](#at-a-glance)
- [Installation](#installation)
- [Core concepts](#core-concepts)
- [ScrollObserver](#scrollobserver)
- [Tween](#tween)
- [ThrottledEvent](#throttledevent)
- [SplitText](#splittext)
- [MainLoopEntry](#mainloopentry)
- [Vector2](#vector2)
- [easings](#easings)
- [interpolate and mapRange](#interpolate-and-maprange)
- [Recipes](#recipes)
- [Good to know](#good-to-know)
- [Browser support](#browser-support)
- [Regression tests](#regression-tests)

## At a glance

| Export | Kind | Use it to |
| --- | --- | --- |
| `ScrollObserver` | class | Run callbacks with the progress of elements through the viewport while the page scrolls. |
| `Tween` | class | Animate a value from 0 to 1 over a duration, with easing, delay, loops and yoyo. |
| `ThrottledEvent` | class | Listen to a frequent DOM event (`scroll`, `resize`, `mousemove`...) with start, once-per-frame and end callbacks. |
| `SplitText` | class | Wrap the lines, words and/or characters of an element in `<span>` elements to animate them. |
| `MainLoopEntry` | class | Base class to run your own code on the shared animation loop. |
| `Vector2` | class | 2D vector used for scroll values, also handy in your own code. |
| `easings` | object | 31 easing functions, `t => value`, usable on their own or by name in `Tween`. |
| `interpolate` | function | `interpolate(start, end, percent)`: linear interpolation. |
| `mapRange` | function | `mapRange(start, end, value)`: position of `value` between `start` and `end`, clamped to [0, 1]. |

```javascript
import {
    ScrollObserver, Tween, ThrottledEvent, SplitText,
    MainLoopEntry, Vector2, easings, interpolate, mapRange
} from 'oneloop.js';
```

## Installation

```bash
npm install oneloop.js
```

```javascript
import { Tween } from 'oneloop.js';
```

The package is an ES module only (no CommonJS build).

- Bundlers (webpack 5, Vite, Rollup, esbuild) read the `module` field, which points to the sources: only the classes and functions you import end up in your bundle. For example, `Tween` alone weighs about 1.7 kB gzipped.
- Node and other tools that only read `main` get the minified bundle, `build/OneLoop.min.js`.

Without a bundler, load the minified bundle from a CDN in a module script:

```html
<script type="module">
    import { Tween } from 'https://cdn.jsdelivr.net/npm/oneloop.js@5/build/OneLoop.min.js';
</script>
```

The library can be imported on the server (SSR with Next.js, Nuxt, Astro...): nothing touches `window` or `document` at import time. Create the instances in the browser only, for example in a `useEffect` or an `onMounted` hook.

## Core concepts

**One loop for everything.** `Tween`, `ScrollObserver` and `ThrottledEvent` all extend `MainLoopEntry` and run on one shared `requestAnimationFrame` loop. The loop only runs while at least one entry needs it, and stops by itself otherwise.

**Callbacks receive `timestamp` and `tick`.**

- `timestamp` is a `performance.now()` value, in milliseconds.
- `tick` is the time elapsed since the previous frame, divided by 16.66 ms: about `1` at 60 fps, about `0.5` at 120 fps, `0` on the first call. Multiply a per-frame speed by `tick` to get the same speed whatever the frame rate.

**`this` in callbacks** is the instance that calls them: the tween, the scroll observer entry, the throttled event... Use a regular `function` (not an arrow function) when you need it.

**Defaults are public.** Each class exposes its default options as a static `defaults` object (`Tween.defaults`, `ScrollObserver.defaults`, `SplitText.defaults`). Change them once to change the defaults of every instance created afterwards:

```javascript
Tween.defaults.duration = 600;
Tween.defaults.easing = 'easeOutCubic';
```

**Options are public properties.** Every option becomes a property of the instance and is read when needed, so you can change it later: `tween.duration = 2000`, `tween.easing = 'easeInQuad'`, `observer.scrollDivider = 4`...

**Methods are chainable.** Unless stated otherwise, methods return the instance.

## ScrollObserver

Calls your callbacks with the progress of one or more elements through the viewport, on page load and then on every frame while the page scrolls.

```javascript
import { ScrollObserver } from 'oneloop.js';

const observer = new ScrollObserver();

observer.observe('.reveal', {
    onVisibilityStart: function() {
        this.element.classList.add('is-visible');
    },
    onVisible: function(scrollInfos, percentRTW) {
        // percentRTW.y goes from 0 (element top enters at the bottom of the viewport)
        // to 1 (element bottom leaves at the top of the viewport)
        this.element.style.setProperty('--progress', percentRTW.y);
    }
});
```

### Constructor

```typescript
new ScrollObserver(options?: {
    scrollDivider?: number,
    onRefresh?: (this: ScrollObserver, scrollInfos: ScrollInfos) => void
})
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `scrollDivider` | `number` | `1` | Smooths the scroll value. With `1`, callbacks get the real scroll position. With `n > 1`, the scroll value moves `1/n` of the remaining distance each frame, so it eases towards the real position (inertia effect). Callbacks keep running after the scroll stops, until the value catches up. |
| `onRefresh` | `function` | no-op | Called after `refresh()`: on window resize and when the document size changes (see [`autoRefreshDelay`](#static-members)). |

### Observer options

`observe(elements, options)` creates one entry per element. All callbacks receive the same three arguments and run with `this` set to the entry.

```typescript
observer.observe(elements: string | Element | NodeList | Element[], options?: {
    children?: string | Element | NodeList | Element[],
    disableCheckOnAxis?: '' | 'x' | 'y',
    onVisibilityStart?: Callback,
    onVisible?: Callback,
    onVisibilityEnd?: Callback,
    onAlways?: Callback
})

type Callback = (this: ScrollObserverEntry, scrollInfos: ScrollInfos, percentRTW: Vector2, percentRTE: Vector2) => void

type ScrollInfos = {
    scroll: Vector2,    // scroll position (smoothed if scrollDivider > 1)
    delta: Vector2,     // scroll change since the previous frame
    direction: Vector2  // -1, 0 or 1 on each axis
}
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `children` | selector, element or list | `''` | Elements looked up inside each observed element (a selector is scoped to it), available as `this.children` in the callbacks. |
| `disableCheckOnAxis` | `''`, `'x'` or `'y'` | `''` | Ignore one axis when deciding if the element is visible. For a page that only scrolls vertically, an element wider than the viewport, or outside it horizontally, is still seen as visible with `'x'`. |
| `onVisibilityStart` | function | no-op | The element enters the viewport. |
| `onVisible` | function | no-op | Every frame while the element is in the viewport. |
| `onVisibilityEnd` | function | no-op | The element leaves the viewport. Also called once by `observe()` for an element that is outside the viewport at that time, so you can set its initial state (`onVisible` is called just before, see the call order below). |
| `onAlways` | function | no-op | Every frame, visible or not. |

**The two progress values.** Both are `Vector2` objects (`x` for horizontal scrolling, `y` for vertical scrolling) and are not clamped: they go below 0 or above 1 outside their range.

- `percentRTW`, *Relative To Window*: `0` when the element starts to enter the viewport (its top at the bottom of the viewport), `1` when it has fully left it (its bottom at the top of the viewport). The element is visible while the value is between 0 and 1.
- `percentRTE`, *Relative To Element*: like `percentRTW`, but the range is cut to what the scroll can actually reach. For an element already visible at the top of the page, it is `0` when the page is not scrolled. For an element in the footer, it is `1` when the page is scrolled to the bottom. Use it for elements near the top or the bottom of the page, which never cover the full `percentRTW` range.

**Call order.** Callbacks run in this order for each element:

| Situation | Calls |
| --- | --- |
| The element enters | `onVisibilityStart(rounded)`, `onVisible(rounded)`, `onVisible(exact)`, `onAlways(exact)` |
| The element is visible | `onVisible(exact)`, `onAlways(exact)` |
| The element leaves | `onVisible(rounded)`, `onVisibilityEnd(rounded)`, `onAlways(exact)` |
| The element is hidden | `onAlways(exact)` |
| `observe()`, element in the viewport | Same as when it enters |
| `observe()`, element outside the viewport | Same as when it leaves: `onVisible(rounded)`, `onVisibilityEnd(rounded)`, `onAlways(exact)` |

*Rounded* calls receive progress values rounded to `0` or `1`: `onVisible` always gets a call with the exact boundary value, even if the page scrolls fast and no frame lands exactly on it. So `onVisible` does not mean that the element is on screen: every element outside the viewport gets one rounded call when it is observed. Keep expensive work (creating a tween, measuring) in `onVisibilityStart`.

**Entry properties.** In the callbacks, `this` is a `ScrollObserverEntry`:

| Property | Description |
| --- | --- |
| `this.element` | The observed element. |
| `this.children` | The elements found with the `children` option (an empty array without it). |
| `this.startRTW`, `this.distanceRTW` | Scroll position where `percentRTW` is 0, and scroll distance to reach 1 (`Vector2`). |
| `this.startRTE`, `this.distanceRTE` | Same for `percentRTE`. |
| `this.refresh(scrollInfos)` | Measures the element again and runs its callbacks. |

You can store your own values on `this` too, for example a tween created in `onVisibilityStart`.

### Methods

| Method | Returns | Description |
| --- | --- | --- |
| `observe(elements, options?)` | `this` | Observes the elements (selector, element or list) and runs their callbacks once right away, so they start in the right state. An element already observed by this observer is ignored. |
| `unobserve(elements)` | `this` | Stops observing the elements. |
| `hasEntry()` | `boolean` | `true` if at least one element is observed. |
| `refresh()` | `this` | Measures every observed element again, runs their callbacks, then calls `onRefresh`. Call it after a layout change that moves elements without changing the document size (an accordion that opens, an image that loads with a fixed size...). |
| `getScrollInfos()` | `ScrollInfos` | Current scroll information. |
| `synchronise()` | `this` | With `scrollDivider > 1`: jumps the smoothed scroll value to the real scroll position, with no easing. Useful after a programmatic jump (`window.scrollTo`, anchor link). |
| `destroy()` | `undefined` | Stops observing and removes the listeners. The instance cannot be used afterwards. |

### Static members

| Member | Description |
| --- | --- |
| `ScrollObserver.autoRefreshDelay` | `1000` by default. Every `autoRefreshDelay` milliseconds, the document size is checked, and every observer is refreshed if it changed (content loaded, fonts, images...). Set it to `null` to disable this check, or change the period. Set it before creating the first observer. |
| `ScrollObserver.startAutoRefresh()` | Starts the check (done automatically by the constructor). |
| `ScrollObserver.stopAutoRefresh()` | Stops the check. |
| `ScrollObserver.destroy()` | Destroys every observer. |
| `ScrollObserver.defaults` | Default options of the constructor. |

The observers are also refreshed automatically on every frame while the window is resized.

## Tween

Calls `onUpdate` on every frame with a progress going from 0 to 1 over a duration. You decide what to animate with it.

```javascript
import { Tween, interpolate } from 'oneloop.js';

const box = document.querySelector('.box');

new Tween({
    duration: 800,
    easing: 'easeOutCubic',
    onUpdate: function(timestamp, tick, percent) {
        box.style.transform = `translateX(${ interpolate(0, 300, percent) }px)`;
    }
});
```

### Constructor

```typescript
new Tween(options?: {
    delay?: number,
    duration?: number,
    easing?: string | ((t: number) => number),
    loop?: number,
    reverse?: boolean,
    autoStart?: boolean,
    onStart?: (this: Tween, timestamp: number, tick: number, percent: number) => void,
    onUpdate?: (this: Tween, timestamp: number, tick: number, percent: number) => void,
    onComplete?: (this: Tween, timestamp: number, tick: number, percent: number) => void,
    onStop?: (this: Tween, timestamp: number, tick: number) => void
})
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `delay` | `number` | `0` | Milliseconds to wait before each run, loops included. |
| `duration` | `number` | `1000` | Duration of one run, in milliseconds. |
| `easing` | `string` or `function` | `'linear'` | The name of one of the [easings](#easings), or your own function taking and returning a number (`t => t * t`). Applied to the time progress before `onUpdate` receives it. |
| `loop` | `number` | `0` | Number of extra runs after the first one: `loop: 2` plays 3 times. `Infinity` loops forever. |
| `reverse` | `boolean` | `false` | Plays the next run backwards (yoyo). See [Reverse](#reverse). |
| `autoStart` | `boolean` | `true` | Starts the tween in the constructor. With `false`, call `start()` yourself. |
| `onStart` | function | no-op | A run starts (after its delay). The third argument is `0` for a full run. When a `reverse` tween turns around before the end, it is the share of the run skipped: `0.67` if it turns around at `0.33`. |
| `onUpdate` | function | no-op | Every frame, with the eased progress. Called a last time with the exact final value (`1`, or `0` going backwards) when the run ends. |
| `onComplete` | function | no-op | A run ends, right after the last `onUpdate`. Called at the end of every loop. |
| `onStop` | function | no-op | `stop()` was called. |

### Methods

| Method | Returns | Description |
| --- | --- | --- |
| `start(delay?)` | `this` | Starts the tween after `delay` ms (the `delay` option if omitted). On a paused tween, resumes it where it was paused, right away unless you pass a delay. A new call cancels a pending delayed start. |
| `pause()` | `this` | Pauses a running tween; `start()` resumes it. Before the tween has started, cancels the pending start. |
| `stop()` | `this` | Stops the tween where it is, cancels a pending start, calls `onStop`. A later `start()` plays a new run: from the beginning, or with `reverse`, back from where it stopped. Use `reset()` to go back to the initial state. |
| `reset()` | `this` | Stops the tween, puts it back in its initial state (progress, direction, loop count) and calls `onUpdate(0, 0, 0)`. |

### Reverse

With `reverse: true`, each run plays in the opposite direction of the previous one: the first run goes from 0 to 1, the next one from 1 to 0, and so on.

- With `loop`, this makes a yoyo: `{ loop: Infinity, reverse: true }` goes back and forth forever.
- Without `loop`, call `start()` again to play it backwards. If you call it while the tween is running, it turns around from where it is, and takes the matching part of `duration` to get back: a hover effect that reverses smoothly when the mouse leaves before the end.

```javascript
const tween = new Tween({
    duration: 400,
    reverse: true,
    autoStart: false,
    onUpdate: function(timestamp, tick, percent) {
        button.style.setProperty('--hover', percent);
    }
});

button.addEventListener('mouseenter', () => tween.start());
button.addEventListener('mouseleave', () => tween.start());
```

### Static members

| Member | Description |
| --- | --- |
| `Tween.defaults` | Default options of the constructor. |

## ThrottledEvent

Turns a frequent DOM event into three phases: a start, one call per animation frame while the event keeps firing, and an end. Use it for `scroll`, `resize`, `mousemove`, `touchmove`, `wheel`...

```javascript
import { ThrottledEvent } from 'oneloop.js';

const resize = new ThrottledEvent(window, 'resize');

resize.add('resizestart', function(event) {
    document.body.classList.add('is-resizing');
});

resize.add('resize', function(event) {
    // at most once per animation frame, with the last native event
});

resize.add('resizeend', function(event) {
    document.body.classList.remove('is-resizing');
});
```

### Constructor

```typescript
new ThrottledEvent(target: EventTarget, eventType: string, name?: string)
```

Adds a passive listener for `eventType` on `target`.

### Phases

For an event type `type`, the phases are:

| Phase | When | Callback argument |
| --- | --- | --- |
| `type + 'start'` (for example `'scrollstart'`) | The first native event after a quiet period. | That event. |
| `type` (for example `'scroll'`) | Once per animation frame while the event is active, that is until 128 ms after the last native event. It may run on frames without a new native event. | The last native event. |
| `type + 'end'` (for example `'scrollend'`) | 128 ms after the last native event. | The last native event. |

### Methods

| Method | Returns | Description |
| --- | --- | --- |
| `add(phase, callback)` | `this` | Adds a callback to a phase. A callback already added to that phase is not added twice. An unknown phase is ignored. |
| `remove(phase, callback)` | `this` | Removes a callback. A callback removed while the phase is being dispatched is not called. |
| `hasEvent()` | `boolean` | `true` if at least one callback is registered, on any phase. |
| `destroy()` | `undefined` | Removes the listener and stops the instance. |

### Shared instances

`ThrottledEvent.getInstance(target, eventType, name?)` returns the instance already created by `getInstance` for the same target, event type and name, or creates it. Use it to share one listener across your scripts:

```javascript
const scroll = ThrottledEvent.getInstance(window, 'scroll');

// later, in another module: same instance
ThrottledEvent.getInstance(window, 'scroll') === scroll; // true

// a different name gives a separate instance
ThrottledEvent.getInstance(window, 'scroll', 'header') !== scroll; // true
```

`ThrottledEvent.destroy()` destroys every instance created by `getInstance`. Instances created with `new` are not concerned.

## SplitText

Wraps the lines, words and/or characters of an element in `<span>` elements, so you can animate them one by one. Inline elements inside the text (`<a>`, `<strong>`, `<em>`...) are kept, and their content is split too.

`SplitText` was called `SplittedText` before 5.4.2. The old name is still exported as an alias of the same class, so existing code keeps working; use `SplitText` in new code.

```javascript
import { SplitText } from 'oneloop.js';

const title = document.querySelector('h1');
const splitText = new SplitText(title, { byWord: true, byChar: true });

// <h1><span class="st-word"><span class="st-char">H</span><span class="st-char">i</span></span> ...</h1>
title.querySelectorAll('.st-char').forEach((char, index) => {
    char.style.transitionDelay = `${ index * 20 }ms`;
});
```

### Constructor

```typescript
new SplitText(element: Element, options?: {
    autoSplit?: boolean,
    byLine?: boolean,
    byWord?: boolean,
    byChar?: boolean,
    preserve?: string,
    lineWrapper?: (line: string) => string,
    wordWrapper?: (word: string) => string,
    charWrapper?: (char: string) => string,
    srOnlyWrapper?: (text: string) => string
})
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `autoSplit` | `boolean` | `true` | Splits in the constructor. With `false`, call `split()` yourself. |
| `byLine` | `boolean` | `false` | Wraps each rendered line in `<span class="st-line">`. |
| `byWord` | `boolean` | `false` | Wraps each word in `<span class="st-word">`. |
| `byChar` | `boolean` | `false` | Wraps each character in `<span class="st-char">`. |
| `preserve` | `string` | `'st-char'` | Class of the elements that `byChar` keeps whole: an element with this class in your markup is not split, and stays one character. |
| `lineWrapper` | function | `<span class="st-line">` | Returns the HTML wrapping a line. |
| `wordWrapper` | function | `<span class="st-word">` | Returns the HTML wrapping a word. |
| `charWrapper` | function | `<span class="st-char">` | Returns the HTML wrapping a character. |
| `srOnlyWrapper` | function | returns nothing | Accessibility, off by default. Returns the HTML of a copy of the text for screen readers. See [Accessibility](#accessibility). |

The options can be combined. `{ byLine: true, byWord: true, byChar: true }` gives lines containing words containing characters.

**Words** are separated by any HTML whitespace (spaces, tabs, line breaks). A non-breaking space joins two words.

**Characters** are what a reader sees as one character: an emoji with a skin tone (👍🏽), a family emoji (👨‍👩‍👧), a flag (🇫🇷) or a letter with a combining accent stays in one span. This uses `Intl.Segmenter`; without it (Firefox before 125), characters are split by code point, so composed emoji are cut into several spans. Spaces are not wrapped.

**Lines** are computed from the rendered layout, so the element must be in the document and displayed when it is split. Words and characters are wrapped before the lines are measured, so the lines take into account the width of your wrappers and of their CSS (padding, letter spacing, `inline-block` characters that lose the kerning). An inline element of your markup (`<a>`, `<strong>`...) is never cut: when it spans two lines, it stays whole in the first one. Lines are computed again automatically when the viewport width changes (not when only its height changes, as on mobile when the address bar hides).

**Wrappers** receive the text already escaped for HTML (`&`, `<` and `>` become `&amp;`, `&lt;` and `&gt;`), and must return HTML. Quotes are not escaped: do not insert the text in an attribute without escaping it.

```javascript
new SplitText(element, {
    byWord: true,
    wordWrapper: word => `<span class="word"><span class="word__inner">${ word }</span></span>`
});
```

### Accessibility

Some screen readers read a text split into characters one character at a time, or words with pauses between them. With `srOnlyWrapper`, screen readers read the original text instead:

```javascript
new SplitText(title, {
    byChar: true,
    srOnlyWrapper: text => `<span class="sr-only">${ text }</span>`
});
```

```html
<h1>
    <span class="sr-only">Original text</span>
    <span aria-hidden="true"><!-- the split text --></span>
</h1>
```

- `srOnlyWrapper` receives the original text of the element, escaped for HTML. When it returns a non-empty string, that HTML is inserted first in the element, and the split content is moved into a `<span aria-hidden="true">`, which screen readers skip.
- The class and its CSS are yours: use the visually hidden class of your project (`sr-only`, `screen-reader-text`, `visually-hidden`...). The library injects no style.
- It works on any element (heading, paragraph, `div`...), and the element itself gets no attribute.
- The split spans are no longer direct children of the element: a selector such as `h1 > .st-word` no longer matches, use `h1 .st-word`.
- Do not use it on text containing links or buttons: they would be hidden from screen readers while staying focusable, and the copy is plain text. Make such content accessible in your own markup.
- Text selected with the mouse usually includes the hidden copy: the text is duplicated when copied and pasted.

### Methods

| Method | Returns | Description |
| --- | --- | --- |
| `split()` | `this` | Splits the element from its original HTML. Calling it again splits again from scratch. |
| `restore()` | `this` | Puts back the original HTML and stops following the viewport width. |
| `destroy()` | `undefined` | Restores the element and releases the instance. |

### Static members

| Member | Description |
| --- | --- |
| `SplitText.destroy()` | Destroys every instance. |
| `SplitText.defaults` | Default options of the constructor. |

## MainLoopEntry

Base class of `Tween`, `ScrollObserver` and `ThrottledEvent`. Use it to run your own code on the shared animation loop instead of starting another `requestAnimationFrame` loop.

```javascript
import { MainLoopEntry } from 'oneloop.js';

const follower = new MainLoopEntry({
    onUpdate: function(timestamp, tick) {
        // runs every frame until stop()
    }
});

follower.start();
// later
follower.stop();
```

### Constructor

```typescript
new MainLoopEntry(options?: {
    onStart?: (this: MainLoopEntry, timestamp: number, tick: number) => void,
    onUpdate?: (this: MainLoopEntry, timestamp: number, tick: number) => void,
    onStop?: (this: MainLoopEntry, timestamp: number, tick: number) => void,
    onComplete?: (this: MainLoopEntry, timestamp: number, tick: number) => void
})
```

### Methods

| Method | Description |
| --- | --- |
| `start()` | Adds the entry to the loop and calls `onStart`. |
| `stop()` | Removes the entry from the loop and calls `onStop`. |
| `update(timestamp, tick)` | Called by the loop on every frame; calls `onUpdate`. |
| `needsUpdate(timestamp)` | Called by the loop before each update. Returns `true` by default: the entry runs until `stop()`. When it returns `false`, the loop removes the entry and calls `complete()`. |
| `complete(timestamp, tick)` | Called once when `needsUpdate` returns `false`; calls `onComplete`. |

To make an entry that ends by itself, extend the class and override `needsUpdate`:

```javascript
class Countdown extends MainLoopEntry {
    constructor(duration, options) {
        super(options);
        this.end = performance.now() + duration;
    }

    needsUpdate(timestamp) {
        return timestamp < this.end;
    }
}

new Countdown(3000, {
    onUpdate: function(timestamp) { /* ... */ },
    onComplete: function() { /* 3 seconds later */ }
}).start();
```

## Vector2

A 2D vector, used for every scroll value and progress of `ScrollObserver`.

```javascript
import { Vector2 } from 'oneloop.js';

new Vector2();      // { x: 0, y: 0 }
new Vector2(5);     // { x: 5, y: 5 }
new Vector2(3, 5);  // { x: 3, y: 5 }

const speed = new Vector2(3, 4);
speed.magnitude();                 // 5
speed.clone().normalize();         // { x: 0.6, y: 0.8 }, speed is unchanged
speed.multiplyScalar(2).add(new Vector2(1, 1)); // { x: 7, y: 9 }
```

All methods change the vector they are called on and return it, so calls can be chained, except `magnitude()`, `angle()` and `clone()`. Use `clone()` to keep the original.

| Method | Returns | Description |
| --- | --- | --- |
| `set(x, y)` | `this` | Sets both coordinates. |
| `add(v)` / `subtract(v)` | `this` | Adds / subtracts another vector. |
| `multiply(v)` / `divide(v)` | `this` | Multiplies / divides coordinate by coordinate. |
| `addScalar(s)` / `subtractScalar(s)` | `this` | Adds / subtracts a number to both coordinates. |
| `multiplyScalar(s)` / `divideScalar(s)` | `this` | Multiplies / divides both coordinates by a number. |
| `magnitude()` | `number` | Length of the vector. |
| `normalize()` | `this` | Scales the vector to a length of 1 (a zero vector gives `NaN` coordinates). |
| `reverse()` | `this` | Inverts both coordinates. |
| `copy(v)` | `this` | Copies the coordinates of another vector. |
| `clone()` | `Vector2` | A new vector with the same coordinates. |
| `angle()` | `number` | Angle with the x axis, in radians, between 0 and 2π. |
| `rotate(angle)` | `this` | Rotates the vector by `angle` radians. |

## easings

An object of 31 easing functions. Each takes a progress between 0 and 1 and returns the eased value (the `Back` and `Elastic` easings go slightly outside [0, 1]). Credit: [easings.net](https://easings.net).

```javascript
import { Tween, easings } from 'oneloop.js';

// by name, as the easing of a tween
new Tween({ easing: 'easeOutExpo', onUpdate: (timestamp, tick, percent) => { /* ... */ } });

// directly, for example to ease several values differently in the same tween
new Tween({
    onUpdate: function(timestamp, tick, percent) {
        const opacity = easings.easeOutQuad(percent);
        const scale = easings.easeOutBack(percent);
    }
});
```

| Family | In | Out | In and out |
| --- | --- | --- | --- |
| Linear | `linear` | | |
| Quad | `easeInQuad` | `easeOutQuad` | `easeInOutQuad` |
| Cubic | `easeInCubic` | `easeOutCubic` | `easeInOutCubic` |
| Quart | `easeInQuart` | `easeOutQuart` | `easeInOutQuart` |
| Quint | `easeInQuint` | `easeOutQuint` | `easeInOutQuint` |
| Sine | `easeInSine` | `easeOutSine` | `easeInOutSine` |
| Expo | `easeInExpo` | `easeOutExpo` | `easeInOutExpo` |
| Circ | `easeInCirc` | `easeOutCirc` | `easeInOutCirc` |
| Back | `easeInBack` | `easeOutBack` | `easeInOutBack` |
| Elastic | `easeInElastic` | `easeOutElastic` | `easeInOutElastic` |
| Bounce | `easeInBounce` | `easeOutBounce` | `easeInOutBounce` |

You can add your own to the object and use them by name: `easings.myEasing = t => t * t * t * t * t`.

## interpolate and mapRange

```typescript
interpolate(start: number, end: number, percent: number): number
mapRange(start: number, end: number, value: number): number
```

- `interpolate` returns the value at `percent` between `start` and `end`: `start + (end - start) * percent`. It is not clamped: a percent of 1.5 goes past `end`.
- `mapRange` does the opposite: it returns where `value` stands between `start` and `end`, clamped to [0, 1].

```javascript
import { interpolate, mapRange } from 'oneloop.js';

interpolate(100, 200, 0.25); // 125
mapRange(100, 200, 125);     // 0.25
mapRange(100, 200, 300);     // 1

// play an animation over the middle third of a scroll progress
const local = mapRange(0.33, 0.66, percentRTW.y);
```

## Recipes

### Reveal elements once when they enter the viewport

```javascript
const observer = new ScrollObserver();

observer.observe('.reveal', {
    onVisibilityStart: function() {
        this.element.classList.add('is-revealed');
        observer.unobserve(this.element);
    }
});
```

### Parallax

```javascript
new ScrollObserver({ scrollDivider: 3 }).observe('.parallax', {
    onVisible: function(scrollInfos, percentRTW) {
        const y = interpolate(-100, 100, percentRTW.y);
        this.element.style.transform = `translate3d(0, ${ y }px, 0)`;
    }
});
```

### Animate a counter when it becomes visible

```javascript
new ScrollObserver().observe('.counter', {
    onVisibilityStart: function() {
        const element = this.element;
        const target = Number(element.dataset.target);

        new Tween({
            duration: 1500,
            easing: 'easeOutExpo',
            onUpdate: (timestamp, tick, percent) => {
                element.textContent = Math.round(interpolate(0, target, percent));
            }
        });
    }
});
```

### Staggered text reveal

```javascript
const title = document.querySelector('.title');

document.fonts.ready.then(() => {
    new SplitText(title, { byWord: true });

    title.querySelectorAll('.st-word').forEach((word, index) => {
        new Tween({
            delay: index * 60,
            duration: 600,
            easing: 'easeOutCubic',
            onUpdate: (timestamp, tick, percent) => {
                word.style.opacity = percent;
                word.style.transform = `translateY(${ interpolate(20, 0, percent) }px)`;
            }
        });
    });
});
```

`.st-word` and `.st-char` are inline by default: give them `display: inline-block` to use `transform` on them. With `inline-block` characters, also split by word: the browser may break a line between two `inline-block` boxes, so a word made of characters alone can be cut in the middle.

### Infinite yoyo

```javascript
new Tween({
    duration: 2000,
    easing: 'easeInOutSine',
    loop: Infinity,
    reverse: true,
    onUpdate: (timestamp, tick, percent) => {
        element.style.setProperty('--float', percent);
    }
});
```

### Smooth follower

```javascript
const target = new Vector2();
const position = new Vector2();

window.addEventListener('pointermove', event => target.set(event.clientX, event.clientY));

new MainLoopEntry({
    onUpdate: function(timestamp, tick) {
        // move 10 % of the remaining distance per frame at 60 fps, scaled by tick at other frame rates
        position.add(target.clone().subtract(position).multiplyScalar(Math.min(0.1 * tick, 1)));
        cursor.style.transform = `translate3d(${ position.x }px, ${ position.y }px, 0)`;
    }
}).start();
```

## Good to know

- **Split the text after the fonts are loaded.** `byLine` measures the rendered text. If a web font loads after the split, the lines are wrong. Wait for your fonts (`document.fonts.ready`, or the font loading strategy of your project) before creating the `SplitText`.
- **Reduced motion is up to you.** The library does not read `prefers-reduced-motion`. Check `matchMedia('(prefers-reduced-motion: reduce)').matches` and skip or shorten your animations.
- **Accessibility of split text.** Some screen readers read a text split into characters one character at a time. Use the [`srOnlyWrapper` option](#accessibility), or handle it in your own markup.
- **`SplitText` keeps the HTML it found at construction.** `split()` and `restore()` always start from it: changes made to the element content after the constructor are lost on the next split. Destroy the instance and create a new one after changing the text.
- **Write styles in callbacks, read layout outside of them.** `ScrollObserver` measures all elements before running their callbacks. Reading the layout inside a callback (`offsetHeight`, `getBoundingClientRect()`) after writing a style forces the browser to compute the layout again.
- **Destroy what you create in single-page applications.** Call `destroy()` when a component unmounts, or the static `destroy()` of each class (`ScrollObserver.destroy()`, `SplitText.destroy()`, `ThrottledEvent.destroy()`) when the page changes.
- **Do not mix import paths.** Import from `'oneloop.js'` everywhere. Importing both `'oneloop.js'` and `'oneloop.js/build/OneLoop.min.js'` in the same bundle loads the library twice, with two loops and separate instances.

## Browser support

All current browsers: Chrome, Edge, Firefox, Safari (desktop and mobile). The library uses ES2019 (classes, arrow functions, `String.prototype.trimEnd`), `requestAnimationFrame` and `performance.now()`. `Intl.Segmenter`, used to split characters, is optional (see [SplitText](#splittext)).

## Regression tests

The repository has a regression test page, `tests/index.html`: 72 scenarios that cover every class, method and option, and the edge cases known so far (callbacks order, loops, pause and resume, vertical and horizontal scroll, text with inline elements, entities, emoji, copy for screen readers...). Each scenario runs alone in a fresh frame with a virtual clock, and its result is compared with the value saved in `tests/expected.json`. The page runs them on the sources and on both builds.

```bash
npm install
npm run dev
```

Then open `/tests/` on the address printed by `npm run dev` (`http://localhost:8080/tests/` by default). `npm run dev` rebuilds `build/OneLoop.js` only: run `npm run build` before checking `build/OneLoop.min.js`. Every scenario must pass on the three before a release.

When a change is intended, the failing scenarios show the first difference. Check it, then click **Download new expected values**, replace `tests/expected.json` with the downloaded file and review its diff before committing. A new scenario goes in `tests/scenarios.js`: it returns plain data, and must not depend on the fonts (where lines break) or on the browser.

## License

MIT
