<script setup lang="ts">
// stage 840 x 210
import { reactive, ref } from 'vue'

const N = 8
const CELL = (i: number) => ({ x: 25 + i * 56, y: 55, w: 50, h: 56 }) // partition cells
const C = { x: 560, y: 30, w: 260, h: 110 } // consumer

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
const TONE = { ok: '#2a9d8f', warn: '#e07a00', bad: '#d62828', idle: '' }
const position = ref(0)
const committed = ref(0)
const times = ref<number[]>(Array(N).fill(0))
const status = ref('idle, nothing read yet')
const tone = ref<keyof typeof TONE>('idle')
const flashC = ref(false)
const busy = ref(false)
const cx = (i: number) => CELL(i).x + CELL(i).w / 2

function say(text: string, t: keyof typeof TONE) {
  status.value = text
  tone.value = t
}

async function blink() {
  flashC.value = true
  await wait(400)
  flashC.value = false
}

async function poll() {
  if (busy.value || position.value >= N) return
  busy.value = true
  const i = position.value
  await fly(mid(CELL(i)), mid(C), PALETTE[i % PALETTE.length])
  const dup = times.value[i] > 0
  times.value[i]++
  position.value = i + 1
  say(dup ? `re-processed offset ${i} (duplicate)` : `processed offset ${i}`, dup ? 'bad' : 'ok')
  await blink()
  busy.value = false
}

function commit() {
  if (busy.value) return
  committed.value = position.value
  say(`committed offset ${committed.value}`, 'ok')
}

async function crash() {
  if (busy.value) return
  busy.value = true
  say('pod crashed!', 'bad')
  await blink()
  await wait(700)
  position.value = committed.value
  say(`restarted, resumes from committed ${committed.value}`, 'warn')
  busy.value = false
}

function reset() {
  if (busy.value) return
  position.value = 0
  committed.value = 0
  times.value = Array(N).fill(0)
  say('idle, nothing read yet', 'idle')
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 210px">
      <svg class="absolute inset-0 pointer-events-none" width="840" height="210">
        <defs>
          <marker id="koff-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" fill-opacity="0.35" />
          </marker>
        </defs>
        <line
          :x1="25 + N * 56 - 6" :y1="83" :x2="C.x - 4" :y2="C.y + C.h / 2" stroke="currentColor" stroke-opacity="0.35"
          stroke-width="2" stroke-dasharray="6 4" marker-end="url(#koff-arrow)"
        />
      </svg>

      <div class="absolute text-xs opacity-60" style="left: 25px; top: 18px">partition 0 of <code>orders</code></div>
      <template v-for="i in N" :key="i">
        <div
          class="absolute rounded text-white font-mono flex items-center justify-center text-sm transition-opacity"
          :style="{ ...box(CELL(i - 1)), background: PALETTE[(i - 1) % PALETTE.length], opacity: times[i - 1] ? 1 : 0.35 }"
        >
          {{ i - 1 }}
        </div>
        <div
          v-if="times[i - 1] > 1" class="absolute rounded text-white font-bold text-center"
          :style="{ left: `${CELL(i - 1).x - 2}px`, top: '38px', width: '54px', fontSize: '9px', lineHeight: '14px', background: '#d62828' }"
        >
          duplicate!
        </div>
      </template>

      <div class="absolute text-xs font-bold text-center whitespace-nowrap transition-all duration-300" :style="{ left: `${cx(position) - 40}px`, top: '116px', width: '80px', color: '#0077b6' }">
        ▲ position
      </div>
      <div class="absolute text-xs font-bold text-center whitespace-nowrap transition-all duration-300" :style="{ left: `${cx(committed) - 40}px`, top: '138px', width: '80px', color: '#2a9d8f' }">
        ▲ committed
      </div>
      <div class="absolute text-xs opacity-60" style="left: 25px; top: 170px">position = next offset to read · committed = where the group resumes</div>

      <div class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-2" :class="{ 'scale-110': flashC }" :style="box(C)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-download />Consumer pod</div>
        <div class="text-xs mt-1" :style="{ color: TONE[tone] }">{{ status }}</div>
        <div class="text-xs opacity-60 mt-1">position {{ position }} · committed {{ committed }}</div>
      </div>

      <div
        v-for="d in dots" :key="d.id" class="absolute rounded-full shadow"
        :style="{ left: `${d.x}px`, top: `${d.y}px`, width: `${DOT}px`, height: `${DOT}px`, background: d.color, transition: `left ${TRAVEL}ms ease-in-out, top ${TRAVEL}ms ease-in-out` }"
      />
    </div>
    <div class="text-center mt-1 flex gap-2 justify-center">
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy || position >= N" @click="poll">poll + process</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="commit">commit</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="crash">crash pod</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="reset">reset</button>
    </div>
  </div>
</template>
