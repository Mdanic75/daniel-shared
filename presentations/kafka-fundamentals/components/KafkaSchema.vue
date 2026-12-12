<script setup lang="ts">
// stage 840 x 210
import { reactive, ref } from 'vue'

const IAC = { x: 15, y: 8, w: 210, h: 80 } // schema change via IaC PR
const REG = { x: 330, y: 8, w: 200, h: 78 } // schema registry
const P = { x: 15, y: 130, w: 140, h: 68 } // producer
const T = { x: 330, y: 130, w: 180, h: 68 } // topic
const C = { x: 690, y: 130, w: 135, h: 68 } // consumer

const DOT = 16
const TRAVEL = 600
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const mid = (b: { x: number, y: number, w: number, h: number }) => ({ x: b.x + b.w / 2 - DOT / 2, y: b.y + b.h / 2 - DOT / 2 })
const box = (b: { x: number, y: number, w: number, h: number }) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` })
const dots = reactive<{ id: number, x: number, y: number, color: string, label?: string }[]>([])
let dotId = 0
async function fly(from: { x: number, y: number }, to: { x: number, y: number }, color: string, label?: string) {
  const dot = reactive({ id: dotId++, ...from, color, label })
  dots.push(dot)
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  dot.x = to.x
  dot.y = to.y
  await wait(TRAVEL)
  dots.splice(dots.indexOf(dot), 1)
}

const BLUE = '#0077b6'
const GREEN = '#2a9d8f'
const RED = '#d62828'
const PURPLE = '#8e44ad'
const V1 = { id: 1, fields: 'id, amount' }
const versions = ref([V1])
const prodCache = ref<number[]>([])
const consCache = ref<number[]>([])
const msg = ref<{ text: string, color: string }>({ text: 'click send to produce an event', color: '' })
const flash = reactive({ P: false, C: false, REG: false })
const rejected = ref(false)
const busy = ref(false)
const latest = () => versions.value[versions.value.length - 1]

function say(text: string, color = '') {
  msg.value = { text, color }
}

async function blink(k: keyof typeof flash) {
  flash[k] = true
  await wait(400)
  flash[k] = false
}

async function send() {
  if (busy.value) return
  busy.value = true
  const s = latest()
  const label = `0|${s.id}|bytes`
  if (!prodCache.value.includes(s.id)) {
    say(`producer asks the registry for the ID of schema v${s.id}`, PURPLE)
    await fly(mid(P), mid(REG), PURPLE)
    await fly(mid(REG), mid(P), PURPLE)
    prodCache.value.push(s.id)
    blink('P')
  }
  say(`message on the wire: ${label}`, BLUE)
  await fly(mid(P), mid(T), BLUE, label)
  await fly(mid(T), mid(C), BLUE, label)
  if (!consCache.value.includes(s.id)) {
    say(`consumer does not know ID ${s.id}: fetches the schema once`, PURPLE)
    await fly(mid(C), mid(REG), PURPLE)
    await fly(mid(REG), mid(C), PURPLE)
    consCache.value.push(s.id)
  }
  blink('C')
  say('decoded with the cached schema, no registry call', GREEN)
  busy.value = false
}

async function addOptional() {
  if (busy.value || versions.value.length > 1) return
  busy.value = true
  say('PR: add optional field "note" with a default', PURPLE)
  await fly(mid(IAC), mid(REG), PURPLE)
  versions.value.push({ id: 2, fields: 'id, amount, note = null' })
  blink('REG')
  say('accepted: v2 registered as ID 2 (BACKWARD compatible)', GREEN)
  busy.value = false
}

async function addRequired() {
  if (busy.value) return
  busy.value = true
  say('PR: add required field "currency" without a default', PURPLE)
  await fly(mid(IAC), mid(REG), RED)
  rejected.value = true
  say('rejected: BACKWARD check fails, new consumers could not read old events', RED)
  await wait(900)
  rejected.value = false
  busy.value = false
}

function reset() {
  if (busy.value) return
  versions.value = [V1]
  prodCache.value = []
  consCache.value = []
  say('click send to produce an event')
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 210px">
      <svg class="absolute inset-0 pointer-events-none" width="840" height="210">
        <defs>
          <marker id="ksch-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" fill-opacity="0.35" />
          </marker>
        </defs>
        <g stroke="currentColor" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#ksch-arrow)">
          <line :x1="IAC.x + IAC.w" :y1="IAC.y + IAC.h / 2" :x2="REG.x - 4" :y2="REG.y + REG.h / 2" />
          <line :x1="P.x + P.w" :y1="P.y + P.h / 2" :x2="T.x - 4" :y2="T.y + T.h / 2" />
          <line :x1="T.x + T.w" :y1="T.y + T.h / 2" :x2="C.x - 4" :y2="C.y + C.h / 2" />
        </g>
        <g stroke="currentColor" stroke-opacity="0.25" stroke-width="2" stroke-dasharray="2 4">
          <line :x1="P.x + P.w / 2" :y1="P.y" :x2="REG.x" :y2="REG.y + REG.h" />
          <line :x1="C.x + C.w / 2" :y1="C.y" :x2="REG.x + REG.w" :y2="REG.y + REG.h" />
        </g>
      </svg>

      <div class="absolute bg-white border-2 rounded-lg px-3 py-2" :style="box(IAC)">
        <div class="font-bold text-xs whitespace-nowrap flex items-center gap-1"><carbon-branch />schema change via IaC PR</div>
        <div class="text-xs font-mono mt-1">v{{ latest().id }}: {{ latest().fields }}</div>
      </div>

      <div
        class="absolute bg-white border-2 rounded-lg transition-all px-3 py-2" :class="{ 'scale-110': flash.REG }"
        :style="{ ...box(REG), borderColor: rejected ? RED : undefined, background: rejected ? '#fdecec' : undefined }"
      >
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-data-structured />Schema Registry</div>
        <div v-for="v in versions" :key="v.id" class="text-xs font-mono">ID {{ v.id }} = v{{ v.id }}</div>
        <div class="text-xs opacity-60">compat: BACKWARD</div>
      </div>

      <div class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-2" :class="{ 'scale-110': flash.P }" :style="box(P)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-upload />Producer</div>
        <div class="text-xs opacity-70">cache: {{ prodCache.length ? prodCache.map(i => `ID ${i}`).join(', ') : 'empty' }}</div>
      </div>
      <div class="absolute bg-white border-2 rounded-lg px-3 py-2" :style="box(T)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-list-boxes />topic <code>orders</code></div>
        <div class="text-xs opacity-70 font-mono">0 | id | bytes</div>
      </div>
      <div class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-2" :class="{ 'scale-110': flash.C }" :style="box(C)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-download />Consumer</div>
        <div class="text-xs opacity-70">cache: {{ consCache.length ? consCache.map(i => `ID ${i}`).join(', ') : 'empty' }}</div>
      </div>

      <div class="absolute text-xs text-center font-bold" :style="{ left: '160px', top: '98px', width: '520px', color: msg.color || undefined }">{{ msg.text }}</div>

      <div
        v-for="d in dots" :key="d.id" class="absolute shadow text-white font-mono whitespace-nowrap"
        :class="d.label ? 'rounded px-1' : 'rounded-full'"
        :style="{
          left: `${d.x + (d.label ? 0 : 0)}px`, top: `${d.y}px`, height: `${DOT}px`, lineHeight: `${DOT}px`, fontSize: '10px', background: d.color,
          width: d.label ? 'auto' : `${DOT}px`, transform: d.label ? 'translateX(-50%)' : 'none',
          transition: `left ${TRAVEL}ms ease-in-out, top ${TRAVEL}ms ease-in-out`,
        }"
      >
        {{ d.label }}
      </div>
    </div>
    <div class="text-center mt-1 flex gap-2 justify-center">
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="send">send</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy || versions.length > 1" @click="addOptional">add optional field</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="addRequired">add required field</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="reset">reset</button>
    </div>
  </div>
</template>
