import { useEffect, useState, useRef } from 'react'
import api from '../lib/api'
import { formatCurrency, formatDate } from '../lib/utils'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Dialog } from '../components/ui/dialog'
import { Plus, Upload, Check, AlertCircle, RefreshCw, Layers, ArrowRight, ShieldCheck } from 'lucide-react'

export default function BankReconciliation() {
  const [accounts, setAccounts] = useState<any[]>([])
  const [txns, setTxns] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ bank_account_id: '', date: new Date().toISOString().split('T')[0], description: '', reference: '', direction: 'inflow', amount: '' })
  const [accOpen, setAccOpen] = useState(false)
  const [accError, setAccError] = useState('')
  const [accForm, setAccForm] = useState({ account_name: '', account_number: '', bank_name: '', account_type: 'checking', currency_code: 'MMK', opening_balance: '' })

  // Reconcilation Matching Dashboard States
  const [csvFile, setCsvFile] = useState<File | null>(null)
  const [uploadBankId, setUploadBankId] = useState('')
  const [uploading, setUploading] = useState(false)
  const [matchResults, setMatchResults] = useState<any[]>([])
  const [bulkReconciling, setBulkReconciling] = useState(false)
  const [reconciledCount, setReconciledCount] = useState<number | null>(null)
  
  const fileInputRef = useRef<HTMLInputElement>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [aRes, tRes] = await Promise.all([
        api.get('/cash/bank-accounts'),
        api.get('/cash/bank-transactions')
      ])
      setAccounts(aRes.data || [])
      setTxns(tRes.data || [])
    } catch { /* silent */ } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/cash/bank-transactions', {
        ...form,
        bank_account_id: parseInt(form.bank_account_id),
        amount: parseFloat(form.amount),
      })
      setOpen(false)
      setForm({ bank_account_id: '', date: new Date().toISOString().split('T')[0], description: '', reference: '', direction: 'inflow', amount: '' })
      load()
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to create transaction')
    }
  }

  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    setAccError('')
    try {
      await api.post('/cash/bank-accounts', { ...accForm, opening_balance: parseFloat(accForm.opening_balance) || 0 })
      setAccOpen(false)
      setAccForm({ account_name: '', account_number: '', bank_name: '', account_type: 'checking', currency_code: 'MMK', opening_balance: '' })
      load()
    } catch (err: any) {
      setAccError(err?.response?.data?.detail || err?.message || 'Failed to create bank account')
    }
  }

  const reconcile = async (id: number) => {
    try {
      await api.patch(`/cash/bank-transactions/${id}/reconcile`)
      // If matches are active, update its status
      setMatchResults(prev => prev.map(m => {
        if (m.recommended_match && m.recommended_match.id === id) {
          return {
            ...m,
            recommended_match: { ...m.recommended_match, reconciled: true }
          }
        }
        return m
      }))
      load()
    } catch { /* silent */ }
  }

  // Upload bank statement handler
  const handleUploadStatement = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!csvFile || !uploadBankId) {
      setError('Please select a bank account and select a CSV file.')
      return
    }

    setUploading(true)
    setError('')
    setMatchResults([])
    setReconciledCount(null)

    const formData = new FormData()
    formData.append('file', csvFile)

    try {
      const res = await api.post(`/cash/bank-accounts/${uploadBankId}/upload-statement`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })
      setMatchResults(res.data.matches || [])
      setCsvFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to process bank statement upload.')
    } finally {
      setUploading(false)
    }
  }

  // Bulk reconcile suggestions
  const handleBulkReconcile = async () => {
    const validMatches = matchResults.filter(r => r.recommended_match && !r.recommended_match.reconciled)
    if (validMatches.length === 0) return

    setBulkReconciling(true)
    setError('')
    let successes = 0

    try {
      for (const match of validMatches) {
        try {
          await api.patch(`/cash/bank-transactions/${match.recommended_match.id}/reconcile`)
          successes++
        } catch {
          // Continue bulk
        }
      }
      setReconciledCount(successes)
      // Refresh list
      setMatchResults(prev => prev.map(m => {
        if (m.recommended_match) {
          return {
            ...m,
            recommended_match: { ...m.recommended_match, reconciled: true }
          }
        }
        return m
      }))
      load()
    } catch (err) {
      setError('Bulk reconciliation encountered some failures.')
    } finally {
      setBulkReconciling(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bank Accounts & Reconciliation</h1>
          <p className="text-xs text-muted-foreground mt-1">Manage corporate cash balances and automate bank reconciliations.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="border-indigo-200 text-indigo-700 hover:bg-indigo-50" onClick={() => setAccOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Account
          </Button>
          <Button onClick={() => setOpen(true)} className="bg-primary text-primary-foreground">
            <Plus className="mr-2 h-4 w-4" />
            New Transaction
          </Button>
        </div>
      </div>

      {/* Account Balances Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {accounts.map((a) => (
          <Card key={a.id} className="shadow-xs hover:shadow-md transition-all border-slate-200/80 dark:border-slate-800">
            <CardHeader className="pb-3 border-b border-slate-50 dark:border-slate-900 bg-slate-50/30 dark:bg-slate-950/20">
              <CardTitle className="text-sm font-bold text-slate-800 dark:text-slate-200 flex justify-between items-center">
                <span>{a.account_name}</span>
                <span className="font-mono text-xs text-muted-foreground uppercase">{a.currency_code}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs pt-4">
              <div className="flex justify-between"><span className="text-muted-foreground">Bank Institution:</span><span className="font-semibold">{a.bank_name || '-'}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Account Number:</span><span className="font-mono font-medium">{a.account_number || '-'}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">GL Branch Segment:</span><Badge variant="default" className="text-2xs px-1.5 py-0.2">{a.branch_code || 'HQ'}</Badge></div>
              <hr className="border-slate-100 dark:border-slate-800 my-1" />
              <div className="flex justify-between items-baseline font-bold text-sm text-slate-900 dark:text-white">
                <span>Authorized Ledger Balance:</span>
                <span className="font-mono text-base font-extrabold text-indigo-600 dark:text-indigo-400">{formatCurrency(a.current_balance, a.currency_code)}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Reconcile Upload Section */}
      <Card className="border-indigo-100 bg-indigo-50/10 dark:bg-indigo-950/10 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold flex items-center gap-2 text-indigo-700 dark:text-indigo-400">
            <Upload className="h-4 w-4" />
            Automated Bank Statement Matching (CSV)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUploadStatement} className="flex flex-col md:flex-row items-end gap-4">
            <div className="flex-1 w-full space-y-1">
              <label className="text-2xs font-bold text-slate-500 uppercase tracking-wider">Target Bank Account</label>
              <select 
                className="flex h-10 w-full rounded-md border border-indigo-100/50 bg-background px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                value={uploadBankId}
                onChange={(e) => setUploadBankId(e.target.value)}
                required
              >
                <option value="">Select Account...</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.account_name} ({a.currency_code})</option>)}
              </select>
            </div>
            
            <div className="flex-1 w-full space-y-1">
              <label className="text-2xs font-bold text-slate-500 uppercase tracking-wider">Select Bank CSV Statement</label>
              <Input 
                ref={fileInputRef}
                type="file" 
                accept=".csv"
                className="border-indigo-100/50 bg-background hover:bg-slate-50 text-xs" 
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                required
              />
            </div>

            <Button 
              type="submit" 
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center gap-1.5 shrink-0"
              disabled={uploading || !uploadBankId || !csvFile}
            >
              {uploading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin mr-1" />
                  Matching...
                </>
              ) : (
                <>
                  <Layers className="h-4 w-4 mr-1" />
                  Upload & Auto-Match
                </>
              )}
            </Button>
          </form>

          {error && (
            <div className="flex items-center gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 mt-4 text-rose-600 text-xs font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Matching Workbench Dashboard */}
      {matchResults.length > 0 && (
        <Card className="border-emerald-200/80 bg-emerald-50/5 dark:bg-emerald-950/5 shadow-md">
          <CardHeader className="border-b border-emerald-100 dark:border-emerald-900 pb-4 flex flex-row flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle className="text-sm font-bold text-emerald-800 dark:text-emerald-400 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5" />
                Statement Reconciliation Matches
              </CardTitle>
              <p className="text-3xs text-muted-foreground mt-1">Review the matches detected from the statement and click bulk reconcile.</p>
            </div>
            
            <div className="flex items-center gap-2">
              <Button 
                variant="outline"
                size="sm"
                onClick={() => setMatchResults([])}
              >
                Clear matches
              </Button>
              <Button 
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                size="sm"
                onClick={handleBulkReconcile}
                disabled={bulkReconciling || matchResults.filter(r => r.recommended_match && !r.recommended_match.reconciled).length === 0}
              >
                {bulkReconciling ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Reconciling...
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5 mr-1.5" />
                    Bulk Reconcile All Suggestions
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {reconciledCount !== null && (
              <div className="m-4 flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-400 text-xs font-bold">
                <Check className="h-4 w-4" />
                Successfully reconciled {reconciledCount} matches!
              </div>
            )}
            
            <Table>
              <TableHeader className="bg-emerald-50/20 dark:bg-emerald-900/10">
                <TableRow>
                  <TableHead className="w-1/2 py-2 text-emerald-800 dark:text-emerald-400 font-bold">CSV Statement Row</TableHead>
                  <TableHead className="w-1/2 py-2 text-emerald-800 dark:text-emerald-400 font-bold">Recommended ERP Match</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {matchResults.map((match, i) => (
                  <TableRow key={i} className="hover:bg-slate-50/10 dark:hover:bg-slate-900/10 border-b border-slate-100 dark:border-slate-800">
                    <TableCell className="align-top py-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-2xs font-semibold font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">CSV</span>
                          <span className="text-xs text-muted-foreground">{match.statement_row.date}</span>
                        </div>
                        <div className="font-semibold text-xs text-slate-800 dark:text-slate-200">{match.statement_row.description}</div>
                        <div className="flex justify-between items-baseline pt-1">
                          <span className="text-3xs font-mono text-muted-foreground">{match.statement_row.reference || 'No Reference'}</span>
                          <span className={`font-mono text-xs font-bold ${match.statement_row.direction === 'inflow' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {match.statement_row.direction === 'inflow' ? '+' : '-'} {formatCurrency(match.statement_row.amount)}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    
                    <TableCell className="align-top py-3 border-l border-slate-100 dark:border-slate-800 bg-emerald-50/10 dark:bg-emerald-950/5">
                      {match.recommended_match ? (
                        <div className="space-y-1 relative">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Badge 
                                variant="default"
                                className={
                                  match.recommended_match.score >= 80
                                    ? 'bg-emerald-100 text-emerald-800 border-0 text-2xs hover:bg-emerald-100'
                                    : 'bg-amber-100 text-amber-800 border-0 text-2xs hover:bg-amber-100'
                                }
                              >
                                {match.recommended_match.score}% Confident Match
                              </Badge>
                              <span className="text-3xs text-muted-foreground">{match.recommended_match.date}</span>
                            </div>
                            
                            {match.recommended_match.reconciled ? (
                              <Badge variant="success" className="text-2xs py-0 px-1.5 flex items-center gap-0.5"><Check className="h-3 w-3" /> Reconciled</Badge>
                            ) : (
                              <Button 
                                size="sm"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-3xs px-2 py-0.5 h-6"
                                onClick={() => reconcile(match.recommended_match.id)}
                              >
                                Match
                              </Button>
                            )}
                          </div>
                          
                          <div className="font-semibold text-xs text-slate-800 dark:text-slate-200">{match.recommended_match.description}</div>
                          <div className="flex justify-between items-baseline pt-1">
                            <span className="text-3xs font-mono text-muted-foreground">{match.recommended_match.reference || 'No Ref'}</span>
                            <span className={`font-mono text-xs font-bold ${match.recommended_match.direction === 'inflow' ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {match.recommended_match.direction === 'inflow' ? '+' : '-'} {formatCurrency(match.recommended_match.amount)}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="h-full flex flex-col justify-center items-center py-4 text-center text-muted-foreground">
                          <AlertCircle className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="text-3xs">No secure matching ledger line detected in ERP</span>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Normal Transactions List */}
      <Card className="shadow-md border-slate-200/80 dark:border-slate-800">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-bold">Unreconciled Bank Journal Transactions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center items-center py-20 text-muted-foreground">
              <RefreshCw className="h-8 w-8 animate-spin text-primary mr-3" />
              <span>Loading ledger journal transactions...</span>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50 dark:bg-slate-900/50">
                  <TableHead className="font-semibold">Date</TableHead>
                  <TableHead className="font-semibold">Account</TableHead>
                  <TableHead className="font-semibold">Description</TableHead>
                  <TableHead className="font-semibold">Reference</TableHead>
                  <TableHead className="font-semibold">Direction</TableHead>
                  <TableHead className="font-semibold text-right">Amount</TableHead>
                  <TableHead className="font-semibold text-center">Status</TableHead>
                  <TableHead className="font-semibold text-center">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {txns.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                      No bank transactions registered. Click "New Transaction" to register ledger entries.
                    </TableCell>
                  </TableRow>
                ) : (
                  txns.map((t) => (
                    <TableRow key={t.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-900/30">
                      <TableCell className="text-xs">{formatDate(t.date)}</TableCell>
                      <TableCell className="font-medium text-xs">{t.bank_account_name}</TableCell>
                      <TableCell className="max-w-[200px] truncate text-xs">{t.description}</TableCell>
                      <TableCell className="font-mono text-3xs text-muted-foreground">{t.reference || '-'}</TableCell>
                      <TableCell>
                        <Badge 
                          variant={t.direction === 'inflow' ? 'success' : 'danger'}
                          className={
                            t.direction === 'inflow' 
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 hover:bg-emerald-50 border-0'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400 hover:bg-rose-50 border-0'
                          }
                        >
                          {t.direction === 'inflow' ? 'Deposit' : 'Withdrawal'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-bold text-slate-800 dark:text-slate-200">{formatCurrency(t.amount)}</TableCell>
                      <TableCell className="text-center">
                        <Badge 
                          variant={t.status === 'reconciled' ? 'success' : t.status === 'cleared' ? 'warning' : 'default'}
                          className={
                            t.status === 'reconciled'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 hover:bg-emerald-50 border-0'
                              : t.status === 'cleared'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 hover:bg-amber-50 border-0'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-0 hover:bg-slate-100'
                          }
                        >
                          {t.status.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {t.status !== 'reconciled' ? (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="bg-emerald-50/50 hover:bg-emerald-600 hover:text-white border-emerald-200 text-emerald-700 dark:bg-emerald-950/10 dark:border-emerald-900"
                            onClick={() => reconcile(t.id)}
                          >
                            Reconcile
                          </Button>
                        ) : (
                          <span className="text-2xs text-muted-foreground italic font-medium flex items-center justify-center gap-0.5">
                            <Check className="h-3 w-3 text-emerald-500" />
                            Complete
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* New Account Dialog */}
      <Dialog open={accOpen} onOpenChange={(v) => { setAccOpen(v); if (!v) setAccError('') }} title="Register New Corporate Bank Account">
        <form onSubmit={createAccount} className="space-y-4">
          {accError && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{accError}</div>}
          <div className="grid grid-cols-2 gap-4">
            <Input id="acc_name" label="Account Name *" value={accForm.account_name} onChange={(e) => setAccForm({ ...accForm, account_name: e.target.value })} required />
            <Input id="acc_no" label="Account Number" value={accForm.account_number} onChange={(e) => setAccForm({ ...accForm, account_number: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="bank" label="Bank Name" value={accForm.bank_name} onChange={(e) => setAccForm({ ...accForm, bank_name: e.target.value })} />
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Account Type</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={accForm.account_type} onChange={(e) => setAccForm({ ...accForm, account_type: e.target.value })}>
                <option value="checking">Checking / Current Account</option>
                <option value="savings">Savings Account</option>
                <option value="credit_card">Credit Card Account</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="obal" label="Opening Balance *" type="number" step="0.01" value={accForm.opening_balance} onChange={(e) => setAccForm({ ...accForm, opening_balance: e.target.value })} required />
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Currency Code</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={accForm.currency_code} onChange={(e) => setAccForm({ ...accForm, currency_code: e.target.value })}>
                <option value="MMK">MMK</option>
                <option value="USD">USD</option>
                <option value="THB">THB</option>
                <option value="SGD">SGD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setAccOpen(false)}>Cancel</Button>
            <Button type="submit" className="bg-primary text-primary-foreground font-semibold">Create Account</Button>
          </div>
        </form>
      </Dialog>

      {/* New Transaction Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setError('') }} title="Record Manual Bank Transaction">
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-md bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500">Target Bank Account *</label>
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.bank_account_id} onChange={(e) => setForm({ ...form, bank_account_id: e.target.value })} required>
              <option value="">Select Account...</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.account_name} ({a.currency_code})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input id="date" label="Transaction Date *" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Transaction Direction *</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}>
                <option value="inflow">Inflow (Deposit / Receipt)</option>
                <option value="outflow">Outflow (Withdrawal / Payment)</option>
              </select>
            </div>
          </div>
          <Input id="desc" label="Description / Particulars *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          <div className="grid grid-cols-2 gap-4">
            <Input id="amount" label="Amount (Base Currency) *" type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            <Input id="ref" label="Reference / Cheque No" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" className="bg-primary text-primary-foreground font-semibold">Post Transaction</Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
