<script setup lang="ts">
// stage 840 x 210
import { reactive, ref } from 'vue'

const P = { x: 15, y: 70, w: 130, h: 70 } // producer
const L = { x: 290, y: 65, w: 170, h: 80 } // leader broker
const R1 = { x: 620, y: 10, w: 195, h: 70 } // replica 1
const R2 = { x: 620, y: 130, w: 195, h: 70 } // replica 2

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
const GREEN = '#2a9d8f'
const TONE = { ok: '#2a9d8f', warn: '#e07a00', bad: '#d62828' }
type Mode = '0' | '1' | 'all'
const MODES: { v: Mode, label: string }[] = [{ v: '0', label: 'acks=0' }, { v: '1', label: 'acks=1' }, { v: 'all', label: 'acks=all' }]
const mode = ref<Mode>('all')
const crashLeader = ref(false)
const stored = reactive({ L: 0, R1: 0, R2: 0 })
const leaderDown = ref(false)
const result = ref<{ text: string, tone: keyof typeof TONE } | null>(null)
const flash = reactive({ P: false, L: false, R1: false, R2: false })
const busy = ref(false)
const replicas = [{ k: 'R1' as const, b: R1, name: 'replica 1' }, { k: 'R2' as const, b: R2, name: 'replica 2' }]

async function blink(k: keyof typeof flash) {
  flash[k] = true
  await wait(400)
  flash[k] = false
}

async function replicate() {
  await Promise.all(replicas.map(async (r, i) => {
    await wait(i * 150)
    await fly(mid(L), mid(r.b), BLUE)
    stored[r.k]++
    blink(r.k)
  }))
}

async function ack() {
  await fly(mid(L), mid(P), GREEN)
  blink('P')
}

async function send() {
  if (busy.value || leaderDown.value) return
  busy.value = true
  result.value = null
  const crash = crashLeader.value
  blink('P')
  await fly(mid(P), mid(L), BLUE)
  if (mode.value === '0') {
    if (crash) {
      leaderDown.value = true
      result.value = { text: 'lost, and you never know', tone: 'bad' }
    }
    else {
      stored.L++
      blink('L')
      result.value = { text: 'sent, no answer awaited', tone: 'warn' }
      await replicate()
    }
  }
  else if (mode.value === '1') {
    stored.L++
    blink('L')
    await ack()
    result.value = { text: 'ack after leader write', tone: 'ok' }
    if (crash) {
      await wait(500)
      leaderDown.value = true
      result.value = { text: 'acked, but lost: leader crashed before replication', tone: 'bad' }
    }
    else {
      await replicate()
    }
  }
  else {
    stored.L++
    blink('L')
    await replicate()
    await ack()
    if (crash) {
      leaderDown.value = true
      result.value = { text: 'acked after replicas: survives the crash, replica 1 takes over', tone: 'ok' }
    }
    else {
      result.value = { text: 'ack after all replicas wrote', tone: 'ok' }
    }
  }
  busy.value = false
}

function reset() {
  if (busy.value) return
  stored.L = stored.R1 = stored.R2 = 0
  leaderDown.value = false
  result.value = null
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 210px">
      <svg class="absolute inset-0 pointer-events-none" width="840" height="210">
        <defs>
          <marker id="kack-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" fill-opacity="0.35" />
          </marker>
        </defs>
        <g stroke="currentColor" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#kack-arrow)">
          <line :x1="P.x + P.w" :y1="P.y + P.h / 2" :x2="L.x - 4" :y2="L.y + L.h / 2" />
          <line :x1="L.x + L.w" :y1="L.y + L.h / 2" :x2="R1.x - 4" :y2="R1.y + R1.h / 2" />
          <line :x1="L.x + L.w" :y1="L.y + L.h / 2" :x2="R2.x - 4" :y2="R2.y + R2.h / 2" />
        </g>
      </svg>

      <div class="absolute bg-white border-2 rounded-lg transition-transform flex flex-col items-center justify-center" :class="{ 'scale-110': flash.P }" :style="box(P)">
        <span class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-upload />Producer</span>
        <span class="text-xs opacity-60">acks={{ mode }}</span>
      </div>

      <div
        class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-2" :class="{ 'scale-110': flash.L }"
        :style="{ ...box(L), borderColor: leaderDown ? '#d62828' : undefined, opacity: leaderDown ? 0.6 : 1 }"
      >
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-server-dns />leader broker</div>
        <div class="text-xs opacity-70">stored: {{ stored.L }}</div>
        <div v-if="leaderDown" class="text-xs font-bold" style="color: #d62828">crashed ✕</div>
      </div>

      <div v-for="r in replicas" :key="r.k" class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-2" :class="{ 'scale-110': flash[r.k] }" :style="box(r.b)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-server-dns />{{ r.name }}</div>
        <div class="text-xs opacity-70">stored: {{ stored[r.k] }}</div>
        <div v-if="leaderDown && r.k === 'R1' && stored.R1 > 0" class="text-xs font-bold" style="color: #2a9d8f">new leader</div>
      </div>

      <div class="absolute text-xs text-center font-bold" :style="{ left: '150px', top: '168px', width: '460px', color: result ? TONE[result.tone] : undefined }">
        {{ result ? result.text : leaderDown ? 'leader is down, reset to continue' : 'click send' }}
      </div>

      <div
        v-for="d in dots" :key="d.id" class="absolute rounded-full shadow"
        :style="{ left: `${d.x}px`, top: `${d.y}px`, width: `${DOT}px`, height: `${DOT}px`, background: d.color, transition: `left ${TRAVEL}ms ease-in-out, top ${TRAVEL}ms ease-in-out` }"
      />
    </div>
    <div class="text-center mt-1 flex gap-2 justify-center items-center">
      <button
        v-for="m in MODES" :key="m.v" class="text-xs border rounded-full px-2 py-0.5 hover:scale-105 active:scale-95"
        :style="{ background: mode === m.v ? '#29335c' : undefined, color: mode === m.v ? 'white' : undefined }" :disabled="busy" @click="mode = m.v"
      >
        {{ m.label }}
      </button>
      <label class="text-xs flex items-center gap-1"><input v-model="crashLeader" type="checkbox">leader crashes</label>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy || leaderDown" @click="send">send</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="reset">reset</button>
    </div>
  </div>
</template>
