import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency, formatDate } from '../lib/utils'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Dialog } from '../components/ui/dialog'
import { Plus, Eye, Pencil, Trash2 } from 'lucide-react'

export default function JournalEntries() {
  const [entries, setEntries] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [viewEntry, setViewEntry] = useState<any>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({
    voucher_type: 'jv', date: new Date().toISOString().split('T')[0],
    description: '', lines: [{ account_id: '', debit: '', credit: '', description: '' }],
  })

  const load = async () => {
    try {
      const [eRes, aRes] = await Promise.all([api.get('/ledger/journal-entries'), api.get('/ledger/accounts')])
      setEntries(eRes.data)
      setAccounts(aRes.data)
    } catch { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const addLine = () => {
    setForm({ ...form, lines: [...form.lines, { account_id: '', debit: '', credit: '', description: '' }] })
  }

  const updateLine = (i: number, field: string, value: string) => {
    const lines = [...form.lines]
    ;(lines as any)[i][field] = value
    setForm({ ...form, lines })
  }

  const openCreate = () => {
    setEditId(null)
    setForm({ voucher_type: 'jv', date: new Date().toISOString().split('T')[0], description: '', lines: [{ account_id: '', debit: '', credit: '', description: '' }] })
    setError('')
    setSuccess('')
    setOpen(true)
  }

  const openEdit = (entry: any) => {
    setEditId(entry.id)
    setForm({
      voucher_type: entry.voucher_type,
      date: entry.date,
      description: entry.description || '',
      lines: entry.lines.map((l: any) => ({
        account_id: String(l.account_id),
        debit: String(l.debit || ''),
        credit: String(l.credit || ''),
        description: l.description || '',
      })),
    })
    setError('')
    setSuccess('')
    setOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    const payload = {
      voucher_type: form.voucher_type,
      date: form.date,
      description: form.description,
      lines: form.lines.map((l) => ({
        account_id: parseInt(l.account_id),
        debit: parseFloat(l.debit) || 0,
        credit: parseFloat(l.credit) || 0,
        description: l.description,
      })),
    }
    try {
      if (editId) {
        await api.put(`/ledger/journal-entries/${editId}`, payload)
        setSuccess('Journal entry updated successfully')
      } else {
        await api.post('/ledger/journal-entries', payload)
        setSuccess('Journal entry created successfully')
      }
      setOpen(false)
      setEditId(null)
      setForm({ voucher_type: 'jv', date: new Date().toISOString().split('T')[0], description: '', lines: [{ account_id: '', debit: '', credit: '', description: '' }] })
      load()
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      setError(Array.isArray(detail) ? detail.map((d: any) => d.msg || String(d)).join('; ') : detail || err?.message || 'Failed to save entry')
    }
  }

  const postEntry = async (id: number) => {
    setError('')
    setSuccess('')
    try {
      await api.post(`/ledger/journal-entries/${id}/post`)
      setSuccess('Entry posted successfully')
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to post entry')
    }
  }

  const deleteEntry = async (id: number) => {
    if (!confirm('Are you sure you want to delete this journal entry?')) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`/ledger/journal-entries/${id}`)
      setSuccess('Entry deleted successfully')
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to delete entry')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Journal Entries</h1>
        <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" />New Entry</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Voucher</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created By</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-mono font-medium">{e.voucher_no}</TableCell>
                  <TableCell>{formatDate(e.date)}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{e.description}</TableCell>
                  <TableCell><Badge>{e.voucher_type?.toUpperCase()}</Badge></TableCell>
                  <TableCell>
                    <Badge variant={e.is_posted ? 'success' : 'warning'}>{e.is_posted ? 'Posted' : 'Draft'}</Badge>
                  </TableCell>
                  <TableCell>{e.creator_name}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setViewEntry(e)}><Eye className="h-4 w-4" /></Button>
                      {!e.is_posted && (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteEntry(e.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                          <Button variant="outline" size="sm" onClick={() => postEntry(e.id)}>Post</Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!viewEntry} onOpenChange={(v) => !v && setViewEntry(null)} title={`Entry: ${viewEntry?.voucher_no}`}>
        {viewEntry && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-muted-foreground">Date:</span> {formatDate(viewEntry.date)}</div>
              <div><span className="text-muted-foreground">Status:</span> {viewEntry.is_posted ? 'Posted' : 'Draft'}</div>
            </div>
            <p className="text-sm"><span className="text-muted-foreground">Description:</span> {viewEntry.description}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {viewEntry.lines?.map((line: any) => (
                  <TableRow key={line.id}>
                    <TableCell>{line.account_code} - {line.account_name}</TableCell>
                    <TableCell className="text-muted-foreground">{line.description || '-'}</TableCell>
                    <TableCell className="text-right font-mono">{line.debit ? formatCurrency(line.debit) : '-'}</TableCell>
                    <TableCell className="text-right font-mono">{line.credit ? formatCurrency(line.credit) : '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Dialog>

      {success && <div className="rounded-md bg-green-50 dark:bg-green-950/50 p-3 text-sm text-green-800 dark:text-green-200">{success}</div>}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditId(null); setError(''); setSuccess('') } }} title={editId ? 'Edit Journal Entry' : 'New Journal Entry'} className="max-w-2xl">
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Voucher Type</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.voucher_type} onChange={(e) => setForm({ ...form, voucher_type: e.target.value })}>
                <option value="jv">Journal Voucher (JV)</option>
                <option value="pv">Payment Voucher (PV)</option>
                <option value="rv">Receipt Voucher (RV)</option>
                <option value="cv">Contra Voucher (CV)</option>
              </select>
            </div>
            <Input id="date" label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </div>
          <Input id="desc" label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Journal Lines</label>
              <Button type="button" variant="outline" size="sm" onClick={addLine}>+ Add Line</Button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {form.lines.map((line, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-4 space-y-1">
                    <label className="text-xs text-muted-foreground">Account</label>
                    <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={line.account_id} onChange={(e) => updateLine(i, 'account_id', e.target.value)} required>
                      <option value="">Select</option>
                      {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2"><Input placeholder="Debit" type="number" step="0.01" value={line.debit} onChange={(e) => updateLine(i, 'debit', e.target.value)} /></div>
                  <div className="col-span-2"><Input placeholder="Credit" type="number" step="0.01" value={line.credit} onChange={(e) => updateLine(i, 'credit', e.target.value)} /></div>
                  <div className="col-span-3"><Input placeholder="Desc" value={line.description} onChange={(e) => updateLine(i, 'description', e.target.value)} /></div>
                  <div className="col-span-1">
                    {form.lines.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, lines: form.lines.filter((_, j) => j !== i) })}>×</Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">{editId ? 'Save Changes' : 'Create Entry'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
