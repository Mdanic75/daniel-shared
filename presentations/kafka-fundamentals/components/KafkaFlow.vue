<script setup lang="ts">
// stage 840 x 200
import { reactive, ref } from 'vue'

const P = { x: 20, y: 65, w: 140, h: 70 } // producer
const T = { x: 290, y: 50, w: 270, h: 100 } // topic
const A = { x: 680, y: 15, w: 140, h: 70 } // consumer A
const B = { x: 680, y: 115, w: 140, h: 70 } // consumer B

const DOT = 16
const TRAVEL = 600
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const mid = (b: { x: number, y: number, w: number, h: number }) => ({ x: b.x + b.w / 2 - DOT / 2, y: b.y + b.h / 2 - DOT / 2 })
const box = (b: { x: number, y: number, w: number, h: number }) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` })
const dots = reactive<{ id: number, x: number, y: number, color: string }[]>([])
let dotId = 0
async function fly(from: { x: number, y: number }, to: { x: number, y: number }, color: string) {
  const dot = reactive({ id: dotId++, ...from, color })
  dots.push(dot)
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  dot.x = to.x
  dot.y = to.y
  await wait(TRAVEL)
  dots.splice(dots.indexOf(dot), 1)
}

const PALETTE = ['#e4572e', '#29335c', '#f3a712', '#2a9d8f', '#8e44ad', '#0077b6']
const MAX_LOG = 7
const log = ref<{ offset: number, color: string }[]>([])
const nextOffset = ref(0)
const readA = ref<number | null>(null)
const readB = ref<number | null>(null)
const flash = reactive({ P: false, T: false, A: false, B: false })
const busy = ref(false)

async function blink(k: keyof typeof flash) {
  flash[k] = true
  await wait(400)
  flash[k] = false
}

async function send() {
  if (busy.value) return
  busy.value = true
  const offset = nextOffset.value++
  const color = PALETTE[offset % PALETTE.length]
  blink('P')
  await fly(mid(P), mid(T), color)
  log.value.push({ offset, color })
  if (log.value.length > MAX_LOG) log.value.shift()
  blink('T')
  await Promise.all([
    (async () => {
      await fly(mid(T), mid(A), color)
      readA.value = offset
      blink('A')
    })(),
    (async () => {
      await wait(250)
      await fly(mid(T), mid(B), color)
      readB.value = offset
      blink('B')
    })(),
  ])
  busy.value = false
}

function reset() {
  if (busy.value) return
  log.value = []
  nextOffset.value = 0
  readA.value = null
  readB.value = null
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 200px">
      <svg class="absolute inset-0 pointer-events-none" width="840" height="200">
        <defs>
          <marker id="kflow-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" fill-opacity="0.35" />
          </marker>
        </defs>
        <g stroke="currentColor" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#kflow-arrow)">
          <line :x1="P.x + P.w" :y1="P.y + P.h / 2" :x2="T.x - 4" :y2="T.y + T.h / 2" />
          <line :x1="T.x + T.w" :y1="T.y + T.h / 2" :x2="A.x - 4" :y2="A.y + A.h / 2" />
          <line :x1="T.x + T.w" :y1="T.y + T.h / 2" :x2="B.x - 4" :y2="B.y + B.h / 2" />
        </g>
      </svg>

      <button
        class="absolute bg-white border-2 rounded-lg cursor-pointer transition-transform hover:scale-105 active:scale-95 flex flex-col items-center justify-center"
        :class="{ 'scale-110': flash.P }"
        :style="box(P)"
        @click="send"
      >
        <span class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-upload />Producer</span>
        <span class="text-xs opacity-60">click to send</span>
      </button>

      <div class="absolute bg-white border-2 rounded-lg transition-transform px-2 py-1" :class="{ 'scale-110': flash.T }" :style="box(T)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-list-boxes />topic <code>orders</code></div>
        <TransitionGroup name="kf-log" tag="div" class="relative flex gap-1 mt-2 h-8">
          <div
            v-for="c in log" :key="c.offset"
            class="kf-log-cell w-7 h-8 rounded text-xs text-white font-mono flex items-center justify-center shrink-0"
            :style="{ background: c.color }"
          >
            {{ c.offset }}
          </div>
        </TransitionGroup>
        <div class="text-xs opacity-60 mt-1">append-only, next offset {{ nextOffset }}</div>
      </div>

      <div v-for="(c, key) in { A, B }" :key="key" class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-2" :class="{ 'scale-110': flash[key] }" :style="box(c)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-download />Consumer {{ key }}</div>
        <div class="text-xs opacity-70" :style="{ color: (key === 'A' ? readA : readB) !== null ? '#2a9d8f' : undefined }">
          {{ (key === 'A' ? readA : readB) === null ? 'nothing read yet' : `read offset ${key === 'A' ? readA : readB}` }}
        </div>
      </div>

      <div
        v-for="d in dots" :key="d.id" class="absolute rounded-full shadow"
        :style="{ left: `${d.x}px`, top: `${d.y}px`, width: `${DOT}px`, height: `${DOT}px`, background: d.color, transition: `left ${TRAVEL}ms ease-in-out, top ${TRAVEL}ms ease-in-out` }"
      />
    </div>
    <div class="text-center mt-1">
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="reset">reset</button>
    </div>
  </div>
</template>

<style scoped>
.kf-log-enter-active, .kf-log-leave-active, .kf-log-move { transition: all 0.3s ease; }
.kf-log-enter-from { opacity: 0; transform: scale(0.3); }
.kf-log-leave-to { opacity: 0; transform: translateX(-20px); }
.kf-log-leave-active { position: absolute; }
</style>
