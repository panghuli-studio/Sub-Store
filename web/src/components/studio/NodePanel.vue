<template>
  <section :id="id" class="studio-node-panel" :aria-label="t('studio.nodeList')" :aria-busy="loading">
    <div class="studio-node-toolbar">
      <span class="studio-node-count"><span aria-hidden="true">{{ loading ? '' : tiles.length }}</span><span v-if="!loading" class="sr-only">{{ t('studio.nodeCount', { n: tiles.length }) }}</span></span>
    </div>
    <ul v-if="tiles.length" class="studio-node-grid">
      <li v-for="tile in tiles" :key="tile.key" :data-key="tile.key" class="studio-node-tile" :class="{ 'is-testing': tile.testing }" :data-level="levelOf(tile)">
        <span class="studio-node-name" :title="tile.name">{{ tile.name }}</span>
        <span class="studio-node-test">
          <UiIconButton v-if="tile.testing" :label="t('studio.nodeTesting')" icon="circle-notch" read-only />
          <UiIconButton v-else :label="t('studio.nodeTest') + ' · ' + tile.name" icon="gauge-high" @activate="testOne(tile)" />
        </span>
        <span class="studio-node-meta"><span class="studio-node-type">{{ tile.type }}</span><span class="studio-node-ms">{{ msText(tile) }}</span><span class="studio-node-ago">{{ agoText(tile) }}</span></span>
        <span class="studio-node-history" aria-hidden="true"><i v-for="(entry, i) in bars(tile)" :key="i" :data-level="entry"></i></span>
      </li>
    </ul>
    <p v-else-if="!loading" class="studio-node-empty"><font-awesome-icon icon="fa-solid fa-folder-open" aria-hidden="true" />{{ t('studio.nodeEmpty') }}</p>
    <span class="sr-only" role="status">{{ status }}</span>
  </section>
</template>
<script setup lang="ts">
import { nextTick, onMounted, ref, watchEffect } from "vue";
import { useI18n } from "vue-i18n";

import { useSubsApi } from "@/api/subs";
import UiIconButton from "@/components/studio/UiIconButton.vue";
import { useAppNotifyStore } from "@/store/appNotify";

type Entry = { at: number; ms: number | null };
type Tile = { key: string; name: string; type: string; node: any; history: Entry[]; testing: boolean; order: number };

const props = defineProps<{ id: string; type: "sub" | "collection" | "file"; source: any }>();
const { t } = useI18n();
const emit = defineEmits<{ (event: "testDisabled", disabled: boolean): void }>();
const subsApi = useSubsApi();
const { showNotify } = useAppNotifyStore();

const BATCH_SIZE = 10;
const HISTORY_SIZE = 7;

const tiles = ref<Tile[]>([]);
const loading = ref(true);
const status = ref("");
watchEffect(() => emit("testDisabled", loading.value || !tiles.value.length || tiles.value.some(tile => tile.testing)));

const lastMs = (tile: Tile) => tile.history.at(-1)?.ms ?? null;
const byLatency = (list: Tile[]) =>
  [...list].sort((a, b) => (lastMs(a) == null ? 1 : 0) - (lastMs(b) == null ? 1 : 0) || (lastMs(a) ?? 0) - (lastMs(b) ?? 0) || a.order - b.order);

const levelOfMs = (ms: number | null) => (ms == null ? "bad" : ms >= 500 ? "bad" : ms >= 200 ? "warn" : "ok");
const levelOf = (tile: Tile) => (tile.testing || !tile.history.length ? "none" : levelOfMs(lastMs(tile)));
const bars = (tile: Tile) => {
  const levels = tile.history.map((entry) => levelOfMs(entry.ms));
  return [...Array(HISTORY_SIZE - levels.length).fill("none"), ...levels];
};
const msText = (tile: Tile) => {
  if (tile.testing) return "";
  if (!tile.history.length) return "—";
  return lastMs(tile) ?? t("studio.nodeTimeout");
};
const agoText = (tile: Tile) => {
  const last = tile.history.at(-1);
  if (!last || tile.testing) return "";
  const minutes = Math.max(0, Math.floor((Date.now() - last.at) / 60000));
  if (minutes < 1) return t("studio.justNow");
  if (minutes < 60) return t("studio.minutesAgo", { n: minutes });
  if (minutes < 1440) return t("studio.hoursAgo", { n: Math.floor(minutes / 60) });
  return t("studio.daysAgo", { n: Math.floor(minutes / 1440) });
};

const loadNodes = async (): Promise<any[]> => {
  const preview = await subsApi.compareSub(props.type, props.source);
  if (preview?.data?.status !== "success") throw new Error("preview failed");
  const { processed } = preview.data.data;
  if (props.type !== "file") return processed || [];
  const parsed = await subsApi.parseNodes(processed || "");
  if (parsed?.data?.status !== "success") throw new Error("parse failed");
  return parsed.data.data.par_res || [];
};

const initialize = async () => {
  status.value = t("studio.nodeLoading");
  try {
    const [nodes, history] = await Promise.all([
      loadNodes(),
      subsApi.getSpeedHistory(props.type, props.source.name),
    ]);
    const saved = (history?.data as any)?.data || {};
    tiles.value = byLatency(
      nodes.map((node, order) => ({
        key: order + ":" + node.name,
        name: node.name,
        type: String(node.type).toUpperCase(),
        node,
        history: saved[node.name] || [],
        testing: false,
        order,
      })),
    );
    status.value = "";
  } catch {
    status.value = t("studio.nodeLoadFailed");
    showNotify({ type: "danger", title: t("studio.nodeLoadFailed"), duration: 6000 });
  } finally {
    loading.value = false;
  }
};
let initialized: Promise<void>;
onMounted(() => { initialized = initialize(); });

const testBatch = async (batch: Tile[]) => {
  const refocus = new Set(batch.filter((tile) => document.activeElement?.closest(`[data-key="${CSS.escape(tile.key)}"]`)).map((tile) => tile.key));
  batch.forEach((tile) => (tile.testing = true));
  try {
    const res = await subsApi.testSpeed(props.type, props.source.name, batch.map((tile) => tile.node));
    if (res?.data?.status !== "success") throw new Error((res?.data as any)?.error?.details ?? (res?.data as any)?.error?.message ?? `${res?.status}`);
    (res.data as any).data.forEach((result: { name: string; history: Entry[] }, i: number) => (batch[i].history = result.history));
  } finally {
    batch.forEach((tile) => (tile.testing = false));
    await nextTick();
    refocus.forEach((key) => document.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"] .studio-node-test button`)?.focus());
  }
};

const run = async (targets: Tile[]) => {
  try {
    for (let i = 0; i < targets.length; i += BATCH_SIZE) await testBatch(targets.slice(i, i + BATCH_SIZE));
    return true;
  } catch (e: any) {
    showNotify({ type: "danger", title: t("studio.nodeTestFailed", { reason: e?.message ?? String(e) }), duration: 6000 });
    return false;
  }
};

const testOne = (tile: Tile) => {
  if (!tile.testing) run([tile]);
};

const testAll = async () => {
  await initialized;
  if (loading.value || !tiles.value.length) return;
  if (tiles.value.some((tile) => tile.testing)) return;
  status.value = "";
  const targets = [...tiles.value];
  if (!(await run(targets))) return;
  tiles.value = byLatency(tiles.value);
  status.value = t("studio.nodeTestDone", { n: targets.length });
};
defineExpose({ testAll });
</script>
<style src="@/assets/styles/studio-nodes.scss" lang="scss"></style>
