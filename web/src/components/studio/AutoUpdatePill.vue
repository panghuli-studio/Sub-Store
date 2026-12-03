<template>
  <span class="studio-auto-pill studio-refresh-split" :class="{ off: updateMode === 'manual', spinning: busy }" :aria-busy="busy">
    <UiIconButton :label="refreshLabel" icon="arrows-rotate" :disabled="disabled || busy" @activate="$emit('refresh')" />
    <UiSelect class="studio-auto-pill-interval" :model-value="current" :label="t('studio.updateInterval')" :options="options" :disabled="disabled"
      @update:model-value="choose(String($event))" />
  </span>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import UiIconButton from './UiIconButton.vue';
import UiSelect from './UiSelect.vue';
const props = defineProps<{ updateMode?: string | null; updateInterval?: string | number | null; disabled?: boolean; busy?: boolean; refreshLabel: string }>();
const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'update', patch: { updateMode?: string | null; updateInterval?: number | null }): void;
}>();
const { t } = useI18n();
const DEFAULT_INTERVAL = 3600;
const current = computed(() => props.updateMode === 'manual' ? 'off' : 'every:' + String(Number(props.updateInterval) || DEFAULT_INTERVAL));
const options = computed<Record<string, string>>(() => {
  const values = [1800, DEFAULT_INTERVAL, 21600, 86400];
  const stored = Number(props.updateInterval);
  if (stored > 0 && !values.includes(stored)) values.push(stored);
  return Object.fromEntries([
    ['off', 'off'],
    ...values.sort((a, b) => a - b).map(value => ['every:' + String(value), value % 3600 === 0 ? `${value / 3600}h` : value % 60 === 0 ? `${value / 60}m` : `${value}s`]),
  ]);
});
function choose(value: string) {
  if (value === 'off') return emit('update', { updateMode: 'manual' });
  const patch: { updateMode?: string | null; updateInterval: number | null } = { updateInterval: Number(value.slice(6)) === DEFAULT_INTERVAL ? null : Number(value.slice(6)) };
  if (props.updateMode === 'manual') patch.updateMode = null;
  emit('update', patch);
}
</script>
