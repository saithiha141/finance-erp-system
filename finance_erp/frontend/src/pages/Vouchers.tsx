import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatCurrency, formatDate } from '../lib/utils'
import { Card, CardContent } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'

export default function Vouchers() {
  const [entries, setEntries] = useState<any[]>([])

  useEffect(() => {
    api.get('/ledger/journal-entries').then((res) => setEntries(res.data))
  }, [])

  const labels: Record<string, string> = { jv: 'Journal Vouchers', pv: 'Payment Vouchers', rv: 'Receipt Vouchers', cv: 'Contra Vouchers' }
  const voucherTypes = ['jv', 'pv', 'rv', 'cv']
  const grouped = voucherTypes.map((type) => ({
    type: type.toUpperCase(),
    label: labels[type],
    items: entries.filter((e) => e.voucher_type === type),
  }))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Vouchers</h1>
      {grouped.map(({ type, label, items }) => (
        <Card key={type}>
          <CardContent className="p-0">
            <div className="border-b px-4 py-3">
              <h3 className="font-semibold">{label}</h3>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Voucher No</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No {label.toLowerCase()}</TableCell></TableRow>
                )}
                {items.map((e: any) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono font-medium">{e.voucher_no}</TableCell>
                    <TableCell>{formatDate(e.date)}</TableCell>
                    <TableCell className="max-w-[300px] truncate">{e.description}</TableCell>
                    <TableCell>
                      <Badge variant={e.is_posted ? 'success' : 'warning'}>{e.is_posted ? 'Posted' : 'Draft'}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
