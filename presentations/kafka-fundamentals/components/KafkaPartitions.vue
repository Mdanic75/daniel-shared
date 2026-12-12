<script setup lang="ts">
// stage 840 x 210
import { reactive, ref } from 'vue'

const P = { x: 15, y: 75, w: 115, h: 60 } // producer
const PT = { x: 170, y: 70, w: 135, h: 70 } // partitioner
const T = { x: 345, y: 10, w: 250, h: 190 } // topic
const A = { x: 695, y: 25, w: 130, h: 70 } // consumer A
const B = { x: 695, y: 115, w: 130, h: 70 } // consumer B
const row = (i: number) => ({ x: T.x + 8, y: T.y + 32 + i * 50, w: T.w - 16, h: 42 }) // partition rows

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
const KEYS = ['user-1', 'user-2', 'user-3', 'user-4']
const HASH = [7341, 5122, 9038, 2604] // illustrative
const MAX_LOG = 7
type Cell = { offset: number, color: string, key: string }
const logs = reactive<Cell[][]>([[], [], []])
const counters = reactive([0, 0, 0])
const n = ref(0)
const calc = ref('')
const read = reactive({ A: 'nothing read yet', B: 'nothing read yet' })
const flash = reactive({ P: false, PT: false, A: false, B: false })
const busy = ref(false)
const consumers = [
  { k: 'A' as const, b: A, owns: [0, 1] },
  { k: 'B' as const, b: B, owns: [1, 2] },
]

async function blink(k: keyof typeof flash) {
  flash[k] = true
  await wait(400)
  flash[k] = false
}

async function send() {
  if (busy.value) return
  busy.value = true
  const k = n.value++ % KEYS.length
  const hash = HASH[k]
  const p = hash % 3
  const color = PALETTE[k]
  blink('P')
  await fly(mid(P), mid(PT), color)
  calc.value = `${KEYS[k]}: ${hash} % 3 = ${p}`
  blink('PT')
  await wait(1100)
  await fly(mid(PT), mid(row(p)), color)
  const offset = counters[p]++
  logs[p].push({ offset, color, key: KEYS[k] })
  if (logs[p].length > MAX_LOG) logs[p].shift()
  await Promise.all(consumers.filter(c => c.owns.includes(p)).map(async (c, i) => {
    await wait(i * 250)
    await fly(mid(row(p)), mid(c.b), color)
    read[c.k] = `p${p} offset ${offset}`
    blink(c.k)
  }))
  busy.value = false
}

function reset() {
  if (busy.value) return
  logs.forEach(l => l.splice(0))
  counters.fill(0)
  n.value = 0
  calc.value = ''
  read.A = read.B = 'nothing read yet'
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 210px">
      <svg class="absolute inset-0 pointer-events-none" width="840" height="210">
        <defs>
          <marker id="kpart-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" fill-opacity="0.35" />
          </marker>
        </defs>
        <g stroke="currentColor" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#kpart-arrow)">
          <line :x1="P.x + P.w" :y1="P.y + P.h / 2" :x2="PT.x - 4" :y2="PT.y + PT.h / 2" />
          <line :x1="PT.x + PT.w" :y1="PT.y + PT.h / 2" :x2="T.x - 4" :y2="PT.y + PT.h / 2" />
          <template v-for="c in consumers" :key="c.k">
            <line v-for="p in c.owns" :key="p" :x1="T.x + T.w" :y1="row(p).y + row(p).h / 2" :x2="c.b.x - 4" :y2="c.b.y + c.b.h / 2" />
          </template>
        </g>
      </svg>

      <button
        class="absolute bg-white border-2 rounded-lg cursor-pointer transition-transform hover:scale-105 active:scale-95 flex flex-col items-center justify-center"
        :class="{ 'scale-110': flash.P }" :style="box(P)" @click="send"
      >
        <span class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-upload />Producer</span>
        <span class="text-xs opacity-60">click to send</span>
      </button>

      <div class="absolute bg-white border-2 rounded-lg transition-transform px-2 py-1 flex flex-col items-center justify-center text-center" :class="{ 'scale-110': flash.PT }" :style="box(PT)">
        <span class="font-bold text-sm whitespace-nowrap">partitioner</span>
        <span class="text-xs opacity-70 font-mono">{{ calc || 'hash(key) % 3' }}</span>
      </div>

      <div class="absolute bg-white border-2 rounded-lg" :style="box(T)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1 px-2 pt-1"><carbon-list-boxes />topic <code>orders</code></div>
      </div>
      <div v-for="p in 3" :key="p" class="absolute border rounded px-1 flex items-center gap-1" :style="box(row(p - 1))">
        <span class="text-xs font-mono opacity-60 w-5">p{{ p - 1 }}</span>
        <TransitionGroup name="kf-log" tag="div" class="relative flex gap-1">
          <div
            v-for="c in logs[p - 1]" :key="c.offset" :title="c.key"
            class="w-7 h-8 rounded text-xs text-white font-mono flex items-center justify-center shrink-0" :style="{ background: c.color }"
          >
            {{ c.offset }}
          </div>
        </TransitionGroup>
      </div>

      <div v-for="c in consumers" :key="c.k" class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-2" :class="{ 'scale-110': flash[c.k] }" :style="box(c.b)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-download />Consumer {{ c.k }}</div>
        <div class="text-xs opacity-70">owns {{ c.owns.map(p => `p${p}`).join(', ') }}</div>
        <div class="text-xs" style="color: #2a9d8f">{{ read[c.k] }}</div>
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
