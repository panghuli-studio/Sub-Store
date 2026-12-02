<template>
  <span class="studio-auto-pill" :class="{ off: !enabled }">
    <UiButton
      class="studio-auto-pill-switch"
      role="switch"
      :aria-checked="enabled"
      :aria-label="t('studio.autoUpdate')"
      :title="t('studio.autoUpdate')"
      :disabled="disabled"
      @click.stop="$emit('update', { updateMode: enabled ? 'manual' : null })"
      ><font-awesome-icon icon="fa-solid fa-clock" aria-hidden="true"
    /></UiButton>
    <UiSelect
      v-if="enabled"
      class="studio-auto-pill-interval"
      :model-value="current"
      :label="t('studio.updateInterval')"
      :options="options"
      :disabled="disabled"
      @update:model-value="
        $emit('update', {
          updateInterval: Number($event) === DEFAULT_INTERVAL ? null : Number($event),
        })
      "
    />
  </span>
</template>
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import UiButton from "./UiButton.vue";
import UiSelect from "./UiSelect.vue";

const props = defineProps<{
  updateMode?: string | null;
  updateInterval?: string | number | null;
  disabled?: boolean;
}>();
defineEmits<{
  (e: "update", patch: { updateMode?: string | null; updateInterval?: number | null }): void;
}>();
const { t } = useI18n();

// An unset interval means one hour; numeric keys also keep the options in order.
const DEFAULT_INTERVAL = 3600;
const enabled = computed(() => props.updateMode !== "manual");
const current = computed(() =>
  String(Number(props.updateInterval) || DEFAULT_INTERVAL),
);
const format = (seconds: number) =>
  seconds % 3600 === 0
    ? t("studio.hours", { n: seconds / 3600 })
    : seconds % 60 === 0
      ? t("studio.minutes", { n: seconds / 60 })
      : t("studio.seconds", { n: seconds });
const options = computed<Record<string, string>>(() => {
  const values = [1800, DEFAULT_INTERVAL, 21600, 86400];
  // A value set through the API still has to show up.
  const stored = Number(props.updateInterval);
  const extra = stored && !values.includes(stored) ? [stored] : [];
  const result: Record<string, string> = {};
  for (const value of [...values, ...extra].sort((a, b) => a - b)) {
    result[value] = format(value);
  }
  return result;
});
</script>
