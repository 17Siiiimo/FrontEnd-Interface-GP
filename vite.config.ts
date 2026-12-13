import { spawn } from 'node:child_process'
import { existsSync, watch as watchDirectory, type FSWatcher } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDirectory = path.resolve(__dirname, 'data')
const prepareDataScript = path.resolve(__dirname, 'scripts/prepare-gpbm-data.mjs')
const gpbmFileName = /^GPBM_DATA(?:_(?:0[1-9]|1[0-2])_\d{4})?\.csv$/i

function gpbmAutoRefresh(): Plugin {
  let watcher: FSWatcher | undefined
  let server: ViteDevServer | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let requestedFile: string | undefined
  let preparing = false
  let changedWhilePreparing = false

  const wait = (duration: number) => new Promise((resolve) => setTimeout(resolve, duration))

  async function waitUntilFileIsStable(filePath: string) {
    let previousSize = -1
    let stableChecks = 0
    for (let attempt = 0; attempt < 40; attempt++) {
      const current = await stat(filePath)
      if (current.isFile() && current.size > 0 && current.size === previousSize) stableChecks++
      else stableChecks = 0
      if (stableChecks >= 2) return
      previousSize = current.size
      await wait(500)
    }
    throw new Error(`Le fichier ${path.basename(filePath)} n’a pas fini d’être copié.`)
  }

  function prepareData() {
    return new Promise<void>((resolve, reject) => {
      const child = spawn(process.execPath, [prepareDataScript], { cwd: __dirname, env: process.env, stdio: 'inherit' })
      child.once('error', reject)
      child.once('close', (code, signal) => {
        if (code === 0) resolve()
        else reject(new Error(`Le traitement GPBM a échoué (${signal ?? `code ${code}`}).`))
      })
    })
  }

  function scheduleRefresh(fileName?: string) {
    if (fileName && gpbmFileName.test(fileName)) requestedFile = fileName
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { void refreshData() }, 400)
  }

  async function refreshData() {
    if (preparing) {
      changedWhilePreparing = true
      return
    }
    preparing = true
    changedWhilePreparing = false
    const changedFile = requestedFile
    requestedFile = undefined
    try {
      if (changedFile) await waitUntilFileIsStable(path.join(dataDirectory, changedFile))
      await prepareData()
      server?.config.logger.info(`[GPBM] Données actualisées depuis ${changedFile ?? 'le fichier mensuel le plus récent'}.`)
      server?.ws.send({ type: 'full-reload', path: '*' })
    } catch (error) {
      server?.config.logger.error(`[GPBM] Actualisation annulée : ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      preparing = false
      if (changedWhilePreparing || requestedFile) scheduleRefresh(requestedFile)
    }
  }

  return {
    name: 'analysecih-gpbm-auto-refresh',
    configureServer(devServer) {
      if (!existsSync(dataDirectory)) return
      server = devServer
      watcher = watchDirectory(dataDirectory, (_event, fileName) => {
        const name = fileName?.toString()
        if (!name || gpbmFileName.test(name)) scheduleRefresh(name)
      })
      watcher.on('error', (error) => server?.config.logger.error(`[GPBM] Surveillance du dossier data impossible : ${error.message}`))
      devServer.httpServer?.once('close', () => {
        if (timer) clearTimeout(timer)
        watcher?.close()
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
  plugins: [react(), gpbmAutoRefresh()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'src/shared'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: env.DEV_API_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  }
})
