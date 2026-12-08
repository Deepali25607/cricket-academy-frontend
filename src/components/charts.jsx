import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CATS, fmtDate } from '../lib/format.js'

const axis = { stroke: 'rgba(255,255,255,0.35)', fontSize: 11, tickLine: false, axisLine: false }

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip">
      <div className="muted tiny" style={{ marginBottom: 6 }}>{fmtDate(label)}</div>
      {payload
        .filter((p) => p.value != null)
        .map((p) => (
          <div key={p.dataKey} className="row" style={{ gap: 8 }}>
            <span className="dot" style={{ background: p.color }} />
            <span className="grow">{CATS[p.dataKey]?.label ?? p.name}</span>
            <b>{Number(p.value).toFixed(1)}%</b>
          </div>
        ))}
    </div>
  )
}

/** Multi-series performance trend with glowing gradient areas. */
export function TrendChart({ data, keys, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
        <defs>
          {keys.map((k) => (
            <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={CATS[k].hex} stopOpacity={0.35} />
              <stop offset="1" stopColor={CATS[k].hex} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="date" tickFormatter={(d) => fmtDate(d)} {...axis} minTickGap={18} />
        <YAxis domain={[0, 100]} {...axis} width={44} tickFormatter={(v) => `${v}`} />
        <Tooltip content={<Tip />} cursor={{ stroke: 'rgba(255,255,255,0.15)' }} />
        {keys.map((k) => (
          <Area
            key={k}
            type="monotone"
            dataKey={k}
            stroke={CATS[k].hex}
            strokeWidth={k === 'overall' ? 3 : 2}
            fill={`url(#g-${k})`}
            connectNulls
            dot={false}
            activeDot={{ r: 5, strokeWidth: 0 }}
            animationDuration={900}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Daily activity bars for academy dashboards. */
export function ActivityChart({ data, height = 220 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 0, left: -24, bottom: 0 }} barGap={2}>
        <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="date" tickFormatter={(d) => fmtDate(d, { day: 'numeric' })} {...axis} />
        <YAxis {...axis} allowDecimals={false} />
        <Tooltip
          cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <div className="chart-tip">
                <div className="muted tiny" style={{ marginBottom: 6 }}>{fmtDate(label, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                {payload.map((p) => (
                  <div key={p.dataKey} className="row" style={{ gap: 8 }}>
                    <span className="dot" style={{ background: p.color }} />
                    <span className="grow">{p.name}</span>
                    <b>{p.value}</b>
                  </div>
                ))}
              </div>
            ) : null
          }
        />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
        <Bar dataKey="attended" name="Players attended" fill="#c8ff2e" radius={[6, 6, 0, 0]} maxBarSize={18} />
        <Bar dataKey="evaluations" name="Evaluations" fill="#22d3ee" radius={[6, 6, 0, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  )
}
