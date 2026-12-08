<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { faImage } from './icons.js';
import IconButton from './IconButton.vue';
const emit = defineEmits(['decode']);
const busy = ref(false);
const visible = ref(false);
const message = ref('');
const input = ref();
const dialog = ref();
const video = ref();
let stream;
let controls;
let generation = 0;
let alive = true;
async function reader() { const { BrowserQRCodeReader } = await import('@zxing/browser'); return new BrowserQRCodeReader(); }
function release() { generation++; controls?.stop(); controls = undefined; stream?.getTracks().forEach(track => track.stop()); stream = undefined; }
function close() { release(); visible.value = false; dialog.value?.close(); message.value = ''; }
function decoded(raw) {
 const value = raw.trim();
 try { if (!['http:', 'https:'].includes(new URL(value).protocol)) throw Error(); }
 catch { message.value = '二维码中不是有效的 HTTP/HTTPS 订阅链接'; return false; }
 emit('decode', value); close(); return true;
}
async function scan(captured) {
 release(); stream = captured; const request = generation;
 visible.value = true; await nextTick(); if(!dialog.value.open) dialog.value.showModal(); dialog.value.focus();
 try {
  const decoder = await reader();
  if (!alive || request !== generation) return;
  const handle = await decoder.decodeFromStream(captured, video.value, (result, _error, handle) => {
   if (!alive || request !== generation) return handle.stop();
   if (!busy.value && result && decoded(result.getText())) handle.stop();
  });
  if (!alive || request !== generation) handle.stop(); else controls = handle;
 } catch { if (alive && request === generation) { release(); message.value = '无法打开摄像头'; } }
}
async function open() {
 if (busy.value) return;
 message.value = ''; busy.value = true; const request = generation;
 try {
  if (!navigator.mediaDevices?.getUserMedia) { input.value.click(); return; }
  const devices = await navigator.mediaDevices.enumerateDevices();
  if (!devices.some(device => device.kind === 'videoinput')) { input.value.click(); return; }
  const captured = await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
  if (!alive || request !== generation) { captured.getTracks().forEach(track => track.stop()); return; }
  await scan(captured);
 } catch { if (alive && request === generation) input.value.click(); }
 finally { busy.value = false; }
}
async function read(blob) {
 if (busy.value) return;
 const request = generation; busy.value = true; message.value = '正在识别二维码';
 const url = URL.createObjectURL(blob);
 try { const result = await (await reader()).decodeFromImageUrl(url); if (alive && request === generation) decoded(result.getText()); }
 catch { if (alive && request === generation) message.value = '未识别到二维码，请选择清晰完整的图片'; }
 finally { URL.revokeObjectURL(url); busy.value = false; }
}
function choose(event) { const file = event.target.files?.[0]; if (file) read(file); event.target.value = ''; }
function paste(event) { const file = [...(event.clipboardData?.items || [])].find(item=>item.type.startsWith('image/'))?.getAsFile(); if(file) {event.preventDefault();read(file);} }
onMounted(async () => { if(new URLSearchParams(location.search).get('qr') === 'phone') { visible.value=true; await nextTick(); dialog.value.showModal(); dialog.value.focus(); } });
onBeforeUnmount(() => { alive = false; release(); dialog.value?.close(); });
</script>
<template>
 <div class="qr-import" @paste="paste" :aria-busy="busy">
  <slot :select-image="open" :busy="busy" />
  <input ref="input" type="file" accept="image/*" aria-label="二维码图片" class="sr-only" tabindex="-1" @change="choose" />
  <p v-if="message&&!visible" class="field-note" role="status">{{message}}</p>
  <Teleport to="body"><dialog ref="dialog" class="qr-scan-dialog" tabindex="-1" aria-label="扫一扫" @cancel.prevent="close">
   <header class="qr-scan-header"><IconButton label="返回订阅编辑" icon="faChevronLeft" @activate="close"/><h3>扫一扫</h3><span/></header>
   <div class="qr-scan-view"><video ref="video" muted playsinline aria-label="扫码取景"/><div class="qr-scan-frame" aria-hidden="true"><i/><i/><i/><i/></div><p v-if="message&&visible" class="qr-scan-status" role="status">{{message}}</p></div>
   <footer class="qr-scan-footer"><button type="button" class="qr-scan-album" :disabled="busy" aria-label="从相册选择二维码" @click="input.click()"><FontAwesomeIcon :icon="faImage" aria-hidden="true"/><span>相册</span></button></footer>
  </dialog></Teleport>
 </div>
</template>
<style scoped>
.qr-scan-dialog{width:min(420px,calc(100vw - var(--s5)));height:min(740px,calc(100dvh - var(--s5)));max-height:none;padding:0;background:var(--bg);color:var(--text);overflow:hidden;border:1px solid var(--line);border-radius:var(--radius);}
.qr-scan-dialog[open]{display:flex;flex-direction:column}
.qr-scan-header{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;gap:var(--s2);padding:var(--s3);flex:none}
.qr-scan-header h3{margin:0;text-align:center;font-size:var(--body);font-weight:600}
.qr-scan-view{position:relative;flex:1;min-height:0;overflow:hidden;display:grid;place-items:center}
.qr-scan-view video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.qr-scan-frame{width:min(72%,280px);aspect-ratio:1;position:relative;pointer-events:none}
.qr-scan-frame i{position:absolute;width:var(--s5);height:var(--s5);border:2px solid var(--accent)}
.qr-scan-frame i:nth-child(1){top:0;left:0;border-right:0;border-bottom:0}.qr-scan-frame i:nth-child(2){top:0;right:0;border-left:0;border-bottom:0}.qr-scan-frame i:nth-child(3){bottom:0;left:0;border-right:0;border-top:0}.qr-scan-frame i:nth-child(4){bottom:0;right:0;border-left:0;border-top:0}
.qr-scan-status{position:absolute;bottom:var(--s4);left:var(--s4);right:var(--s4);margin:0;text-align:center;font-size:var(--small);color:var(--text)}
.qr-scan-footer{display:flex;justify-content:flex-end;padding:var(--s4) var(--s5) max(var(--s5),env(safe-area-inset-bottom));flex:none}
.qr-scan-album{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--s2);min-width:64px;min-height:64px;padding:var(--s2);border-radius:var(--radius-sm);color:var(--text);background:transparent;font-size:var(--small)}
.qr-scan-album svg{font-size:24px}.qr-scan-album:hover{background:var(--surface-hover)}.qr-scan-album:disabled{opacity:.45}
@media(max-width:600px){.qr-scan-dialog{width:100vw;height:100dvh;max-width:none;margin:0;border:0;border-radius:0}.qr-scan-header{padding-top:max(var(--s3),env(safe-area-inset-top))}}
</style>
