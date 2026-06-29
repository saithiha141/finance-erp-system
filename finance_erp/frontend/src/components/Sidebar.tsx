import { NavLink } from 'react-router-dom'
import { cn } from '../lib/utils'
import { Badge } from './ui/badge'
import {
  LayoutDashboard, BookOpen, FileText, Users, Building2,
  Wallet, Banknote, Receipt, BarChart3, UserCog, X,
  ScrollText, FileSpreadsheet, Percent, FileCheck, TrendingUp, Globe, Calendar, Network, ClipboardCheck, HardDrive
} from 'lucide-react'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/approvals', icon: ClipboardCheck, label: 'Pending Approvals' },
  { to: '/chart-of-accounts', icon: BookOpen, label: 'Chart of Accounts' },
  { to: '/branches', icon: Network, label: 'Branches' },
  { to: '/journal-entries', icon: FileText, label: 'Journal Entries' },
  { to: '/vouchers', icon: Receipt, label: 'Vouchers' },
  { to: '/invoices', icon: FileSpreadsheet, label: 'Invoices' },
  { to: '/vendors', icon: Building2, label: 'Vendors' },
  { to: '/customers', icon: Users, label: 'Customers' },
  { to: '/bank-reconciliation', icon: Wallet, label: 'Bank Accounts' },
  { to: '/petty-cash', icon: Banknote, label: 'Petty Cash' },
  { to: '/reports', icon: BarChart3, label: 'Reports' },
  { to: '/budgets', icon: TrendingUp, label: 'Budgeting' },
  { to: '/fixed-assets', icon: HardDrive, label: 'Fixed Assets' },
  { to: '/currencies', icon: Globe, label: 'Exchange Rates' },
  { to: '/recurring', icon: Calendar, label: 'Recurring Schedules' },
  { to: '/tax-rates', icon: Percent, label: 'Tax Rates' },
  { to: '/tax-filings', icon: FileCheck, label: 'Tax Filings' },
  { to: '/audit-logs', icon: ScrollText, label: 'Audit Trail' },
  { to: '/users', icon: UserCog, label: 'User Management' },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden animate-fade-in" onClick={onClose} />}
      <aside className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-66 flex-col border-r border-slate-200/40 dark:border-slate-800/40 bg-card/75 dark:bg-card/45 backdrop-blur-xl transition-all duration-300 ease-in-out lg:static lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
      )}>
        <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200/40 dark:border-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h1 className="text-sm font-extrabold tracking-tight bg-gradient-to-r from-primary via-indigo-500 to-purple-600 bg-clip-text text-transparent">
              FINANCE ERP
            </h1>
          </div>
          <button 
            onClick={onClose} 
            className="lg:hidden p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
          >
            <X className="h-4 w-4 text-slate-500 hover:text-slate-800 dark:hover:text-white" />
          </button>
        </div>
        
        <nav className="flex-1 overflow-y-auto p-4 space-y-1.5 scrollbar-thin scrollbar-thumb-slate-200">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) => cn(
                'flex items-center gap-3.5 rounded-xl px-4 py-2.5 text-xs font-semibold border transition-all relative group',
                isActive
                  ? 'bg-gradient-to-r from-primary via-indigo-600 to-indigo-700 text-primary-foreground shadow-md shadow-indigo-600/10 border-indigo-500/20 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-slate-900/50 hover:text-slate-800 dark:hover:text-slate-100 border-transparent hover:border-slate-200/20'
              )}
            >
              {({ isActive }) => (
                <>
                  <Icon className={cn("h-4 w-4 shrink-0 transition-transform group-hover:scale-110", isActive ? "text-white" : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300")} />
                  <span className="truncate">{label}</span>
                  {isActive && (
                    <span className="absolute right-3.5 h-1.5 w-1.5 rounded-full bg-white pulse-glow" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        
        <div className="p-4.5 border-t border-slate-200/40 dark:border-slate-800/40 bg-slate-50/20 dark:bg-slate-950/10 flex items-center justify-between text-2xs font-semibold text-slate-400 dark:text-slate-500">
          <span>Enterprise Platform</span>
          <Badge variant="default" className="text-3xs px-1 py-0 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 border-indigo-100/10 hover:bg-indigo-50">
            v1.0
          </Badge>
        </div>
      </aside>
    </>
  )
}
