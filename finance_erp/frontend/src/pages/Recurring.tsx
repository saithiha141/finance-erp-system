import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Calendar, PlusCircle, Trash, Check, Play, RefreshCw, Layers } from 'lucide-react'

export default function Recurring() {
  const [templates, setTemplates] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [running, setRunning] = useState(false)
  const [runResult, setRunResult] = useState<any>(null)

  // Form states
  const [templateType, setTemplateType] = useState<'invoice' | 'journal_entry'>('invoice')
  const [frequency, setFrequency] = useState('monthly')
  const [nextRunDate, setNextRunDate] = useState(new Date().toISOString().split('T')[0])
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  
  // Simple payload helpers
  const [drAccountId, setDrAccountId] = useState('')
  const [crAccountId, setCrAccountId] = useState('')
  const [invoiceType, setInvoiceType] = useState('receivable')

  const loadData = async () => {
    setLoading(true)
    try {
      const [tplRes, accRes] = await Promise.all([
        api.get('/recurring/templates'),
        api.get('/ledger/accounts')
      ])
      setTemplates(tplRes.data || [])
      setAccounts(accRes.data || [])
    } catch { /* ignore */ } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!description || !amount || parseFloat(amount) <= 0) return

    setSaving(true)
    try {
      let payloadObj = {}
      if (templateType === 'invoice') {
        payloadObj = {
          transaction_type: invoiceType,
          amount: parseFloat(amount),
          description,
          customer_id: invoiceType === 'receivable' ? 1 : null,
          vendor_id: invoiceType === 'payable' ? 1 : null
        }
      } else {
        if (!drAccountId || !crAccountId) return
        payloadObj = {
          voucher_type: 'jv',
          description,
          lines: [
            {
              account_id: parseInt(drAccountId),
              debit: parseFloat(amount),
              credit: 0.0,
              description
            },
            {
              account_id: parseInt(crAccountId),
              debit: 0.0,
              credit: parseFloat(amount),
              description
            }
          ]
        }
      }

      await api.post('/recurring/templates', {
        template_type: templateType,
        frequency,
        next_run_date: nextRunDate,
        payload: JSON.stringify(payloadObj)
      })

      setDescription('')
      setAmount('')
      setDrAccountId('')
      setCrAccountId('')
      loadData()
    } catch { /* ignore */ } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/recurring/templates/${id}`)
      loadData()
    } catch { /* ignore */ }
  }

  const runPendingTemplates = async () => {
    setRunning(true)
    setRunResult(null)
    try {
      const res = await api.post('/recurring/run-pending')
      setRunResult(res.data)
      loadData()
      setTimeout(() => setRunResult(null), 5000)
    } catch { /* ignore */ } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recurring Templates</h1>
          <p className="text-sm text-muted-foreground">Automate weekly, monthly, or annual invoicing and journal entries.</p>
        </div>
        <Button onClick={runPendingTemplates} disabled={running} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700">
          <Play className="h-4 w-4" />
          {running ? 'Processing...' : 'Process Schedules'}
        </Button>
      </div>

      {runResult && (
        <Card className="bg-emerald-50 border-emerald-200 text-emerald-800 p-4 rounded-lg flex items-center gap-3">
          <Check className="h-5 w-5 text-emerald-600" />
          <div className="text-sm font-semibold">
            Schedules processed successfully! Generated {runResult.generated_journals} journal entry drafts and {runResult.generated_invoices} invoices.
          </div>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {/* Creator form */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-primary" />
              New Schedule Template
            </CardTitle>
            <p className="text-xs text-muted-foreground">Setup automatic spawners for ledger transactions.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Template Type</label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1"
                    variant={templateType === 'invoice' ? 'default' : 'outline'}
                    onClick={() => setTemplateType('invoice')}
                  >
                    Invoice
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1"
                    variant={templateType === 'journal_entry' ? 'default' : 'outline'}
                    onClick={() => setTemplateType('journal_entry')}
                  >
                    Journal Entry
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                    className="w-full rounded-md border bg-background px-3 py-1.5 text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="annually">Annually</option>
                  </select>
                </div>
                <Input
                  id="next-run"
                  label="Next Run Date"
                  type="date"
                  value={nextRunDate}
                  onChange={(e) => setNextRunDate(e.target.value)}
                  required
                />
              </div>

              <Input
                id="tpl-desc"
                label="Description template"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Monthly Office Rent"
                required
              />

              <Input
                id="tpl-amount"
                label="Amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 500000"
                required
              />

              {templateType === 'invoice' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Invoice Type</label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1"
                      variant={invoiceType === 'receivable' ? 'default' : 'outline'}
                      onClick={() => setInvoiceType('receivable')}
                    >
                      Customer (AR)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1"
                      variant={invoiceType === 'payable' ? 'default' : 'outline'}
                      onClick={() => setInvoiceType('payable')}
                    >
                      Vendor (AP)
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Debit GL Account</label>
                    <select
                      value={drAccountId}
                      onChange={(e) => setDrAccountId(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                      required
                    >
                      <option value="">Select Account...</option>
                      {accounts.map(acc => (
                        <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Credit GL Account</label>
                    <select
                      value={crAccountId}
                      onChange={(e) => setCrAccountId(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                      required
                    >
                      <option value="">Select Account...</option>
                      {accounts.map(acc => (
                        <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full flex items-center justify-center gap-2" disabled={saving}>
                <PlusCircle className="h-4 w-4" />
                {saving ? 'Creating...' : 'Create Template'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Templates table */}
        <Card className="md:col-span-2 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle className="text-base">Configured Schedules</CardTitle>
              <p className="text-xs text-muted-foreground">View, run, or delete recurring spawner configs.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={loadData} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {loading && templates.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground animate-pulse">Loading configured templates...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Frequency</TableHead>
                    <TableHead>Next Date</TableHead>
                    <TableHead>Last Run</TableHead>
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templates.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-6">No scheduled templates configured yet</TableCell>
                    </TableRow>
                  )}
                  {templates.map((tpl: any) => {
                    const parsed = JSON.parse(tpl.payload)
                    return (
                      <TableRow key={tpl.id} className="hover:bg-muted/10">
                        <TableCell>
                          <div className="space-y-1">
                            <Badge className="text-[10px] uppercase font-bold border text-primary">
                              {tpl.template_type}
                            </Badge>
                            <div className="text-xs font-semibold text-foreground truncate max-w-[200px]" title={parsed.description}>
                              {parsed.description}
                            </div>
                            <div className="text-[10px] font-mono font-medium text-muted-foreground">
                              Amount: {formatCurrency(parsed.amount)}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className="text-[10px] capitalize font-semibold border border-indigo-100 text-indigo-600">
                            {tpl.frequency}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs font-bold font-mono text-amber-500">{tpl.next_run_date}</TableCell>
                        <TableCell className="text-xs font-semibold font-mono text-muted-foreground">
                          {tpl.last_run_date || '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(tpl.id)}
                            className="hover:text-rose-500 hover:bg-rose-50/50 p-1"
                          >
                            <Trash className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
