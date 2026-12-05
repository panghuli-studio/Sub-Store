<template>
  <VTooltip
    :delay="{ show: 300, hide: 0 }"
    container="body"
    :triggers="['hover', 'focus']"
    ><span
      v-if="readOnly"
      class="studio-icon-button studio-read-only"
      role="img"
      tabindex="0"
      :aria-label="label"
      ><font-awesome-icon :icon="'fa-solid fa-' + icon" aria-hidden="true" /></span
    ><UiButton
      v-else
      class="studio-icon-button"
      :class="{ danger }"
      :aria-label="label"
      :aria-expanded="expanded"
      :aria-controls="controls"
      :disabled="disabled"
      @click.stop="$emit('activate')"
      ><font-awesome-icon
        :icon="'fa-solid fa-' + icon"
        aria-hidden="true" /></UiButton
    ><template #popper>{{ label }}</template></VTooltip
  >
</template>
<script setup lang="ts">
defineProps<{
  label: string;
  icon: string;
  disabled?: boolean;
  danger?: boolean;
  readOnly?: boolean;
  expanded?: boolean;
  controls?: string;
}>();
defineEmits(["activate"]);
</script>
