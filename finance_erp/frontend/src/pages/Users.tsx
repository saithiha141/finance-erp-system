import { useEffect, useState } from 'react'
import api from '../lib/api'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Dialog } from '../components/ui/dialog'
import { Plus, Pencil, Trash2, KeyRound } from 'lucide-react'

export default function Users() {
  const [users, setUsers] = useState<any[]>([])
  const [roles, setRoles] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<any>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ username: '', email: '', password: '', full_name: '', role_id: '' })
  const [pwOpen, setPwOpen] = useState(false)
  const [pwUser, setPwUser] = useState<any>(null)
  const [pwForm, setPwForm] = useState({ password: '', confirm: '' })

  const load = async () => {
    try {
      const [uRes, rRes] = await Promise.all([api.get('/auth/users'), api.get('/auth/roles')])
      setUsers(uRes.data)
      setRoles(rRes.data)
    } catch { /* silent */ }
  }

  useEffect(() => { load() }, [])

  const openNew = () => {
    setEdit(null)
    setForm({ username: '', email: '', password: '', full_name: '', role_id: '' })
    setError('')
    setSuccess('')
    setOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      if (edit) {
        const payload: any = { email: form.email, full_name: form.full_name, role_id: parseInt(form.role_id) }
        if (form.password) payload.password = form.password
        await api.put(`/auth/users/${edit.id}`, payload)
        setSuccess('User updated')
      } else {
        await api.post('/auth/users', { ...form, role_id: parseInt(form.role_id) })
        setSuccess('User created')
      }
      setOpen(false)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to save user')
    }
  }

  const deleteUser = async (id: number, username: string) => {
    if (!confirm(`Delete user "${username}"? This cannot be undone.`)) return
    setError('')
    setSuccess('')
    try {
      await api.delete(`/auth/users/${id}`)
      setSuccess(`User "${username}" deleted`)
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to delete user')
    }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (pwForm.password !== pwForm.confirm) {
      setError('Passwords do not match')
      return
    }
    if (pwForm.password.length < 4) {
      setError('Password must be at least 4 characters')
      return
    }
    try {
      await api.put(`/auth/users/${pwUser.id}`, { password: pwForm.password })
      setPwOpen(false)
      setPwUser(null)
      setPwForm({ password: '', confirm: '' })
      setSuccess('Password changed successfully')
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to change password')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">User Management</h1>
        <Button onClick={openNew}><Plus className="mr-2 h-4 w-4" />New User</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Full Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.username}</TableCell>
                  <TableCell>{u.full_name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell><Badge>{u.role_name}</Badge></TableCell>
                  <TableCell>
                    <Badge variant={u.is_active ? 'success' : 'danger'}>{u.is_active ? 'Active' : 'Inactive'}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => {
                        setPwUser(u)
                        setPwForm({ password: '', confirm: '' })
                        setError('')
                        setSuccess('')
                        setPwOpen(true)
                      }} title="Change Password"><KeyRound className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => {
                        setEdit(u)
                        setForm({ username: u.username, email: u.email, password: '', full_name: u.full_name, role_id: String(u.role_id) })
                        setError('')
                        setSuccess('')
                        setOpen(true)
                      }}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => deleteUser(u.id, u.username)} title="Delete User"><Trash2 className="h-4 w-4 text-red-500" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {success && <div className="rounded-md bg-green-50 dark:bg-green-950/50 p-3 text-sm text-green-800 dark:text-green-200">{success}</div>}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEdit(null); setError('') } }} title={edit ? 'Edit User' : 'New User'}>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          {!edit && (
            <Input id="username" label="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
          )}
          <div className="grid grid-cols-2 gap-4">
            <Input id="fullname" label="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
            <Input id="email" label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          {!edit ? (
            <Input id="password" label="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          ) : (
            <Input id="password" label="New Password (leave blank to keep current)" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          )}
          <div className="space-y-1">
            <label className="text-sm font-medium">Role</label>
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })} required>
              <option value="">Select Role</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">{edit ? 'Update' : 'Create'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={pwOpen} onOpenChange={(v) => { setPwOpen(v); if (!v) { setPwUser(null); setError('') } }} title={`Change Password - ${pwUser?.username || ''}`}>
        <form onSubmit={changePassword} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <Input id="newpw" label="New Password" type="password" value={pwForm.password} onChange={(e) => setPwForm({ ...pwForm, password: e.target.value })} required />
          <Input id="confirmpw" label="Confirm Password" type="password" value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} required />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setPwOpen(false)}>Cancel</Button>
            <Button type="submit">Change Password</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
