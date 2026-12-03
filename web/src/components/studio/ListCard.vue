<template>
  <article class="studio-card" :class="'studio-card-' + variant" @click="onCardClick">
    <slot name="background" />
    <div class="studio-card-main">
      <div v-if="appearanceSetting.isShowIcon" class="studio-symbol" :class="symbolTone && 'studio-symbol-' + symbolTone"
        :style="{ '--studio-icon-fit': iconFit, filter: iconGray ? 'grayscale(1)' : undefined }">
        <nut-avatar v-if="icon" :url="rewriteGithubUrl(icon)" :size="36" />
        <UiIconButton v-else :label="placeholderLabel" :icon="placeholderIcon" @activate="emit('symbol')" />
      </div>
      <div class="studio-card-content"><h2><UiButton class="studio-card-title" :disabled="titleDisabled" :title="title" @click.stop="emit('open')">{{ title }}</UiButton></h2></div>
    </div>
    <slot name="actions" />
  </article>
</template>
<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useSettingsStore } from '@/store/settings';
import { createGithubProxyUrlRewriter } from '@/utils/githubProxy';
const props = defineProps<{
  variant: 'sub' | 'file' | 'artifact'; title: string; icon?: string | null; iconFit?: string;
  iconGray?: boolean; symbolTone?: 'group' | 'blue'; placeholderIcon: string; placeholderLabel: string;
  titleDisabled?: boolean; openOnCardClick?: boolean;
}>();
const emit = defineEmits(['open', 'symbol']);
const { appearanceSetting, githubProxy, githubProxyRegex } = storeToRefs(useSettingsStore());
const githubUrlRewriter = computed(() => createGithubProxyUrlRewriter(githubProxy.value, githubProxyRegex.value));
const rewriteGithubUrl = (url: string) => githubUrlRewriter.value(url);
const onCardClick = (event: MouseEvent) => {
  if (!props.openOnCardClick || props.titleDisabled) return;
  const target = event.target as HTMLElement;
  if (target.closest('button, a, .studio-card-actions') || window.getSelection()?.toString()) return;
  emit('open');
};
</script>
<style src="@/assets/styles/studio-cards.scss" lang="scss"></style>
