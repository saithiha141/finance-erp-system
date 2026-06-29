import { useEffect, useState } from 'react'
import api from '../lib/api'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Dialog } from '../components/ui/dialog'
import { Plus, Pencil } from 'lucide-react'

export default function Customers() {
  const [customers, setCustomers] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<any>(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ code: '', name: '', contact_person: '', email: '', phone: '', address: '', tax_id: '', currency_code: 'MMK', credit_limit: 0 })

  const load = async () => {
    try {
      const res = await api.get('/customers')
      setCustomers(res.data)
    } catch { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const openEdit = (v: any) => {
    setEdit(v)
    setForm({ code: v.code, name: v.name, contact_person: v.contact_person || '', email: v.email || '', phone: v.phone || '', address: v.address || '', tax_id: v.tax_id || '', currency_code: v.currency_code, credit_limit: v.credit_limit })
    setOpen(true)
  }

  const openNew = () => {
    setEdit(null)
    setForm({ code: '', name: '', contact_person: '', email: '', phone: '', address: '', tax_id: '', currency_code: 'MMK', credit_limit: 0 })
    setOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      if (edit) {
        await api.put(`/customers/${edit.id}`, form)
      } else {
        await api.post('/customers', form)
      }
      setOpen(false)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to save customer')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Customers</h1>
        <Button onClick={openNew}><Plus className="mr-2 h-4 w-4" />New Customer</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Credit Limit</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono">{c.code}</TableCell>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.contact_person || '-'}</TableCell>
                  <TableCell>{c.phone || '-'}</TableCell>
                  <TableCell>{c.credit_limit?.toLocaleString() || '0'}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setError('') }} title={edit ? 'Edit Customer' : 'New Customer'}>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <Input id="code" label="Customer Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            <Input id="name" label="Customer Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="cp" label="Contact Person" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
            <Input id="email" label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="phone" label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input id="credit" label="Credit Limit" type="number" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: parseFloat(e.target.value) || 0 })} />
          </div>
          <Input id="addr" label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">{edit ? 'Update' : 'Create'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
