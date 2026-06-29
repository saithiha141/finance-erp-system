import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Dialog } from '../components/ui/dialog'
import { Plus, Pencil, Trash2 } from 'lucide-react'

const typeColors: Record<string, 'default' | 'success' | 'warning' | 'danger'> = {
  asset: 'default', liability: 'warning', equity: 'success', revenue: 'success', expense: 'danger',
}

export default function ChartOfAccounts() {
  const [accounts, setAccounts] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ code: '', name: '', type: 'asset', category: 'current_asset', description: '', currency_code: 'MMK', opening_balance: 0 })

  const load = async () => {
    try {
      const res = await api.get('/ledger/accounts')
      setAccounts(res.data)
    } catch (_) { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditId(null)
    setError('')
    setSuccess('')
    setForm({ code: '', name: '', type: 'asset', category: 'current_asset', description: '', currency_code: 'MMK', opening_balance: 0 })
    setOpen(true)
  }

  const openEdit = (a: any) => {
    setEditId(a.id)
    setError('')
    setSuccess('')
    setForm({ code: a.code, name: a.name, type: a.type, category: a.category, description: a.description || '', currency_code: a.currency_code, opening_balance: a.opening_balance || 0 })
    setOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      if (editId) {
        await api.put(`/ledger/accounts/${editId}`, form)
        setSuccess('Account updated')
      } else {
        await api.post('/ledger/accounts', form)
        setSuccess('Account created')
      }
      setOpen(false)
      setEditId(null)
      setForm({ code: '', name: '', type: 'asset', category: 'current_asset', description: '', currency_code: 'MMK', opening_balance: 0 })
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to save account')
    }
  }

  const deleteAccount = async (id: number, name: string) => {
    if (!confirm(`Delete account "${name}"? This cannot be undone.`)) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`/ledger/accounts/${id}`)
      setSuccess(`Account "${name}" deleted`)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to delete account')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Chart of Accounts</h1>
        <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" />New Account</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-mono">{a.code}</TableCell>
                  <TableCell className="font-medium">{a.name}</TableCell>
                  <TableCell><Badge variant={typeColors[a.type] || 'default'}>{a.type}</Badge></TableCell>
                  <TableCell className="text-muted-foreground">{a.category?.replace(/_/g, ' ')}</TableCell>
                  <TableCell>{a.currency_code}</TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(a.balance || 0, a.currency_code)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => deleteAccount(a.id, a.name)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {success && <div className="rounded-md bg-green-50 dark:bg-green-950/50 p-3 text-sm text-green-800 dark:text-green-200">{success}</div>}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditId(null); setError('') } }} title={editId ? 'Edit Account' : 'New Account'}>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <Input id="code" label="Account Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            <Input id="name" label="Account Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Type</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="asset">Asset</option>
                <option value="liability">Liability</option>
                <option value="equity">Equity</option>
                <option value="revenue">Revenue</option>
                <option value="expense">Expense</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Category</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="current_asset">Current Asset</option>
                <option value="non_current_asset">Non-Current Asset</option>
                <option value="current_liability">Current Liability</option>
                <option value="non_current_liability">Non-Current Liability</option>
                <option value="owners_equity">Owner's Equity</option>
                <option value="operating_revenue">Operating Revenue</option>
                <option value="operating_expense">Operating Expense</option>
                <option value="admin_expense">Admin Expense</option>
              </select>
            </div>
          </div>
          <Input id="desc" label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Currency</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.currency_code} onChange={(e) => setForm({ ...form, currency_code: e.target.value })}>
                <option value="MMK">MMK</option>
                <option value="USD">USD</option>
                <option value="THB">THB</option>
                <option value="SGD">SGD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
            <Input id="ob" label="Opening Balance" type="number" step="0.01" value={String(form.opening_balance)} onChange={(e) => setForm({ ...form, opening_balance: parseFloat(e.target.value) || 0 })} />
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
