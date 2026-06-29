import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency, formatDate } from '../lib/utils'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Dialog } from '../components/ui/dialog'
import { Plus, DollarSign, Pencil, Trash2 } from 'lucide-react'

const statusColors: Record<string, 'default' | 'success' | 'warning' | 'danger'> = {
  draft: 'default', pending: 'warning', approved: 'default', paid: 'success', overdue: 'danger', cancelled: 'danger',
}

export default function Invoices() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [vendors, setVendors] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [taxRates, setTaxRates] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const [payInvoice, setPayInvoice] = useState<any>(null)
  const [filter, setFilter] = useState('')
  const [form, setForm] = useState({
    invoice_no: '', transaction_type: 'payable', vendor_id: '', customer_id: '',
    tax_rate_id: '',
    date: new Date().toISOString().split('T')[0], due_date: '',
    amount: '', currency_code: 'MMK', description: '',
  })
  const [payForm, setPayForm] = useState({ amount: '', payment_date: new Date().toISOString().split('T')[0], payment_method: 'cash', reference: '', notes: '' })
  const [error, setError] = useState('')
  const [payError, setPayError] = useState('')
  const [success, setSuccess] = useState('')

  const load = async () => {
    try {
      const [iRes, vRes, cRes, tRes] = await Promise.all([api.get('/invoices'), api.get('/vendors'), api.get('/customers'), api.get('/tax/rates')])
      setInvoices(iRes.data)
      setVendors(vRes.data)
      setCustomers(cRes.data)
      setTaxRates(tRes.data)
    } catch { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const filtered = invoices.filter((inv) =>
    inv.invoice_no?.toLowerCase().includes(filter.toLowerCase()) ||
    inv.vendor_name?.toLowerCase().includes(filter.toLowerCase()) ||
    inv.customer_name?.toLowerCase().includes(filter.toLowerCase())
  )

  const openCreate = () => {
    setEditId(null)
    setError('')
    setSuccess('')
    setForm({ invoice_no: '', transaction_type: 'payable', vendor_id: '', customer_id: '', tax_rate_id: '', date: new Date().toISOString().split('T')[0], due_date: '', amount: '', currency_code: 'MMK', description: '' })
    setOpen(true)
  }

  const openEdit = (inv: any) => {
    setEditId(inv.id)
    setError('')
    setSuccess('')
    setForm({
      invoice_no: inv.invoice_no, transaction_type: inv.transaction_type,
      vendor_id: String(inv.vendor_id || ''), customer_id: String(inv.customer_id || ''),
      tax_rate_id: String(inv.tax_rate_id || ''),
      date: inv.date, due_date: inv.due_date,
      amount: String(inv.amount), currency_code: inv.currency_code,
      description: inv.description || '',
    })
    setOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    const payload = {
      ...form,
      vendor_id: form.vendor_id ? parseInt(form.vendor_id) : null,
      customer_id: form.customer_id ? parseInt(form.customer_id) : null,
      tax_rate_id: form.tax_rate_id ? parseInt(form.tax_rate_id) : null,
      amount: parseFloat(form.amount),
    }
    try {
      if (editId) {
        await api.put(`/invoices/${editId}`, payload)
        setSuccess('Invoice updated successfully')
      } else {
        await api.post('/invoices', payload)
        setSuccess('Invoice created successfully')
      }
      setOpen(false)
      setEditId(null)
      setForm({ invoice_no: '', transaction_type: 'payable', vendor_id: '', customer_id: '', tax_rate_id: '', date: new Date().toISOString().split('T')[0], due_date: '', amount: '', currency_code: 'MMK', description: '' })
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to save invoice')
    }
  }

  const deleteInvoice = async (id: number, invNo: string) => {
    if (!confirm(`Delete invoice "${invNo}"? This cannot be undone.`)) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`/invoices/${id}`)
      setSuccess(`Invoice "${invNo}" deleted`)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to delete invoice')
    }
  }

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!payInvoice) return
    setPayError('')
    try {
      await api.post('/payments', { ...payForm, invoice_id: payInvoice.id, amount: parseFloat(payForm.amount) })
      setPayOpen(false)
      setPayForm({ amount: '', payment_date: new Date().toISOString().split('T')[0], payment_method: 'cash', reference: '', notes: '' })
      load()
    } catch (err: any) {
      setPayError(err?.response?.data?.detail || err?.message || 'Failed to record payment')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Invoices</h1>
        <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" />New Invoice</Button>
      </div>
      <Input id="filter" placeholder="Search by invoice no, vendor, customer..." value={filter} onChange={(e) => setFilter(e.target.value)} />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice No</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Tax</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono font-medium">{inv.invoice_no}</TableCell>
                  <TableCell>
                    <Badge variant={inv.transaction_type === 'payable' ? 'warning' : 'default'}>
                      {inv.transaction_type === 'payable' ? 'PAYABLE' : 'RECEIVABLE'}
                    </Badge>
                  </TableCell>
                  <TableCell>{inv.vendor_name || inv.customer_name || '-'}</TableCell>
                  <TableCell>{formatDate(inv.date)}</TableCell>
                  <TableCell>{formatDate(inv.due_date)}</TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(inv.amount)}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{inv.tax_amount ? formatCurrency(inv.tax_amount) : '-'}</TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(inv.amount + (inv.tax_amount || 0))}</TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(inv.paid_amount)}</TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(inv.balance)}</TableCell>
                  <TableCell><Badge variant={statusColors[inv.status] || 'default'}>{inv.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {(inv.status === 'pending' || inv.status === 'draft') && (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(inv)}><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteInvoice(inv.id, inv.invoice_no)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                        </>
                      )}
                      {inv.balance > 0 && (
                        <Button variant="outline" size="sm" onClick={() => { setPayInvoice(inv); setPayOpen(true) }}>
                          <DollarSign className="mr-1 h-3 w-3" />Pay
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={12} className="text-center text-muted-foreground">No invoices found</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {success && <div className="rounded-md bg-green-50 dark:bg-green-950/50 p-3 text-sm text-green-800 dark:text-green-200">{success}</div>}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditId(null); setError('') } }} title={editId ? 'Edit Invoice' : 'New Invoice'} className="max-w-lg">
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <Input id="inv_no" label="Invoice No" value={form.invoice_no} onChange={(e) => setForm({ ...form, invoice_no: e.target.value })} required />
            <div className="space-y-1">
              <label className="text-sm font-medium">Type</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.transaction_type} onChange={(e) => setForm({ ...form, transaction_type: e.target.value })}>
                <option value="payable">Payable (Vendor)</option>
                <option value="receivable">Receivable (Customer)</option>
              </select>
            </div>
          </div>
          {form.transaction_type === 'payable' ? (
            <div className="space-y-1">
              <label className="text-sm font-medium">Vendor</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })} required>
                <option value="">Select Vendor</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-sm font-medium">Customer</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} required>
                <option value="">Select Customer</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Input id="date" label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            <Input id="due" label="Due Date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} required />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Tax Rate (optional)</label>
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.tax_rate_id} onChange={(e) => setForm({ ...form, tax_rate_id: e.target.value })}>
              <option value="">No Tax</option>
              {taxRates.filter((r) => r.is_active).map((r) => <option key={r.id} value={r.id}>{r.name} ({r.rate}%)</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="amount" label="Amount" type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            <div className="space-y-1">
              <label className="text-sm font-medium">Currency</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.currency_code} onChange={(e) => setForm({ ...form, currency_code: e.target.value })}>
                <option value="MMK">MMK</option>
                <option value="USD">USD</option>
                <option value="THB">THB</option>
                <option value="SGD">SGD</option>
              </select>
            </div>
          </div>
          <Input id="desc" label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">{editId ? 'Save Changes' : 'Create'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={payOpen} onOpenChange={(v) => { setPayOpen(v); if (!v) setPayError('') }} title={`Record Payment - ${payInvoice?.invoice_no || ''}`}>
        {payInvoice && (
          <form onSubmit={submitPayment} className="space-y-4">
            {payError && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{payError}</div>}
            <div className="text-sm space-y-1 p-3 bg-muted rounded">
              <div className="flex justify-between"><span>Invoice Amount:</span><span className="font-mono">{formatCurrency(payInvoice.amount)}</span></div>
              <div className="flex justify-between"><span>Paid So Far:</span><span className="font-mono">{formatCurrency(payInvoice.paid_amount)}</span></div>
              <div className="flex justify-between font-bold"><span>Balance Due:</span><span className="font-mono">{formatCurrency(payInvoice.balance)}</span></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input id="pay_date" label="Payment Date" type="date" value={payForm.payment_date} onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })} required />
              <div className="space-y-1">
                <label className="text-sm font-medium">Method</label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                  <option value="credit_card">Credit Card</option>
                </select>
              </div>
            </div>
            <Input id="pay_amount" label="Payment Amount" type="number" step="0.01" max={payInvoice.balance} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required />
            <Input id="ref" label="Reference" value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} />
            <Input id="notes" label="Notes" value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} />
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>Cancel</Button>
              <Button type="submit">Record Payment</Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  )
}
