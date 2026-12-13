import { createHash, randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'csv-parse'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = path.resolve(root, 'data')
const outputPath = path.resolve(root, 'public/data/gpbm-dashboard.json')
const metricIds = [
  'credits',
  'deposits',
  'sfsDebt',
  'otherDeposits',
  'checking',
  'checkingMre',
  'savings',
  'savingsMre',
  'current',
  'term',
  'termIndividuals',
  'cashBonds',
  'termMre',
  'termCompanies',
  'repoOvernight',
  'repoTerm',
  'fxDeposits',
  'convertibleDeposits',
  'clientGross',
  'sfsGross',
  'clientNpl',
  'clientProvisions',
  'otherCredits',
  'creditRepos',
  'realEstate',
  'consumer',
  'equipment',
  'development',
  'homebuyers',
  'treasury',
  'debitChecking',
  'debitCurrent',
  'exports',
  'imports',
]
const optionalMetricIds = new Set(['checkingMre'])

async function resolveSourcePath() {
  if (process.env.GPBM_CSV_PATH) return path.resolve(root, process.env.GPBM_CSV_PATH)
  let files = []
  try {
    files = await readdir(dataDir)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  const monthlyFiles = files.flatMap((name) => {
    const match = /^GPBM_DATA_(0[1-9]|1[0-2])_(\d{4})\.csv$/i.exec(name)
    return match ? [{ name, month: Number(match[1]), year: Number(match[2]) }] : []
  }).sort((left, right) => right.year - left.year || right.month - left.month)

  if (monthlyFiles.length) return path.join(dataDir, monthlyFiles[0].name)
  return path.join(dataDir, 'GPBM_DATA.csv')
}

const sourcePath = await resolveSourcePath()
const namedMonth = /^GPBM_DATA_(0[1-9]|1[0-2])_(\d{4})\.csv$/i.exec(path.basename(sourcePath))
const expectedLatestPeriod = namedMonth ? `${namedMonth[2]}-${namedMonth[1]}` : null
const entries = new Map(metricIds.map((id) => [id, new Map()]))
const entities = new Map()
const periods = new Set()
const rowCounts = Object.fromEntries(metricIds.map((id) => [id, 0]))
let recordNumber = 1

async function sha256File(filePath) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(filePath)) hash.update(chunk)
  return hash.digest('hex')
}

function requireText(value, field, rowNumber) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Enregistrement ${rowNumber} : ${field} est vide.`)
  return value.trim()
}

function parseAmount(value, rowNumber) {
  if (value == null || value.trim() === '') return null
  const amount = Number(value.trim())
  if (!Number.isFinite(amount)) throw new Error(`Enregistrement ${rowNumber} : montant invalide « ${value} ».`)
  return amount
}

const parser = parse({
  bom: true,
  columns: true,
  skip_empty_lines: true,
  trim: false,
})
const source = createReadStream(sourcePath)
source.on('error', (error) => parser.destroy(error))
source.pipe(parser)

try {
  for await (const row of parser) {
    recordNumber += 1
    const code = requireText(row.Code_Rubrique, 'Code_Rubrique', recordNumber)
    if (!metricIds.includes(code)) continue

    const id = requireText(row.ID_Banque, 'ID_Banque', recordNumber)
    const label = requireText(row.Banque, 'Banque', recordNumber)
    const kind = row.Type_Entite === 'Secteur' ? 'sector' : row.Type_Entite === 'Banque' ? 'institution' : null
    if (!kind) throw new Error(`Enregistrement ${recordNumber} : Type_Entite inconnu « ${row.Type_Entite} ».`)
    if ((id === 'Secteur Bancaire') !== (kind === 'sector')) throw new Error(`Enregistrement ${recordNumber} : le secteur bancaire doit rester un agrégat distinct.`)
    const knownEntity = entities.get(id)
    if (knownEntity && (knownEntity.label !== label || knownEntity.kind !== kind)) {
      throw new Error(`Enregistrement ${recordNumber} : identité contradictoire pour « ${id} ».`)
    }
    entities.set(id, { id, label, kind })

    const sourceDate = requireText(row.Date, 'Date', recordNumber)
    const parsedDate = new Date(`${sourceDate}T00:00:00Z`)
    if (!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(sourceDate) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== sourceDate) {
      throw new Error(`Enregistrement ${recordNumber} : date non conforme « ${sourceDate} ».`)
    }
    const period = sourceDate.slice(0, 7)
    const unit = requireText(row.Unite, 'Unite', recordNumber)
    if (unit !== 'MDH') throw new Error(`Enregistrement ${recordNumber} : unité inattendue « ${unit} » pour ${code}.`)

    const byBank = entries.get(code)
    if (!byBank.has(id)) byBank.set(id, new Map())
    const byPeriod = byBank.get(id)
    if (byPeriod.has(period)) throw new Error(`Doublon ${code} / ${id} / ${period} dans la source.`)
    byPeriod.set(period, { value: parseAmount(row.Valeur, recordNumber), row: recordNumber })
    periods.add(period)
    rowCounts[code] += 1
  }
} catch (error) {
  console.error(`Préparation GPBM interrompue : ${error.message}`)
  process.exitCode = 1
  throw error
}

const sortedPeriods = [...periods].sort()
const sortedEntities = [...entities.values()].sort((a, b) => {
  if (a.kind !== b.kind) return a.kind === 'institution' ? -1 : 1
  return a.label.localeCompare(b.label, 'fr')
})
if (!sortedPeriods.length) throw new Error('Aucune période GPBM exploitable dans le CSV.')
if (expectedLatestPeriod && sortedPeriods.at(-1) !== expectedLatestPeriod) {
  throw new Error(`Le fichier ${path.basename(sourcePath)} doit contenir des données jusqu’à ${expectedLatestPeriod}, mais sa dernière période est ${sortedPeriods.at(-1)}.`)
}
if (!sortedEntities.some((entity) => entity.kind === 'institution')) throw new Error('Aucune banque GPBM trouvée.')
if (!sortedEntities.some((entity) => entity.id === 'Secteur Bancaire' && entity.kind === 'sector')) throw new Error('Agrégat Secteur Bancaire absent.')

const indicators = Object.fromEntries(metricIds.map((code) => {
  const byBank = entries.get(code)
  if (!rowCounts[code] && !optionalMetricIds.has(code)) throw new Error(`La rubrique GPBM « ${code} » est absente.`)
  const values = {}
  const sourceRows = {}
  for (const entity of sortedEntities) {
    const sourceSeries = byBank.get(entity.id)
    if (!sourceSeries && !optionalMetricIds.has(code)) throw new Error(`Série ${code} / ${entity.id} absente.`)
    values[entity.id] = sortedPeriods.map((period) => sourceSeries?.get(period)?.value ?? null)
    sourceRows[entity.id] = sortedPeriods.map((period) => sourceSeries?.get(period)?.row ?? null)
  }
  return [code, { values, sourceRows }]
}))

const payload = {
  schemaVersion: 2,
  source: path.basename(sourcePath),
  sha256: await sha256File(sourcePath),
  unit: 'MDH',
  periods: sortedPeriods,
  banks: sortedEntities,
  indicators,
  sourceRows: recordNumber - 1,
  includedRows: rowCounts,
}

await mkdir(path.dirname(outputPath), { recursive: true })
const temporaryPath = `${outputPath}.${randomUUID()}.tmp`
await writeFile(temporaryPath, JSON.stringify(payload), 'utf8')
try {
  await rename(temporaryPath, outputPath)
} catch (error) {
  if (process.platform !== 'win32' || !['EPERM', 'EEXIST', 'EACCES'].includes(error.code)) throw error
  await rm(outputPath, { force: true })
  await rename(temporaryPath, outputPath)
}
console.log(`GPBM prêt : ${sortedPeriods.length} mois, ${sortedEntities.length - 1} banques, ${recordNumber - 1} enregistrements source.`)
console.log(`Source sélectionnée : ${path.basename(sourcePath)} · dernière période ${sortedPeriods.at(-1)}.`)
console.log(`Rubriques intégrées : ${metricIds.map((id) => `${id}=${rowCounts[id]}`).join(', ')}`)
console.log(`SHA-256 : ${payload.sha256}`)
