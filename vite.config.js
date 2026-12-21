import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    react()
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)/
            },
            {
              name: 'vendor-supabase',
              test: /node_modules[\\/]@supabase/
            },
            {
              name: 'vendor-icons',
              test: /node_modules[\\/]lucide-react/
            }
          ]
        }
      }
    }
  }
})
