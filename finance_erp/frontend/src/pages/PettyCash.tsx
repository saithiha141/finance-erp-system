import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency, formatDate } from '../lib/utils'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Dialog } from '../components/ui/dialog'
import { Plus } from 'lucide-react'

export default function PettyCash() {
  const [funds, setFunds] = useState<any[]>([])
  const [txns, setTxns] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ fund_id: '', date: new Date().toISOString().split('T')[0], description: '', direction: 'outflow', amount: '', receipt_no: '', notes: '' })
  const [fundOpen, setFundOpen] = useState(false)
  const [fundError, setFundError] = useState('')
  const [fundForm, setFundForm] = useState({ name: '', custodian: '', currency_code: 'MMK', balance: '' })

  const load = async () => {
    try {
      const [fRes, tRes] = await Promise.all([api.get('/cash/petty-cash'), api.get('/cash/petty-cash-transactions')])
      setFunds(fRes.data)
      setTxns(tRes.data)
    } catch { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const createFund = async (e: React.FormEvent) => {
    e.preventDefault()
    setFundError('')
    try {
      await api.post('/cash/petty-cash', { ...fundForm, balance: parseFloat(fundForm.balance) || 0 })
      setFundOpen(false)
      setFundForm({ name: '', custodian: '', currency_code: 'MMK', balance: '' })
      load()
    } catch (err: any) {
      setFundError(err?.response?.data?.detail || err?.message || 'Failed to create fund')
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/cash/petty-cash-transactions', {
        ...form,
        fund_id: parseInt(form.fund_id),
        amount: parseFloat(form.amount),
      })
      setOpen(false)
      setForm({ fund_id: '', date: new Date().toISOString().split('T')[0], description: '', direction: 'outflow', amount: '', receipt_no: '', notes: '' })
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to create transaction')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Petty Cash</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setFundOpen(true)}><Plus className="mr-2 h-4 w-4" />New Fund</Button>
          <Button onClick={() => setOpen(true)}><Plus className="mr-2 h-4 w-4" />New Transaction</Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {funds.map((f) => (
          <Card key={f.id}>
            <CardHeader><CardTitle>{f.name}</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Custodian:</span><span>{f.custodian || '-'}</span></div>
              <div className="flex justify-between font-bold"><span>Balance:</span><span>{formatCurrency(f.balance, f.currency_code)}</span></div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Petty Cash Transactions</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Fund</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Receipt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {txns.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>{formatDate(t.date)}</TableCell>
                  <TableCell className="font-medium">{t.fund_name}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{t.description}</TableCell>
                  <TableCell>
                    <Badge variant={t.direction === 'inflow' ? 'success' : 'danger'}>
                      {t.direction === 'inflow' ? 'IN' : 'OUT'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(t.amount)}</TableCell>
                  <TableCell>{t.receipt_no || '-'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={fundOpen} onOpenChange={(v) => { setFundOpen(v); if (!v) setFundError('') }} title="New Petty Cash Fund">
        <form onSubmit={createFund} className="space-y-4">
          {fundError && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{fundError}</div>}
          <Input id="fname" label="Fund Name" value={fundForm.name} onChange={(e) => setFundForm({ ...fundForm, name: e.target.value })} required />
          <div className="grid grid-cols-2 gap-4">
            <Input id="cust" label="Custodian" value={fundForm.custodian} onChange={(e) => setFundForm({ ...fundForm, custodian: e.target.value })} />
            <div className="space-y-1">
              <label className="text-sm font-medium">Currency</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={fundForm.currency_code} onChange={(e) => setFundForm({ ...fundForm, currency_code: e.target.value })}>
                <option value="MMK">MMK</option>
                <option value="USD">USD</option>
                <option value="THB">THB</option>
              </select>
            </div>
          </div>
          <Input id="fbal" label="Opening Balance" type="number" step="0.01" value={fundForm.balance} onChange={(e) => setFundForm({ ...fundForm, balance: e.target.value })} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setFundOpen(false)}>Cancel</Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setError('') }} title="New Petty Cash Transaction">
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <div className="space-y-1">
            <label className="text-sm font-medium">Fund</label>
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.fund_id} onChange={(e) => setForm({ ...form, fund_id: e.target.value })} required>
              <option value="">Select</option>
              {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="date" label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            <div className="space-y-1">
              <label className="text-sm font-medium">Direction</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}>
                <option value="outflow">Disbursement</option>
                <option value="inflow">Top-Up</option>
              </select>
            </div>
          </div>
          <Input id="desc" label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          <div className="grid grid-cols-2 gap-4">
            <Input id="amount" label="Amount" type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            <Input id="receipt" label="Receipt No" value={form.receipt_no} onChange={(e) => setForm({ ...form, receipt_no: e.target.value })} />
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
