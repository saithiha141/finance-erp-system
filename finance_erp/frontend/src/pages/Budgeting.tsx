import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { BarChart, Percent, PlusCircle, Check, AlertCircle } from 'lucide-react'

export default function Budgeting() {
  const [activeTab, setActiveTab] = useState<'planner' | 'variance'>('variance')
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7)) // "YYYY-MM"
  
  // Planner states
  const [accounts, setAccounts] = useState<any[]>([])
  const [budgets, setBudgets] = useState<Record<number, number>>({}) // accountId -> amount
  const [loadingAccounts, setLoadingAccounts] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Variance states
  const [varianceItems, setVarianceItems] = useState<any[]>([])
  const [loadingVariance, setLoadingVariance] = useState(false)

  // Load accounts and budgets for planner
  const loadPlannerData = async () => {
    setLoadingAccounts(true)
    setSaveSuccess(false)
    try {
      const [accRes, budgetRes] = await Promise.all([
        api.get('/ledger/accounts'),
        api.get('/budgets', { params: { month } })
      ])
      setAccounts(accRes.data || [])
      
      const budgetMap: Record<number, number> = {}
      budgetRes.data?.forEach((b: any) => {
        budgetMap[b.account_id] = b.amount
      })
      setBudgets(budgetMap)
    } catch { /* ignore */ } finally {
      setLoadingAccounts(false)
    }
  }

  // Load variance report
  const loadVarianceData = async () => {
    setLoadingVariance(true)
    try {
      const res = await api.get('/budgets/variance', { params: { month } })
      setVarianceItems(res.data?.items || [])
    } catch { /* ignore */ } finally {
      setLoadingVariance(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'planner') {
      loadPlannerData()
    } else {
      loadVarianceData()
    }
  }, [activeTab, month])

  const handleBudgetChange = (accountId: number, val: string) => {
    setBudgets(prev => ({
      ...prev,
      [accountId]: parseFloat(val) || 0
    }))
  }

  const saveBudgets = async () => {
    setSaving(true)
    setSaveSuccess(false)
    try {
      // POST all budgets that are non-zero or already in the database
      const promises = Object.entries(budgets).map(([accountId, amount]) => {
        return api.post('/budgets', {
          account_id: parseInt(accountId),
          amount,
          month
        })
      })
      await Promise.all(promises)
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch { /* ignore */ } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Budgeting & Variance</h1>
          <p className="text-sm text-muted-foreground">Manage monthly budget allocations and analyze spending performance.</p>
        </div>
        <div className="flex items-center gap-3">
          <Input
            id="budget-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-40 font-semibold"
          />
          <div className="flex rounded-lg border bg-background p-1 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('variance')}
              className={`rounded-md px-3 py-1.5 transition-all ${
                activeTab === 'variance' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Variance Report
            </button>
            <button
              onClick={() => setActiveTab('planner')}
              className={`rounded-md px-3 py-1.5 transition-all ${
                activeTab === 'planner' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Budget Planner
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'planner' && (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Budget Planner</CardTitle>
            <p className="text-xs text-muted-foreground">Enter budget limits per GL account for the selected period.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {loadingAccounts ? (
              <div className="py-6 text-center text-muted-foreground animate-pulse">Loading accounts and budgets...</div>
            ) : (
              <>
                <div className="max-h-[55vh] overflow-y-auto border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Account Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="w-48 text-right">Budget Limit ({month})</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {accounts.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground py-6">No accounts found</TableCell>
                        </TableRow>
                      )}
                      {accounts.map((acc: any) => (
                        <TableRow key={acc.id} className="hover:bg-muted/10">
                          <TableCell className="font-mono text-xs text-primary">{acc.code}</TableCell>
                          <TableCell className="font-medium text-sm">{acc.name}</TableCell>
                          <TableCell>
                            <Badge className="text-[10px] uppercase border font-semibold">{acc.type}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <input
                              type="number"
                              placeholder="0.00"
                              value={budgets[acc.id] !== undefined ? budgets[acc.id] : ''}
                              onChange={(e) => handleBudgetChange(acc.id, e.target.value)}
                              className="w-36 rounded-md border bg-transparent px-3 py-1.5 text-right font-mono text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="flex items-center justify-end gap-3 pt-2">
                  {saveSuccess && (
                    <div className="flex items-center gap-1 text-emerald-500 text-xs font-semibold">
                      <Check className="h-4 w-4" />
                      Budgets saved successfully!
                    </div>
                  )}
                  <Button onClick={saveBudgets} disabled={saving} className="flex items-center gap-2">
                    <PlusCircle className="h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Budgets'}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'variance' && (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Budget vs Actual Variance</CardTitle>
            <p className="text-xs text-muted-foreground">Performance report for the period of {month}.</p>
          </CardHeader>
          <CardContent>
            {loadingVariance ? (
              <div className="py-6 text-center text-muted-foreground animate-pulse">Calculating variance report...</div>
            ) : (
              <div className="overflow-x-auto border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Budgeted</TableHead>
                      <TableHead className="text-right">Actual Spent</TableHead>
                      <TableHead className="text-right">Variance</TableHead>
                      <TableHead className="w-56">Utilization Bar</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {varianceItems.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-6">No variance data calculated</TableCell>
                      </TableRow>
                    )}
                    {varianceItems.map((item: any) => {
                      const utilPercent = item.percentage
                      
                      // Progress bar colors based on utilization
                      let barColor = 'bg-emerald-500'
                      let textColor = 'text-emerald-500'
                      if (utilPercent > 100) {
                        barColor = 'bg-rose-500'
                        textColor = 'text-rose-500 font-bold'
                      } else if (utilPercent >= 90) {
                        barColor = 'bg-amber-500'
                        textColor = 'text-amber-500 font-bold'
                      }

                      const hasActivity = item.budget > 0 || item.actual > 0

                      if (!hasActivity) return null // Hide accounts with no budgeting or actual balance to reduce clutter

                      return (
                        <TableRow key={item.account_code} className="hover:bg-muted/10">
                          <TableCell className="text-sm">
                            <span className="font-mono text-xs text-primary mr-2">{item.account_code}</span>
                            <span className="font-semibold text-foreground">{item.account_name}</span>
                          </TableCell>
                          <TableCell>
                            <Badge className="text-[10px] uppercase border">{item.account_type}</Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold">{formatCurrency(item.budget)}</TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold">{formatCurrency(item.actual)}</TableCell>
                          <TableCell className={`text-right font-mono text-xs font-bold ${
                            item.variance > 0 && item.account_type === 'expense' ? 'text-rose-500' : 
                            item.variance < 0 && item.account_type === 'expense' ? 'text-emerald-500' : 'text-muted-foreground'
                          }`}>
                            {item.variance > 0 ? `+${formatCurrency(item.variance)}` : formatCurrency(item.variance)}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className={`font-semibold ${textColor}`}>{Math.round(utilPercent)}%</span>
                                {utilPercent > 100 && (
                                  <AlertCircle className="h-3.5 w-3.5 text-rose-500 animate-bounce" />
                                )}
                              </div>
                              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${barColor} transition-all duration-500`}
                                  style={{ width: `${Math.min(utilPercent, 100)}%` }}
                                ></div>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
