import cors from 'cors'
import express from 'express'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const app = express()
const port = process.env.PORT || 3001
const directory = path.dirname(fileURLToPath(import.meta.url))
const dataFile = path.join(directory, 'data.json')

const defaultProjects = [
  { id: 'PRY-003', name: 'AutoStock', description: 'Proyecto registrado desde QualityHub', status: 'Activo', createdAt: '2026-12-29T12:00:00.000Z' },
  { id: 'PRY-001', name: 'Sistema de gestión comercial PLURAL', description: 'Ventas, inventario y facturación', status: 'Activo', createdAt: '2026-12-20T12:00:00.000Z' },
  { id: 'PRY-002', name: 'Sistema de almacén MOLITEC', description: 'Recepción y despacho de productos', status: 'Activo', createdAt: '2026-12-18T12:00:00.000Z' },
]

app.use(cors())
app.use(express.json())

const seed = {
  cases: [
    { id: 'TC-001', title: 'Inicio de sesión con credenciales válidas', module: 'Autenticación', priority: 'Alta', status: 'Aprobado', owner: 'María López' },
    { id: 'TC-002', title: 'Validación de contraseña incorrecta', module: 'Autenticación', priority: 'Alta', status: 'Aprobado', owner: 'Carlos Ruiz' },
    { id: 'TC-003', title: 'Crear pedido desde el carrito', module: 'Pedidos', priority: 'Alta', status: 'Fallido', owner: 'Ana Pérez' },
    { id: 'TC-004', title: 'Aplicar código promocional válido', module: 'Carrito', priority: 'Media', status: 'Pendiente', owner: 'María López' },
    { id: 'TC-005', title: 'Actualizar datos del perfil', module: 'Cuenta', priority: 'Media', status: 'Aprobado', owner: 'Carlos Ruiz' },
  ],
  executions: [
    { id: 'EX-1048', case: 'TC-001', title: 'Inicio de sesión válido', environment: 'Staging', status: 'Aprobado', date: '28 dic, 10:24' },
    { id: 'EX-1047', case: 'TC-003', title: 'Crear pedido desde el carrito', environment: 'Staging', status: 'Fallido', date: '28 dic, 09:51' },
    { id: 'EX-1046', case: 'TC-004', title: 'Código promocional válido', environment: 'QA', status: 'Pendiente', date: '27 dic, 16:30' },
    { id: 'EX-1045', case: 'TC-005', title: 'Actualizar datos del perfil', environment: 'QA', status: 'Aprobado', date: '27 dic, 15:12' },
  ],
  defects: [
    { id: 'BUG-124', title: 'Pedido duplicado al confirmar rápidamente', priority: 'Crítica', status: 'Abierto', assignee: 'Equipo Backend' },
    { id: 'BUG-119', title: 'Mensaje de error no visible en móvil', priority: 'Alta', status: 'En progreso', assignee: 'Ana Pérez' },
    { id: 'BUG-115', title: 'Cupón no aplicado al cambiar dirección', priority: 'Media', status: 'Resuelto', assignee: 'Carlos Ruiz' },
  ],
}

async function readData() {
  try {
    const data = JSON.parse(await readFile(dataFile, 'utf8'))
    return { projects: data.projects || defaultProjects, cases: data.cases || [], executions: data.executions || [], defects: data.defects || [] }
  } catch {
    const initialData = { projects: defaultProjects, ...seed }
    await writeFile(dataFile, JSON.stringify(initialData, null, 2), 'utf8')
    return initialData
  }
}

async function writeData(data) {
  await writeFile(dataFile, JSON.stringify(data, null, 2), 'utf8')
}

function nextId(items, prefix, digits = 3) {
  const numbers = items
    .map((item) => Number(String(item.id).match(/\d+$/)?.[0] || 0))
  return `${prefix}-${String(Math.max(0, ...numbers) + 1).padStart(digits, '0')}`
}

for (const collection of ['cases', 'executions', 'defects']) {
  app.get(`/api/${collection}`, async (_request, response) => {
    const data = await readData()
    response.json(data[collection])
  })

  app.post(`/api/${collection}`, async (request, response) => {
    const data = await readData()
    const prefixes = { cases: 'TC', executions: 'EX', defects: 'BUG' }
    const digits = collection === 'executions' ? 4 : 3
    const item = { ...request.body, id: nextId(data[collection], prefixes[collection], digits) }
    data[collection].push(item)
    await writeData(data)
    response.status(201).json(item)
  })

  app.put(`/api/${collection}/:id`, async (request, response) => {
    const data = await readData()
    const index = data[collection].findIndex((item) => item.id === request.params.id)
    if (index === -1) return response.status(404).json({ error: 'Registro no encontrado' })
    data[collection][index] = { ...data[collection][index], ...request.body, id: request.params.id }
    await writeData(data)
    response.json(data[collection][index])
  })

  app.delete(`/api/${collection}/:id`, async (request, response) => {
    const data = await readData()
    const before = data[collection].length
    data[collection] = data[collection].filter((item) => item.id !== request.params.id)
    if (data[collection].length === before) return response.status(404).json({ error: 'Registro no encontrado' })
    await writeData(data)
    response.status(204).send()
  })
}

app.get('/api/state', async (_request, response) => {
  response.json(await readData())
})

app.put('/api/state', async (request, response) => {
  const state = request.body
  const collections = ['projects', 'cases', 'executions', 'defects']
  if (!state || collections.some((collection) => !Array.isArray(state[collection]))) {
    return response.status(400).json({ error: 'El estado debe incluir todas las colecciones como arreglos' })
  }
  await writeData(Object.fromEntries(collections.map((collection) => [collection, state[collection]])))
  response.json(state)
})

app.get('/api/health', (_request, response) => response.json({ ok: true }))

app.listen(port, () => console.log(`QA API listening on http://localhost:${port}`))
