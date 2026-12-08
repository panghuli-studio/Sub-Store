<script setup>
import { computed, ref } from 'vue';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import * as icons from './icons.js';
import IconButton from './IconButton.vue';
import { t } from './i18n.js';
import { demoNodes, level } from './nodes.js';
const props = defineProps({ id: String, itemId: String });
const emit = defineEmits(['busy']);
const byLatency = list => [...list].sort((a, b) => (a.ms == null) - (b.ms == null) || (a.ms ?? 0) - (b.ms ?? 0) || a.order - b.order);
const nodes = ref(byLatency(demoNodes(props.itemId).map((node, order) => ({ ...node, order }))));
const status = ref('');
const busy = computed(() => nodes.value.some(node => node.testing));
const latency = (id, name) => 40 + ([...id + name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) * 37) % 460;
function finish(node, ms) {
 node.testing = false; node.ms = ms; node.ago = 0;
 node.history = [...node.history.slice(1), level(ms)];
}
function testOne(node) {
 if (node.testing) return;
 node.testing = true;
 return new Promise(done => setTimeout(() => { finish(node, node.dead ? null : latency(props.itemId, node.name + Date.now() % 7)); done(); }, 500 + Math.random() * 600));
}
async function testAll() {
 if (busy.value) return;
 status.value = '';
 emit('busy', true);
 await Promise.all(nodes.value.map((node, index) => new Promise(resolve => setTimeout(resolve, index * 90)).then(() => testOne(node))));
 nodes.value = byLatency(nodes.value);
 status.value = t('nodeTestDone').replace('{n}', nodes.value.length);
 emit('busy', false);
}
defineExpose({ testAll });
const msText = node => node.testing ? '' : node.ms == null ? (node.ago === 0 || node.dead ? t('nodeTimeout') : '—') : node.ms;
const agoText = node => node.ago == null ? '' : node.ago === 0 ? t('justNow') : node.ago < 60 ? t('minutesAgo').replace('{n}', node.ago) : node.ago < 1440 ? t('hoursAgo').replace('{n}', Math.floor(node.ago / 60)) : t('daysAgo').replace('{n}', Math.floor(node.ago / 1440));
const nodeLevel = node => node.testing ? 'none' : node.ms == null ? (node.ago === 0 || node.dead ? 'bad' : 'none') : level(node.ms);
</script>
<template>
 <section :id="id" class="node-panel" :aria-label="t('nodeList')">
  <div class="node-toolbar">
   <span class="node-count" :aria-label="t('nodeCount').replace('{n}', nodes.length)">{{ nodes.length }}</span>
  </div>
  <ul v-if="nodes.length" class="node-grid">
   <li v-for="node in nodes" :key="node.name" class="node-tile" :class="{'is-testing':node.testing}" :data-level="nodeLevel(node)">
    <span class="node-name" :title="node.name">{{ node.name }}</span>
    <span class="node-test">
     <IconButton v-if="node.testing" label="nodeTesting" icon="faCircleNotch" read-only />
     <IconButton v-else :label="t('nodeTest')+' · '+node.name" icon="faGaugeHigh" @activate="testOne(node)" />
    </span>
    <span class="node-meta"><span class="node-type">{{ node.type }}</span><span class="node-ms">{{ msText(node) }}</span><span class="node-ago">{{ agoText(node) }}</span></span>
    <span class="node-history" aria-hidden="true"><i v-for="(h,i) in node.history" :key="i" :data-level="h"></i></span>
   </li>
  </ul>
  <p v-else class="node-empty"><FontAwesomeIcon :icon="icons.faFolderOpen" aria-hidden="true" />{{ t('nodeEmpty') }}</p>
  <span class="sr-only" role="status">{{ status }}</span>
 </section>
</template>
