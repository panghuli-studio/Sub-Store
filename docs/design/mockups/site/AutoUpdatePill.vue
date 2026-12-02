<script setup>
import { computed } from 'vue';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { faClock } from '@fortawesome/free-solid-svg-icons';
const props=defineProps({item:Object,disabled:Boolean});
const emit=defineEmits(['update']);
const on=computed(()=>props.item.updateMode!=='manual');
const intervals=[['','1h'],['1800','30m'],['21600','6h'],['86400','24h']];
</script>
<template>
 <span class="auto-pill" :class="{off:!on}">
  <button type="button" class="auto-pill-switch" role="switch" :aria-checked="on" aria-label="自动更新" title="自动更新" :disabled="disabled" @click.stop="emit('update',{updateMode:on?'manual':'auto'})"><FontAwesomeIcon :icon="faClock" aria-hidden="true" /></button>
  <select v-if="on" class="auto-pill-interval" aria-label="更新间隔" :value="item.updateInterval||''" :disabled="disabled" @change="emit('update',{updateInterval:$event.target.value})"><option v-for="[value,label] in intervals" :key="value" :value="value">{{ label }}</option></select>
 </span>
</template>
