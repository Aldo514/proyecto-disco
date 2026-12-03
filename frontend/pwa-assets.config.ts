import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config"

// Genera los PNG (64, 192, 512, maskable 512, apple-touch 180) a partir de public/pwa-icon.svg.
// Se ejecuta a mano con `npm run generate-pwa-assets`; los PNG se versionan en public/.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // El SVG ya trae fondo y margen propios: no añadimos relleno extra.
    maskable: { ...minimal2023Preset.maskable, padding: 0 },
    apple: { ...minimal2023Preset.apple, padding: 0 },
  },
  images: ["public/pwa-icon.svg"],
})
