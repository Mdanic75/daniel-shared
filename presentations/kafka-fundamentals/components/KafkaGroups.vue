<script setup lang="ts">
// stage 840 x 210
import { computed, reactive, ref } from 'vue'

const PR = { x: 15, y: 75, w: 115, h: 60 } // producer
const T = { x: 170, y: 8, w: 250, h: 150 } // topic
const row = (i: number) => ({ x: T.x + 8, y: T.y + 30 + i * 38, w: T.w - 16, h: 32 }) // partition rows
const GROUP = { x: 528, y: 2, w: 194, h: 206 } // consumer group frame
const slot = (i: number) => ({ x: 540, y: 28 + i * 45, w: 170, h: 40 }) // pod slots
const MAX_PODS = 4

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
const MAX_LOG = 5
type Cell = { offset: number, color: string }
const logs = reactive<Cell[][]>([[], [], []])
const counters = reactive([0, 0, 0]) // next offset to be written per partition
const committed = reactive([0, 0, 0]) // the group's committed offset per partition
const draining = [false, false, false]
const n = ref(0)
const pods = ref<{ id: number, count: number, dying?: boolean }[]>([{ id: 1, count: 0 }, { id: 2, count: 0 }])
let nextId = 3
const note = ref('')
const demo = ref(false)
const assign = ref<(number | null)[]>([])
const rebalancing = ref(false)
const flash = reactive<Record<string, boolean>>({})
const busy = ref(false) // a scale up/down is running
const sending = ref(false) // an event is on its way to the topic

const assignFor = (ps: { id: number }[]) => [0, 1, 2].map(p => ps[p % ps.length].id)
assign.value = assignFor(pods.value)

const podIndex = (id: number | null) => pods.value.findIndex(p => p.id === id)
const owned = (id: number) => assign.value.flatMap((o, p) => (o === id ? [p] : []))
const links = computed(() => assign.value.flatMap((o, p) => {
  const i = podIndex(o)
  return i < 0 ? [] : [{ p, x2: slot(i).x - 4, y2: slot(i).y + slot(i).h / 2 }]
}))

async function blink(k: string) {
  flash[k] = true
  await wait(400)
  flash[k] = false
}

// the owner of a partition reads from the group's committed offset and commits after each event;
// nothing is read while the group rebalances, so events pile up and are read afterwards
async function drain(p: number) {
  if (draining[p]) return
  draining[p] = true
  while (!rebalancing.value && assign.value[p] !== null && committed[p] < counters[p]) {
    const id = assign.value[p]
    const i = podIndex(id)
    if (i < 0 || pods.value[i].dying) break
    const off = committed[p]
    await fly(mid(row(p)), mid(slot(i)), PALETTE[p])
    if (rebalancing.value || assign.value[p] !== id) break // pod lost before the commit: read again later
    committed[p] = off + 1
    pods.value[podIndex(id)].count++
    blink(`pod${id}`)
  }
  draining[p] = false
}

async function rebalance() {
  rebalancing.value = true
  assign.value = [null, null, null]
  await wait(1300)
  assign.value = assignFor(pods.value)
  rebalancing.value = false
  ;[0, 1, 2].forEach(p => void drain(p))
  // show the new assignment: highlight each partition and its new owner (no event dots, nothing is re-sent)
  await Promise.all(assign.value.map(async (o, p) => {
    await wait(p * 250)
    flash[`row${p}`] = true
    if (o !== null) blink(`pod${o}`)
    await wait(600)
    flash[`row${p}`] = false
  }))
}

async function startPod() {
  if (busy.value || pods.value.length >= MAX_PODS) return
  busy.value = true
  note.value = `scale up: ${pods.value.length} → ${pods.value.length + 1} pods`
  pods.value.push({ id: nextId++, count: 0 })
  await rebalance()
  note.value = ''
  busy.value = false
}

async function killPod() {
  if (busy.value || pods.value.length <= 1) return
  busy.value = true
  note.value = `scale down: ${pods.value.length} → ${pods.value.length - 1} pods`
  const last = pods.value[pods.value.length - 1]
  last.dying = true
  assign.value = [null, null, null]
  rebalancing.value = true
  await wait(900)
  pods.value.pop()
  await rebalance()
  note.value = ''
  busy.value = false
}

async function send() {
  if (sending.value) return
  sending.value = true
  const p = n.value++ % 3
  const color = PALETTE[p]
  blink('PR')
  await fly(mid(PR), mid(row(p)), color)
  const offset = counters[p]++
  logs[p].push({ offset, color })
  if (logs[p].length > MAX_LOG) logs[p].shift()
  sending.value = false
  void drain(p)
}

// scale up and down while events keep arriving, also during the rebalances
async function autoScale() {
  if (busy.value || demo.value) return
  demo.value = true
  const burst = async () => {
    await wait(300)
    await send()
    await wait(200)
    await send()
  }
  while (pods.value.length < MAX_PODS) {
    await send()
    await Promise.all([startPod(), burst()])
    await wait(1500)
  }
  await wait(800)
  while (pods.value.length > 1) {
    await send()
    await Promise.all([killPod(), burst()])
    await wait(1500)
  }
  demo.value = false
}

function reset() {
  if (busy.value || sending.value || demo.value) return
  logs.forEach(l => l.splice(0))
  counters.fill(0)
  committed.fill(0)
  n.value = 0
  pods.value = [{ id: 1, count: 0 }, { id: 2, count: 0 }]
  nextId = 3
  assign.value = assignFor(pods.value)
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 210px">
      <svg class="absolute inset-0 pointer-events-none" width="840" height="210">
        <defs>
          <marker id="kgrp-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" fill-opacity="0.35" />
          </marker>
        </defs>
        <g stroke="currentColor" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#kgrp-arrow)">
          <line :x1="PR.x + PR.w" :y1="PR.y + PR.h / 2" :x2="T.x - 4" :y2="PR.y + PR.h / 2" />
          <line v-for="l in links" :key="l.p" :x1="T.x + T.w" :y1="row(l.p).y + row(l.p).h / 2" :x2="l.x2" :y2="l.y2" />
        </g>
      </svg>

      <button
        class="absolute bg-white border-2 rounded-lg cursor-pointer transition-transform hover:scale-105 active:scale-95 flex flex-col items-center justify-center"
        :class="{ 'scale-110': flash.PR }" :style="box(PR)" :disabled="sending || demo" @click="send"
      >
        <span class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-upload />Producer</span>
        <span class="text-xs opacity-60">click to send</span>
      </button>
      <div class="absolute rounded-lg border-2 border-dashed" :style="{ ...box(GROUP), borderColor: rebalancing ? '#e07a00' : '#2a9d8f' }" />
      <div class="absolute text-xs font-bold whitespace-nowrap flex items-center gap-1" :style="{ left: `${GROUP.x + 8}px`, top: `${GROUP.y + 4}px`, color: rebalancing ? '#e07a00' : '#2a9d8f' }">
        <carbon-container-software />consumer group <code>order-service</code>
      </div>

      <div class="absolute bg-white border-2 rounded-lg" :style="box(T)">
        <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1 px-2 pt-1"><carbon-list-boxes />topic <code>orders</code><span class="ml-auto text-[10px] opacity-60 font-normal">group offset</span></div>
      </div>
      <div v-for="p in 3" :key="p" class="absolute border rounded px-1 flex items-center gap-1 transition-all" :style="{ ...box(row(p - 1)), borderColor: flash[`row${p - 1}`] ? '#2a9d8f' : undefined, boxShadow: flash[`row${p - 1}`] ? '0 0 0 2px #2a9d8f' : undefined }">
        <span class="text-xs font-mono opacity-60 w-5">p{{ p - 1 }}</span>
        <TransitionGroup name="kf-log" tag="div" class="relative flex gap-1">
          <div
            v-for="c in logs[p - 1]" :key="c.offset"
            class="w-6 h-6 rounded text-xs text-white font-mono flex items-center justify-center shrink-0 transition-opacity"
            :style="{ background: c.color, opacity: c.offset < committed[p - 1] ? 1 : 0.35, outline: c.offset < committed[p - 1] ? 'none' : '2px dashed #e07a00' }"
          >
            {{ c.offset }}
          </div>
        </TransitionGroup>
        <span class="ml-auto text-[10px] font-mono font-bold" style="color: #2a9d8f">@{{ committed[p - 1] }}</span>
      </div>

      <div class="absolute text-xs font-mono text-center" :style="{ left: `${T.x}px`, top: '170px', width: `${T.w + 150}px`, color: rebalancing ? '#e07a00' : '#2a9d8f' }">
        group: order-service, {{ rebalancing ? 'rebalancing…' : 'stable' }}
      </div>
      <div v-if="note" class="absolute text-xs font-mono text-center opacity-70" :style="{ left: `${T.x}px`, top: '188px', width: `${T.w + 150}px` }">{{ note }}</div>

      <TransitionGroup name="kf-pod">
        <div
          v-for="(pod, i) in pods" :key="pod.id"
          class="absolute bg-white border-2 rounded-lg transition-transform px-2 py-0.5 leading-tight"
          :class="{ 'scale-110': flash[`pod${pod.id}`], 'opacity-60': !rebalancing && !pod.dying && owned(pod.id).length === 0 }" :style="{ ...box(slot(i)), borderColor: pod.dying ? '#d62828' : undefined }"
        >
          <div class="font-bold text-sm whitespace-nowrap flex items-center gap-1"><carbon-download />pod-{{ pod.id }}<span class="text-xs font-normal opacity-60">· {{ pod.count }} events</span></div>
          <div class="text-xs" :style="{ color: pod.dying ? '#d62828' : rebalancing ? '#e07a00' : owned(pod.id).length ? '#2a9d8f' : undefined }">
            {{ pod.dying ? 'terminating ✕' : rebalancing ? 'rebalancing…' : owned(pod.id).length ? `owns ${owned(pod.id).map(p => `p${p}`).join(', ')}` : 'idle' }}
          </div>
        </div>
      </TransitionGroup>

      <div
        v-for="d in dots" :key="d.id" class="absolute rounded-full shadow"
        :style="{ left: `${d.x}px`, top: `${d.y}px`, width: `${DOT}px`, height: `${DOT}px`, background: d.color, transition: `left ${TRAVEL}ms ease-in-out, top ${TRAVEL}ms ease-in-out` }"
      />
    </div>
    <div class="text-center mt-1 flex gap-2 justify-center">
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy || demo || pods.length >= MAX_PODS" @click="startPod">start new pod (scale up)</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy || demo || pods.length <= 1" @click="killPod">kill pod (scale down)</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy || demo" @click="autoScale">play scale up + down</button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="busy || demo" @click="reset">reset</button>
    </div>
  </div>
</template>

<style scoped>
.kf-log-enter-active, .kf-log-leave-active, .kf-log-move { transition: all 0.3s ease; }
.kf-log-enter-from { opacity: 0; transform: scale(0.3); }
.kf-log-leave-to { opacity: 0; transform: translateX(-20px); }
.kf-log-leave-active { position: absolute; }
.kf-pod-enter-active, .kf-pod-leave-active { transition: opacity 0.5s ease, translate 0.5s ease; }
.kf-pod-enter-from { opacity: 0; translate: 80px 0; }
.kf-pod-leave-to { opacity: 0; translate: 80px 0; }
</style>
