// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  runtimeConfig: {
    public: {
      // Override with NUXT_PUBLIC_API_BASE. 127.0.0.1 rather than localhost: the Rust server binds IPv4 only.
      apiBase: 'http://127.0.0.1:8000/api'
    }
  }
})
