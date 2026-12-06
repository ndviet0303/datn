<script setup lang="ts">
const { data: version, error } = await useApi<{ laravel: string }>('/version')
</script>

<template>
  <main>
    <h1>DATN</h1>
    <p v-if="version">API đã kết nối — Laravel Rust {{ version.laravel }}</p>
    <p v-else>Không gọi được API: {{ error?.message }}</p>
  </main>
</template>
