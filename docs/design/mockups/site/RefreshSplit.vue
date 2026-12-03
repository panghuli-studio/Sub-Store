<script setup>
import { computed } from 'vue';
import IconButton from './IconButton.vue';
import { t } from './i18n.js';
const props=defineProps({item:Object,disabled:Boolean,busy:Boolean});
const emit=defineEmits(['refresh','update']);
const remote=computed(()=>props.item.type==='remote');
const on=computed(()=>props.item.updateMode!=='manual');
const intervals=[['off',t('refreshOff')],['1800','30m'],['','1h'],['21600','6h'],['86400','24h']];
const value=computed(()=>on.value?props.item.updateInterval||'':'off');
const text=computed(()=>intervals.find(([v])=>v===value.value)?.[1]);
const rtf=new Intl.RelativeTimeFormat('zh-CN',{numeric:'always'});
function ago(iso){const s=Math.max(1,(Date.now()-new Date(iso).getTime())/1000);for(const [unit,size] of [['day',86400],['hour',3600],['minute',60],['second',1]])if(s>=size)return rtf.format(-Math.floor(s/size),unit)}
const tip=computed(()=>props.item.updatedAt?t('refreshTip').replace('{ago}',ago(props.item.updatedAt)):t('refreshNever'));
function choose(next){emit('update',next==='off'?{updateMode:'manual'}:{updateMode:'auto',updateInterval:next})}
</script>
<template>
 <span class="refresh-split" :class="{split:remote,off:remote&&!on,spinning:busy}" :aria-busy="busy">
  <IconButton :label="tip" icon="faArrowsRotate" :disabled="disabled" @activate="emit('refresh')" />
  <select v-if="remote" class="refresh-split-interval" :aria-label="t('refreshIntervalValue').replace('{value}',text)" :value="value" :disabled="disabled" @click.stop @change="choose($event.target.value)"><option v-for="[v,label] in intervals" :key="v" :value="v">{{ label }}</option></select>
 </span>
</template>
