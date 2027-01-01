import { RouterProvider } from 'react-router-dom'
import { isBackendConfigured } from '../lib/backend/client.ts'
import { BrandMark } from '../components/layout/BrandMark.tsx'
import { appRouter } from './routes.tsx'

function ConfigurationPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-6 py-12 text-ink">
      <section aria-labelledby="configuration-title" className="w-full max-w-xl">
        <BrandMark />
        <h1
          className="mt-8 text-title font-semibold leading-9"
          id="configuration-title"
        >
          Falta configurar el servidor
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">
          Crea un archivo <code className="font-semibold text-ink">.env.local</code> en
          la raíz del proyecto con la URL y la clave publicable de Supabase. Después
          reinicia el servidor de desarrollo.
        </p>
        <pre className="mt-5 overflow-x-auto rounded-panel border border-border bg-surface p-4 text-xs leading-6 text-ink">
          <code>
            {
              'VITE_SUPABASE_URL=https://tu-proyecto.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_tu-clave'
            }
          </code>
        </pre>
      </section>
    </main>
  )
}

function App() {
  if (!isBackendConfigured) {
    return <ConfigurationPage />
  }

  return <RouterProvider router={appRouter} />
}

export default App
