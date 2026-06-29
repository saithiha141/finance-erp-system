import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { Globe, PlusCircle, Trash, Check, RefreshCw } from 'lucide-react'

export default function Currencies() {
  const [rates, setRates] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Form states
  const [fromCurrency, setFromCurrency] = useState('USD')
  const [toCurrency, setToCurrency] = useState('MMK')
  const [rateVal, setRateVal] = useState('')
  const [rateDate, setRateDate] = useState(new Date().toISOString().split('T')[0])

  const loadRates = async () => {
    setLoading(true)
    try {
      const res = await api.get('/currencies/rates')
      setRates(res.data || [])
    } catch { /* ignore */ } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRates()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rateVal || parseFloat(rateVal) <= 0) return

    setSaving(true)
    setSaveSuccess(false)
    try {
      await api.post('/currencies/rates', {
        from_currency: fromCurrency.toUpperCase(),
        to_currency: toCurrency.toUpperCase(),
        rate: parseFloat(rateVal),
        date: rateDate
      })
      setSaveSuccess(true)
      setRateVal('')
      loadRates()
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch { /* ignore */ } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/currencies/rates/${id}`)
      loadRates()
    } catch { /* ignore */ }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Exchange Rates</h1>
        <p className="text-sm text-muted-foreground">Manage daily foreign currency conversion factors relative to MMK base currency.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Registry form */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Globe className="h-4 w-4 text-indigo-500" />
              Add / Update Rate
            </CardTitle>
            <p className="text-xs text-muted-foreground">Define a conversion rate for a specific date.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  id="from-currency"
                  label="From Currency"
                  value={fromCurrency}
                  onChange={(e) => setFromCurrency(e.target.value.toUpperCase())}
                  placeholder="USD"
                  required
                />
                <Input
                  id="to-currency"
                  label="To Currency"
                  value={toCurrency}
                  onChange={(e) => setToCurrency(e.target.value.toUpperCase())}
                  placeholder="MMK"
                  disabled
                />
              </div>
              <Input
                id="exchange-rate"
                label="Conversion Rate"
                type="number"
                step="0.0001"
                value={rateVal}
                onChange={(e) => setRateVal(e.target.value)}
                placeholder="e.g. 2100.00"
                required
              />
              <Input
                id="rate-date"
                label="Effective Date"
                type="date"
                value={rateDate}
                onChange={(e) => setRateDate(e.target.value)}
                required
              />

              <div className="flex items-center gap-2">
                <Button type="submit" className="w-full flex items-center justify-center gap-2" disabled={saving}>
                  <PlusCircle className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Set Exchange Rate'}
                </Button>
              </div>

              {saveSuccess && (
                <div className="flex items-center justify-center gap-1 text-emerald-500 text-xs font-semibold pt-1">
                  <Check className="h-4 w-4" />
                  Rate updated successfully!
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Currency table */}
        <Card className="md:col-span-2 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle className="text-base">Exchange Rates Ledger</CardTitle>
              <p className="text-xs text-muted-foreground">Historical conversion rates registry.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={loadRates} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {loading && rates.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground animate-pulse">Loading rates registry...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>From</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead className="text-right">Conversion Rate</TableHead>
                    <TableHead>Effective Date</TableHead>
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rates.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-6">No exchange rates defined yet</TableCell>
                    </TableRow>
                  )}
                  {rates.map((rate: any) => (
                    <TableRow key={rate.id} className="hover:bg-muted/10">
                      <TableCell>
                        <Badge className="font-bold border text-indigo-500">{rate.from_currency}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className="font-bold border text-muted-foreground">{rate.to_currency}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold text-primary">
                        1 {rate.from_currency} = {formatCurrency(rate.rate)}
                      </TableCell>
                      <TableCell className="text-xs font-medium font-mono">{rate.date}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(rate.id)}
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
