<script setup lang="ts">
// stage 840 x 210
import { computed, onBeforeUnmount, reactive, ref } from 'vue'

const N = 6
const POISON = 3
const CELL = (i: number) => ({ x: 20 + i * 56, y: 40, w: 50, h: 50 }) // log cells
const C = { x: 380, y: 20, w: 170, h: 90 } // consumer
const OK = { x: 650, y: 10, w: 170, h: 60 } // ok sink
const DLT = { x: 650, y: 120, w: 170, h: 70 } // dead letter topic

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

const BLUE = '#0077b6'
const RED = '#d62828'
const GREEN = '#2a9d8f'
const next = ref(0)
const state = ref<('pending' | 'ok' | 'dlt')[]>(Array(N).fill('pending'))
const useDlt = ref(true)
const dltCount = ref(0)
const blocked = ref(false)
const extra = ref(0)
const status = ref('waiting for the next event')
const statusColor = ref('')
const flashC = ref(false)
const busy = ref(false)
const lag = computed(() => N - next.value + extra.value)
let ticker: ReturnType<typeof setInterval> | null = null

function startTicker() {
  if (!ticker) ticker = setInterval(() => { if (extra.value < 99) extra.value++ }, 900)
}
function stopTicker() {
  if (ticker) clearInterval(ticker)
  ticker = null
}
onBeforeUnmount(stopTicker)

function say(text: string, color = '') {
  status.value = text
  statusColor.value = color
}

async function blink() {
  flashC.value = true
  await wait(400)
  flashC.value = false
}

async function consume() {
  if (busy.value || next.value >= N) return
  busy.value = true
  const i = next.value
  await fly(mid(CELL(i)), mid(C), i === POISON ? RED : BLUE)
  if (i !== POISON) {
    say(`offset ${i} ok`, GREEN)
    await blink()
    await fly(mid(C), mid(OK), GREEN)
    state.value[i] = 'ok'
    next.value++
    say(`committed offset ${next.value}`, GREEN)
  }
  else {
    for (let a = 1; a <= 3; a++) {
      say(`offset ${i} failed, retry ${a}/3`, RED)
      await blink()
      await wait(500)
    }
    if (useDlt.value) {
      say('retries used up, sent to dead letter topic', '#e07a00')
      await fly(mid(C), mid(DLT), RED)
      dltCount.value++
      state.value[i] = 'dlt'
      next.value++
      blocked.value = false
      extra.value = 0
      stopTicker()
      say(`committed offset ${next.value}, moving on`, GREEN)
    }
    else {
      blocked.value = true
      say('no ack, no commit: partition blocked', RED)
      startTicker()
    }
  }
  busy.value = false
}

function reset() {
  if (busy.value) return
  stopTicker()
  next.value = 0
  state.value = Array(N).fill('pending')
  dltCount.value = 0
  blocked.value = false
  extra.value = 0
  say('waiting for the next event')
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 210px">
      <svg class="absolute inset-0 pointer-events-none" width="840" height="210">
        <defs>
          <marker id="kerr-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" fill-opacity="0.35" />
          </marker>
        </defs>
        <g stroke="currentColor" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#kerr-arrow)">
          <line :x1="20 + N * 56 - 6" y1="65" :x2="C.x - 4" :y2="C.y + C.h / 2" />
          <line :x1="C.x + C.w" :y1="C.y + C.h / 2" :x2="OK.x - 4" :y2="OK.y + OK.h / 2" />
          <line :x1="C.x + C.w" :y1="C.y + C.h / 2" :x2="DLT.x - 4" :y2="DLT.y + DLT.h / 2" />
        </g>
      </svg>

      <div class="absolute text-xs opacity-60" style="left: 20px; top: 16px">partition 0 of <code>orders</code></div>
      <div
        v-for="i in N" :key="i" class="absolute rounded text-white font-mono flex items-center justify-center text-sm transition-all"
        :style="{ ...box(CELL(i - 1)), background: i - 1 === POISON ? RED : BLUE, opacity: state[i - 1] === 'pending' ? 1 : 0.35, outline: next === i - 1 ? '3px solid #f3a712' : 'none', outlineOffset: '2px' }"
      >
        {{ state[i - 1] === 'ok' ? '✓' : i - 1 }}
      </div>
      <div class="absolute text-xs" style="left: 20px; top: 104px; width: 330px">
        <div class="opacity-70">offset 3 is a poison message (fails every time)</div>
        <div class="font-mono mt-2" :style="{ color: blocked ? RED : undefined }">lag: {{ lag }} events behind</div>
        <div v-if="blocked" class="font-bold mt-1" :style="{ color: RED }">partition BLOCKED</div>
      </div>

      <div class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-2" :class="{ 'scale-110': flashC }" :style="box(C)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-download />Consumer</div>
        <div class="text-xs mt-1" :style="{ color: statusColor || undefined }">{{ status }}</div>
      </div>
      <div class="absolute bg-white border-2 rounded-lg px-3 py-2" :style="box(OK)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-checkmark />OK sink</div>
        <div class="text-xs opacity-60">{{ state.filter(s => s === 'ok').length }} processed</div>
      </div>
      <div class="absolute bg-white border-2 rounded-lg px-3 py-2" :style="{ ...box(DLT), opacity: useDlt ? 1 : 0.4 }">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-warning-alt />dead letter topic</div>
        <div class="text-xs opacity-60">{{ useDlt ? `${dltCount} parked` : 'off' }}</div>
      </div>

      <div
        v-for="d in dots" :key="d.id" class="absolute rounded-full shadow"
        :style="{ left: `${d.x}px`, top: `${d.y}px`, width: `${DOT}px`, height: `${DOT}px`, background: d.color, transition: `left ${TRAVEL}ms ease-in-out, top ${TRAVEL}ms ease-in-out` }"
      />
    </div>
    <div class="text-center mt-1 flex gap-3 justify-center items-center">
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy || next >= N" @click="consume">consume next</button>
      <label class="text-xs flex items-center gap-1"><input v-model="useDlt" type="checkbox">use dead letter topic</label>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="reset">reset</button>
    </div>
  </div>
</template>
