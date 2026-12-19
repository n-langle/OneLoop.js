import { readFileSync } from 'fs'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

// npm wants "git+https://...git" in package.json: the banner shows the plain address
const repository = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '')

export default {
    name: 'rollup-insert-informations',
    renderChunk: function(code) {
        return `/**
* @license
* Copyright 2022 OneLoop.js
* Author: ${ pkg.author }
* Repository: ${ repository }
* Version: ${ pkg.version }
* SPDX-License-Identifier: ${ pkg.license }
* 
* Credit for easing functions goes to : https://github.com/ai/easings.net/blob/master/src/easings/easingsFunctions.ts
*/
${ code }`
    }
}
