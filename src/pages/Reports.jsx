import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDownUp, FileDown, FileSpreadsheet, FileText, Search } from 'lucide-react'
import { useApi } from '../lib/useApi.js'
import { useAuth } from '../lib/auth.jsx'
import { download } from '../lib/api.js'
import { can } from '../lib/perm.js'
import { useToast } from '../lib/toast.jsx'
import { addDaysStr, fmtDate, pct, todayStr, tone } from '../lib/format.js'
import { Bar, Delta, Empty, ErrorBox, PageHead, Spinner } from '../components/ui.jsx'

const RANGES = [
  { value: 'month', label: 'This month' },
  { value: '30', label: 'Last 30 days' },
  { value: 'last', label: 'Last month' },
  { value: 'custom', label: 'Custom' },
]

function rangeFor(kind, custom) {
  const t = todayStr()
  if (kind === '30') return { from: addDaysStr(t, -29), to: t }
  if (kind === 'last') {
    const to = addDaysStr(`${t.slice(0, 8)}01`, -1)
    return { from: `${to.slice(0, 8)}01`, to }
  }
  if (kind === 'custom') return custom
  return { from: `${t.slice(0, 8)}01`, to: t }
}

function Cell({ col, value }) {
  if (col.type === 'pct')
    return (
      <div style={{ minWidth: 70 }}>
        <span className="num" style={{ fontSize: 17, color: tone(value) }}>{pct(value, value != null && value % 1 ? 1 : 0)}</span>
        {value != null && <Bar value={value} color={tone(value)} />}
      </div>
    )
  if (col.type === 'delta') return <Delta value={value} />
  if (col.type === 'date') return <span style={{ whiteSpace: 'nowrap' }}>{fmtDate(value, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
  if (col.type === 'num') return <span className="num" style={{ fontSize: 17 }}>{value ?? '—'}</span>
  return <span>{value ?? '—'}</span>
}

function ReportView({ report, batches, branches }) {
  const toast = useToast()
  const { user } = useAuth()
  const canExport = can(user, 'reports.export')
  const [range, setRange] = useState('month')
  const [custom, setCustom] = useState({ from: addDaysStr(todayStr(), -13), to: todayStr() })
  const [date, setDate] = useState(todayStr())
  const [batchId, setBatchId] = useState('')
  const [branchId, setBranchId] = useState('')
  const byBranch = report.id !== 'coach-effectiveness' && branches.length > 1
  const [minScore, setMinScore] = useState(75)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState(null)
  const [busy, setBusy] = useState(null)

  const params = useMemo(() => {
    const p = new URLSearchParams()
    if (report.filters.includes('range')) {
      const r = rangeFor(range, custom)
      p.set('from', r.from)
      p.set('to', r.to)
    }
    if (report.filters.includes('date')) p.set('date', date)
    if (report.filters.includes('minScore')) p.set('minScore', String(minScore))
    if (batchId && report.filters.includes('batch')) p.set('batchId', batchId)
    if (branchId && byBranch) p.set('branchId', branchId)
    return p.toString()
  }, [report, range, custom, date, batchId, branchId, byBranch, minScore])

  const { data, error, loading, reload } = useApi(`/reports/${report.id}?${params}`)

  const rows = useMemo(() => {
    let r = data?.rows ?? []
    if (q) r = r.filter((row) => Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q.toLowerCase())))
    if (sort) {
      const { key, dir } = sort
      r = [...r].sort((a, b) => {
        const x = a[key]
        const y = b[key]
        if (x == null) return 1
        if (y == null) return -1
        return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir
      })
    }
    return r
  }, [data, q, sort])

  const exportAs = async (format) => {
    setBusy(format)
    try {
      const name = await download(`/reports/${report.id}?${params}&format=${format}`)
      toast(`Downloaded ${name}`)
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(null)
    }
  }

  const toggleSort = (key) => setSort((s) => (s?.key === key ? (s.dir === -1 ? { key, dir: 1 } : null) : { key, dir: -1 }))

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="card" style={{ padding: 14 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          {report.filters.includes('range') && (
            <select className="input" style={{ width: 'auto' }} value={range} onChange={(e) => setRange(e.target.value)} aria-label="Date range">
              {RANGES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          )}
          {report.filters.includes('range') && range === 'custom' && (
            <>
              <input type="date" className="input" style={{ width: 'auto' }} value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} aria-label="From" />
              <input type="date" className="input" style={{ width: 'auto' }} value={custom.to} min={custom.from} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} aria-label="To" />
            </>
          )}
          {report.filters.includes('date') && (
            <input type="date" className="input" style={{ width: 'auto' }} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Day" />
          )}
          {byBranch && (
            <select className="input" style={{ width: 'auto' }} value={branchId} onChange={(e) => { setBranchId(e.target.value); setBatchId('') }} aria-label="Branch">
              <option value="">All branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}
          {report.filters.includes('batch') && (
            <select className="input" style={{ width: 'auto' }} value={batchId} onChange={(e) => setBatchId(e.target.value)} aria-label="Batch">
              <option value="">All my batches</option>
              {batches.filter((b) => !branchId || String(b.branch_id) === branchId).map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}
          {report.filters.includes('minScore') && (
            <label className="row small" style={{ gap: 8 }}>
              Min overall
              <input type="number" className="input" style={{ width: 80 }} min={0} max={100} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} />
            </label>
          )}
          <div style={{ position: 'relative', flex: '1 1 180px' }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 13 }} className="muted" />
            <input className="input" style={{ paddingLeft: 36 }} placeholder="Filter rows…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter rows" />
          </div>
          {canExport && (<>
          <button className="btn" onClick={() => exportAs('xlsx')} disabled={!!busy || !data}>
            <FileSpreadsheet size={16} /> {busy === 'xlsx' ? 'Preparing…' : 'Excel'}
          </button>
          <button className="btn primary" onClick={() => exportAs('pdf')} disabled={!!busy || !data}>
            <FileDown size={16} /> {busy === 'pdf' ? 'Preparing…' : 'PDF'}
          </button>
          </>)}
        </div>
      </div>

      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data ? (
        <Spinner />
      ) : (
        <div className="card pad-0" style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .2s' }}>
          <div className="card-head" style={{ padding: '16px 18px 0' }}>
            <div>
              <h3>{data.title}</h3>
              {data.subtitle && <div className="small muted">{data.subtitle}</div>}
            </div>
            <span className="pill">{rows.length} row{rows.length === 1 ? '' : 's'}</span>
          </div>
          {rows.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    {data.columns.map((c) => (
                      <th key={c.key} onClick={() => toggleSort(c.key)} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }} aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                        {c.label} {sort?.key === c.key && <ArrowDownUp size={11} />}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      {data.columns.map((c) => (
                        <td key={c.key} style={c.key === 'name' || c.key === 'batch' || c.key === 'coach' ? { fontWeight: 600 } : undefined}>
                          <Cell col={c} value={r[c.key]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={FileText} title="Nothing to report">
              Try a wider date range or another batch.
            </Empty>
          )}
        </div>
      )}
    </div>
  )
}

export default function Reports() {
  const { data, error, loading, reload } = useApi('/reports')
  const batches = useApi('/batches')
  const { user } = useAuth()
  const branches = useApi(user.role === 'coach' ? null : '/branches')
  const [params, setParams] = useSearchParams()

  if (loading) return <Spinner />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const list = data.reports
  const current = list.find((r) => r.id === params.get('r')) ?? list[0]

  return (
    <>
      <PageHead eyebrow="Analytics & exports" title="Reports" />
      <div className="report-tabs mb" role="tablist" aria-label="Reports">
        {list.map((r) => (
          <button key={r.id} role="tab" aria-selected={r.id === current.id} className={`report-tab ${r.id === current.id ? 'on' : ''}`} onClick={() => setParams({ r: r.id }, { replace: true })}>
            <span className="code">{r.code}</span>
            <b>{r.title}</b>
            <span className="tiny muted">{r.description}</span>
          </button>
        ))}
      </div>
      <ReportView key={current.id} report={current} batches={batches.data?.batches ?? []} branches={(branches.data?.branches ?? []).filter((b) => b.active && (!user.branchId || b.id === user.branchId))} />
    </>
  )
}
