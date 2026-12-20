import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // The logo already fills its square with a background, so no extra padding is needed.
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#1e293b' } },
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: '#1e293b' } },
  },
  images: ['public/logo.svg'],
})
