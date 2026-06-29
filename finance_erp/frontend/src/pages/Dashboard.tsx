import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { StatCard } from '../components/StatCard'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { DollarSign, TrendingUp, TrendingDown, Receipt, BarChart2, PieChart } from 'lucide-react'

export default function Dashboard() {
  const [stats, setStats] = useState({ revenue: 0, expenses: 0, outstanding: 0, overdue: 0 })
  const [recentEntries, setRecentEntries] = useState<any[]>([])
  const [trends, setTrends] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const [branches, setBranches] = useState<any[]>([])
  const [selectedBranch, setSelectedBranch] = useState('')

  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const res = await api.get('/branches')
        setBranches(res.data || [])
      } catch { /* ignore */ }
    }
    fetchBranches()
  }, [])

  useEffect(() => {
    const fetch = async () => {
      setLoading(true)
      try {
        const today = new Date()
        const yearStart = new Date(today.getFullYear(), 0, 1).toISOString().split('T')[0]
        const todayStr = today.toISOString().split('T')[0]

        const params: any = {}
        const plParams: any = { start_date: yearStart, end_date: todayStr }
        if (selectedBranch) {
          params.branch_id = selectedBranch
          plParams.branch_id = selectedBranch
        }

        const [plRes, invRes, entriesRes, trendsRes] = await Promise.all([
          api.get('/reports/profit-loss', { params: plParams }),
          api.get('/invoices'),
          api.get('/ledger/journal-entries'),
          api.get('/reports/dashboard-trends', { params }),
        ])

        const pl = plRes.data
        const invoices: any[] = invRes.data
        const entries = entriesRes.data?.slice(0, 5) || []

        const filteredInvoices = selectedBranch
          ? invoices.filter((i: any) => i.branch_id === parseInt(selectedBranch))
          : invoices

        const outstanding = filteredInvoices
          .filter((i: any) => i.status !== 'paid' && i.status !== 'cancelled')
          .reduce((s: number, i: any) => s + i.balance, 0)

        const overdue = filteredInvoices
          .filter((i: any) => i.status !== 'paid' && i.status !== 'cancelled' && new Date(i.due_date) < today)
          .reduce((s: number, i: any) => s + i.balance, 0)

        setStats({
          revenue: pl.revenues?.total || 0,
          expenses: pl.expenses?.total || 0,
          outstanding,
          overdue,
        })
        setRecentEntries(entries)
        setTrends(trendsRes.data.trends || [])
        setCategories(trendsRes.data.categories || [])
      } catch { /* ignore */ } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [selectedBranch])

  // Line Chart Helper Values
  const chartWidth = 500
  const chartHeight = 200
  const paddingLeft = 60
  const paddingRight = 20
  const paddingTop = 20
  const paddingBottom = 30
  const drawWidth = chartWidth - paddingLeft - paddingRight
  const drawHeight = chartHeight - paddingTop - paddingBottom

  const maxVal = Math.max(
    ...trends.map((d: any) => Math.max(d.revenue, d.expenses)),
    1000
  )

  const getCoordinates = (val: number, idx: number) => {
    const x = paddingLeft + (idx / (trends.length - 1 || 1)) * drawWidth
    const y = paddingTop + drawHeight - (val / maxVal) * drawHeight
    return { x, y }
  }

  // Draw smooth curves (Catmull-Rom or basic bezier command) or clean polylines
  const buildPathString = (dataKey: 'revenue' | 'expenses') => {
    if (trends.length === 0) return ''
    return trends.map((d: any, idx: number) => {
      const { x, y } = getCoordinates(d[dataKey], idx)
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`
    }).join(' ')
  }

  const buildAreaPathString = (dataKey: 'revenue' | 'expenses') => {
    if (trends.length === 0) return ''
    const linePath = buildPathString(dataKey)
    const startPt = getCoordinates(0, 0)
    const endPt = getCoordinates(0, trends.length - 1)
    return `${linePath} L ${endPt.x} ${paddingTop + drawHeight} L ${startPt.x} ${paddingTop + drawHeight} Z`
  }

  // Donut Chart Calculations
  const donutColors = ['stroke-indigo-500', 'stroke-rose-500', 'stroke-amber-500', 'stroke-emerald-500', 'stroke-purple-500']
  const donutBgColors = ['bg-indigo-500', 'bg-rose-500', 'bg-amber-500', 'bg-emerald-500', 'bg-purple-500']
  const totalExpenseVal = categories.reduce((sum, c) => sum + c.amount, 0) || 1

  let accumulatedPercent = 0
  const donutSegments = categories.map((c, idx) => {
    const percent = c.amount / totalExpenseVal
    const strokeDasharray = `${2 * Math.PI * 35}` // Circumference for r=35 is 219.9
    const strokeDashoffset = 219.9 * (1 - percent)
    const rotateAngle = accumulatedPercent * 360 - 90
    accumulatedPercent += percent
    return {
      percent,
      strokeDasharray,
      strokeDashoffset,
      rotateAngle,
      color: donutColors[idx % donutColors.length],
      bgColor: donutBgColors[idx % donutBgColors.length],
      category: c.category,
      amount: c.amount,
    }
  })

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center text-muted-foreground animate-pulse">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto"></div>
          <p>Loading analytics dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Real-time overview of your financial statements and indicators.</p>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span>Branch Filter:</span>
          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="rounded-md border bg-background px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary text-xs"
          >
            <option value="">Consolidated (All Branches)</option>
            {branches.map((b: any) => (
              <option key={b.id} value={b.id}>{b.code} - {b.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Revenue (YTD)" value={formatCurrency(stats.revenue)} icon={TrendingUp} description="Year to date earnings" />
        <StatCard title="Expenses (YTD)" value={formatCurrency(stats.expenses)} icon={TrendingDown} description="Year to date spending" />
        <StatCard title="Outstanding AR/AP" value={formatCurrency(stats.outstanding)} icon={Receipt} description="Unpaid vendor/customer invoices" />
        <StatCard title="Overdue Balance" value={formatCurrency(stats.overdue)} icon={DollarSign} description="Past invoice due dates" />
      </div>

      {/* Visual Analytics Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Trend Area Chart */}
        <Card className="lg:col-span-2 shadow-sm border bg-card text-card-foreground">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-indigo-500" />
                Revenue vs Expenses Trend
              </CardTitle>
              <p className="text-xs text-muted-foreground">Last 6 months operating overview.</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 font-medium">
                <span className="h-2 w-2 rounded-full bg-indigo-500"></span>
                <span>Revenue</span>
              </div>
              <div className="flex items-center gap-1.5 font-medium">
                <span className="h-2 w-2 rounded-full bg-rose-500"></span>
                <span>Expenses</span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {trends.length === 0 ? (
              <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">No trend data available</div>
            ) : (
              <div className="relative">
                <svg className="w-full h-auto overflow-visible" viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                    </linearGradient>
                    <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Grid lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                    const y = paddingTop + drawHeight * ratio
                    const gridVal = maxVal * (1 - ratio)
                    return (
                      <g key={idx} className="opacity-40">
                        <line x1={paddingLeft} y1={y} x2={chartWidth - paddingRight} y2={y} stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 3" className="text-border" />
                        <text x={paddingLeft - 8} y={y + 3} textAnchor="end" className="text-[9px] fill-muted-foreground font-mono">
                          {formatCurrency(gridVal)}
                        </text>
                      </g>
                    )
                  })}

                  {/* Shaded Areas */}
                  <path d={buildAreaPathString('revenue')} fill="url(#revGrad)" />
                  <path d={buildAreaPathString('expenses')} fill="url(#expGrad)" />

                  {/* Stroke Paths */}
                  <path d={buildPathString('revenue')} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={buildPathString('expenses')} fill="none" stroke="#f43f5e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                  {/* Month X Labels and Hover Columns */}
                  {trends.map((d: any, idx: number) => {
                    const { x, y } = getCoordinates(0, idx)
                    const revCoord = getCoordinates(d.revenue, idx)
                    const expCoord = getCoordinates(d.expenses, idx)

                    return (
                      <g key={idx}>
                        <text x={x} y={chartHeight - 8} textAnchor="middle" className="text-[10px] fill-muted-foreground">
                          {d.month.split(' ')[0]}
                        </text>

                        {/* Interactive hover overlays */}
                        <rect
                          x={x - (drawWidth / (trends.length - 1 || 1)) / 2}
                          y={paddingTop}
                          width={drawWidth / (trends.length - 1 || 1)}
                          height={drawHeight}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredIdx(idx)}
                          onMouseLeave={() => setHoveredIdx(null)}
                        />

                        {/* Active Indicators */}
                        {hoveredIdx === idx && (
                          <>
                            <line x1={x} y1={paddingTop} x2={x} y2={paddingTop + drawHeight} stroke="#6366f1" strokeWidth="1" strokeDasharray="2 2" className="opacity-50" />
                            <circle cx={revCoord.x} cy={revCoord.y} r="4" fill="#6366f1" stroke="white" strokeWidth="1.5" />
                            <circle cx={expCoord.x} cy={expCoord.y} r="4" fill="#f43f5e" stroke="white" strokeWidth="1.5" />
                          </>
                        )}
                      </g>
                    )
                  })}
                </svg>

                {/* Interactive Tooltip Card */}
                {hoveredIdx !== null && trends[hoveredIdx] && (
                  <div
                    className="absolute z-10 p-3 rounded-lg border bg-popover text-popover-foreground shadow-md text-xs space-y-1 font-medium pointer-events-none"
                    style={{
                      left: `${Math.min(
                        Math.max(getCoordinates(0, hoveredIdx).x - 60, 10),
                        chartWidth - 140
                      )}px`,
                      top: '10px',
                    }}
                  >
                    <p className="text-muted-foreground font-semibold">{trends[hoveredIdx].month}</p>
                    <div className="flex justify-between gap-4">
                      <span className="text-indigo-500">Revenue:</span>
                      <span className="font-mono">{formatCurrency(trends[hoveredIdx].revenue)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-rose-500">Expenses:</span>
                      <span className="font-mono">{formatCurrency(trends[hoveredIdx].expenses)}</span>
                    </div>
                    <div className="flex justify-between gap-4 border-t pt-1 mt-1 font-bold">
                      <span>Net Cash:</span>
                      <span className={trends[hoveredIdx].revenue >= trends[hoveredIdx].expenses ? 'text-emerald-500' : 'text-rose-500'}>
                        {formatCurrency(trends[hoveredIdx].revenue - trends[hoveredIdx].expenses)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Expenses Category Donut Chart */}
        <Card className="shadow-sm border bg-card text-card-foreground">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <PieChart className="h-4 w-4 text-rose-500" />
              Expense Breakdown
            </CardTitle>
            <p className="text-xs text-muted-foreground">Year-to-date breakdown by general category.</p>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center h-full">
            {categories.length === 0 || totalExpenseVal <= 1 ? (
              <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">No expense breakdown available</div>
            ) : (
              <div className="flex flex-col items-center sm:flex-row lg:flex-col sm:gap-6 lg:gap-4 w-full">
                {/* SVG Ring */}
                <div className="relative h-32 w-32 flex-shrink-0">
                  <svg className="h-full w-full" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="35" fill="none" className="stroke-muted" strokeWidth="12" />
                    {donutSegments.map((segment, idx) => (
                      <circle
                        key={idx}
                        cx="50"
                        cy="50"
                        r="35"
                        fill="none"
                        className={`${segment.color} transition-all duration-500`}
                        strokeWidth="12"
                        strokeDasharray={segment.strokeDasharray}
                        strokeDashoffset={segment.strokeDashoffset}
                        style={{
                          transform: `rotate(${segment.rotateAngle}deg)`,
                          transformOrigin: '50px 50px',
                        }}
                      />
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">Total YTD</span>
                    <span className="text-xs font-bold font-mono text-foreground">{formatCurrency(totalExpenseVal)}</span>
                  </div>
                </div>

                {/* Legend list */}
                <div className="flex-1 w-full space-y-2 mt-4 sm:mt-0 lg:mt-2 text-xs">
                  {donutSegments.map((segment, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 p-1.5 rounded-md hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-2 truncate">
                        <span className={`h-2.5 w-2.5 rounded-full ${segment.bgColor} flex-shrink-0`}></span>
                        <span className="font-medium text-foreground truncate">{segment.category}</span>
                      </div>
                      <div className="text-right flex-shrink-0 font-mono text-muted-foreground font-semibold">
                        <span>{formatCurrency(segment.amount)}</span>
                        <span className="ml-1 text-[10px] text-muted-foreground">({Math.round(segment.percent * 100)}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity Table */}
      <Card className="shadow-sm border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Recent Journal Entries</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Voucher</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentEntries.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-6">No recent entries found</TableCell>
                </TableRow>
              )}
              {recentEntries.map((e: any) => (
                <TableRow key={e.id} className="hover:bg-muted/20">
                  <TableCell className="font-mono font-medium text-xs text-primary">{e.voucher_no}</TableCell>
                  <TableCell className="text-xs">{e.date}</TableCell>
                  <TableCell className="max-w-[250px] truncate text-xs font-medium">{e.description}</TableCell>
                  <TableCell>
                    <Badge className="text-[10px] uppercase font-semibold border">{e.voucher_type}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={e.is_posted ? 'success' : 'warning'} className="text-[10px] font-semibold">
                      {e.is_posted ? 'Posted' : 'Draft'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

