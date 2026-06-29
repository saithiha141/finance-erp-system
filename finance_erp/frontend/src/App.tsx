import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { Layout } from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import ChartOfAccounts from './pages/ChartOfAccounts'
import JournalEntries from './pages/JournalEntries'
import Vouchers from './pages/Vouchers'
import Invoices from './pages/Invoices'
import Vendors from './pages/Vendors'
import Customers from './pages/Customers'
import BankReconciliation from './pages/BankReconciliation'
import PettyCash from './pages/PettyCash'
import Reports from './pages/Reports'
import AuditLogs from './pages/AuditLogs'
import Users from './pages/Users'
import TaxRates from './pages/TaxRates'
import TaxFilings from './pages/TaxFilings'
import Budgeting from './pages/Budgeting'
import Currencies from './pages/Currencies'
import Recurring from './pages/Recurring'
import Branches from './pages/Branches'
import Approvals from './pages/Approvals'
import FixedAssets from './pages/FixedAssets'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="flex h-screen items-center justify-center">Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const { loading } = useAuth()
  if (loading) return <div className="flex h-screen items-center justify-center text-muted-foreground">Loading...</div>

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/chart-of-accounts" element={<ChartOfAccounts />} />
        <Route path="/journal-entries" element={<JournalEntries />} />
        <Route path="/vouchers" element={<Vouchers />} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="/vendors" element={<Vendors />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/bank-reconciliation" element={<BankReconciliation />} />
        <Route path="/petty-cash" element={<PettyCash />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/audit-logs" element={<AuditLogs />} />
        <Route path="/users" element={<Users />} />
        <Route path="/tax-rates" element={<TaxRates />} />
        <Route path="/tax-filings" element={<TaxFilings />} />
        <Route path="/budgets" element={<Budgeting />} />
        <Route path="/currencies" element={<Currencies />} />
        <Route path="/recurring" element={<Recurring />} />
        <Route path="/branches" element={<Branches />} />
        <Route path="/approvals" element={<Approvals />} />
        <Route path="/fixed-assets" element={<FixedAssets />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
