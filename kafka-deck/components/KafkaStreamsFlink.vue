<script setup lang="ts">
// stage 840 x 180
import { reactive, ref } from 'vue'

const IN_O = { x: 15, y: 15, w: 140, h: 60 } // input topic orders
const IN_C = { x: 15, y: 105, w: 140, h: 60 } // input topic customers
const PR = { x: 250, y: 8, w: 320, h: 164 } // processing box
const S = { x: 270, y: 62, w: 280, h: 52 } // state store inside processing box
const OUT = { x: 670, y: 10, w: 150, h: 86 } // output topic
const BK = { x: 670, y: 108, w: 150, h: 62 } // changelog topic / checkpoint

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
const PURPLE = '#8e44ad'
const GREEN = '#2a9d8f'
const RED = '#d62828'
type Op = 'filter' | 'map' | 'join' | 'count' | 'window'
type Mode = 'streams' | 'flink'
const OPS: Op[] = ['filter', 'map', 'join', 'count', 'window']
const STATEFUL: Op[] = ['join', 'count', 'window']
const op = ref<Op | null>(null)
const mode = ref<Mode>('streams')
const store = ref('empty')
const outs = ref<string[]>([])
const backupN = ref(0)
const status = ref('pick an operation')
const busy = ref(false)
const flash = reactive({ PR: false, S: false, BK: false })

async function blink(k: keyof typeof flash) {
  flash[k] = true
  await wait(400)
  flash[k] = false
}

const input = (b: typeof IN_O, color: string) => fly(mid(b), mid(PR), color)

async function emit(text: string) {
  await fly(mid(PR), mid(OUT), GREEN)
  outs.value = [...outs.value, text].slice(-3)
}

function setStore(text: string) {
  store.value = text
  blink('S')
  if (mode.value === 'streams') {
    void (async () => {
      await fly(mid(S), mid(BK), '#888')
      backupN.value++
      blink('BK')
    })()
  }
}

async function run(o: Op) {
  if (busy.value) return
  busy.value = true
  op.value = o
  status.value = o
  if (o === 'filter') {
    await input(IN_O, BLUE)
    status.value = 'order-1 €50: amount ≥ 10, keep'
    await emit('order-1 €50')
    await input(IN_O, BLUE)
    status.value = 'order-2 €5: amount < 10, dropped'
    blink('PR')
    await fly(mid(PR), { x: PR.x + PR.w / 2, y: PR.y + PR.h + 20 }, RED)
  }
  else if (o === 'map') {
    await input(IN_O, BLUE)
    status.value = 'map: €50 → 5000 cents'
    await emit('order-1 5000¢')
  }
  else if (o === 'join') {
    await input(IN_C, PURPLE)
    status.value = 'customer record stored'
    setStore('cust-7 = Ana')
    await wait(500)
    await input(IN_O, BLUE)
    status.value = 'order-1 looks up cust-7 in the store'
    await emit('order-1 + Ana')
  }
  else if (o === 'count') {
    for (let n = 1; n <= 3; n++) {
      await input(IN_O, BLUE)
      status.value = `event ${n} for key store-1`
      setStore(`store-1 = ${n}`)
      await emit(`store-1: ${n}`)
    }
  }
  else {
    await input(IN_O, BLUE)
    status.value = 'event at 10:01 → window 10:00'
    setStore('10:00 → 1')
    await wait(400)
    await input(IN_O, BLUE)
    status.value = 'event at 10:03 → window 10:00'
    setStore('10:00 → 2')
    await wait(400)
    await input(IN_O, BLUE)
    status.value = 'event at 10:06 closes window 10:00'
    await emit('10:00 → 2')
    setStore('10:05 → 1')
  }
  if (mode.value === 'flink' && STATEFUL.includes(o)) {
    status.value = 'checkpoint: state snapshot written'
    await fly(mid(S), mid(BK), '#888')
    backupN.value++
    blink('BK')
  }
  await wait(300)
  busy.value = false
}

function setMode(m: Mode) {
  if (busy.value || mode.value === m) return
  mode.value = m
  clear()
}

function clear() {
  if (busy.value) return
  store.value = 'empty'
  outs.value = []
  backupN.value = 0
  op.value = null
  status.value = 'pick an operation'
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 180px">
      <svg class="absolute inset-0 pointer-events-none" width="840" height="180">
        <defs>
          <marker id="ksf-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" fill-opacity="0.35" />
          </marker>
        </defs>
        <g stroke="currentColor" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#ksf-arrow)">
          <line :x1="IN_O.x + IN_O.w" :y1="IN_O.y + IN_O.h / 2" :x2="PR.x - 4" :y2="PR.y + 40" />
          <line :x1="IN_C.x + IN_C.w" :y1="IN_C.y + IN_C.h / 2" :x2="PR.x - 4" :y2="PR.y + PR.h - 40" />
          <line :x1="PR.x + PR.w" :y1="PR.y + 40" :x2="OUT.x - 4" :y2="OUT.y + OUT.h / 2" />
          <line :x1="PR.x + PR.w" :y1="PR.y + PR.h - 40" :x2="BK.x - 4" :y2="BK.y + BK.h / 2" />
        </g>
      </svg>

      <div class="absolute bg-white border-2 rounded-lg px-3 py-2 flex flex-col justify-center" :style="box(IN_O)">
        <span class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-list-boxes />orders</span>
        <span class="text-xs opacity-60">input topic</span>
      </div>
      <div class="absolute bg-white border-2 rounded-lg px-3 py-2 flex flex-col justify-center" :style="box(IN_C)">
        <span class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-list-boxes />customers</span>
        <span class="text-xs opacity-60">input topic</span>
      </div>

      <div class="absolute bg-white border-2 rounded-lg transition-transform" :class="{ 'scale-105': flash.PR }" :style="box(PR)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1 px-3 pt-1"><carbon-flow />{{ mode === 'streams' ? 'your service + Kafka Streams lib' : 'Flink cluster' }}</div>
      </div>
      <div class="absolute border-2 border-dashed rounded px-2 py-1 transition-transform" :class="{ 'scale-105': flash.S }" :style="box(S)">
        <div class="text-xs opacity-60">state store</div>
        <div class="text-xs font-mono font-bold">{{ store }}</div>
      </div>
      <div class="absolute text-xs text-center" :style="{ left: `${PR.x}px`, top: `${PR.y + 126}px`, width: `${PR.w}px` }">{{ status }}</div>

      <div class="absolute bg-white border-2 rounded-lg px-3 py-1" :style="box(OUT)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-list-boxes />output topic</div>
        <div v-for="(o, i) in outs" :key="`${i}-${o}`" class="text-xs font-mono whitespace-nowrap" style="color: #2a9d8f">{{ o }}</div>
      </div>
      <div class="absolute bg-white border-2 rounded-lg transition-transform px-3 py-1" :class="{ 'scale-105': flash.BK }" :style="box(BK)">
        <div class="font-bold text-sm whitespace-nowrap">{{ mode === 'streams' ? 'changelog topic' : 'checkpoint' }}</div>
        <div class="text-xs opacity-70">{{ mode === 'streams' ? `${backupN} records` : `${backupN} taken` }}</div>
      </div>

      <div
        v-for="d in dots" :key="d.id" class="absolute rounded-full shadow"
        :style="{ left: `${d.x}px`, top: `${d.y}px`, width: `${DOT}px`, height: `${DOT}px`, background: d.color, transition: `left ${TRAVEL}ms ease-in-out, top ${TRAVEL}ms ease-in-out` }"
      />
    </div>

    <div class="text-center mt-1 flex gap-2 justify-center items-center">
      <button
        v-for="o in OPS" :key="o" class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95"
        :style="{ background: op === o ? '#29335c' : undefined, color: op === o ? 'white' : undefined }" :disabled="busy" @click="run(o)"
      >
        {{ o }}
      </button>
      <span class="opacity-30">|</span>
      <button
        v-for="m in (['streams', 'flink'] as Mode[])" :key="m" class="text-xs border rounded-full px-2 py-0.5 hover:scale-105 active:scale-95"
        :style="{ background: mode === m ? '#e4572e' : undefined, color: mode === m ? 'white' : undefined }" :disabled="busy" @click="setMode(m)"
      >
        {{ m === 'streams' ? 'Streams' : 'Flink' }}
      </button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy" @click="clear">clear</button>
    </div>

    <div class="grid grid-cols-2 gap-3 mt-2 text-xs relative z-10">
      <div class="bg-white border rounded px-3 py-1">
        <b>Kafka Streams</b>
        <ul class="list-disc pl-4 my-0">
          <li>Java <b>library</b>, Kafka in and out</li>
          <li>State in a <b>changelog topic</b></li>
          <li>Punctuator, no per-key timers</li>
        </ul>
      </div>
      <div class="bg-white border rounded px-3 py-1">
        <b>Flink</b>
        <ul class="list-disc pl-4 my-0">
          <li>Separate <b>cluster</b>, many sources and sinks</li>
          <li>State in <b>checkpoints</b></li>
          <li>Per-key timers</li>
        </ul>
      </div>
    </div>
  </div>
</template>
