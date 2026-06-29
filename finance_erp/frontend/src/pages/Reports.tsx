import { useState, useEffect } from 'react'
import api from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Download } from 'lucide-react'

function downloadBlob(data: Blob, filename: string) {
  const url = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function Reports() {
  const [bsDate, setBsDate] = useState(new Date().toISOString().split('T')[0])
  const [plStart, setPlStart] = useState('')
  const [plEnd, setPlEnd] = useState('')
  const [cfStart, setCfStart] = useState('')
  const [cfEnd, setCfEnd] = useState('')
  const [tbDate, setTbDate] = useState(new Date().toISOString().split('T')[0])

  const [balanceSheet, setBalanceSheet] = useState<any>(null)
  const [profitLoss, setProfitLoss] = useState<any>(null)
  const [cashFlow, setCashFlow] = useState<any>(null)
  const [trialBalance, setTrialBalance] = useState<any>(null)
  const [agingData, setAgingData] = useState<any>(null)
  const [agingType, setAgingType] = useState<'ar' | 'ap'>('ar')

  const [branches, setBranches] = useState<any[]>([])
  const [selectedBranch, setSelectedBranch] = useState('')

  const loadBranches = async () => {
    try {
      const res = await api.get('/branches')
      setBranches(res.data || [])
    } catch { /* ignore */ }
  }

  useEffect(() => {
    loadBranches()
  }, [])

  const exportReport = async (reportType: string, format: string, params: Record<string, string>) => {
    const queryParams: any = { ...params, format }
    if (selectedBranch) {
      queryParams.branch_id = selectedBranch
    }
    const res = await api.get(`/reports/export/${reportType}`, { params: queryParams, responseType: 'blob' })
    downloadBlob(res.data, `${reportType}.${format}`)
  }

  const loadAging = async () => {
    const res = await api.get('/reports/aging')
    setAgingData(res.data)
  }

  const loadBS = async () => {
    const params: any = { as_of_date: bsDate }
    if (selectedBranch) params.branch_id = selectedBranch
    const res = await api.get('/reports/balance-sheet', { params })
    setBalanceSheet(res.data)
  }
  const loadPL = async () => {
    if (!plStart || !plEnd) return
    const params: any = { start_date: plStart, end_date: plEnd }
    if (selectedBranch) params.branch_id = selectedBranch
    const res = await api.get('/reports/profit-loss', { params })
    setProfitLoss(res.data)
  }
  const loadCF = async () => {
    if (!cfStart || !cfEnd) return
    const params: any = { start_date: cfStart, end_date: cfEnd }
    if (selectedBranch) params.branch_id = selectedBranch
    const res = await api.get('/reports/cash-flow', { params })
    setCashFlow(res.data)
  }
  const loadTB = async () => {
    const params: any = { as_of_date: tbDate }
    if (selectedBranch) params.branch_id = selectedBranch
    const res = await api.get('/reports/trial-balance', { params })
    setTrialBalance(res.data)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financial Reports</h1>
          <p className="text-sm text-muted-foreground">Generate and export official accounting statement sheets.</p>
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Balance Sheet</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input id="bs-date" label="As of Date" type="date" value={bsDate} onChange={(e) => setBsDate(e.target.value)} />
            <div className="flex gap-2">
              <Button className="flex-1" onClick={loadBS}>Generate</Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('balance-sheet', 'xlsx', { as_of_date: bsDate })} title="Export Excel"><Download className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('balance-sheet', 'pdf', { as_of_date: bsDate })} title="Export PDF"><Download className="h-4 w-4 text-red-500" /></Button>
            </div>
            {balanceSheet && (
              <div className="space-y-3 pt-3 text-sm max-h-64 overflow-y-auto">
                <div><h4 className="font-semibold text-green-600 mb-1">Assets</h4>
                  {balanceSheet.assets?.items?.map((a: any, i: number) => (
                    <div key={i} className="flex justify-between py-0.5"><span>{a.name}</span><span className="font-mono">{formatCurrency(a.balance)}</span></div>
                  ))}
                  <div className="flex justify-between font-bold border-t pt-1 mt-1"><span>Total Assets</span><span className="font-mono">{formatCurrency(balanceSheet.assets?.total || 0)}</span></div>
                </div>
                <div><h4 className="font-semibold text-orange-600 mb-1">Liabilities</h4>
                  {balanceSheet.liabilities?.items?.map((l: any, i: number) => (
                    <div key={i} className="flex justify-between py-0.5"><span>{l.name}</span><span className="font-mono">{formatCurrency(l.balance)}</span></div>
                  ))}
                  <div className="flex justify-between font-bold border-t pt-1 mt-1"><span>Total Liabilities</span><span className="font-mono">{formatCurrency(balanceSheet.liabilities?.total || 0)}</span></div>
                </div>
                <div><h4 className="font-semibold text-blue-600 mb-1">Equity</h4>
                  {balanceSheet.equity?.items?.map((e: any, i: number) => (
                    <div key={i} className="flex justify-between py-0.5"><span>{e.name}</span><span className="font-mono">{formatCurrency(e.balance)}</span></div>
                  ))}
                  <div className="flex justify-between font-bold border-t pt-1 mt-1"><span>Total Equity</span><span className="font-mono">{formatCurrency(balanceSheet.equity?.total || 0)}</span></div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Profit & Loss</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input id="pl-start" label="Start Date" type="date" value={plStart} onChange={(e) => setPlStart(e.target.value)} />
            <Input id="pl-end" label="End Date" type="date" value={plEnd} onChange={(e) => setPlEnd(e.target.value)} />
            <div className="flex gap-2">
              <Button className="flex-1" onClick={loadPL}>Generate</Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('profit-loss', 'xlsx', { start_date: plStart, end_date: plEnd })} title="Export Excel"><Download className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('profit-loss', 'pdf', { start_date: plStart, end_date: plEnd })} title="Export PDF"><Download className="h-4 w-4 text-red-500" /></Button>
            </div>
            {profitLoss && (
              <div className="space-y-3 pt-3 text-sm max-h-64 overflow-y-auto">
                <div><h4 className="font-semibold text-green-600 mb-1">Revenue</h4>
                  {profitLoss.revenues?.items?.map((r: any, i: number) => (
                    <div key={i} className="flex justify-between py-0.5"><span>{r.name}</span><span className="font-mono">{formatCurrency(r.balance)}</span></div>
                  ))}
                  <div className="flex justify-between font-bold border-t pt-1 mt-1"><span>Total Revenue</span><span className="font-mono">{formatCurrency(profitLoss.revenues?.total || 0)}</span></div>
                </div>
                <div><h4 className="font-semibold text-red-600 mb-1">Expenses</h4>
                  {profitLoss.expenses?.items?.map((e: any, i: number) => (
                    <div key={i} className="flex justify-between py-0.5"><span>{e.name}</span><span className="font-mono">{formatCurrency(e.balance)}</span></div>
                  ))}
                  <div className="flex justify-between font-bold border-t pt-1 mt-1"><span>Total Expenses</span><span className="font-mono">{formatCurrency(profitLoss.expenses?.total || 0)}</span></div>
                </div>
                <div className="flex justify-between text-base font-bold border-t-2 pt-2">
                  <span>Net Income</span>
                  <span className={profitLoss.net_income >= 0 ? 'text-green-600' : 'text-red-600'}>{formatCurrency(profitLoss.net_income)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Cash Flow</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input id="cf-start" label="Start Date" type="date" value={cfStart} onChange={(e) => setCfStart(e.target.value)} />
            <Input id="cf-end" label="End Date" type="date" value={cfEnd} onChange={(e) => setCfEnd(e.target.value)} />
            <div className="flex gap-2">
              <Button className="flex-1" onClick={loadCF}>Generate</Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('cash-flow', 'xlsx', { start_date: cfStart, end_date: cfEnd })} title="Export Excel"><Download className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('cash-flow', 'pdf', { start_date: cfStart, end_date: cfEnd })} title="Export PDF"><Download className="h-4 w-4 text-red-500" /></Button>
            </div>
            {cashFlow && (
              <div className="space-y-3 pt-3 text-sm">
                <div className="flex justify-between"><span>Total Inflows</span><span className="font-mono text-green-600">{formatCurrency(cashFlow.total_inflows)}</span></div>
                <div className="flex justify-between"><span>Total Outflows</span><span className="font-mono text-red-600">{formatCurrency(cashFlow.total_outflows)}</span></div>
                <div className="flex justify-between text-base font-bold border-t-2 pt-2">
                  <span>Net Cash Flow</span>
                  <span className={cashFlow.net_cash_flow >= 0 ? 'text-green-600' : 'text-red-600'}>{formatCurrency(cashFlow.net_cash_flow)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Trial Balance</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input id="tb-date" label="As of Date" type="date" value={tbDate} onChange={(e) => setTbDate(e.target.value)} />
            <div className="flex gap-2">
              <Button className="flex-1" onClick={loadTB}>Generate</Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('trial-balance', 'xlsx', { as_of_date: tbDate })} title="Export Excel"><Download className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" onClick={() => exportReport('trial-balance', 'pdf', { as_of_date: tbDate })} title="Export PDF"><Download className="h-4 w-4 text-red-500" /></Button>
            </div>
            {trialBalance && (
              <div className="pt-3 max-h-64 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account</TableHead>
                      <TableHead className="text-right">Debit</TableHead>
                      <TableHead className="text-right">Credit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {trialBalance.items?.map((i: any) => (
                      <TableRow key={i.code}>
                        <TableCell className="text-sm"><span className="font-mono text-xs">{i.code}</span> {i.name}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{i.debit > 0 ? formatCurrency(i.debit) : '-'}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{i.credit > 0 ? formatCurrency(i.credit) : '-'}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-bold">
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(trialBalance.total_debit)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(trialBalance.total_credit)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle>AR / AP Aging Report</CardTitle>
            <div className="flex gap-2">
              <Button size="sm" variant={agingType === 'ar' ? 'default' : 'outline'} onClick={() => setAgingType('ar')}>Receivables (AR)</Button>
              <Button size="sm" variant={agingType === 'ap' ? 'default' : 'outline'} onClick={() => setAgingType('ap')}>Payables (AP)</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Button className="flex-1" onClick={loadAging}>Generate Aging Report</Button>
            </div>
            {agingData && (
              <div className="pt-3 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Partner Name</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">0-30 Days</TableHead>
                      <TableHead className="text-right">31-60 Days</TableHead>
                      <TableHead className="text-right">61-90 Days</TableHead>
                      <TableHead className="text-right">90+ Days</TableHead>
                      <TableHead className="text-right font-bold">Total Overdue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {((agingType === 'ar' ? agingData.ar : agingData.ap) || []).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-4">No outstanding balances found</TableCell>
                      </TableRow>
                    )}
                    {((agingType === 'ar' ? agingData.ar : agingData.ap) || []).map((row: any) => (
                      <TableRow key={row.id} className="hover:bg-muted/10">
                        <TableCell className="font-semibold text-sm">{row.name}</TableCell>
                        <TableCell className="font-mono text-xs">{row.code}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatCurrency(row.b_0_30)}</TableCell>
                        <TableCell className="text-right font-mono text-sm text-amber-500">{formatCurrency(row.b_31_60)}</TableCell>
                        <TableCell className="text-right font-mono text-sm text-orange-500">{formatCurrency(row.b_61_90)}</TableCell>
                        <TableCell className="text-right font-mono text-sm text-rose-500 font-bold">{formatCurrency(row.b_90_plus)}</TableCell>
                        <TableCell className="text-right font-mono text-sm font-extrabold text-primary">{formatCurrency(row.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
