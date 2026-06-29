import { useEffect, useState } from 'react'
import api from '../lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Building2, PlusCircle, Trash, Check, RefreshCw } from 'lucide-react'

export default function Branches() {
  const [branches, setBranches] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Form states
  const [name, setName] = useState('')
  const [code, setCode] = useState('')

  const loadBranches = async () => {
    setLoading(true)
    try {
      const res = await api.get('/branches')
      setBranches(res.data || [])
    } catch { /* ignore */ } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBranches()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !code) return

    setSaving(true)
    setSaveSuccess(false)
    try {
      await api.post('/branches', {
        name,
        code: code.toUpperCase(),
        is_active: true
      })
      setSaveSuccess(true)
      setName('')
      setCode('')
      loadBranches()
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch { /* ignore */ } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/branches/${id}`)
      loadBranches()
    } catch { /* ignore */ }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Branches & Entities</h1>
        <p className="text-sm text-muted-foreground">Manage organization subdivisions and legal operational entities.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Branch form */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-indigo-500" />
              Add Entity / Branch
            </CardTitle>
            <p className="text-xs text-muted-foreground">Setup a new organizational branch division.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                id="branch-name"
                label="Branch Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Mandalay Subsidiary"
                required
              />
              <Input
                id="branch-code"
                label="Branch Code (Unique)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. MDY"
                required
              />

              <Button type="submit" className="w-full flex items-center justify-center gap-2" disabled={saving}>
                <PlusCircle className="h-4 w-4" />
                {saving ? 'Creating...' : 'Create Branch'}
              </Button>

              {saveSuccess && (
                <div className="flex items-center justify-center gap-1 text-emerald-500 text-xs font-semibold pt-1">
                  <Check className="h-4 w-4" />
                  Branch registered successfully!
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Branches list */}
        <Card className="md:col-span-2 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle className="text-base">Registered Branches</CardTitle>
              <p className="text-xs text-muted-foreground">Active organizational subdivisions.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={loadBranches} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {loading && branches.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground animate-pulse">Loading branches registry...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Branch Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {branches.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-6">No branches configured yet</TableCell>
                    </TableRow>
                  )}
                  {branches.map((branch: any) => (
                    <TableRow key={branch.id} className="hover:bg-muted/10">
                      <TableCell>
                        <Badge className="font-bold border text-indigo-500">{branch.code}</Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-sm">{branch.name}</TableCell>
                      <TableCell>
                        <Badge variant={branch.is_active ? 'success' : 'warning'}>
                          {branch.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(branch.id)}
                          className="hover:text-rose-500 hover:bg-rose-50/50 p-1"
                        >
                          <Trash className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
