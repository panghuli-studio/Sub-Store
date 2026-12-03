<script setup>
import { computed, ref, watch } from 'vue';
import { aboutLinks, defaultSettings } from './settings-data.js';
const props=defineProps({active:String,cards:Array,narrow:Boolean,environment:{type:Object,default:()=>({version:'未连接'})}});
const emit=defineEmits(['change','select','back']);
const key='sub-store-design-preferences-v3';
function read(){try{return {...defaultSettings.appearance,...JSON.parse(localStorage.getItem(key)||'{}')}}catch{return {...defaultSettings.appearance}}}
const saved=ref(read());const draft=ref({...saved.value});const notice=ref('');
const about=computed(()=>props.active==='about');
watch(()=>props.active,()=>{draft.value={...saved.value};notice.value=''});
function save(values){saved.value={themeMode:values.themeMode,locale:values.locale};localStorage.setItem(key,JSON.stringify(saved.value));const mode=values.themeMode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):values.themeMode;document.documentElement.dataset.theme=mode;emit('change',{section:'appearance',values:{appearance:saved.value}});notice.value='已保存示例偏好'}
</script>
<template>
 <section class="settings-detail" aria-labelledby="settings-detail-title">
  <h2 id="settings-detail-title">{{ about?'关于':'外观与语言' }}</h2>
  <template v-if="about">
   <p>Sub-Store 精简版</p><p>管理订阅、组合订阅与文件，支持节点处理、配置生成、预览和下载。</p>
   <p>前端 2.34.4 · 后端 {{ environment.version }}（示例环境）</p>
   <p>基于 Sub-Store 与 Sub-Store Front-End 开发。</p>
   <div class="settings-about-links"><a v-for="[label,url] in aboutLinks" :key="url" :href="url" target="_blank" rel="noopener noreferrer">{{ label }} ↗</a></div>
   <button class="text-link" @click="emit('select','appearance')">返回设置</button>
  </template>
  <FormKit v-else type="form" v-model="draft" :actions="false" :incomplete-message="false" @submit="save">
   <FormKit type="select" name="themeMode" label="主题" :options="{system:'跟随系统',light:'浅色',dark:'深色'}" />
   <FormKit type="select" name="locale" label="语言" :options="{zh:'简体中文',en:'English',ru:'Русский'}" />
   <p v-if="notice" role="status">{{ notice }}</p>
   <div class="settings-actions"><button class="button" type="button" @click="draft={...saved};notice=''">取消</button><button class="button primary" type="submit">保存</button></div>
   <button class="text-link" type="button" @click="emit('select','about')">关于</button>
  </FormKit>
 </section>
</template>
<style scoped>
.settings-detail{max-width:680px}.settings-detail h2{font-size:20px;margin:0 0 24px}.settings-detail p{color:var(--muted);line-height:1.8}.settings-actions{display:flex;justify-content:flex-end;gap:var(--s2);margin:24px 0}.settings-about-links{display:grid;gap:var(--s2)}.settings-about-links a{padding:12px 0;color:var(--accent);border-bottom:1px solid var(--line)}.settings-detail :deep(.formkit-input){min-height:44px;font-size:16px;width:100%}.settings-detail :deep(.formkit-outer){margin-bottom:24px}
</style>
