import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, BrainCircuit,
  CarFront, CheckCircle2, ChevronRight, CircleHelp, Clock3, Database,
  Gauge, Github, LayoutDashboard, MapPin, Menu, RefreshCw, Search,
  ShieldCheck, SlidersHorizontal, Sparkles, Workflow, X, AlertTriangle
} from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'

type Row = Record<string, any>
type Dataset = {
  latest: Row[]; segments: Row[]; comparison: Row[]; parking: Row[];
  metrics: Row[]; recommendations: Row[]; monitoring: Row[]
}
const empty: Dataset = { latest: [], segments: [], comparison: [], parking: [], metrics: [], recommendations: [], monitoring: [] }
const dataFiles: Record<keyof Dataset, string> = {
  latest: 'latest_segments.json', segments: 'segment_info.json',
  comparison: 'test_predictions.json', parking: 'parking_data.json',
  metrics: 'model_metrics.json', recommendations: 'recommendations.json',
  monitoring: 'monitoring_summary.json'
}
const number = (v: unknown, digits = 1) => Number.isFinite(Number(v)) ? Number(v).toFixed(digits) : '—'
const int = (v: unknown) => Number.isFinite(Number(v)) ? Math.round(Number(v)).toLocaleString() : '—'
const pct = (v: unknown) => `${number(v, 1)}%`
const titleCase = (s: string) => s.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase())

type Page = 'Overview' | 'Prediction Agent' | 'Recommendation Agent' | 'Monitoring Agent' | 'Agent Workflow' | 'Dataset Explorer'
const nav: { name: Page; icon: typeof LayoutDashboard; group: string }[] = [
  { name: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { name: 'Prediction Agent', icon: BrainCircuit, group: 'Agents' },
  { name: 'Recommendation Agent', icon: MapPin, group: 'Agents' },
  { name: 'Monitoring Agent', icon: Activity, group: 'Agents' },
  { name: 'Agent Workflow', icon: Workflow, group: 'System' },
  { name: 'Dataset Explorer', icon: Database, group: 'System' },
]

function useParkingData() {
  const [data, setData] = useState<Dataset>(empty)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedAt, setLoadedAt] = useState<Date | null>(null)
  const load = async () => {
    setLoading(true); setError('')
    try {
      const entries = await Promise.all(Object.entries(dataFiles).map(async ([key, file]) => {
        const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`)
        if (!res.ok) throw new Error(`${file} not found (${res.status})`)
        return [key, await res.json()] as const
      }))
      setData(Object.fromEntries(entries) as Dataset)
      setLoadedAt(new Date())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load dashboard data')
    } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])
  return { data, loading, error, loadedAt, reload: load }
}

function Stat({ label, value, hint, icon: Icon, tone = 'blue' }: { label: string; value: string; hint: string; icon: typeof Gauge; tone?: string }) {
  return <div className="stat-card">
    <div className={`stat-icon ${tone}`}><Icon size={19}/></div>
    <div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div>
    <div className="stat-hint">{hint}</div>
  </div>
}
function SectionTitle({ eyebrow, title, desc, action }: { eyebrow?: string; title: string; desc?: string; action?: ReactNode }) {
  return <div className="section-title"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h2>{title}</h2>{desc && <p>{desc}</p>}</div>{action}</div>
}
function Panel({ title, subtitle, children, action }: { title: string; subtitle?: string; children: ReactNode; action?: ReactNode }) {
  return <section className="panel"><div className="panel-head"><div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>
}
function EmptyState({ message }: { message: string }) {
  return <div className="empty-state"><Database size={25}/><strong>Data not loaded</strong><span>{message}</span></div>
}
function Table({ columns, rows, emptyText = 'No records available' }: { columns: { key: string; label: string; render?: (row: Row) => React.ReactNode }[]; rows: Row[]; emptyText?: string }) {
  if (!rows.length) return <EmptyState message={emptyText}/>
  return <div className="table-wrap"><table><thead><tr>{columns.map(c => <th key={c.key}>{c.label}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{columns.map(c => <td key={c.key}>{c.render ? c.render(r) : String(r[c.key] ?? '—')}</td>)}</tr>)}</tbody></table></div>
}
function Status({ value }: { value: string }) {
  const good = value?.toLowerCase() === 'good'
  return <span className={`status ${good ? 'good' : 'attention'}`}><span/> {value || 'Unknown'}</span>
}

export default function App() {
  const { data, loading, error, loadedAt, reload } = useParkingData()
  const [page, setPage] = useState<Page>('Overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [area, setArea] = useState('All areas')
  const [segment, setSegment] = useState('All segments')
  const [search, setSearch] = useState('')
  const [workflowStep, setWorkflowStep] = useState(0)
  const [explorerTab, setExplorerTab] = useState<'records'|'quality'>('records')

  const areas = useMemo(() => ['All areas', ...Array.from(new Set(data.recommendations.map(r => String(r.area ?? 'Unknown')))).sort()], [data.recommendations])
  const recs = useMemo(() => data.recommendations.filter(r => area === 'All areas' || String(r.area) === area), [data.recommendations, area])
  const keys = useMemo(() => ['All segments', ...Array.from(new Set(data.comparison.map(r => String(r.sourceelementkey))))], [data.comparison])
  const filteredComparison = useMemo(() => data.comparison.filter(r => segment === 'All segments' || String(r.sourceelementkey) === segment), [data.comparison, segment])
  const filteredParking = useMemo(() => data.parking.filter(r => {
    const q = search.toLowerCase()
    return !q || [r.blockfacename, r.paidparkingarea, r.sourceelementkey, r.sideofstreet].some(v => String(v ?? '').toLowerCase().includes(q))
  }), [data.parking, search])
  const monitoringSorted = [...data.monitoring].sort((a,b) => Number(b.MAE)-Number(a.MAE))
  const mae = data.metrics.find(r => String(r.Model).toLowerCase().includes('random forest'))
  const baseline = data.metrics.find(r => String(r.Model).toLowerCase().includes('persistence'))
  const totalViolations = data.parking.filter(r => Number(r.paidoccupancy) > Number(r.parkingspacecount)).length
  const actual = filteredComparison.slice(0, 700).map(r => ({
    time: String(r.occupancydatetime ?? '').slice(11,16),
    actual: Number(r.actual_occupancy), predicted: Number(r.predicted_occupancy)
  }))

  const go = (name: Page) => { setPage(name); setMobileOpen(false) }
  const renderPage = () => {
    if (loading) return <div className="loading-card"><div className="spinner"/><strong>Loading parking intelligence</strong><span>Reading the exported project data…</span></div>
    if (error && !Object.values(data).some(v => v.length)) return <div className="data-warning"><AlertTriangle/><div><strong>Dashboard data is missing</strong><p>{error}. Run the JSON export cell in your Colab notebook, then copy all seven JSON files into <code>public/data/</code> and refresh.</p></div><button className="btn secondary" onClick={reload}><RefreshCw size={15}/> Retry</button></div>

    switch (page) {
      case 'Overview': return <Overview data={data} recs={recs} mae={mae} baseline={baseline} totalViolations={totalViolations} onNavigate={go}/>
      case 'Prediction Agent': return <Prediction data={data}/>
      case 'Recommendation Agent': return <Recommendations recs={recs} areas={areas} area={area} setArea={setArea}/>
      case 'Monitoring Agent': return <Monitoring data={data} rows={filteredComparison} segment={segment} setSegment={setSegment} keys={keys} summary={monitoringSorted}/>
      case 'Agent Workflow': return <WorkflowPage step={workflowStep} setStep={setWorkflowStep}/>
      case 'Dataset Explorer': return <Explorer rows={filteredParking} search={search} setSearch={setSearch} tab={explorerTab} setTab={setExplorerTab} violations={totalViolations}/>
    }
  }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><CarFront size={23}/></div><div><b>ParkIntelligence</b><small>SMART PARKING ANALYTICS</small></div><button className="close-mobile" onClick={() => setMobileOpen(false)}><X size={18}/></button></div>
      <div className="workspace-label">PROJECT WORKSPACE</div>
      {['Workspace','Agents','System'].map(group => <div className="nav-group" key={group}><div className="nav-label">{group}</div>{nav.filter(n => n.group === group).map(n => <button key={n.name} className={`nav-item ${page === n.name ? 'active' : ''}`} onClick={() => go(n.name)}><n.icon size={18}/><span>{n.name}</span>{page === n.name && <ChevronRight size={15} className="nav-chevron"/>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="source-card"><div className="source-icon"><Database size={17}/></div><div><b>Data source</b><span>Seattle Open Data</span></div><span className="live-dot"/></div><div className="sidebar-foot"><span className="dot green"/> Historical snapshot · 2025</div></div>
    </aside>
    {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close menu"/>}
    <main className="main-area">
      <header className="topbar"><div className="top-left"><button className="menu-btn" onClick={() => setMobileOpen(true)}><Menu size={20}/></button><span className="breadcrumb">Workspace</span><ChevronRight size={14}/><b>{page}</b></div><div className="top-actions"><span className="snapshot-pill"><span className="dot green"/> Historical data</span><button className="icon-btn" title="Reload data" onClick={reload}><RefreshCw size={17}/></button><a className="icon-btn" href="https://github.com/" target="_blank" rel="noreferrer" title="GitHub"><Github size={17}/></a></div></header>
      <div className="content">
        {error && Object.values(data).some(v => v.length) && <div className="inline-warning">Some data files could not be loaded: {error}</div>}
        {renderPage()}
        <footer className="footer"><span>ParkIntelligence · MSc AI project prototype</span><span>Historical sample · Not live parking availability</span></footer>
      </div>
    </main>
  </div>
}

function Overview({ data, recs, mae, baseline, totalViolations, onNavigate }: { data: Dataset; recs: Row[]; mae?: Row; baseline?: Row; totalViolations: number; onNavigate: (p: Page)=>void }) {
  const metrics = [
    {label:'Parking segments',value:int(data.segments.length),hint:'Distinct source element keys',icon:MapPin,tone:'blue'},
    {label:'Observations',value:int(data.parking.length),hint:'Selected historical records',icon:Database,tone:'violet'},
    {label:'Forecast horizon',value:'15 min',hint:'Ahead occupancy estimate',icon:Clock3,tone:'teal'},
    {label:'Capacity violations',value:int(totalViolations),hint:'Retained for data-quality analysis',icon:AlertTriangle,tone:'amber'},
  ]
  const chart = recs.map(r=>({segment:String(r.sourceelementkey),occupancy:Number(r.predicted_occupancy_15min),available:Number(r.estimated_available_spaces)}))
  return <>
    <div className="hero"><div><div className="eyebrow light">PARKING INTELLIGENCE PLATFORM</div><h1>Make smarter parking<br/><em>decisions with data.</em></h1><p>Forecast occupancy, compare parking segments and understand model performance through three specialised agents.</p><div className="hero-tags"><span><Sparkles size={14}/> ML-powered forecasting</span><span><ShieldCheck size={14}/> Model monitoring</span></div></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-pin"><MapPin size={45}/></div><div className="float-card float-a"><b>15 min</b><span>forecast window</span></div><div className="float-card float-b"><b>3 agents</b><span>coordinated workflow</span></div></div></div>
    <SectionTitle eyebrow="AT A GLANCE" title="Your parking operations snapshot" desc="A quick view of the selected Seattle parking sample."/>
    <div className="stats-grid">{metrics.map(m=><Stat key={m.label} {...m}/>)}</div>
    <div className="two-col">
      <Panel title="Predicted occupancy by segment" subtitle="Latest 15-minute forecasts">
        {chart.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="segment" tick={{fontSize:11}}/><YAxis tick={{fontSize:11}}/><Tooltip/><Bar dataKey="occupancy" name="Predicted occupancy" fill="#5578dc" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>:<EmptyState message="Export latest prediction data from Colab."/>}
      </Panel>
      <Panel title="Model performance" subtitle="Random Forest compared with persistence baseline">
        {data.metrics.length ? <div className="model-compare">{data.metrics.map((m,i)=><div className="model-row" key={m.Model}><div className="model-name"><span className={`model-dot ${i===0?'muted':'blue-dot'}`}/><b>{m.Model}</b></div><div className="model-metrics"><span>MAE <b>{number(m.MAE,3)}</b></span><span>RMSE <b>{number(m.RMSE,3)}</b></span><span>R² <b>{number(m.R2,3)}</b></span></div></div>)}<div className="notice"><AlertTriangle size={16}/><span>{mae && baseline && Number(mae.MAE)>Number(baseline.MAE) ? 'Persistence baseline outperformed Random Forest in this evaluation.' : 'Compare both models before drawing conclusions.'}</span></div></div>:<EmptyState message="Model metrics JSON is not available."/>}
      </Panel>
    </div>
    <Panel title="Recommended parking segments" subtitle="Ranked by lowest predicted occupancy rate" action={<button className="text-btn" onClick={()=>onNavigate('Recommendation Agent')}>View recommendations <ChevronRight size={15}/></button>}>
      <Table rows={recs.slice(0,5)} columns={[
        {key:'rank',label:'Rank',render:r=><span className="rank">#{r.rank}</span>},
        {key:'blockface',label:'Blockface'},
        {key:'side',label:'Side'},
        {key:'estimated_available_spaces',label:'Est. available',render:r=><b className="green-text">{number(r.estimated_available_spaces,0)}</b>},
        {key:'predicted_occupancy_rate',label:'Occupancy',render:r=><span className="rate">{pct(r.predicted_occupancy_rate)}</span>}
      ]}/>
    </Panel>
    <div className="disclaimer"><CircleHelp size={16}/><span>Prototype note: forecasts and recommendations are based on a historical dataset snapshot. They do not represent live parking availability or driver-specific route recommendations.</span></div>
  </>
}

function Prediction({ data }: { data: Dataset }) {
  const rows = data.latest
  const [selected,setSelected] = useState('All segments')
  const choices = ['All segments',...rows.map(r=>String(r.sourceelementkey))]
  const visible = rows.filter(r=>selected==='All segments'||String(r.sourceelementkey)===selected)
  const chart = visible.map(r=>({segment:String(r.sourceelementkey),current:Number(r.paidoccupancy),forecast:Number(r.predicted_occupancy_15min),target:Number(r.target_15min)}))
  return <>
    <SectionTitle eyebrow="AGENT 01 / FORECASTING" title="Prediction Agent" desc="Estimates paid parking occupancy 15 minutes ahead using the trained Random Forest regression pipeline."/>
    <div className="agent-banner blue-banner"><div className="agent-symbol"><BrainCircuit size={25}/></div><div><b>Random Forest Regression</b><p>Uses temporal features and recent occupancy history to estimate the next 15-minute occupancy.</p></div><span className="agent-tag">ML MODEL</span></div>
    <div className="feature-grid">{['Current occupancy','1-minute lag','5-minute lag','15-minute lag','Hour & minute','Day of week','Weekend flag','Capacity violation'].map((x,i)=><div className="feature-chip" key={x}><span>{String(i+1).padStart(2,'0')}</span>{x}</div>)}</div>
    <Panel title="Latest segment forecasts" subtitle="Forecast values were generated during notebook execution and exported as a snapshot." action={<select className="select" value={selected} onChange={e=>setSelected(e.target.value)}>{choices.map(c=><option key={c}>{c}</option>)}</select>}>
      <div className="chart tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="segment" tick={{fontSize:11}}/><YAxis/><Tooltip/><Legend/><Bar dataKey="current" name="Current occupancy" fill="#aab8d5" radius={[4,4,0,0]}/><Bar dataKey="forecast" name="Predicted +15 min" fill="#5578dc" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>
      <Table rows={visible} columns={[
        {key:'sourceelementkey',label:'Source key'},
        {key:'blockfacename',label:'Blockface'},
        {key:'sideofstreet',label:'Side'},
        {key:'paidoccupancy',label:'Current',render:r=>number(r.paidoccupancy,0)},
        {key:'predicted_occupancy_15min',label:'Forecast +15m',render:r=><b>{number(r.predicted_occupancy_15min,2)}</b>},
        {key:'target_15min',label:'Historical target',render:r=>number(r.target_15min,2)}
      ]}/>
    </Panel>
    <div className="disclaimer"><CircleHelp size={16}/><span>The dashboard displays saved model outputs; the browser does not execute or retrain the Python Random Forest model.</span></div>
  </>
}

function Recommendations({ recs, areas, area, setArea }: { recs: Row[]; areas: string[]; area: string; setArea: (v:string)=>void }) {
  return <>
    <SectionTitle eyebrow="AGENT 02 / DECISION SUPPORT" title="Recommendation Agent" desc="Ranks parking segments using predicted occupancy rate and estimated remaining capacity." action={<select className="select" value={area} onChange={e=>setArea(e.target.value)}>{areas.map(a=><option key={a}>{a}</option>)}</select>}/>
    <div className="formula-grid"><div className="formula-card"><span>01 / AVAILABLE SPACES</span><strong>Capacity − Predicted occupancy</strong><small>Negative estimates are clipped to zero for display.</small></div><div className="formula-card"><span>02 / OCCUPANCY RATE</span><strong>(Predicted ÷ Capacity) × 100</strong><small>Lower occupancy rate receives a higher recommendation rank.</small></div></div>
    <Panel title="Parking recommendations" subtitle={`${recs.length} segments in the selected view · lowest occupancy first`}>
      <Table rows={recs} columns={[
        {key:'rank',label:'Rank',render:r=><span className="rank">#{r.rank}</span>},
        {key:'blockface',label:'Blockface'},
        {key:'side',label:'Side'},
        {key:'area',label:'Area'},
        {key:'capacity',label:'Capacity',render:r=>int(r.capacity)},
        {key:'predicted_occupancy_15min',label:'Predicted occupied',render:r=>number(r.predicted_occupancy_15min,1)},
        {key:'estimated_available_spaces',label:'Est. available',render:r=><b className="green-text">{number(r.estimated_available_spaces,0)}</b>},
        {key:'predicted_occupancy_rate',label:'Occupancy rate',render:r=><div className="rate-cell"><span>{pct(r.predicted_occupancy_rate)}</span><div className="mini-track"><i style={{width:`${Math.min(100,Math.max(0,Number(r.predicted_occupancy_rate)||0))}%`}}/></div></div>}
      ]}/>
    </Panel>
    <div className="disclaimer"><AlertTriangle size={16}/><span>Ranking does not include driver location, distance, route time or parking price. These are segment-level estimates, not personalised navigation advice.</span></div>
  </>
}

function Monitoring({ data, rows, segment, setSegment, keys, summary }: { data: Dataset; rows: Row[]; segment: string; setSegment:(v:string)=>void; keys:string[]; summary:Row[] }) {
  const errors = rows.map(r=>Number(r.actual_occupancy)-Number(r.predicted_occupancy)).filter(Number.isFinite)
  const mae = errors.length ? errors.reduce((s,e)=>s+Math.abs(e),0)/errors.length : NaN
  const rmse = errors.length ? Math.sqrt(errors.reduce((s,e)=>s+e*e,0)/errors.length) : NaN
  const chartRows = rows.slice(0,800).map(r=>({time:String(r.occupancydatetime??'').replace('T',' ').slice(5,16),actual:Number(r.actual_occupancy),predicted:Number(r.predicted_occupancy)}))
  return <>
    <SectionTitle eyebrow="AGENT 03 / MODEL QUALITY" title="Monitoring Agent" desc="Measures retrospective forecast error and identifies parking segments that may need attention."/>
    <div className="stats-grid three"><Stat label="MAE · selected view" value={number(mae,3)} hint="Mean absolute error" icon={Gauge} tone="blue"/><Stat label="RMSE · selected view" value={number(rmse,3)} hint="Root mean squared error" icon={Activity} tone="violet"/><Stat label="Test observations" value={int(rows.length)} hint="Rows in current filter" icon={Database} tone="teal"/></div>
    <Panel title="Actual vs predicted occupancy" subtitle="Historical held-out observations · chart limited to first 800 filtered rows" action={<select className="select" value={segment} onChange={e=>setSegment(e.target.value)}>{keys.map(k=><option key={k}>{k}</option>)}</select>}>
      {chartRows.length?<div className="chart tall"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartRows}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="time" minTickGap={30} tick={{fontSize:10}}/><YAxis/><Tooltip/><Legend/><Line type="monotone" dataKey="actual" name="Actual" stroke="#263f73" dot={false} strokeWidth={2}/><Line type="monotone" dataKey="predicted" name="Predicted" stroke="#6e92e9" dot={false} strokeWidth={2}/></LineChart></ResponsiveContainer></div>:<EmptyState message="No comparison observations for this selection."/>}
    </Panel>
    <Panel title="Segment-level monitoring status" subtitle="MAE threshold: 1.0 occupancy units">
      <Table rows={summary} columns={[
        {key:'sourceelementkey',label:'Source key'},
        {key:'observations',label:'Observations',render:r=>int(r.observations)},
        {key:'MAE',label:'MAE',render:r=>number(r.MAE,2)},
        {key:'max_error',label:'Maximum error',render:r=>number(r.max_error,2)},
        {key:'status',label:'Status',render:r=><Status value={String(r.status)}/>}
      ]}/>
    </Panel>
    <div className="disclaimer"><CircleHelp size={16}/><span>Monitoring is retrospective. The current project does not implement live alerts, drift detection or automatic model retraining.</span></div>
  </>
}

function WorkflowPage({ step, setStep }: { step:number; setStep:(n:number)=>void }) {
  const stages = [
    {name:'Data collection',tag:'INPUT',icon:Database,color:'slate',desc:'Seattle Open Data supplies paid-parking occupancy records for the selected blockfaces and observation period.',detail:'The notebook retrieves timestamps, blockface identifiers, side-of-street information, occupancy and parking capacity.'},
    {name:'Cleaning & features',tag:'PREPARATION',icon:SlidersHorizontal,color:'violet',desc:'Records are validated, ordered by segment and timestamp, and transformed into time-series features.',detail:'The feature set includes hour, minute, weekday, weekend indicator, current occupancy, three occupancy lags and a capacity-violation flag.'},
    {name:'Prediction Agent',tag:'AGENT 01',icon:BrainCircuit,color:'blue',desc:'A Random Forest regression pipeline estimates occupancy 15 minutes into the future.',detail:'The model is trained and evaluated in Colab. Predictions are exported as JSON snapshots for this static dashboard.'},
    {name:'Recommendation Agent',tag:'AGENT 02',icon:MapPin,color:'green',desc:'Predicted occupancy is combined with segment capacity to estimate remaining spaces and rank segments.',detail:'The recommendation is deterministic: lower predicted occupancy percentage ranks higher. It does not use user GPS, route distance or price.'},
    {name:'Monitoring Agent',tag:'AGENT 03',icon:Activity,color:'amber',desc:'Historical predictions are compared with actual occupancy to calculate error metrics and segment status.',detail:'MAE, maximum absolute error and a configurable status threshold are calculated from the held-out test predictions.'},
    {name:'Dashboard',tag:'OUTPUT',icon:LayoutDashboard,color:'slate',desc:'The frontend presents the exported results in six explorable sections.',detail:'GitHub Pages serves static React assets and JSON files. No Python backend or live inference runs on the website.'}
  ]
  const current=stages[step], Icon=current.icon
  return <>
    <SectionTitle eyebrow="SYSTEM ARCHITECTURE" title="Explore the agent workflow" desc="Select each stage to understand what happens, what data moves forward and where each agent fits."/>
    <div className="workflow-layout"><div className="workflow-steps">{stages.map((s,i)=>{const I=s.icon;return <button className={`workflow-step ${step===i?'selected':''}`} key={s.name} onClick={()=>setStep(i)}><div className={`step-icon ${s.color}`}><I size={19}/></div><div className="step-copy"><small>{s.tag}</small><b>{s.name}</b><span>{s.desc}</span></div><ChevronRight size={17}/></button>})}</div>
      <div className="workflow-detail"><div className={`detail-icon ${current.color}`}><Icon size={28}/></div><div className="eyebrow">{current.tag} · STEP {step+1} OF {stages.length}</div><h3>{current.name}</h3><p>{current.desc}</p><div className="detail-box"><b>What happens here</b><span>{current.detail}</span></div><div className="workflow-controls"><button className="btn secondary" disabled={step===0} onClick={()=>setStep(step-1)}>Previous</button><button className="btn primary" disabled={step===stages.length-1} onClick={()=>setStep(step+1)}>Next stage <ChevronRight size={15}/></button></div></div></div>
    <div className="agent-note"><Sparkles size={18}/><div><b>What “multi-agent” means in this project</b><p>Three specialised software components divide forecasting, deterministic recommendation and retrospective monitoring. This is not an LLM-powered autonomous agent framework.</p></div></div>
  </>
}

function Explorer({ rows, search, setSearch, tab, setTab, violations }: { rows:Row[]; search:string; setSearch:(v:string)=>void; tab:'records'|'quality'; setTab:(v:'records'|'quality')=>void; violations:number }) {
  const flagged=rows.filter(r=>Number(r.paidoccupancy)>Number(r.parkingspacecount))
  return <>
    <SectionTitle eyebrow="DATA TRANSPARENCY" title="Dataset Explorer" desc="Inspect the selected Seattle paid-parking sample and review capacity data-quality flags."/>
    <div className="stats-grid three"><Stat label="Displayed records" value={int(rows.length)} hint="After current search filter" icon={Database}/><Stat label="Capacity violations" value={int(violations)} hint="Across exported parking data" icon={AlertTriangle} tone="amber"/><Stat label="Unique segments" value={int(new Set(rows.map(r=>r.sourceelementkey)).size)} hint="In displayed records" icon={MapPin} tone="teal"/></div>
    <div className="tab-row"><button className={tab==='records'?'active':''} onClick={()=>setTab('records')}>Parking records</button><button className={tab==='quality'?'active':''} onClick={()=>setTab('quality')}>Data quality flags</button></div>
    <Panel title={tab==='records'?'Parking observations':'Capacity violation observations'} subtitle="Search by blockface, area, source key or side of street." action={<div className="search-box"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search records…"/></div>}>
      <Table rows={(tab==='quality'?flagged:rows).slice(0,1000)} emptyText="No matching rows." columns={[
        {key:'occupancydatetime',label:'Timestamp',render:r=>String(r.occupancydatetime??'').replace('T',' ').slice(0,19)},
        {key:'paidparkingarea',label:'Area'},
        {key:'blockfacename',label:'Blockface'},
        {key:'sideofstreet',label:'Side'},
        {key:'sourceelementkey',label:'Source key'},
        {key:'paidoccupancy',label:'Occupancy',render:r=>number(r.paidoccupancy,0)},
        {key:'parkingspacecount',label:'Capacity',render:r=>number(r.parkingspacecount,0)},
        {key:'capacity_violation',label:'Capacity check',render:r=>Number(r.paidoccupancy)>Number(r.parkingspacecount)?<Status value="Needs attention"/>:<Status value="Good"/>}
      ]}/>
      <div className="table-foot">Showing up to 1,000 rows in the browser for performance.</div>
    </Panel>
  </>
}
