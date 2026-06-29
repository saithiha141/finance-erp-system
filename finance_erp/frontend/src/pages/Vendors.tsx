import { useEffect, useState } from 'react'
import api from '../lib/api'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Dialog } from '../components/ui/dialog'
import { Plus, Pencil } from 'lucide-react'

export default function Vendors() {
  const [vendors, setVendors] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<any>(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ code: '', name: '', contact_person: '', email: '', phone: '', address: '', tax_id: '', currency_code: 'MMK' })

  const load = async () => {
    try {
      const res = await api.get('/vendors')
      setVendors(res.data)
    } catch { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const openEdit = (v: any) => {
    setEdit(v)
    setForm({ code: v.code, name: v.name, contact_person: v.contact_person || '', email: v.email || '', phone: v.phone || '', address: v.address || '', tax_id: v.tax_id || '', currency_code: v.currency_code })
    setOpen(true)
  }

  const openNew = () => {
    setEdit(null)
    setForm({ code: '', name: '', contact_person: '', email: '', phone: '', address: '', tax_id: '', currency_code: 'MMK' })
    setOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      if (edit) {
        await api.put(`/vendors/${edit.id}`, form)
      } else {
        await api.post('/vendors', form)
      }
      setOpen(false)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to save vendor')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Vendors</h1>
        <Button onClick={openNew}><Plus className="mr-2 h-4 w-4" />New Vendor</Button>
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
                <TableHead>Currency</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vendors.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-mono">{v.code}</TableCell>
                  <TableCell className="font-medium">{v.name}</TableCell>
                  <TableCell>{v.contact_person || '-'}</TableCell>
                  <TableCell>{v.phone || '-'}</TableCell>
                  <TableCell>{v.currency_code}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(v)}><Pencil className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setError('') }} title={edit ? 'Edit Vendor' : 'New Vendor'}>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <Input id="code" label="Vendor Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            <Input id="name" label="Vendor Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="cp" label="Contact Person" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
            <Input id="email" label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="phone" label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input id="tax" label="Tax ID" value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} />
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
