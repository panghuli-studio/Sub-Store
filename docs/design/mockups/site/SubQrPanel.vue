<script setup>
import {computed,ref,watch} from 'vue';
import QRCode from 'qrcode';
import IconButton from './IconButton.vue';
const props=defineProps({item:Object});const emit=defineEmits(['notice']);
const local=computed(()=>props.item.type==='local'||props.item.source==='local');
// # 之后是 Sub-Store 的内部参数，不进二维码
const entries=computed(()=>local.value?(props.item.nodes||[]):String(props.item.url||'').split(/[\r\n]+/).map(line=>line.split('#')[0].trim()).filter(line=>/^https?:\/\//i.test(line)).map(uri=>({name:new URL(uri).host,uri})));
const index=ref(0);const image=ref('');const failed=ref(false);
const value=computed(()=>entries.value[index.value]?.uri||'');
const status=computed(()=>!entries.value.length?(local.value?'没有可分享的节点':'没有可生成二维码的链接'):!value.value?'该节点协议没有分享链接':failed.value?'内容过长，无法生成二维码':'');
watch(value,async text=>{image.value='';failed.value=false;if(!text)return;try{const data=await QRCode.toDataURL(text,{width:528,margin:4,errorCorrectionLevel:'M'});if(text===value.value)image.value=data}catch{failed.value=true}},{immediate:true});
async function copy(){try{await navigator.clipboard.writeText(value.value);emit('notice','已复制')}catch{emit('notice','复制失败')}}
</script>
<template>
 <section class="sub-qr">
  <div v-if="entries.length>1" class="sub-qr-row"><IconButton label="上一个" icon="faChevronLeft" :disabled="index===0" @activate="index--"/><select v-model.number="index" :aria-label="local?'节点':'订阅链接'"><option v-for="(entry,i) in entries" :key="i" :value="i">{{i+1}}/{{entries.length}} · {{entry.name}}</option></select><IconButton label="下一个" icon="faChevronRight" :disabled="index===entries.length-1" @activate="index++"/></div>
  <div class="sub-qr-body" aria-live="polite"><p v-if="status" class="field-note">{{status}}</p><img v-else-if="image" :src="image" :alt="local?'节点二维码：'+entries[index].name:'订阅链接二维码'"/></div>
  <template v-if="value"><div class="sub-qr-row"><input :value="value" readonly :aria-label="local?'节点':'订阅链接'"/><IconButton label="复制链接" icon="faClone" @activate="copy"/></div><p class="field-note">{{local?'二维码含节点密钥，勿截图外传':'链接含访问令牌，勿截图外传'}}</p></template>
 </section>
</template>
