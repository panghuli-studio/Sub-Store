<script setup>
import { aboutLinks } from './about-data.js';
defineProps({environment:{type:Object,default:()=>({version:'未连接'})}});
</script>
<template>
 <section class="about-detail" aria-labelledby="about-title">
  <h2 id="about-title">关于</h2>
  <p>Sub-Store 精简版</p><p>管理订阅、组合订阅与文件，支持节点处理、配置生成、预览和下载。</p>
  <p>前端 2.34.4 · 后端 {{ environment.version }}（示例环境）</p>
  <p>基于 Sub-Store 与 Sub-Store Front-End 开发。</p>
  <div class="about-links"><a v-for="[label,url] in aboutLinks" :key="url" :href="url" target="_blank" rel="noopener noreferrer">{{ label }} ↗</a></div>
 </section>
</template>
<style scoped>
.about-detail{max-width:680px}.about-detail h2{font-size:20px;margin:0 0 24px}.about-detail p{color:var(--muted);line-height:1.8}.about-links{display:grid;gap:var(--s2)}.about-links a{padding:12px 0;color:var(--accent);border-bottom:1px solid var(--line)}
</style>
