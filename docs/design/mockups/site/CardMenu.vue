<script setup>
import { ref, nextTick, useId } from 'vue';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import * as solid from './icons.js';
import { t } from './i18n.js';
defineProps({items:Array});
const emit=defineEmits(['select']);
const open=ref(false);
const trigger=ref();
const menu=ref();
const id=useId();
const entries=()=>[...(menu.value?.querySelectorAll('[role=menuitem]:not([disabled])')||[])];
const focusFirst=()=>nextTick(()=>entries()[0]?.focus());
function close(){open.value=false;trigger.value?.focus()}
function key(e){
 const list=entries();const i=list.indexOf(document.activeElement);
 const go=n=>{e.preventDefault();list[(n+list.length)%list.length]?.focus()};
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
 else if(e.key==='ArrowDown')go(i+1);
 else if(e.key==='ArrowUp')go(i-1);
 else if(e.key==='Home')go(0);
 else if(e.key==='End')go(-1);
 else if(e.key==='Tab')open.value=false;
}
function pick(item){close();emit('select',item)}
</script>
<template>
 <VDropdown v-model:shown="open" :triggers="[]" placement="bottom-end" :distance="4" no-auto-focus @apply-show="focusFirst">
  <VTooltip :disabled="open" :placement="'top'" :container="false">
   <button ref="trigger" type="button" class="icon-button" :aria-label="t('more')" aria-haspopup="menu" :aria-expanded="open" :aria-controls="open?id:null" @click.stop="open?close():open=true"><FontAwesomeIcon :icon="solid.faEllipsisVertical" aria-hidden="true" /></button>
   <template #popper>{{ t('more') }}</template>
  </VTooltip>
  <template #popper>
   <div :id="id" ref="menu" role="menu" class="card-menu" :aria-label="t('more')" @keydown="key">
    <button v-for="item in items" :key="item.label" type="button" role="menuitem" tabindex="-1" :class="{danger:item.danger}" :disabled="item.disabled" @click="pick(item)"><FontAwesomeIcon :icon="solid[item.icon]" aria-hidden="true" /><span>{{ t(item.label) }}</span></button>
   </div>
  </template>
 </VDropdown>
</template>
