import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency, formatDate } from '../lib/utils'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Dialog } from '../components/ui/dialog'
import { Plus, FileText } from 'lucide-react'

export default function TaxFilings() {
  const [filings, setFilings] = useState<any[]>([])
  const [rates, setRates] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [viewReport, setViewReport] = useState<any>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({
    tax_rate_id: '', period_start: '', period_end: '',
    total_sales: '', total_tax: '', notes: '',
  })

  const load = async () => {
    try {
      const [fRes, rRes] = await Promise.all([api.get('/tax/filings'), api.get('/tax/rates')])
      setFilings(fRes.data)
      setRates(rRes.data)
    } catch { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    setForm({
      tax_rate_id: rates[0]?.id?.toString() || '',
      period_start: start.toISOString().split('T')[0],
      period_end: end.toISOString().split('T')[0],
      total_sales: '', total_tax: '', notes: '',
    })
    setError('')
    setSuccess('')
    setOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      await api.post('/tax/filings', {
        tax_rate_id: parseInt(form.tax_rate_id),
        period_start: form.period_start,
        period_end: form.period_end,
        total_sales: parseFloat(form.total_sales) || 0,
        total_tax: parseFloat(form.total_tax) || 0,
        notes: form.notes || undefined,
      })
      setSuccess('Tax filing created')
      setOpen(false)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to create')
    }
  }

  const fileFiling = async (id: number) => {
    try {
      await api.put(`/tax/filings/${id}`, { status: 'filed', filed_date: new Date().toISOString().split('T')[0] })
      setSuccess('Filing submitted')
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to file')
    }
  }

  const loadReport = async () => {
    try {
      const res = await api.get('/tax/report', {
        params: {
          start_date: form.period_start,
          end_date: form.period_end,
        },
      })
      setViewReport(res.data)
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to load report')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tax Filings</h1>
        <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" />New Filing</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tax Rate</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Sales</TableHead>
                <TableHead>Tax</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Filed Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filings.map((f) => (
                <TableRow key={f.id}>
                  <TableCell>{f.tax_rate_name} ({f.tax_rate}%)</TableCell>
                  <TableCell>{formatDate(f.period_start)} - {formatDate(f.period_end)}</TableCell>
                  <TableCell className="font-mono">{formatCurrency(f.total_sales)}</TableCell>
                  <TableCell className="font-mono">{formatCurrency(f.total_tax)}</TableCell>
                  <TableCell>
                    <Badge variant={f.status === 'filed' ? 'success' : 'warning'}>{f.status}</Badge>
                  </TableCell>
                  <TableCell>{f.filed_date ? formatDate(f.filed_date) : '-'}</TableCell>
                  <TableCell className="text-right">
                    {f.status === 'draft' && (
                      <Button variant="outline" size="sm" onClick={() => fileFiling(f.id)}>File</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {filings.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No tax filings</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {success && <div className="rounded-md bg-green-50 dark:bg-green-950/50 p-3 text-sm text-green-800 dark:text-green-200">{success}</div>}

      <Card>
        <CardHeader><CardTitle>Tax Report</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-4">
            <Input id="rp-start" label="Period Start" type="date" value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} />
            <Input id="rp-end" label="Period End" type="date" value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} />
          </div>
          <Button variant="outline" onClick={loadReport}><FileText className="mr-2 h-4 w-4" />Generate Report</Button>

          {viewReport && (
            <div className="space-y-3 pt-3 text-sm">
              <div className="flex justify-between"><span>Total Sales</span><span className="font-mono">{formatCurrency(viewReport.total_sales)}</span></div>
              <div className="flex justify-between"><span>Total Tax</span><span className="font-mono">{formatCurrency(viewReport.total_tax)}</span></div>
              {viewReport.breakdown?.length > 0 && (
                <div className="pt-2">
                  <h4 className="font-semibold mb-1">By Tax Rate</h4>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Rate</TableHead>
                        <TableHead className="text-right">Sales</TableHead>
                        <TableHead className="text-right">Tax</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {viewReport.breakdown.map((b: any) => (
                        <TableRow key={b.tax_rate_id}>
                          <TableCell>{b.name} ({b.rate}%)</TableCell>
                          <TableCell className="text-right font-mono">{formatCurrency(b.sales)}</TableCell>
                          <TableCell className="text-right font-mono">{formatCurrency(b.tax)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setError('') }} title="New Tax Filing">
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <div className="space-y-1">
            <label className="text-sm font-medium">Tax Rate</label>
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.tax_rate_id} onChange={(e) => setForm({ ...form, tax_rate_id: e.target.value })} required>
              <option value="">Select</option>
              {rates.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.rate}%)</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="ps" label="Period Start" type="date" value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} required />
            <Input id="pe" label="Period End" type="date" value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="ts" label="Total Sales" type="number" step="0.01" value={form.total_sales} onChange={(e) => setForm({ ...form, total_sales: e.target.value })} />
            <Input id="tt" label="Total Tax" type="number" step="0.01" value={form.total_tax} onChange={(e) => setForm({ ...form, total_tax: e.target.value })} />
          </div>
          <Input id="notes" label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
