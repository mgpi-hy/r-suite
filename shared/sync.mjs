import { copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const source = fileURLToPath(new URL('.', import.meta.url))
const apps = ['radish', 'recount', 'reflex', 'resound', 'riposte'].map(app => resolve(source, '..', app))
if (process.argv[2]) apps.push(resolve(process.argv[2]))
for (const app of apps) {
  for (const file of ['TuiShell.tsx', 'themes.ts']) copyFileSync(resolve(source, file), resolve(app, 'src/components', file))
  copyFileSync(resolve(source, 'project.css'), resolve(app, 'src/project.css'))
}
