import { useEffect, useRef, useState } from 'react'
import qaTesterImage from './assets/qa-tester.png'
import './App.css'

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: '⌂' },
  { id: 'projects', label: 'Proyectos', icon: '▦' },
  { id: 'cases', label: 'Casos de prueba', icon: '✓' },
  { id: 'executions', label: 'Ejecuciones', icon: '▶' },
  { id: 'defects', label: 'Defectos', icon: '!' },
  { id: 'reports', label: 'Reportes', icon: '▥' },
]

const seed = {
  projects: [
    { id: 'PRY-001', name: 'Sistema de gestión comercial PLURAL', description: 'Ventas, inventario y facturación', status: 'Activo', createdAt: '2026-12-20T12:00:00.000Z' },
    { id: 'PRY-002', name: 'Sistema de almacén MOLITEC', description: 'Recepción y despacho de productos', status: 'Activo', createdAt: '2026-12-18T12:00:00.000Z' },
  ],
  cases: [
    { id: 'TC-001', projectId: 'PRY-001', name: 'Inicio de sesión con credenciales válidas', module: 'Autenticación', preconditions: 'Usuario registrado y activo', steps: '1. Abrir inicio de sesión\n2. Ingresar credenciales\n3. Pulsar Ingresar', expected: 'El usuario accede al panel', obtained: 'Acceso correcto', status: 'Aprobado', priority: 'Alta', responsible: 'María López', createdAt: '2026-12-27T10:24:00.000Z' },
    { id: 'TC-002', projectId: 'PRY-001', name: 'Registrar venta sin stock', module: 'Ventas', preconditions: 'Producto con stock cero', steps: '1. Abrir ventas\n2. Seleccionar producto\n3. Confirmar venta', expected: 'El sistema impide la venta', obtained: 'La venta fue registrada', status: 'Fallido', priority: 'Crítica', responsible: 'Carlos Ruiz', createdAt: '2026-12-26T09:51:00.000Z' },
    { id: 'TC-003', projectId: 'PRY-002', name: 'Registrar recepción de mercancía', module: 'Almacén', preconditions: 'Orden de recepción existente', steps: '1. Buscar orden\n2. Confirmar cantidades\n3. Guardar', expected: 'La recepción queda registrada', obtained: 'Pendiente de ejecución', status: 'Pendiente', priority: 'Media', responsible: 'Ana Pérez', createdAt: '2026-12-22T15:12:00.000Z' },
  ],
  executions: [
    { id: 'EX-1001', caseId: 'TC-001', projectId: 'PRY-001', environment: 'QA', result: 'Aprobado', executor: 'María López', date: '28 dic 2026, 10:24', evidence: '', createdAt: '2026-12-28T10:24:00.000Z' },
    { id: 'EX-1002', caseId: 'TC-002', projectId: 'PRY-001', environment: 'QA', result: 'Fallido', executor: 'Carlos Ruiz', date: '28 dic 2026, 09:51', evidence: '', createdAt: '2026-12-28T09:51:00.000Z' },
  ],
  defects: [
    { id: 'BUG-001', projectId: 'PRY-001', caseId: 'TC-002', title: 'Permite registrar una venta sin stock', description: 'Se completa la venta aunque el producto no tiene disponibilidad', reproduce: '1. Seleccionar producto sin stock\n2. Confirmar venta\n3. Revisar inventario', severity: 'Alta', priority: 'Crítica', status: 'Abierto', responsible: 'Carlos Ruiz', evidence: '', createdAt: '2026-12-27T14:00:00.000Z' },
  ],
}

const storageKey = 'qualityhub-demo-v1'
const activeSectionKey = 'qualityhub-active-section'
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabaseStateUrl = supabaseUrl ? `${supabaseUrl.replace(/\/$/, '')}/rest/v1/app_state` : null
const apiUrl = `${import.meta.env.VITE_API_URL || '/api'}/state`

function getSupabaseHeaders(includeJson = false) {
  const headers = { apikey: supabaseKey }
  if (!String(supabaseKey || '').startsWith('sb_publishable_')) headers.Authorization = `Bearer ${supabaseKey}`
  if (includeJson) headers['Content-Type'] = 'application/json'
  return headers
}

function loadData() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || seed
  } catch {
    return seed
  }
}

function saveLocalData(data) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data))
  } catch {
    // La aplicación sigue funcionando aunque el navegador bloquee el almacenamiento local.
  }
}

function loadActiveSection() {
  try {
    return sessionStorage.getItem(activeSectionKey) || 'dashboard'
  } catch {
    return 'dashboard'
  }
}

async function loadRemoteData() {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 7000)
  try {
    const endpoint = supabaseStateUrl ? `${supabaseStateUrl}?id=eq.qualityhub&select=data` : apiUrl
    const headers = supabaseStateUrl ? getSupabaseHeaders() : {}
    const response = await fetch(endpoint, { signal: controller.signal, cache: 'no-store', headers })
    if (!response.ok) throw new Error(`API ${response.status}`)
    const payload = await response.json()
    const remoteData = supabaseStateUrl ? payload[0]?.data : payload
    if (!remoteData) return null
    if (!remoteData.projects || !remoteData.cases || !remoteData.executions || !remoteData.defects) throw new Error('Respuesta incompleta')
    return remoteData
  } finally {
    window.clearTimeout(timeout)
  }
}

async function saveRemoteData(data, create = false) {
  const endpoint = supabaseStateUrl
    ? `${supabaseStateUrl}${create ? '' : '?id=eq.qualityhub'}`
    : apiUrl
  const headers = supabaseStateUrl
    ? { ...getSupabaseHeaders(true), Prefer: 'resolution=merge-duplicates,return=minimal' }
    : { 'Content-Type': 'application/json' }
  const body = supabaseStateUrl ? { ...(create ? { id: 'qualityhub' } : {}), data, updated_at: new Date().toISOString() } : data
  const response = await fetch(endpoint, { method: supabaseStateUrl ? (create ? 'POST' : 'PATCH') : 'PUT', headers, body: JSON.stringify(body) })
  if (!response.ok) throw new Error(`API ${response.status}`)
}

function mergeData(remoteData, localData) {
  const collections = ['projects', 'cases', 'executions', 'defects']
  return collections.reduce((merged, collection) => {
    const remoteItems = remoteData[collection] || []
    const localItems = localData[collection] || []
    const knownIds = new Set(remoteItems.map((item) => item.id))
    merged[collection] = [...remoteItems, ...localItems.filter((item) => !knownIds.has(item.id))]
    return merged
  }, {})
}

function Status({ value }) {
  const key = String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll(' ', '-')
  return <span className={`status status-${key}`}><i />{value}</span>
}

function nextId(items, prefix) {
  const numbers = items.map((item) => Number(String(item.id).match(/\d+$/)?.[0] || 0))
  return `${prefix}-${String(Math.max(0, ...numbers) + 1).padStart(prefix === 'EX' ? 4 : 3, '0')}`
}

function App() {
  const [data, setData] = useState(loadData)
  const [syncStatus, setSyncStatus] = useState('loading')
  const remoteReady = useRef(false)
  const dataRef = useRef(data)
  const saveQueue = useRef(Promise.resolve())
  const [active, setActive] = useState(loadActiveSection)
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null)
  const [editingRecord, setEditingRecord] = useState(null)
  const [toast, setToast] = useState('')

  useEffect(() => { dataRef.current = data }, [data])
  useEffect(() => {
    try {
      sessionStorage.setItem(activeSectionKey, active)
    } catch {
      // La navegación sigue funcionando aunque sessionStorage esté bloqueado.
    }
  }, [active])

  useEffect(() => {
    let active = true
    loadRemoteData()
      .then(async (remoteData) => {
        if (!active) return
        remoteReady.current = true
        if (remoteData) {
          const mergedData = mergeData(remoteData, dataRef.current)
          setData(mergedData)
          saveLocalData(mergedData)
          await saveRemoteData(mergedData)
        } else {
          await saveRemoteData(dataRef.current, true)
        }
        setSyncStatus('online')
      })
      .catch(() => { if (active) setSyncStatus('offline') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    saveLocalData(data)
    if (!remoteReady.current) return
    const saveTimer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current
        .catch(() => {})
        .then(() => saveRemoteData(data))
        .then(() => setSyncStatus('online'))
        .catch(() => setSyncStatus('offline'))
    }, 150)
    return () => window.clearTimeout(saveTimer)
  }, [data])

  const notify = (message) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2600)
  }

  const refreshData = () => {
    try {
      sessionStorage.setItem(activeSectionKey, active)
    } catch {
      // La recarga sigue funcionando aunque sessionStorage esté bloqueado.
    }
    window.location.reload()
  }

  const createRecord = (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form.entries())
    const collection = modal
    if (editingRecord) {
      setData((current) => ({
        ...current,
        [collection]: current[collection].map((item) => item.id === editingRecord.id ? { ...item, ...values } : item),
      }))
      setEditingRecord(null)
      setModal(null)
      notify('Registro actualizado')
      return
    }
    const item = { ...values }
    if (collection === 'projects') Object.assign(item, { id: nextId(data.projects, 'PRY'), status: values.status || 'Activo' })
    if (collection === 'cases') Object.assign(item, { id: nextId(data.cases, 'TC'), responsible: values.responsible || 'Sin asignar', createdAt: new Date().toISOString() })
    if (collection === 'executions') Object.assign(item, { id: nextId(data.executions, 'EX'), date: new Date().toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), createdAt: new Date().toISOString() })
    if (collection === 'defects') Object.assign(item, { id: nextId(data.defects, 'BUG'), status: values.status || 'Abierto', responsible: values.responsible || 'Sin asignar', createdAt: new Date().toISOString() })
    if (collection === 'projects') item.createdAt = item.createdAt || new Date().toISOString()
    setData((current) => ({ ...current, [collection]: [item, ...current[collection]] }))
    setModal(null)
    notify(`${collection === 'projects' ? 'Proyecto' : collection === 'cases' ? 'Caso' : collection === 'executions' ? 'Ejecución' : 'Defecto'} guardado`)
  }

  const updateRecord = (collection, id, changes) => {
    setData((current) => ({ ...current, [collection]: current[collection].map((item) => item.id === id ? { ...item, ...changes } : item) }))
  }

  const deleteRecord = (collection, id) => {
    setData((current) => ({ ...current, [collection]: current[collection].filter((item) => item.id !== id) }))
    notify('Registro eliminado')
  }

  const titles = {
    dashboard: ['Dashboard', 'Resumen general del ciclo de calidad'],
    projects: ['Proyectos', 'Sistemas registrados para pruebas'],
    cases: ['Casos de prueba', 'Catálogo detallado de pruebas'],
    executions: ['Ejecuciones', 'Resultados de ejecución registrados'],
    defects: ['Defectos', 'Incidencias detectadas durante las pruebas'],
    reports: ['Reportes', 'Documentación y exportaciones'],
  }

  const canCreate = active !== 'dashboard' && active !== 'reports'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><img className="brand-mark" src={qaTesterImage} alt="Tester de calidad" /><div><strong>QualityHub</strong><span>QA Workspace</span></div></div>
        <nav><p className="nav-label">MENÚ PRINCIPAL</p>{navItems.map((item) => <button key={item.id} className={active === item.id ? 'nav-item active' : 'nav-item'} onClick={() => setActive(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}</button>)}</nav>
      </aside>
      <main>
        <header className="topbar"><div className="breadcrumb">Workspace <b>/</b> QualityHub</div><span className="local-pill">{syncStatus === 'online' ? 'Sincronizado' : syncStatus === 'offline' ? 'Modo local' : 'Cargando...'}</span></header>
        <section className="content">
          {active !== 'dashboard' && <div className="page-refresh"><button className="secondary" onClick={refreshData}>↻ Actualizar</button></div>}
          <div className="page-heading"><div><h1>{titles[active][0]}</h1><p>{titles[active][1]}</p></div>{canCreate && <button className="primary" onClick={() => { setEditingRecord(null); setModal(active) }}>+ {active === 'projects' ? 'Nuevo proyecto' : active === 'cases' ? 'Nuevo caso' : active === 'executions' ? 'Nueva ejecución' : 'Nuevo defecto'}</button>}</div>
          {active === 'dashboard' && <Dashboard data={data} onNavigate={setActive} onRefresh={refreshData} />}
          {active === 'projects' && <Projects projects={data.projects} query={query} setQuery={setQuery} onEdit={(project) => { setEditingRecord(project); setModal('projects') }} onDelete={(id) => deleteRecord('projects', id)} />}
          {active === 'cases' && <Cases cases={data.cases} projects={data.projects} query={query} setQuery={setQuery} onEdit={(item) => { setEditingRecord(item); setModal('cases') }} onUpdate={(id, changes) => updateRecord('cases', id, changes)} onDelete={(id) => deleteRecord('cases', id)} />}
          {active === 'executions' && <Executions executions={data.executions} cases={data.cases} projects={data.projects} onEdit={(item) => { setEditingRecord(item); setModal('executions') }} onUpdate={(id, changes) => updateRecord('executions', id, changes)} onDelete={(id) => deleteRecord('executions', id)} />}
          {active === 'defects' && <Defects defects={data.defects} projects={data.projects} onEdit={(item) => { setEditingRecord(item); setModal('defects') }} onUpdate={(id, changes) => updateRecord('defects', id, changes)} onDelete={(id) => deleteRecord('defects', id)} />}
          {active === 'reports' && <Reports data={data} setData={setData} notify={notify} />}
        </section>
      </main>
      {modal && <RecordModal type={modal} data={data} initialItem={editingRecord} onClose={() => { setEditingRecord(null); setModal(null) }} onSubmit={createRecord} />}
      {toast && <div className="toast">✓ {toast}</div>}
    </div>
  )
}

function RecordModal({ type, data, initialItem, onClose, onSubmit }) {
  const [evidence, setEvidence] = useState('')
  const initialProjectId = initialItem?.projectId || data.projects[0]?.id || ''
  const initialCases = data.cases.filter((item) => item.projectId === initialProjectId)
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId)
  const [selectedCaseId, setSelectedCaseId] = useState(initialItem?.caseId || initialCases[0]?.id || '')
  const titles = { projects: initialItem ? 'Editar proyecto' : 'Nuevo proyecto', cases: initialItem ? 'Editar caso de prueba' : 'Nuevo caso de prueba', executions: initialItem ? 'Editar ejecución' : 'Nueva ejecución', defects: initialItem ? 'Editar defecto' : 'Nuevo defecto' }
  const readEvidence = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return
    const objectUrl = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = objectUrl
      await new Promise((resolve, reject) => {
        image.onload = resolve
        image.onerror = reject
      })
      const scale = Math.min(1, 1280 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      setEvidence(canvas.toDataURL('image/jpeg', 0.72))
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  }
  const isProject = type === 'projects'
  const backdropClass = isProject ? 'modal-backdrop project-modal-backdrop' : 'modal-backdrop module-modal-backdrop'
  const drawerClass = isProject ? 'modal wide-modal project-drawer' : 'modal wide-modal module-drawer'

  return <div className={backdropClass} onMouseDown={(event) => event.target === event.currentTarget && onClose()}><form className={drawerClass} onSubmit={onSubmit}>
    <div className="modal-head"><h2>{titles[type]}</h2><button type="button" onClick={onClose}>×</button></div>
    {type === 'defects' && <input type="hidden" name="evidence" value={evidence} />}
    {type === 'projects' && <><label>Nombre del proyecto *<input name="name" required defaultValue={initialItem?.name || ''} placeholder="Ej.: Sistema de ventas" /></label><small className="field-error">Escribe el nombre del proyecto.</small><label>Descripción<textarea name="description" required defaultValue={initialItem?.description || ''} placeholder="Ej.: Registro y control de ventas" rows="3" /></label><label>Estado<select name="status" defaultValue={initialItem?.status || 'Activo'}><option>Activo</option><option>Inactivo</option></select></label></>}
    {type === 'cases' && <><div className="form-grid"><label>Proyecto<select name="projectId" defaultValue={initialItem?.projectId}>{data.projects.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Módulo<input name="module" required defaultValue={initialItem?.module || ''} /></label></div><label>Nombre de la prueba<input name="name" required defaultValue={initialItem?.name || ''} /></label><label>Precondiciones<textarea name="preconditions" rows="2" defaultValue={initialItem?.preconditions || ''} /></label><label>Pasos<textarea name="steps" rows="3" defaultValue={initialItem?.steps || ''} /></label><label>Resultado esperado<textarea name="expected" rows="2" defaultValue={initialItem?.expected || ''} /></label><div className="form-grid"><label>Resultado obtenido<textarea name="obtained" rows="2" defaultValue={initialItem?.obtained || ''} /></label><label>Estado<select name="status" defaultValue={initialItem?.status || 'Pendiente'}><option>Pendiente</option><option>Aprobado</option><option>Fallido</option></select></label></div><label>Responsable<input name="responsible" defaultValue={initialItem?.responsible || 'Sin asignar'} /></label></>}
    {type === 'executions' && <><div className="form-grid"><label>Proyecto<select name="projectId" value={selectedProjectId} onChange={(event) => { const projectId = event.target.value; const projectCases = data.cases.filter((item) => item.projectId === projectId); setSelectedProjectId(projectId); setSelectedCaseId(projectCases[0]?.id || '') }}>{data.projects.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Caso<select name="caseId" required value={selectedCaseId} onChange={(event) => setSelectedCaseId(event.target.value)}>{data.cases.filter((item) => item.projectId === selectedProjectId).map((item) => <option value={item.id} key={item.id}>{item.id} - {item.name}</option>)}{!data.cases.some((item) => item.projectId === selectedProjectId) && <option value="">No hay casos para este proyecto</option>}</select></label></div><div className="form-grid"><label>Ambiente<input name="environment" defaultValue={initialItem?.environment || 'QA'} /></label><label>Ejecutor<input name="executor" required defaultValue={initialItem?.executor || ''} /></label></div><label>Resultado<select name="result" defaultValue={initialItem?.result || 'Pendiente'}><option>Pendiente</option><option>Aprobado</option><option>Fallido</option></select></label></>}
    {type === 'defects' && <><label>Proyecto<select name="projectId" defaultValue={initialItem?.projectId}>{data.projects.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Título / descripción<input name="title" required defaultValue={initialItem?.title || ''} /></label><label>Descripción<textarea name="description" rows="2" defaultValue={initialItem?.description || ''} /></label><label>Pasos para reproducir<textarea name="reproduce" rows="3" defaultValue={initialItem?.reproduce || ''} /></label><div className="form-grid"><label>Severidad<select name="severity" defaultValue={initialItem?.severity || 'Media'}><option>Crítica</option><option>Alta</option><option>Media</option><option>Baja</option></select></label><label>Prioridad<select name="priority" defaultValue={initialItem?.priority || 'Media'}><option>Crítica</option><option>Alta</option><option>Media</option><option>Baja</option></select></label></div><label>Responsable<input name="responsible" defaultValue={initialItem?.responsible || 'Sin asignar'} /></label><label>Evidencia (máx. 2 MB)<input type="file" accept="image/*" onChange={readEvidence} /></label>{evidence && <img className="evidence-preview" src={evidence} alt="Vista previa" />}</>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary" type="submit">{initialItem ? 'Guardar cambios' : (type === 'projects' ? 'Crear proyecto' : 'Guardar')}</button></div>
  </form></div>
}

function Dashboard({ data, onNavigate, onRefresh }) {
  const [projectFilter, setProjectFilter] = useState('all')
  const [period, setPeriod] = useState('all')
  const [listView, setListView] = useState(null)
  const dates = [...data.projects, ...data.cases, ...data.executions, ...data.defects].map((item) => item.createdAt ? new Date(item.createdAt).getTime() : NaN).filter(Number.isFinite)
  const referenceDate = dates.length ? Math.max(...dates) : 0
  const periodMatches = (item) => period === 'all' || !item.createdAt || referenceDate - new Date(item.createdAt).getTime() <= Number(period) * 86400000
  const projectMatches = (item) => projectFilter === 'all' || item.projectId === projectFilter
  const cases = data.cases.filter((item) => projectMatches(item) && periodMatches(item))
  const defects = data.defects.filter((item) => projectMatches(item) && periodMatches(item))
  const executions = data.executions.filter((item) => projectMatches(item) && periodMatches(item))
  const projects = projectFilter === 'all' ? data.projects : data.projects.filter((item) => item.id === projectFilter)
  const approved = cases.filter((item) => item.status === 'Aprobado').length
  const failed = cases.filter((item) => item.status === 'Fallido').length
  const pending = cases.filter((item) => item.status === 'Pendiente').length
  const openDefects = defects.filter((item) => item.status !== 'Resuelto').length
  const total = approved + failed + pending
  const quality = total ? ((approved / total) * 100).toFixed(1) : '0.0'
  const approvedPct = total ? approved / total * 100 : 0
  const failedPct = total ? failed / total * 100 : 0
  const failedCases = cases.filter((item) => item.status === 'Fallido')
  const openDefectRows = defects.filter((item) => item.status !== 'Resuelto')
  const metrics = [[projects.length, 'Proyectos', 'blue', null], [cases.length, 'Casos registrados', 'blue', null], [approved, 'Pruebas aprobadas', 'green', null], [failed, 'Pruebas fallidas', 'red', () => setListView('failed')], [openDefects, 'Defectos abiertos', 'orange', () => setListView('defects')], [`${quality}%`, 'Porcentaje de calidad', 'purple', null]]

  return <>
    <div className="dashboard-filters">
      <button className="secondary dashboard-refresh" onClick={onRefresh}>↻ Actualizar</button>
      <label>Proyecto<select value={projectFilter} onChange={(event) => { setProjectFilter(event.target.value); setListView(null) }}><option value="all">Todos los proyectos</option>{data.projects.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <label>Periodo<select value={period} onChange={(event) => { setPeriod(event.target.value); setListView(null) }}><option value="all">Todo</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option></select></label>
    </div>
    <div className="metrics six">{metrics.map(([value, label, tone, action]) => action ? <button className="metric metric-action" onClick={action} key={label}><div className={`metric-icon ${tone}`}>{tone === 'red' ? '×' : tone === 'orange' ? '!' : '✓'}</div><div><span>{label}</span><strong>{value}</strong></div></button> : <article className="metric" key={label}><div className={`metric-icon ${tone}`}>{tone === 'red' ? '×' : tone === 'orange' ? '!' : '✓'}</div><div><span>{label}</span><strong>{value}</strong></div></article>)}</div>
    {listView && <article className="panel dashboard-list"><div className="panel-heading"><div><h2>{listView === 'failed' ? 'Casos fallidos' : 'Defectos abiertos'}</h2><p>{listView === 'failed' ? `${failedCases.length} registros` : `${openDefectRows.length} registros`}</p></div><button className="text-btn" onClick={() => setListView(null)}>Cerrar ×</button></div>{listView === 'failed' ? failedCases.map((item) => <div className="attention-row" key={item.id}><strong>{item.id}</strong><span>{item.name}</span><b>{item.responsible || 'Sin asignar'}</b></div>) : openDefectRows.map((item) => <div className="attention-row" key={item.id}><strong>{item.id}</strong><span>{item.title}</span><em>{item.severity || 'Sin severidad'}</em><b>{item.responsible || 'Sin asignar'}</b></div>)}</article>}
    <div className="dashboard-grid">
      <article className="panel chart-panel"><div className="panel-heading"><div><h2>Resumen de pruebas</h2><p>Distribución según resultados</p></div></div><div className="quality-bars">{[['Aprobados', approved, '#55b68a'], ['Fallidos', failed, '#ed7773'], ['Pendientes', pending, '#f1b85b']].map(([label, value, color]) => <div className="quality-bar" key={label}><span>{label}</span><div><i style={{ width: `${total ? value / total * 100 : 0}%`, background: color }} /></div><b>{value}</b></div>)}</div></article>
      <article className="panel donut-panel"><div className="panel-heading"><h2>Estado de casos</h2></div><div className="dashboard-donut" style={{ background: total ? `conic-gradient(#55b68a 0 ${approvedPct}%, #ed7773 ${approvedPct}% ${approvedPct + failedPct}%, #f1b85b ${approvedPct + failedPct}% 100%)` : '#edf0f5' }}><div><strong>{total}</strong><span>casos</span></div></div><div className="legend"><span><i className="green-dot" />Aprobados <b>{approved}</b></span><span><i className="red-dot" />Fallidos <b>{failed}</b></span><span><i className="yellow-dot" />Pendientes <b>{pending}</b></span></div></article>
    </div>
    <article className="panel attention-panel"><div className="panel-heading"><div><h2>Requiere atención</h2><p>Casos fallidos y defectos abiertos</p></div></div><div className="attention-columns"><div><h3>Casos fallidos</h3>{failedCases.length ? failedCases.map((item) => <div className="attention-row" key={item.id}><strong>{item.id}</strong><span>{item.name}</span><b>{item.responsible || 'Sin asignar'}</b></div>) : <p className="empty-inline">Sin casos fallidos</p>}</div><div><h3>Defectos abiertos</h3>{openDefectRows.length ? openDefectRows.map((item) => <div className="attention-row" key={item.id}><strong>{item.id}</strong><span>{item.title}</span><em>{item.severity || 'Sin severidad'}</em><b>{item.responsible || 'Sin asignar'}</b></div>) : <p className="empty-inline">Sin defectos abiertos</p>}</div></div></article>
    <article className="panel recent"><div className="panel-heading"><div><h2>Actividad reciente</h2><p>Últimas ejecuciones</p></div><button className="text-btn" onClick={() => onNavigate('executions')}>Ver todas →</button></div><table><thead><tr><th>Caso</th><th>Ambiente</th><th>Resultado</th><th>Ejecutor</th><th>Fecha</th></tr></thead><tbody>{executions.slice(0, 5).map((item) => <tr key={item.id}><td><strong>{item.caseId}</strong></td><td>{item.environment}</td><td><Status value={item.result} /></td><td>{item.executor}</td><td>{item.date}</td></tr>)}</tbody></table></article>
  </>
}

function Projects({ projects, query, setQuery, onEdit, onDelete }) {
  const rows = projects.filter((item) => `${item.id} ${item.name} ${item.description}`.toLowerCase().includes(query.toLowerCase()))
  return <article className="panel table-panel projects-panel"><div className="table-toolbar projects-search"><div className="search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar proyectos..." /></div></div><table><thead><tr><th>Código</th><th>Proyecto</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><strong>{item.id}</strong></td><td>{item.name}</td><td><Status value={item.status} /></td><td><div className="table-actions"><button className="edit-btn" onClick={() => onEdit(item)}>Editar</button><button className="delete-btn" onClick={() => onDelete(item.id)}>Eliminar</button></div></td></tr>)}</tbody></table></article>
}

function Cases({ cases, projects, query, setQuery, onEdit, onUpdate, onDelete }) {
  const rows = cases.filter((item) => `${item.id} ${item.name} ${item.module}`.toLowerCase().includes(query.toLowerCase()))
  return <article className="panel table-panel"><div className="table-toolbar"><div className="search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar casos..." /></div></div><div className="table-scroll"><table><thead><tr><th>Código</th><th>Caso</th><th>Proyecto</th><th>Módulo</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><strong>{item.id}</strong></td><td>{item.name}</td><td>{projects.find((project) => project.id === item.projectId)?.name || item.projectId}</td><td>{item.module}</td><td><select className="inline-status" value={item.status} onChange={(event) => onUpdate(item.id, { status: event.target.value })}><option>Pendiente</option><option>Aprobado</option><option>Fallido</option></select></td><td><div className="table-actions"><button className="edit-btn" onClick={() => onEdit(item)}>Editar</button><button className="delete-btn" onClick={() => onDelete(item.id)}>Eliminar</button></div></td></tr>)}</tbody></table></div></article>
}

function Executions({ executions, cases, projects, onEdit, onUpdate, onDelete }) {
  return <article className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>Código</th><th>Caso</th><th>Proyecto</th><th>Ambiente</th><th>Resultado</th><th>Ejecutor</th><th>Fecha</th><th>Acciones</th></tr></thead><tbody>{executions.map((item) => <tr key={item.id}><td><strong>{item.id}</strong></td><td>{cases.find((test) => test.id === item.caseId)?.name || item.caseId}</td><td>{projects.find((project) => project.id === item.projectId)?.name || item.projectId}</td><td>{item.environment}</td><td><select className="inline-status" value={item.result} onChange={(event) => onUpdate(item.id, { result: event.target.value })}><option>Pendiente</option><option>Aprobado</option><option>Fallido</option></select></td><td>{item.executor}</td><td>{item.date}</td><td><div className="table-actions"><button className="edit-btn" onClick={() => onEdit(item)}>Editar</button><button className="delete-btn" onClick={() => onDelete(item.id)}>Eliminar</button></div></td></tr>)}</tbody></table></div></article>
}

function Defects({ defects, projects, onEdit, onUpdate, onDelete }) {
  return <article className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>Código</th><th>Defecto</th><th>Proyecto</th><th>Severidad</th><th>Prioridad</th><th>Estado</th><th>Evidencia</th><th>Acciones</th></tr></thead><tbody>{defects.map((item) => <tr key={item.id}><td><strong>{item.id}</strong></td><td>{item.title}</td><td>{projects.find((project) => project.id === item.projectId)?.name || item.projectId}</td><td>{item.severity}</td><td>{item.priority}</td><td><select className="inline-status" value={item.status} onChange={(event) => onUpdate(item.id, { status: event.target.value })}><option>Abierto</option><option>En progreso</option><option>Resuelto</option></select></td><td>{item.evidence ? 'Sí' : 'No'}</td><td><div className="table-actions"><button className="edit-btn" onClick={() => onEdit(item)}>Editar</button><button className="delete-btn" onClick={() => onDelete(item.id)}>Eliminar</button></div></td></tr>)}</tbody></table></div></article>
}

async function exportExcel(data) {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Casos')
  sheet.columns = [{ header: 'Código', key: 'id', width: 12 }, { header: 'Caso', key: 'name', width: 38 }, { header: 'Proyecto', key: 'projectId', width: 16 }, { header: 'Módulo', key: 'module', width: 18 }, { header: 'Estado', key: 'status', width: 14 }]
  data.cases.forEach((item) => sheet.addRow(item))
  const defects = workbook.addWorksheet('Defectos')
  defects.columns = [{ header: 'Código', key: 'id', width: 12 }, { header: 'Título', key: 'title', width: 38 }, { header: 'Severidad', key: 'severity', width: 16 }, { header: 'Prioridad', key: 'priority', width: 16 }, { header: 'Estado', key: 'status', width: 16 }]
  data.defects.forEach((item) => defects.addRow(item))
  const buffer = await workbook.xlsx.writeBuffer()
  downloadBlob(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'qualityhub-matriz.xlsx')
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

async function exportPdf(data) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF()
  pdf.setFontSize(18)
  pdf.text('Reporte de QualityHub', 14, 20)
  pdf.setFontSize(11)
  pdf.text(`Proyectos: ${data.projects.length}`, 14, 32)
  pdf.text(`Casos: ${data.cases.length}`, 14, 39)
  pdf.text(`Aprobados: ${data.cases.filter((item) => item.status === 'Aprobado').length}`, 14, 46)
  pdf.text(`Fallidos: ${data.cases.filter((item) => item.status === 'Fallido').length}`, 14, 53)
  pdf.text(`Defectos abiertos: ${data.defects.filter((item) => item.status !== 'Resuelto').length}`, 14, 60)
  pdf.text('Casos de prueba:', 14, 72)
  data.cases.forEach((item, index) => pdf.text(`${item.id} - ${item.name} (${item.status})`, 14, 82 + index * 7))
  pdf.save('qualityhub-reporte.pdf')
}

async function exportDefectsPdf(data) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF()
  pdf.setFontSize(18)
  pdf.text('Reporte de defectos', 14, 20)
  pdf.setFontSize(11)
  pdf.text(`Defectos: ${data.defects.length}`, 14, 32)
  pdf.text(`Abiertos: ${data.defects.filter((item) => item.status !== 'Resuelto').length}`, 14, 39)
  data.defects.forEach((item, index) => pdf.text(`${item.id} - ${item.title} (${item.status})`, 14, 51 + index * 7))
  pdf.save('qualityhub-defectos.pdf')
}

async function exportCasesPdf(data) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF()
  pdf.setFontSize(18)
  pdf.text('Reporte de casos de prueba', 14, 20)
  pdf.setFontSize(10)
  pdf.text(`Casos incluidos: ${data.cases.length}`, 14, 30)
  let y = 42
  data.cases.forEach((item) => {
    if (y > 260) { pdf.addPage(); y = 20 }
    pdf.setFont(undefined, 'bold')
    pdf.text(`${item.id} - ${item.name}`, 14, y)
    y += 7
    pdf.setFont(undefined, 'normal')
    const fields = [
      `Proyecto: ${item.projectId || '-'}`,
      `Modulo: ${item.module || '-'}`,
      `Estado: ${item.status || '-'}`,
      `Precondiciones: ${item.preconditions || '-'}`,
      `Pasos: ${item.steps || '-'}`,
      `Resultado esperado: ${item.expected || '-'}`,
      `Resultado obtenido: ${item.obtained || '-'}`,
    ]
    fields.forEach((field) => {
      const lines = pdf.splitTextToSize(field, 180)
      pdf.text(lines, 14, y)
      y += lines.length * 5 + 2
      if (y > 275) { pdf.addPage(); y = 20 }
    })
    y += 5
  })
  pdf.save('qualityhub-casos.pdf')
}

function ReportPreview({ type, data, onClose, onDownload }) {
  const titles = { execution: 'Vista previa - Reporte de ejecución', cases: 'Vista previa - Reporte de casos', defects: 'Vista previa - Reporte de defectos' }
  const approved = data.cases.filter((item) => item.status === 'Aprobado').length
  const failed = data.cases.filter((item) => item.status === 'Fallido').length
  const pending = data.cases.filter((item) => item.status === 'Pendiente').length
  const openDefects = data.defects.filter((item) => item.status !== 'Resuelto').length
  const highSeverity = data.defects.filter((item) => ['Crítica', 'Alta'].includes(item.severity)).length
  const dateValues = [...data.projects, ...data.cases, ...data.executions, ...data.defects].map((item) => item.createdAt ? new Date(item.createdAt).getTime() : 0).filter(Boolean)
  const today = dateValues.length
    ? new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(Math.max(...dateValues)))
    : '28/12/2026'

  return <div className="preview-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="preview-modal report-preview-modal" role="dialog" aria-modal="true" aria-label={titles[type]}>
      <div className="preview-head"><h2>{titles[type]}</h2><button type="button" onClick={onClose}>×</button></div>
      <div className="preview-document">
        {type === 'execution' && <>
          <div className="document-title"><div><small>QualityHub</small><h1>Reporte de ejecución de pruebas</h1></div></div><div className="document-rule" />
          <p className="report-filter-line">Alcance: proyectos seleccionados | Filtros: todos | Generado: {today}</p>
          <h3>Resumen</h3>
          <div className="execution-summary"><div><strong>{data.cases.length}</strong><span>Casos</span></div><div><strong>{approved}</strong><span>Aprobados</span></div><div><strong>{failed}</strong><span>Fallidos</span></div><div><strong>{pending}</strong><span>Pendientes</span></div><div><strong>{openDefects}</strong><span>Defectos abiertos</span></div></div>
          <h3>Distribución de resultados</h3>
          <div className="result-distribution">{['Aprobado', 'Fallido', 'Pendiente'].map((status) => { const count = data.cases.filter((item) => item.status === status).length; const percent = data.cases.length ? count / data.cases.length * 100 : 0; return <div className="distribution-row" key={status}><span>{status === 'Aprobado' ? 'Aprobados' : status === 'Fallido' ? 'Fallidos' : 'Pendientes'}</span><div><i className={status.toLowerCase()} style={{ width: `${percent}%` }} /></div><b>{count}</b></div> })}</div>
          <h3>Casos de prueba</h3>
          <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Código</th><th>Caso</th><th>Módulo</th><th>Estado</th></tr></thead><tbody>{data.cases.map((item) => <tr key={item.id}><td>{item.id}</td><td>{item.name}</td><td>{item.module || '-'}</td><td><span className={`report-status ${String(item.status).toLowerCase()}`}>{item.status}</span></td></tr>)}</tbody></table></div>
          <h3>Conclusión</h3><p className="report-conclusion">{failed ? `La ejecución presenta ${failed} caso${failed === 1 ? '' : 's'} fallido${failed === 1 ? '' : 's'} y requiere revisión antes de continuar.` : 'La ejecución no presenta casos fallidos dentro de los datos filtrados.'}</p>
        </>}
        {type === 'cases' && <>
          <div className="document-title"><small>QualityHub</small><h1>Reporte de casos de prueba</h1></div><p className="preview-meta">Datos filtrados · {today}</p><div className="document-rule" />
          {data.cases.map((item) => <article className="case-report" key={item.id}>
            <h2>{item.id} · {item.name}</h2>
            <div className="case-flow">
              <div className="flow-node start"><strong>Inicio</strong><span>{item.projectId || 'Proyecto no asignado'} · {item.module || 'Módulo general'}</span></div>
              <i className="flow-arrow">↓</i>
              <div className="flow-node"><strong>Precondiciones</strong><span>{item.preconditions || 'No especificadas'}</span></div>
              <i className="flow-arrow">↓</i>
              <div className="flow-node steps"><strong>Pasos de ejecución</strong><span>{item.steps || 'No especificados'}</span></div>
              <i className="flow-arrow">↓</i>
              <div className="flow-node"><strong>Resultado esperado</strong><span>{item.expected || '-'}</span></div>
              <i className="flow-arrow">↓</i>
              <div className="flow-node"><strong>Resultado obtenido</strong><span>{item.obtained || '-'}</span></div>
              <i className="flow-arrow">↓</i>
              <div className={`flow-node result ${String(item.status).toLowerCase()}`}><strong>Estado final</strong><span>{item.status || 'Pendiente'}</span></div>
            </div>
          </article>)}
          {!data.cases.length && <p className="empty-inline">No hay casos para los filtros seleccionados.</p>}
        </>}
        {type === 'defects' && <>
          <div className="document-title"><small>QualityHub</small><h1>Reporte de defectos</h1></div><p className="report-filter-line">QualityHub | Generado: {today} | Filtros: todos</p><div className="document-rule" />
          <div className="defect-summary"><div><span>Total de defectos</span><strong>{data.defects.length}</strong></div><div><span>Abiertos</span><strong>{openDefects}</strong></div><div><span>Severidad alta</span><strong>{highSeverity}</strong></div></div>
          {data.defects.map((item) => { const relatedCase = data.cases.find((test) => test.id === item.caseId); const project = data.projects.find((entry) => entry.id === item.projectId); return <article className="defect-report" key={item.id}>
            <h2>{item.id} · {item.title}</h2><dl><dt>Severidad</dt><dd><span className={`severity-pill ${String(item.severity || '').toLowerCase()}`}>{item.severity || 'Sin severidad'}</span></dd><dt>Estado</dt><dd>{item.status}</dd><dt>Responsable</dt><dd>{item.responsible || 'Sin asignar'}</dd><dt>Proyecto / módulo</dt><dd>{item.projectId}{project?.name ? ` / ${project.name}` : ''}{relatedCase?.module ? ` / ${relatedCase.module}` : ''}</dd><dt>Caso relacionado</dt><dd>{item.caseId || '-'}{relatedCase ? ` · ${relatedCase.name}` : ''}</dd><dt>Pasos para reproducir</dt><dd>{item.reproduce || '-'}</dd><dt>Resultado esperado</dt><dd>{relatedCase?.expected || '-'}</dd><dt>Resultado obtenido</dt><dd>{relatedCase?.obtained || item.description || '-'}</dd><dt>Evidencia</dt><dd>{item.evidence ? 'Archivo adjunto' : 'Sin archivos adjuntos'}</dd></dl>
          </article> })}
          {!data.defects.length && <p className="empty-inline">No hay defectos para los filtros seleccionados.</p>}
        </>}
      </div>
      <div className="preview-footer"><button className="secondary" onClick={onClose}>Cerrar</button>{type === 'execution' && <button className="primary" onClick={() => onDownload('pdf')}>Descargar PDF</button>}{type === 'cases' && <button className="primary" onClick={() => onDownload('cases-pdf')}>Descargar PDF</button>}{type === 'defects' && <button className="primary" onClick={() => onDownload('defects-pdf')}>Descargar PDF</button>}</div>
    </section>
  </div>
}

function Reports({ data, setData, notify }) {
  const [projectFilter, setProjectFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [preview, setPreview] = useState(null)
  const matchesFilters = (item) => {
    const projectMatches = projectFilter === 'all' || item.projectId === projectFilter
    const statusMatches = statusFilter === 'all' || item.status === statusFilter || item.result === statusFilter
    const dateValue = item.createdAt ? new Date(item.createdAt) : null
    const fromMatches = !fromDate || (dateValue && dateValue >= new Date(`${fromDate}T00:00:00`))
    const toMatches = !toDate || (dateValue && dateValue <= new Date(`${toDate}T23:59:59`))
    return projectMatches && statusMatches && fromMatches && toMatches
  }
  const filteredData = {
    ...data,
    projects: projectFilter === 'all' ? data.projects : data.projects.filter((item) => item.id === projectFilter),
    cases: data.cases.filter(matchesFilters),
    executions: data.executions.filter(matchesFilters),
    defects: data.defects.filter(matchesFilters),
  }
  const run = async (type) => {
    try {
      if (type === 'pdf') await exportPdf(filteredData)
      if (type === 'excel') await exportExcel(filteredData)
      if (type === 'defects-pdf') await exportDefectsPdf(filteredData)
      if (type === 'cases-pdf') await exportCasesPdf(filteredData)
      notify(type === 'excel' ? 'Matriz Excel generada' : 'Reporte generado')
    } catch (error) {
      console.error(error)
      notify('No se pudo generar el archivo')
    }
  }
  const exportBackup = () => downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'qualityhub-respaldo.json')
  const importBackup = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      const collections = ['projects', 'cases', 'executions', 'defects']
      if (!parsed || collections.some((key) => !Array.isArray(parsed[key]))) throw new Error('Estructura inválida')
      if (!window.confirm('¿Reemplazar todos los datos actuales por el respaldo seleccionado? Esta acción no se puede deshacer.')) return
      setData(parsed)
      notify('Respaldo importado')
    } catch {
      notify('Archivo JSON inválido o incompatible')
    }
  }
  return <><div className="reports-filters">
    <label>Proyecto<select value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)}><option value="all">Todos</option>{data.projects.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    <label>Desde<input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label>
    <label>Hasta<input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></label>
    <label>Estado<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Todos</option><option>Aprobado</option><option>Fallido</option><option>Pendiente</option><option>Abierto</option><option>Resuelto</option></select></label>
  </div>
  <div className="reports-grid">
    <article className="panel report-action"><div className="report-icon">PDF</div><h2>Reporte de ejecución</h2><p>Resultados, tasa de aprobación y casos fallidos.</p><strong className="report-count">Incluye: {filteredData.cases.length} casos</strong><div className="report-actions"><button className="secondary" onClick={() => setPreview('execution')}>Vista previa</button><button className="primary" onClick={() => run('pdf')}>Descargar PDF</button></div></article>
    <article className="panel report-action"><div className="report-icon excel">PDF</div><h2>Reporte de casos</h2><p>Detalle y diagrama de ejecución de cada caso de prueba.</p><strong className="report-count">Incluye: {filteredData.cases.length} casos</strong><div className="report-actions"><button className="secondary" onClick={() => setPreview('cases')}>Vista previa</button><button className="primary" onClick={() => run('cases-pdf')}>Descargar PDF</button></div></article>
    <article className="panel report-action"><div className="report-icon defect">PDF</div><h2>Reporte de defectos</h2><p>Severidad, estado y responsable de cada defecto.</p><strong className="report-count">Incluye: {filteredData.defects.length} defectos</strong><div className="report-actions"><button className="secondary" onClick={() => setPreview('defects')}>Vista previa</button><button className="primary" onClick={() => run('defects-pdf')}>Descargar PDF</button></div></article>
  </div>
  <article className="panel backup-panel"><div><h2>Respaldo de datos</h2><p>Exporta o importa el estado completo de QualityHub.</p></div><div className="backup-actions"><button className="secondary" onClick={exportBackup}>Exportar JSON</button><label className="primary import-button">Importar JSON<input type="file" accept="application/json,.json" onChange={importBackup} /></label></div></article>
  {preview && <ReportPreview type={preview} data={filteredData} onClose={() => setPreview(null)} onDownload={(downloadType) => run(downloadType)} />}
  </>
}

export default App
