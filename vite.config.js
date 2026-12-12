import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    build: {
      chunkSizeWarningLimit: 850,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'three-addons',
                test: /[\\/]node_modules[\\/]three[\\/](?:examples|addons)[\\/]/,
                priority: 30,
              },
              {
                name: 'three-core',
                test: /[\\/]node_modules[\\/]three[\\/]/,
                priority: 25,
              },
              {
                name: 'react-three',
                test: /[\\/]node_modules[\\/]@react-three[\\/]/,
                priority: 20,
              },
              {
                name: 'mediapipe',
                test: /[\\/]node_modules[\\/]@mediapipe[\\/]/,
                priority: 20,
              },
              {
                name: 'react-vendor',
                test: /[\\/]node_modules[\\/](?:react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
                priority: 15,
              },
            ],
          },
        },
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': env.VITE_API_TARGET || 'http://localhost:5050',
      },
    },
  }
})
