<template>
  <span ref="trigger" class="studio-qr-import" :class="{ 'is-busy': busy }">
    <UiIconButton :label="t('studio.qrImport')" :icon="busy ? 'circle-notch' : 'qrcode'" :disabled="busy" @activate="open" />
    <UiInput ref="fileInput" type="file" accept="image/*" class="sr-only" tabindex="-1" :aria-label="t('studio.qrImage')" @change="choose" />
    <DialogRoot v-model:open="visible">
      <DialogPortal to="body">
        <DialogOverlay class="studio-qr-scan-overlay" />
        <DialogContent class="studio-qr-scan-dialog" :aria-describedby="undefined" @open-auto-focus="focusScanner" @close-auto-focus="restoreFocus">
          <header class="studio-qr-scan-header">
            <UiIconButton :label="t('studio.qrBack')" icon="chevron-left" @activate="close" />
            <DialogTitle>{{ t('studio.qrScan') }}</DialogTitle><span />
          </header>
          <div class="studio-qr-scan-view">
            <video ref="video" muted playsinline :aria-label="t('studio.qrView')" />
            <div class="studio-qr-scan-frame" aria-hidden="true"><i /><i /><i /><i /></div>
            <p v-if="message" class="studio-qr-scan-status" role="status">{{ message }}</p>
          </div>
          <footer class="studio-qr-scan-footer">
            <UiButton class="studio-qr-scan-album" :disabled="busy" :aria-label="t('studio.qrAlbum')" v-tooltip="{ content: t('studio.qrAlbum') }" @click="selectFile">
              <font-awesome-icon icon="fa-solid fa-image" aria-hidden="true" /><span>{{ t('studio.qrAlbumShort') }}</span>
            </UiButton>
          </footer>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </span>
</template>
<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from "reka-ui";
import type { IScannerControls } from "@zxing/browser";
import UiButton from "./UiButton.vue";
import UiIconButton from "./UiIconButton.vue";
import UiInput from "./UiInput.vue";
import { useAppNotifyStore } from "@/store/appNotify";

const emit = defineEmits<{ (event: "decode", value: string): void }>();
const { t } = useI18n();
const { showNotify } = useAppNotifyStore();
const trigger = ref<HTMLElement>();
const fileInput = ref<InstanceType<typeof UiInput>>();
const video = ref<HTMLVideoElement>();
const visible = ref(false);
const busy = ref(false);
const message = ref("");
let stream: MediaStream | undefined;
let controls: IScannerControls | undefined;
let generation = 0;
let alive = true;

const reader = async () => {
  const { BrowserQRCodeReader } = await import("@zxing/browser");
  return new BrowserQRCodeReader();
};
const selectFile = () => (fileInput.value?.$el as HTMLInputElement)?.click();
const release = () => {
  generation++;
  controls?.stop();
  controls = undefined;
  stream?.getTracks().forEach(track => track.stop());
  stream = undefined;
};
const close = () => {
  release();
  visible.value = false;
  message.value = "";
};
const focusScanner = (event: Event) => {
  event.preventDefault();
  (event.target as HTMLElement).focus();
};
const restoreFocus = (event: Event) => {
  event.preventDefault();
  trigger.value?.querySelector("button")?.focus();
};
const report = (key: string) => {
  message.value = t(key);
  if (!visible.value) showNotify({ type: "danger", title: message.value, duration: 6000 });
};
const decoded = (raw: string) => {
  const value = raw.trim();
  try {
    if (!["http:", "https:"].includes(new URL(value).protocol)) throw Error();
  } catch {
    report("studio.qrImportInvalid");
    return false;
  }
  emit("decode", value);
  close();
  return true;
};
const scan = async (captured: MediaStream) => {
  release();
  stream = captured;
  const request = generation;
  visible.value = true;
  await nextTick();
  const decoder = await reader();
  if (!alive || request !== generation) return;
  const handle = await decoder.decodeFromStream(captured, video.value, (result, _error, handle) => {
    if (!alive || request !== generation) return handle.stop();
    if (!busy.value && result && decoded(result.getText())) handle.stop();
  });
  if (!alive || request !== generation) handle.stop();
  else controls = handle;
};
const open = async () => {
  if (busy.value) return;
  message.value = "";
  if (!navigator.mediaDevices?.getUserMedia) return selectFile();
  busy.value = true;
  const request = generation;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (!devices.some(device => device.kind === "videoinput")) {
      selectFile();
      return;
    }
    const captured = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
    if (!alive || request !== generation) {
      captured.getTracks().forEach(track => track.stop());
      return;
    }
    await scan(captured);
  } catch {
    if (alive) {
      close();
      selectFile();
    }
  } finally {
    busy.value = false;
  }
};
const read = async (blob: Blob) => {
  if (busy.value) return;
  const request = generation;
  busy.value = true;
  message.value = t("studio.qrImportReading");
  const url = URL.createObjectURL(blob);
  try {
    const result = await (await reader()).decodeFromImageUrl(url);
    if (alive && request === generation) decoded(result.getText());
  } catch {
    if (alive && request === generation) report("studio.qrImportUnreadable");
  } finally {
    URL.revokeObjectURL(url);
    busy.value = false;
  }
};
const choose = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) read(file);
  input.value = "";
};
const paste = (event: ClipboardEvent) => {
  const file = Array.from(event.clipboardData?.items || []).find(item => item.type.startsWith("image/"))?.getAsFile();
  if (file) {
    event.preventDefault();
    read(file);
  }
};
watch(visible, value => { if (!value) release(); });
onBeforeUnmount(() => { alive = false; release(); });
defineExpose({ paste });
</script>
<style src="@/assets/styles/studio-qr-import.scss" lang="scss"></style>
