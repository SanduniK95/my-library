import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#efe5cf' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#efe5cf' } },
  },
  images: ['public/icon.svg'],
});
