<template>
  <StudioToolbar v-if="['/subs', '/files'].includes(route.path)" />
</template>
<script setup lang="ts">
import { useRoute } from "vue-router";
import StudioToolbar from "@/components/studio/StudioToolbar.vue";
const route = useRoute();
</script>
