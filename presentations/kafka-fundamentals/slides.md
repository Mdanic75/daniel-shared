---
theme: bricks
title: Apache Kafka
info: |
  Event streaming fundamentals
class: text-center
drawings:
  persist: false
transition: slide-left
comark: true
---

# Apache Kafka

Event streaming fundamentals

---

# Why Kafka

Kafka is a distributed event streaming platform. It stores streams of events in topics, available to any service in real time and at scale.

It is available self-hosted or as a **managed service**, often with extras like Schema Registry and fine-grained access control.

**Why teams use it:**

- Event-driven integration instead of point-to-point calls
- Durable, replayable log of events
- Schemas guarantee every service agrees on message format
- Scales out with partitions and consumer groups

---

# Core elements

<div class="grid grid-cols-3 gap-5 mt-8">
<div class="border-2 rounded-lg p-4">
 <h3 class="font-bold text-xl mb-2 flex items-center gap-2"><carbon-event class="text-2xl" />Event</h3>
 <p class="text-sm">A record of something that happened: a key, a value and a timestamp.</p>
</div>
<div class="border-2 rounded-lg p-4">
 <h3 class="font-bold text-xl mb-2 flex items-center gap-2"><carbon-list-boxes class="text-2xl" />Topic</h3>
 <p class="text-sm">A named, append-only log that stores events of one kind.</p>
</div>
<div class="border-2 rounded-lg p-4">
 <h3 class="font-bold text-xl mb-2 flex items-center gap-2"><carbon-split class="text-2xl" />Partition</h3>
 <p class="text-sm">A slice of a topic with its own ordered offsets; the unit of parallelism.</p>
</div>
<div class="border-2 rounded-lg p-4">
 <h3 class="font-bold text-xl mb-2 flex items-center gap-2"><carbon-upload class="text-2xl" />Producer</h3>
 <p class="text-sm">A client that writes events to a topic.</p>
</div>
<div class="border-2 rounded-lg p-4">
 <h3 class="font-bold text-xl mb-2 flex items-center gap-2"><carbon-download class="text-2xl" />Consumer</h3>
 <p class="text-sm">A client that reads events from a topic at its own pace.</p>
</div>
<div class="border-2 rounded-lg p-4">
 <h3 class="font-bold text-xl mb-2 flex items-center gap-2"><carbon-data-structured class="text-2xl" />Schema Registry</h3>
 <p class="text-sm">A service that stores event schemas and checks that changes stay compatible.</p>
</div>
</div>

---

# Producer → Topic → Consumer

<KafkaFlow class="mt-2" />

<div class="grid grid-cols-2 gap-6 mt-4 text-sm items-start relative z-10">
<div class="bg-white/90 px-4 py-2 rounded">

- The producer writes to a **topic**, appended with the next **offset**
- Each **consumer** reads independently, with its own offset

</div>
<div class="border-l-4 border-orange-500 bg-orange-50 px-4 py-2 rounded-r">

**A topic is not a queue.**
Reading does not remove; retention decides; re-read from an earlier offset.

</div>
</div>

---

# Partitions

<KafkaPartitions class="mt-2" />

<div class="grid grid-cols-2 gap-6 mt-4 text-sm items-start relative z-10">
<div class="bg-white/90 px-4 py-2 rounded">

- The producer **hashes the key**; the same key always lands in the same partition
- Each partition has its **own offsets**
- A consumer can be assigned **specific partitions**

</div>
<div class="border-l-4 border-orange-500 bg-orange-50 px-4 py-2 rounded-r">

**Order is guaranteed only within a partition.**
More partitions = more parallelism, no global order.

</div>
</div>

---

# Consumer groups

<KafkaGroups class="mt-2" />

<div class="grid grid-cols-2 gap-6 mt-4 text-sm items-start relative z-10">
<div class="bg-white/90 px-4 py-2 rounded">

- Pods with the same `group.id` **share** the partitions
- Each partition goes to **one pod**
- A pod dies or starts: **rebalance**
- More pods than partitions: the extras are **idle**

</div>
<div class="border-l-4 border-orange-500 bg-orange-50 px-4 py-2 rounded-r">

**Partitions = max parallelism.**
A different group gets its own copy of every event.

</div>
</div>

---

# Offsets & commit

<KafkaOffsets class="mt-2" />

<div class="grid grid-cols-2 gap-6 mt-4 text-sm items-start relative z-10">
<div class="bg-white/90 px-4 py-2 rounded">

- **Position** = next offset to read
- **Committed** = where the group resumes
- Commit **after** processing
- Crash before commit = read again

</div>
<div class="border-l-4 border-orange-500 bg-orange-50 px-4 py-2 rounded-r">

**At-least-once:** duplicates will happen.
Make the consumer **idempotent** (dedupe on event ID).

</div>
</div>

---

# Errors: ack & nack in Kafka

<KafkaErrors class="mt-2" />

<div class="grid grid-cols-2 gap-6 mt-4 text-sm items-start relative z-10">
<div class="bg-white/90 px-4 py-2 rounded">

- No per-message ack: **ack = commit**
- No nack: no commit = **stuck**
- Transient error: **retry** with backoff
- Poison message: **dead letter topic**, then commit

</div>
<div class="border-l-4 border-orange-500 bg-orange-50 px-4 py-2 rounded-r">

**Never skip silently.**
A stuck partition grows lag for every event behind it.

</div>
</div>

---

# Producer acks

<KafkaAcks class="mt-2" />

<div class="grid grid-cols-2 gap-6 mt-4 text-sm items-start relative z-10">
<div class="bg-white/90 px-4 py-2 rounded">

- `acks=0`: fire and forget
- `acks=1`: the leader wrote it
- `acks=all`: all in-sync replicas wrote it (**default**)
- Idempotent producer: retries create no **duplicates**

</div>
<div class="border-l-4 border-orange-500 bg-orange-50 px-4 py-2 rounded-r">

**A send is only done when the ack arrives.**
Handle the callback or future.

</div>
</div>

---

# Compacted topics

<KafkaCompaction class="mt-2" />

<div class="grid grid-cols-2 gap-6 mt-4 text-sm items-start relative z-10">
<div class="bg-white/90 px-4 py-2 rounded">

- Keeps **at least the latest value per key**
- `null` = **tombstone**, deletes the key
- Compaction runs **in the background**

</div>
<div class="border-l-4 border-orange-500 bg-orange-50 px-4 py-2 rounded-r">

**Use for state, not history** (price, stock, profile).
A new consumer rebuilds the current state.

</div>
</div>

---

# Schema Registry

<KafkaSchema class="mt-2" />

<div class="grid grid-cols-2 gap-6 mt-4 text-sm items-start relative z-10">
<div class="bg-white/90 px-4 py-2 rounded">

- Wire format: `0` + **schema ID** + bytes
- Fetch the schema **once**, then cache it
- The schema is the **contract**

</div>
<div class="border-l-4 border-orange-500 bg-orange-50 px-4 py-2 rounded-r">

**`BACKWARD` (default):** new consumers read old events.
Add fields with a default; a new required field is rejected.

</div>
</div>

---

# Kafka Streams & Flink

<KafkaStreamsFlink class="mt-2" />
