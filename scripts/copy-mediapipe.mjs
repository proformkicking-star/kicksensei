// Copies MediaPipe's WebAssembly runtime from node_modules into public/ so the app serves
// it itself (no third-party CDN in the kicker's browser). The copy is committed, and this
// also runs before every build (npm "prebuild"), so it stays in step with the installed
// package. The folder is versioned so browsers can cache it forever (next.config.js);
// lib/poseClient.ts must name the same version. The pose model is committed in public/models/.
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('node_modules/@mediapipe/tasks-vision/package.json', 'utf8'))
const client = readFileSync('lib/poseClient.ts', 'utf8')
if (!client.includes(`MEDIAPIPE_VERSION = '${version}'`)) {
  console.error(`lib/poseClient.ts MEDIAPIPE_VERSION must be '${version}' (the installed @mediapipe/tasks-vision)`)
  process.exit(1)
}
const SRC = 'node_modules/@mediapipe/tasks-vision/wasm'
const OUT = `public/mediapipe/${version}/wasm`
rmSync('public/mediapipe', { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) copyFileSync(`${SRC}/${f}`, `${OUT}/${f}`)
console.log(`copied MediaPipe ${version} wasm -> ${OUT}`)
