import easings from './object/easings.js'
import MainLoopEntry from './class/MainLoopEntry.js'
import Tween from './class/Tween.js'
import ScrollObserver from './class/ScrollObserver.js'
import ThrottledEvent from './class/ThrottledEvent.js'
import SplitText from './class/SplitText.js'
import Vector2 from './class/Vector2.js'
import interpolate from './function/interpolate.js'
import mapRange from './function/mapRange.js'

export { easings, MainLoopEntry, Tween, ScrollObserver, ThrottledEvent, SplitText, Vector2, interpolate, mapRange }

// SplittedText is the former name of SplitText, kept for backward compatibility
export { SplitText as SplittedText }
