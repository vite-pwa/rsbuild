<script setup lang="ts">
import { pwaInfo } from 'virtual:pwa-info'

console.log(pwaInfo)

if (import.meta.env.PUBLIC_USE_VIRTUAL_SW) {
  import('virtual:pwa-register/vue').then(({
    useRegisterSW }) => useRegisterSW({
        onRegisteredSW(url) {
          console.log('onRegisteredSW', url)
        },
    })
  )
}
</script>
<template>
  <div class="content">
    <h1>Rsbuild with Vue</h1>
    <p>Start building amazing things with Rsbuild.</p>
  </div>
</template>

<style scoped>
.content {
  display: flex;
  min-height: 100vh;
  line-height: 1.1;
  text-align: center;
  flex-direction: column;
  justify-content: center;
}

.content h1 {
  font-size: 3.6rem;
  font-weight: 700;
}

.content p {
  font-size: 1.2rem;
  font-weight: 400;
  opacity: 0.5;
}
</style>
