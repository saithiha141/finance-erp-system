import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Building2, PlusCircle, Trash, Play, RefreshCw, Landmark, Coins, Scale, CheckCircle2, AlertCircle } from 'lucide-react'

export default function FixedAssets() {
  const [assets, setAssets] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  
  // Success & error feedback
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Form states
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0])
  const [purchaseCost, setPurchaseCost] = useState('')
  const [salvageValue, setSalvageValue] = useState('0')
  const [usefulLife, setUsefulLife] = useState('5')
  const [assetAcc, setAssetAcc] = useState('')
  const [depAcc, setDepAcc] = useState('')
  
  const [showAddForm, setShowAddForm] = useState(false)

  const loadData = async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const [assetRes, accRes] = await Promise.all([
        api.get('/fixed-assets'),
        api.get('/ledger/accounts')
      ])
      setAssets(assetRes.data || [])
      
      const glAccounts = accRes.data || []
      setAccounts(glAccounts)

      // Auto-set default accounts
      const defaultAsset = glAccounts.find((a: any) => a.code === '1500')
      const defaultDep = glAccounts.find((a: any) => a.code === '5500')
      if (defaultAsset) setAssetAcc(defaultAsset.id.toString())
      if (defaultDep) setDepAcc(defaultDep.id.toString())
    } catch {
      setErrorMsg('Failed to load assets registry data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !code || !purchaseCost || !usefulLife || !assetAcc || !depAcc) {
      setErrorMsg('Please fill in all required fields.')
      return
    }

    setSaving(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const payload = {
        name,
        code: code.toUpperCase(),
        purchase_date: purchaseDate,
        purchase_cost: parseFloat(purchaseCost),
        salvage_value: parseFloat(salvageValue || '0'),
        useful_life_years: parseInt(usefulLife),
        asset_account_id: parseInt(assetAcc),
        depreciation_expense_account_id: parseInt(depAcc)
      }
      
      await api.post('/fixed-assets', payload)
      setSuccessMsg(`Asset "${name}" registered successfully!`)
      setShowAddForm(false)
      
      // Reset form
      setName('')
      setCode('')
      setPurchaseCost('')
      setSalvageValue('0')
      setUsefulLife('5')
      
      loadData()
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to register fixed asset.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this fixed asset?')) return
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      await api.delete(`/fixed-assets/${id}`)
      setSuccessMsg('Asset deleted successfully.')
      loadData()
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to delete asset.')
    }
  }

  const handleRunDepreciation = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setLoading(true)
    try {
      const res = await api.post('/fixed-assets/depreciate')
      setSuccessMsg(res.data.message || 'Depreciation run completed successfully.')
      loadData()
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Depreciation spawner failed.')
    } finally {
      setLoading(false)
    }
  }

  // Summary Metrics
  const totalCost = assets.reduce((sum, a) => sum + a.purchase_cost, 0)
  const totalDep = assets.reduce((sum, a) => sum + a.accumulated_depreciation, 0)
  const totalBookValue = totalCost - totalDep

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 text-white shadow-lg">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-indigo-500/20 blur-3xl"></div>
        <div className="absolute -left-10 -bottom-10 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl"></div>
        
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl flex items-center gap-2">
              <Building2 className="h-8 w-8 text-indigo-400" />
              Fixed Asset Registry
            </h1>
            <p className="mt-2 text-sm text-slate-300 max-w-xl">
              Physical assets registry and depreciation spawner. Run straight-line depreciation runs to automatically post double-entry depreciation expense vouchers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2"
              onClick={handleRunDepreciation}
              disabled={loading || assets.length === 0}
            >
              <Play className="h-4 w-4" />
              Run Monthly Depreciation
            </Button>
            <Button 
              variant="outline"
              className="bg-white/10 border-white/20 hover:bg-white/20 text-white flex items-center gap-2"
              onClick={() => setShowAddForm(!showAddForm)}
            >
              <PlusCircle className="h-4 w-4" />
              {showAddForm ? 'View Registry' : 'Register Asset'}
            </Button>
          </div>
        </div>
      </div>

      {/* Success/Error Alerts */}
      {successMsg && (
        <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-400">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <p className="text-sm font-medium">{successMsg}</p>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-rose-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm font-medium">{errorMsg}</p>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="shadow-xs hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Acquisition Cost</CardTitle>
            <Coins className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{formatCurrency(totalCost)}</div>
            <p className="text-3xs text-muted-foreground mt-1">Book value before depreciation write-downs</p>
          </CardContent>
        </Card>
        
        <Card className="shadow-xs hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Acc. Depreciation</CardTitle>
            <Scale className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">{formatCurrency(totalDep)}</div>
            <p className="text-3xs text-muted-foreground mt-1">Accumulated life depreciation written off</p>
          </CardContent>
        </Card>
        
        <Card className="shadow-xs hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Net Book Value</CardTitle>
            <Landmark className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(totalBookValue)}</div>
            <p className="text-3xs text-muted-foreground mt-1">Net worth of fixed corporate capital</p>
          </CardContent>
        </Card>
      </div>

      {showAddForm ? (
        /* Form Card */
        <Card className="shadow-md">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800">
            <CardTitle className="text-lg font-bold">Register Physical Asset</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Asset Name *</label>
                  <Input 
                    placeholder="e.g. Delivery Truck / Office Servers" 
                    value={name} 
                    onChange={(e) => setName(e.target.value)} 
                    required 
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Asset Code *</label>
                  <Input 
                    placeholder="e.g. FA-TRUCK-01" 
                    value={code} 
                    onChange={(e) => setCode(e.target.value)} 
                    required 
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Acquisition Date *</label>
                  <Input 
                    type="date"
                    value={purchaseDate} 
                    onChange={(e) => setPurchaseDate(e.target.value)} 
                    required 
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Purchase Cost (MMK) *</label>
                  <Input 
                    type="number"
                    step="0.01"
                    placeholder="e.g. 15000000" 
                    value={purchaseCost} 
                    onChange={(e) => setPurchaseCost(e.target.value)} 
                    required 
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Salvage Value (MMK)</label>
                  <Input 
                    type="number"
                    step="0.01"
                    placeholder="e.g. 2000000" 
                    value={salvageValue} 
                    onChange={(e) => setSalvageValue(e.target.value)} 
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Useful Life (Years) *</label>
                  <Input 
                    type="number"
                    placeholder="e.g. 5" 
                    value={usefulLife} 
                    onChange={(e) => setUsefulLife(e.target.value)} 
                    required 
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Asset Account (GL) *</label>
                  <select 
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={assetAcc}
                    onChange={(e) => setAssetAcc(e.target.value)}
                    required
                  >
                    <option value="">Select Asset Account</option>
                    {accounts.filter(a => a.type === 'asset').map(a => (
                      <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 block">Depreciation Expense Account (GL) *</label>
                  <select 
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={depAcc}
                    onChange={(e) => setDepAcc(e.target.value)}
                    required
                  >
                    <option value="">Select Expense Account</option>
                    {accounts.filter(a => a.type === 'expense').map(a => (
                      <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button variant="outline" type="button" onClick={() => setShowAddForm(false)}>Cancel</Button>
                <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground font-semibold">
                  {saving ? 'Saving...' : 'Register Asset'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        /* Registry Table Card */
        <Card className="shadow-md border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center items-center py-20 text-muted-foreground">
                <RefreshCw className="h-8 w-8 animate-spin text-primary mr-3" />
                <span>Loading fixed assets book...</span>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/50 dark:bg-slate-900/50">
                    <TableHead className="font-semibold">Code / Name</TableHead>
                    <TableHead className="font-semibold">Acquisition</TableHead>
                    <TableHead className="font-semibold text-right">Cost</TableHead>
                    <TableHead className="font-semibold text-right">Salvage Value</TableHead>
                    <TableHead className="font-semibold text-center">Life (Y)</TableHead>
                    <TableHead className="font-semibold text-right">Acc. Depreciation</TableHead>
                    <TableHead className="font-semibold text-right">Net Worth</TableHead>
                    <TableHead className="font-semibold text-center">Status</TableHead>
                    <TableHead className="font-semibold text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assets.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="h-32 text-center text-muted-foreground">
                        No fixed assets registered. Click "Register Asset" to add new equipment.
                      </TableCell>
                    </TableRow>
                  ) : (
                    assets.map((asset) => {
                      const netWorth = asset.purchase_cost - asset.accumulated_depreciation
                      return (
                        <TableRow key={asset.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-900/30">
                          <TableCell>
                            <div className="font-bold text-slate-800 dark:text-slate-200">{asset.name}</div>
                            <div className="font-mono text-3xs text-muted-foreground">{asset.code}</div>
                          </TableCell>
                          <TableCell className="text-xs">{asset.purchase_date}</TableCell>
                          <TableCell className="text-right font-mono text-xs">{formatCurrency(asset.purchase_cost)}</TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground">{formatCurrency(asset.salvage_value)}</TableCell>
                          <TableCell className="text-center text-xs font-semibold">{asset.useful_life_years}</TableCell>
                          <TableCell className="text-right font-mono text-xs text-amber-600 dark:text-amber-400 font-semibold">
                            {formatCurrency(asset.accumulated_depreciation)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                            {formatCurrency(netWorth)}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge 
                              variant={asset.is_fully_depreciated ? 'default' : 'success'}
                              className={
                                asset.is_fully_depreciated 
                                  ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400'
                              }
                            >
                              {asset.is_fully_depreciated ? 'Fully Depreciated' : 'Active'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="border-rose-200 text-rose-600 hover:bg-rose-500 hover:text-white dark:border-rose-900/50"
                              onClick={() => handleDelete(asset.id)}
                            >
                              <Trash className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
