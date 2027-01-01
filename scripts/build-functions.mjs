import { readdirSync } from 'node:fs'
import { build } from 'esbuild'

const names = readdirSync('functions')
  .filter((file) => /^karenda-.*\.ts$/.test(file))
  .map((file) => file.replace(/\.ts$/, ''))

// One self-contained file per function keeps deployments independent from
// imports that live outside supabase/functions. The edge runtime resolves npm:.
await Promise.all(
  names.map((name) =>
    build({
      bundle: true,
      external: ['npm:*'],
      format: 'esm',
      logLevel: 'warning',
      outfile: `supabase/functions/${name}/index.js`,
      platform: 'neutral',
      mainFields: ['module', 'main'],
      stdin: {
        contents: `import handler from './functions/${name}.ts'\nDeno.serve(handler)\n`,
        resolveDir: process.cwd(),
      },
    }),
  ),
)

console.log(`Funciones empaquetadas: ${names.length}.`)
