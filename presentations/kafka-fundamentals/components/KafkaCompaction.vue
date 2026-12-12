<script setup lang="ts">
// stage 840 x 210
import { computed, ref } from 'vue'

type Rec = { o: number, k: string, v: string | null }
const RECS: Rec[] = [
  { o: 0, k: 'p-1', v: '€1.99' },
  { o: 1, k: 'p-2', v: '€3.49' },
  { o: 2, k: 'p-1', v: '€1.79' },
  { o: 3, k: 'p-3', v: '€0.99' },
  { o: 4, k: 'p-2', v: '€3.29' },
  { o: 5, k: 'p-3', v: null },
  { o: 6, k: 'p-1', v: '€1.59' },
]
const COLORS: Record<string, string> = { 'p-1': '#e4572e', 'p-2': '#0077b6', 'p-3': '#8e44ad' }
const TABLE = { x: 560, y: 10, w: 260, h: 170 } // current state table
const box = (b: { x: number, y: number, w: number, h: number }) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` })

const log = ref<Rec[]>([...RECS])
const stage = ref(0)
const latest = (k: string) => Math.max(...log.value.filter(r => r.k === k).map(r => r.o))
const obsolete = (r: Rec) => r.o < latest(r.k)
const state = computed(() => {
  const keys = [...new Set(log.value.map(r => r.k))].sort()
  return keys.flatMap((k) => {
    const r = log.value.find(x => x.o === latest(k))!
    return r.v === null ? [] : [{ k, v: r.v }]
  })
})
const STATUS = [
  '7 records; faded ones are obsolete (a newer value exists for the key)',
  'compaction ran: only the latest record per key is left, tombstone included',
  'tombstone removed after its retention: key p-3 is gone for good',
]

function compact() {
  if (stage.value === 0) log.value = log.value.filter(r => !obsolete(r))
  else if (stage.value === 1) log.value = log.value.filter(r => r.v !== null)
  else return
  stage.value++
}

function reset() {
  log.value = [...RECS]
  stage.value = 0
}
</script>

<template>
  <div>
    <div class="relative mx-auto select-none" style="width: 840px; height: 210px">
      <div class="absolute font-bold text-sm whitespace-nowrap flex items-center gap-1" style="left: 20px; top: 14px"><carbon-list-boxes />topic <code>prices</code> (key → value)</div>
      <TransitionGroup name="kf-log" tag="div" class="absolute flex gap-2" style="left: 20px; top: 48px">
        <div
          v-for="r in log" :key="r.o"
          class="w-14 h-16 rounded text-white font-mono flex flex-col items-center justify-center transition-opacity"
          :style="{ background: COLORS[r.k], opacity: obsolete(r) ? 0.3 : 1, border: r.v === null ? '2px dashed white' : 'none', outline: r.v === null ? `2px solid ${COLORS[r.k]}` : 'none' }"
        >
          <span style="font-size: 10px; opacity: 0.8">@{{ r.o }}</span>
          <span class="text-xs font-bold">{{ r.k }}</span>
          <span class="text-xs">{{ r.v ?? 'null' }}</span>
        </div>
      </TransitionGroup>
      <div class="absolute text-xs opacity-70" style="left: 20px; top: 130px; width: 500px">{{ STATUS[stage] }}</div>
      <div class="absolute text-xs opacity-60" style="left: 20px; top: 160px; width: 500px">dashed outline = tombstone (<code>null</code> value)</div>

      <div class="absolute bg-white border-2 rounded-lg px-3 py-2" :style="box(TABLE)">
        <div class="font-bold text-sm whitespace-nowrap">current state</div>
        <div class="text-xs opacity-60 mb-1">latest non-null value per key</div>
        <div v-for="s in state" :key="s.k" class="flex items-center gap-2 text-sm font-mono py-0.5">
          <span class="inline-block w-3 h-3 rounded" :style="{ background: COLORS[s.k] }" />{{ s.k }} → {{ s.v }}
        </div>
        <div v-if="!state.length" class="text-xs opacity-60">empty</div>
      </div>
    </div>
    <div class="text-center mt-1 flex gap-2 justify-center">
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" :disabled="stage >= 2" @click="compact">
        {{ stage === 0 ? 'compact' : stage === 1 ? 'compact again (tombstones)' : 'compacted' }}
      </button>
      <button class="text-xs border rounded px-2 py-0.5 hover:scale-105 active:scale-95" @click="reset">reset</button>
    </div>
  </div>
</template>

<style scoped>
.kf-log-enter-active, .kf-log-leave-active, .kf-log-move { transition: all 0.4s ease; }
.kf-log-enter-from { opacity: 0; transform: scale(0.3); }
.kf-log-leave-to { opacity: 0; transform: translateY(-20px); }
.kf-log-leave-active { position: absolute; }
</style>
