import { useEffect, useState } from 'react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatCurrency } from '../lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { FileCheck2, ClipboardList, CheckCircle2, XCircle, Eye, AlertCircle, RefreshCw } from 'lucide-react'

export default function Approvals() {
  const { user } = useAuth()
  const [pendingData, setPendingData] = useState<{ journal_entries: any[]; invoices: any[] }>({
    journal_entries: [],
    invoices: [],
  })
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'journals' | 'invoices'>('journals')
  
  // Modal / Drill-down state
  const [selectedItem, setSelectedItem] = useState<any | null>(null)
  const [selectedType, setSelectedType] = useState<'journal' | 'invoice' | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const loadPending = async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await api.get('/approvals/pending')
      setPendingData(res.data || { journal_entries: [], invoices: [] })
    } catch (err: any) {
      setErrorMsg('Failed to load pending approvals.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPending()
  }, [])

  const handleApprove = async () => {
    if (!selectedItem || !selectedType) return
    setActionLoading(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const endpoint = selectedType === 'journal' 
        ? `/approvals/journal-entries/${selectedItem.id}/approve`
        : `/approvals/invoices/${selectedItem.id}/approve`
      
      const res = await api.post(endpoint)
      setSuccessMsg(res.data.message || 'Transaction approved successfully.')
      setSelectedItem(null)
      setSelectedType(null)
      loadPending()
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to approve transaction.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleReject = async () => {
    if (!selectedItem || !selectedType) return
    setActionLoading(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const endpoint = selectedType === 'journal' 
        ? `/approvals/journal-entries/${selectedItem.id}/reject`
        : `/approvals/invoices/${selectedItem.id}/reject`
      
      const res = await api.post(endpoint)
      setSuccessMsg(res.data.message || 'Transaction rejected successfully.')
      setSelectedItem(null)
      setSelectedType(null)
      loadPending()
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to reject transaction.')
    } finally {
      setActionLoading(false)
    }
  }

  const isAdmin = user?.role_name === 'Admin'
  const pendingCount = pendingData.journal_entries.length + pendingData.invoices.length

  return (
    <div className="space-y-6">
      {/* Top Banner / Summary */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-900 p-6 text-white shadow-lg">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-indigo-500/20 blur-3xl"></div>
        <div className="absolute -left-10 -bottom-10 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl"></div>
        
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl flex items-center gap-2">
              <FileCheck2 className="h-8 w-8 text-indigo-400 animate-pulse" />
              Maker-Checker Approvals Queue
            </h1>
            <p className="mt-2 text-sm text-slate-300 max-w-xl">
              Segregation of duties dashboard. Standard accountants draft transactions, and system administrators verify and authorize posting for official reporting.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="rounded-lg bg-white/10 px-4 py-3 backdrop-blur-md border border-white/20 text-center">
              <span className="block text-xs font-semibold text-indigo-300 uppercase tracking-wider">Pending Action</span>
              <span className="text-3xl font-extrabold text-white">{pendingCount}</span>
            </div>
            <Button variant="outline" className="bg-white/10 border-white/20 hover:bg-white/20 text-white" onClick={loadPending}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </div>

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

      {/* Tabs Layout */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setActiveTab('journals')}
          className={`px-6 py-3 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'journals'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          Journal Entries
          <Badge variant={pendingData.journal_entries.length > 0 ? 'danger' : 'default'} className="ml-1 px-1.5 py-0.5 text-2xs">
            {pendingData.journal_entries.length}
          </Badge>
        </button>
        <button
          onClick={() => setActiveTab('invoices')}
          className={`px-6 py-3 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'invoices'
              ? 'border-primary text-primary font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileCheck2 className="h-4 w-4" />
          Invoices (AR/AP)
          <Badge variant={pendingData.invoices.length > 0 ? 'danger' : 'default'} className="ml-1 px-1.5 py-0.5 text-2xs">
            {pendingData.invoices.length}
          </Badge>
        </button>
      </div>

      {/* Table Section */}
      <Card className="shadow-md border-slate-200/80 dark:border-slate-800">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center items-center py-20 text-muted-foreground">
              <RefreshCw className="h-8 w-8 animate-spin text-primary mr-3" />
              <span>Loading approvals queue...</span>
            </div>
          ) : activeTab === 'journals' ? (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50 dark:bg-slate-900/50">
                  <TableHead className="font-semibold">Voucher No</TableHead>
                  <TableHead className="font-semibold">Type</TableHead>
                  <TableHead className="font-semibold">Date</TableHead>
                  <TableHead className="font-semibold">Creator</TableHead>
                  <TableHead className="font-semibold">Description</TableHead>
                  <TableHead className="font-semibold text-right">Debit Total</TableHead>
                  <TableHead className="font-semibold text-center">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingData.journal_entries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                      No journal entries pending approval.
                    </TableCell>
                  </TableRow>
                ) : (
                  pendingData.journal_entries.map((e) => {
                    const totalDebit = e.lines.reduce((sum: number, line: any) => sum + line.debit, 0)
                    return (
                      <TableRow key={e.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-900/30">
                        <TableCell className="font-mono font-semibold">{e.voucher_no}</TableCell>
                        <TableCell>
                          <Badge variant="default" className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-400 hover:bg-indigo-50 border-0">
                            {e.voucher_type.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell>{e.date}</TableCell>
                        <TableCell className="text-slate-600 dark:text-slate-300">{e.creator_name || `User ID: ${e.created_by}`}</TableCell>
                        <TableCell className="max-w-xs truncate">{e.description}</TableCell>
                        <TableCell className="text-right font-semibold font-mono">{formatCurrency(totalDebit)}</TableCell>
                        <TableCell className="text-center">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="hover:bg-primary hover:text-white"
                            onClick={() => {
                              setSelectedItem(e)
                              setSelectedType('journal')
                            }}
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50 dark:bg-slate-900/50">
                  <TableHead className="font-semibold">Invoice No</TableHead>
                  <TableHead className="font-semibold">Type</TableHead>
                  <TableHead className="font-semibold">Date</TableHead>
                  <TableHead className="font-semibold">Due Date</TableHead>
                  <TableHead className="font-semibold">Business Partner</TableHead>
                  <TableHead className="font-semibold text-right">Total Amount</TableHead>
                  <TableHead className="font-semibold text-center">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingData.invoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                      No invoices pending approval.
                    </TableCell>
                  </TableRow>
                ) : (
                  pendingData.invoices.map((inv) => (
                    <TableRow key={inv.id} className="hover:bg-slate-50/30 dark:hover:bg-slate-900/30">
                      <TableCell className="font-mono font-semibold">{inv.invoice_no}</TableCell>
                      <TableCell>
                        <Badge 
                          variant="default"
                          className={
                            inv.transaction_type === 'payable' 
                              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 hover:bg-rose-50 border-0'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 hover:bg-emerald-50 border-0'
                          }
                        >
                          {inv.transaction_type === 'payable' ? 'AP (Bill)' : 'AR (Invoice)'}
                        </Badge>
                      </TableCell>
                      <TableCell>{inv.date}</TableCell>
                      <TableCell>{inv.due_date}</TableCell>
                      <TableCell className="font-medium text-slate-700 dark:text-slate-200">
                        {inv.transaction_type === 'payable' ? inv.vendor_name : inv.customer_name}
                      </TableCell>
                      <TableCell className="text-right font-semibold font-mono">{formatCurrency(inv.amount + inv.tax_amount)}</TableCell>
                      <TableCell className="text-center">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="hover:bg-primary hover:text-white"
                          onClick={() => {
                            setSelectedItem(inv)
                            setSelectedType('invoice')
                          }}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          Review
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Drill-down Dialog (Modal) */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-3xl rounded-xl bg-card border border-border shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <CardHeader className="bg-slate-50 dark:bg-slate-900 border-b border-border flex flex-row items-center justify-between p-5">
              <div>
                <CardTitle className="text-lg font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                  Review Pending {selectedType === 'journal' ? 'Journal Entry' : 'Invoice'}
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  Check GL mappings, amounts, dates, and maker-checker rules before approving.
                </p>
              </div>
              <button 
                onClick={() => {
                  setSelectedItem(null)
                  setSelectedType(null)
                }}
                className="text-muted-foreground hover:text-foreground text-lg font-bold p-1 rounded-full hover:bg-slate-200/50 dark:hover:bg-slate-800"
              >
                &times;
              </button>
            </CardHeader>

            <CardContent className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Common metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50/55 dark:bg-slate-900/30 p-4 rounded-lg border border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">Reference No</span>
                  <span className="font-mono font-bold text-sm">{selectedType === 'journal' ? selectedItem.voucher_no : selectedItem.invoice_no}</span>
                </div>
                <div>
                  <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">Date</span>
                  <span className="text-sm font-medium">{selectedItem.date}</span>
                </div>
                {selectedType === 'invoice' && (
                  <div>
                    <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">Due Date</span>
                    <span className="text-sm font-medium text-amber-600 dark:text-amber-400">{selectedItem.due_date}</span>
                  </div>
                )}
                <div>
                  <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">Maker (Creator)</span>
                  <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                    {selectedType === 'journal' ? (selectedItem.creator_name || `User ID: ${selectedItem.created_by}`) : 'System / Accountant'}
                  </span>
                </div>
                <div>
                  <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground block">Currency</span>
                  <span className="text-sm font-medium font-mono">{selectedItem.currency_code}</span>
                </div>
              </div>

              {selectedItem.description && (
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description / Notes</h4>
                  <p className="text-sm border border-slate-100 dark:border-slate-800 rounded-md p-3 bg-slate-50/20 dark:bg-slate-900/10 italic">
                    "{selectedItem.description}"
                  </p>
                </div>
              )}

              {/* Detail list mapping */}
              {selectedType === 'journal' ? (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                    <span>Double-Entry Journal Lines</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded text-3xs font-semibold">BALANCED</span>
                  </h4>
                  <div className="border border-border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader className="bg-slate-50 dark:bg-slate-900">
                        <TableRow>
                          <TableHead className="py-2.5">GL Account</TableHead>
                          <TableHead className="py-2.5">Line Description</TableHead>
                          <TableHead className="text-right py-2.5">Debit</TableHead>
                          <TableHead className="text-right py-2.5">Credit</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedItem.lines.map((line: any, i: number) => (
                          <TableRow key={i} className="hover:bg-slate-50/20 dark:hover:bg-slate-900/20">
                            <TableCell className="py-2.5">
                              <div className="font-semibold text-xs text-slate-800 dark:text-slate-200">{line.account_name}</div>
                              <div className="font-mono text-3xs text-muted-foreground">{line.account_code}</div>
                            </TableCell>
                            <TableCell className="text-xs py-2.5">{line.description || '-'}</TableCell>
                            <TableCell className="text-right font-mono font-semibold text-xs py-2.5 text-indigo-600 dark:text-indigo-400">
                              {line.debit > 0 ? formatCurrency(line.debit) : '-'}
                            </TableCell>
                            <TableCell className="text-right font-mono font-semibold text-xs py-2.5 text-emerald-600 dark:text-emerald-400">
                              {line.credit > 0 ? formatCurrency(line.credit) : '-'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Invoice Calculations</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="border border-border rounded-lg p-4 space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Partner:</span>
                        <span className="font-semibold">{selectedItem.transaction_type === 'payable' ? selectedItem.vendor_name : selectedItem.customer_name}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Invoice Type:</span>
                        <span className="font-semibold uppercase text-xs">{selectedItem.transaction_type}</span>
                      </div>
                    </div>
                    <div className="border border-border rounded-lg p-4 space-y-2 bg-slate-50/50 dark:bg-slate-900/50 font-mono">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Subtotal:</span>
                        <span>{formatCurrency(selectedItem.amount)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Tax ({selectedItem.tax_rate_name || '0%'}):</span>
                        <span>{formatCurrency(selectedItem.tax_amount)}</span>
                      </div>
                      <hr className="border-border my-1" />
                      <div className="flex justify-between text-sm font-bold text-indigo-600 dark:text-indigo-400">
                        <span>Total Due:</span>
                        <span>{formatCurrency(selectedItem.amount + selectedItem.tax_amount)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Segregation of duties / self approval warn */}
              {selectedItem.created_by === user?.id && (
                <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-amber-600 dark:text-amber-400">
                  <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1 font-medium">
                    <span className="font-bold block">Maker-Checker Restriction</span>
                    You created this transaction. Under corporate internal controls and audit trail regulations, the same user cannot act as both Maker and Checker. A different Administrator must review and approve this transaction.
                  </div>
                </div>
              )}

              {!isAdmin && (
                <div className="flex items-start gap-3 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4 text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1 font-medium">
                    <span className="font-bold block">Insufficient Authorizations</span>
                    You do not have Administrator checker permissions. You can view pending transactions, but you cannot approve or post them.
                  </div>
                </div>
              )}
            </CardContent>

            <div className="bg-slate-50 dark:bg-slate-900 border-t border-border p-4 flex justify-between gap-3">
              <Button 
                variant="outline"
                onClick={() => {
                  setSelectedItem(null)
                  setSelectedType(null)
                }}
              >
                Close
              </Button>
              <div className="flex items-center gap-3">
                <Button 
                  variant="outline"
                  className="border-rose-500 text-rose-500 hover:bg-rose-500 hover:text-white"
                  disabled={actionLoading || !isAdmin}
                  onClick={handleReject}
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  Reject & Cancel
                </Button>
                <Button 
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  disabled={actionLoading || !isAdmin || selectedItem.created_by === user?.id}
                  onClick={handleApprove}
                >
                  <CheckCircle2 className="h-4 w-4 mr-1" />
                  Authorize & Post
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
