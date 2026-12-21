import {defineConfig} from 'vite'

export default defineConfig({
  base:'./',
  build:{chunkSizeWarningLimit:800},
  preview:{allowedHosts:process.env.CODEX_PREVIEW_HOST?[process.env.CODEX_PREVIEW_HOST]:[]}
})
