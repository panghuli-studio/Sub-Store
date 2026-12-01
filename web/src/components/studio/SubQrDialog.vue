<template>
  <nut-popup
    :visible="visible"
    teleport="#app"
    position="center"
    pop-class="studio-dialog studio-qr"
    role="dialog"
    :aria-label="title"
    :lock-scroll="true"
    @update:visible="(value) => !value && emit('close')"
  >
    <div class="studio-detail-heading">
      <div>
        <p class="studio-qr-name">{{ name }}</p>
        <h2>{{ title }}</h2>
      </div>
      <UiIconButton :label="t('studio.close')" icon="xmark" @activate="emit('close')" />
    </div>

    <div v-if="count > 1" class="studio-qr-switch">
      <UiIconButton
        :label="t('studio.qrPrevious')"
        icon="chevron-left"
        :disabled="index === 0"
        @activate="index--"
      />
      <UiSelect
        :label="isLocal ? t('studio.qrNode') : t('studio.qrLink')"
        :options="options"
        :model-value="String(index)"
        @update:model-value="index = Number($event)"
      />
      <UiIconButton
        :label="t('studio.qrNext')"
        icon="chevron-right"
        :disabled="index === count - 1"
        @activate="index++"
      />
    </div>

    <div class="studio-qr-body" aria-live="polite">
      <p v-if="status" class="studio-qr-status">{{ status }}</p>
      <img
        v-else-if="image"
        class="studio-qr-image"
        :src="image"
        :alt="isLocal ? t('studio.qrNodeAlt', { name: options[index] }) : t('studio.qrLinkAlt')"
      />
      <UiIconButton v-if="failed" :label="t('studio.reload')" icon="arrows-rotate" @activate="retry" />
    </div>

    <template v-if="value">
      <div class="studio-qr-value">
        <UiInput :model-value="value" readonly :aria-label="isLocal ? t('studio.qrNode') : t('studio.qrLink')" />
        <UiIconButton :label="t('studio.copy')" icon="clone" @activate="copy" />
      </div>
      <p class="studio-qr-warning">{{ isLocal ? t("studio.qrNodeWarning") : t("studio.qrLinkWarning") }}</p>
    </template>
  </nut-popup>
</template>
<script setup lang="ts">
import QRCode from "qrcode";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

import { useSubsApi } from "@/api/subs";
import UiIconButton from "@/components/studio/UiIconButton.vue";
import UiInput from "@/components/studio/UiInput.vue";
import UiSelect from "@/components/studio/UiSelect.vue";
import { useAppNotifyStore } from "@/store/appNotify";
import { copyText } from "@/utils/clipboard";
import { subQrLinks } from "@/utils/subQr";

const props = defineProps<{ visible: boolean; sub: any; name: string }>();
const emit = defineEmits(["close"]);
const { t } = useI18n();
const subsApi = useSubsApi();
const { showNotify } = useAppNotifyStore();

const isLocal = computed(() => props.sub?.source === "local");
const title = computed(() => t(isLocal.value ? "studio.nodeQr" : "studio.subQr"));
const links = ref<string[]>([]);
const nodes = ref<any[]>([]);
const uris = new Map<number, string>();
const index = ref(0);
const loading = ref(false);
const failed = ref(false);
const value = ref("");
const image = ref("");
const status = ref("");
let generation = 0;

const count = computed(() => (isLocal.value ? nodes.value.length : links.value.length));
const options = computed(() =>
  Object.fromEntries(
    Array.from({ length: count.value }, (_, i) => [
      String(i),
      `${i + 1}/${count.value} · ${isLocal.value ? nodes.value[i].name : new URL(links.value[i]).host}`,
    ]),
  ),
);

const load = async () => {
  const current = ++generation;
  index.value = 0;
  links.value = [];
  nodes.value = [];
  uris.clear();
  value.value = "";
  image.value = "";
  failed.value = false;
  if (!isLocal.value) {
    links.value = subQrLinks(props.sub?.url);
    return show();
  }
  loading.value = true;
  status.value = t("studio.qrLoading");
  try {
    const res = await subsApi.compareSub("sub", props.sub);
    if (current !== generation) return;
    if (res?.data?.status !== "success") throw new Error("preview failed");
    nodes.value = res.data.data.processed || [];
    loading.value = false;
    await show();
  } catch {
    if (current !== generation) return;
    loading.value = false;
    failed.value = true;
    status.value = t("studio.qrLoadFailed");
  }
};

const show = async () => {
  const current = ++generation;
  const selected = index.value;
  value.value = "";
  image.value = "";
  failed.value = false;
  status.value = "";
  if (!count.value) {
    status.value = t(isLocal.value ? "studio.qrNoNodes" : "studio.qrNoLink");
    return;
  }
  let text = links.value[selected];
  if (isLocal.value) {
    status.value = t("studio.qrLoading");
    try {
      if (!uris.has(selected)) {
        const res = await subsApi.produceNodeUri(nodes.value[selected]);
        if (res?.data?.status !== "success") throw new Error("produce failed");
        uris.set(selected, res.data.data.par_res || "");
      }
      text = uris.get(selected) as string;
    } catch {
      if (current !== generation) return;
      failed.value = true;
      status.value = t("studio.qrLoadFailed");
      return;
    }
    if (current !== generation) return;
    status.value = text ? "" : t("studio.qrUnsupported");
    if (!text) return;
  }
  value.value = text;
  try {
    const data = await QRCode.toDataURL(text, { width: 528, margin: 4, errorCorrectionLevel: "M" });
    if (current === generation) image.value = data;
  } catch {
    if (current === generation) status.value = t("studio.qrTooLong");
  }
};

const retry = () => (nodes.value.length ? show() : load());

const copy = async () => {
  try {
    await copyText(value.value);
    showNotify({ type: "success", title: t("studio.qrCopied") });
  } catch {
    showNotify({ type: "danger", title: t("studio.qrCopyFailed") });
  }
};

watch(
  () => props.visible,
  (visible) => {
    if (visible) load();
    else generation++;
  },
  { immediate: true },
);
watch(index, () => {
  if (!loading.value) show();
});
</script>
