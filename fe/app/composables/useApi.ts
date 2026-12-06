export const useApi = createUseFetch((currentOptions) => {
  const config = useRuntimeConfig()

  return {
    ...currentOptions,
    baseURL: currentOptions.baseURL ?? config.public.apiBase
  }
})
