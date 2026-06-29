import { useEffect, useState } from 'react'
import api from '../lib/api'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Dialog } from '../components/ui/dialog'
import { Plus, Pencil } from 'lucide-react'

export default function TaxRates() {
  const [rates, setRates] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ name: '', rate: '', tax_type: 'vat' })

  const load = async () => {
    try {
      const res = await api.get('/tax/rates')
      setRates(res.data)
    } catch { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditId(null)
    setForm({ name: '', rate: '', tax_type: 'vat' })
    setError('')
    setSuccess('')
    setOpen(true)
  }

  const openEdit = (r: any) => {
    setEditId(r.id)
    setForm({ name: r.name, rate: String(r.rate), tax_type: r.tax_type })
    setError('')
    setSuccess('')
    setOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    const payload = { name: form.name, rate: parseFloat(form.rate) || 0, tax_type: form.tax_type }
    try {
      if (editId) {
        await api.put(`/tax/rates/${editId}`, payload)
        setSuccess('Tax rate updated')
      } else {
        await api.post('/tax/rates', payload)
        setSuccess('Tax rate created')
      }
      setOpen(false)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to save')
    }
  }

  const toggleActive = async (r: any) => {
    try {
      await api.put(`/tax/rates/${r.id}`, { is_active: !r.is_active })
      load()
    } catch { /* silent */ }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tax Rates</h1>
        <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" />New Tax Rate</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Rate</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rates.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell>{r.rate}%</TableCell>
                  <TableCell><Badge>{r.tax_type?.toUpperCase()}</Badge></TableCell>
                  <TableCell>
                    <button onClick={() => toggleActive(r)} className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${r.is_active ? 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200' : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'}`}>
                      {r.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
              {rates.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No tax rates found</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {success && <div className="rounded-md bg-green-50 dark:bg-green-950/50 p-3 text-sm text-green-800 dark:text-green-200">{success}</div>}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditId(null); setError('') } }} title={editId ? 'Edit Tax Rate' : 'New Tax Rate'}>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <Input id="name" label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input id="rate" label="Rate (%)" type="number" step="0.01" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} required />
          <div className="space-y-1">
            <label className="text-sm font-medium">Tax Type</label>
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.tax_type} onChange={(e) => setForm({ ...form, tax_type: e.target.value })}>
              <option value="vat">VAT</option>
              <option value="sales">Sales Tax</option>
              <option value="withholding">Withholding</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">{editId ? 'Save Changes' : 'Create'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
