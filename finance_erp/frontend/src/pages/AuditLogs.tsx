import { useEffect, useState } from 'react'
import api from '../lib/api'
import { formatDate } from '../lib/utils'
import { Card, CardContent } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'

const actionColors: Record<string, 'default' | 'success' | 'warning' | 'danger'> = {
  create: 'success', update: 'warning', delete: 'danger', post: 'default', reconcile: 'default',
}

export default function AuditLogs() {
  const [logs, setLogs] = useState<any[]>([])

  useEffect(() => {
    api.get('/auth/audit-logs').then((res) => setLogs(res.data)).catch(() => {})
  }, [])

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Audit Trail</h1>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Resource ID</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-sm">{log.timestamp ? formatDate(log.timestamp) + ' ' + new Date(log.timestamp).toLocaleTimeString() : '-'}</TableCell>
                  <TableCell className="font-medium">{log.username}</TableCell>
                  <TableCell>
                    <Badge variant={actionColors[log.action] || 'default'}>{log.action}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-sm">{log.resource}</TableCell>
                  <TableCell>{log.resource_id ?? '-'}</TableCell>
                  <TableCell className="max-w-[250px] truncate text-sm text-muted-foreground">
                    {log.details ? JSON.stringify(log.details) : '-'}
                  </TableCell>
                </TableRow>
              ))}
              {logs.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No audit logs yet</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
