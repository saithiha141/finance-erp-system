import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { useAuth } from '../lib/auth'
import { useTheme } from '../lib/theme'
import { Button } from './ui/button'
import { Menu, Moon, Sun, LogOut, User } from 'lucide-react'

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuth()
  const { dark, toggle } = useTheme()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50/40 dark:bg-slate-950/60 font-sans">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center justify-between border-b border-slate-200/50 dark:border-slate-800/40 bg-background/60 backdrop-blur-lg px-6 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSidebarOpen(true)} 
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              <Menu className="h-5 w-5 text-slate-600 dark:text-slate-300" />
            </button>
            <h2 className="text-sm font-bold tracking-tight text-slate-800 dark:text-white lg:hidden">Finance ERP</h2>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Theme Toggle Button */}
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={toggle}
              className="rounded-full h-9 w-9 p-0 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300"
            >
              {dark ? <Sun className="h-4.5 w-4.5 text-amber-500 animate-spin-slow" /> : <Moon className="h-4.5 w-4.5 text-indigo-500" />}
            </Button>
            
            {/* User Profile Pill */}
            <div className="flex items-center gap-2.5 bg-slate-100/60 dark:bg-slate-900/50 border border-slate-200/30 dark:border-slate-800/30 pl-2.5 pr-4 py-1.5 rounded-full backdrop-blur-md">
              <div className="h-6 w-6 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white text-3xs font-extrabold shadow-sm">
                {user?.full_name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-slate-700 dark:text-slate-200">{user?.full_name}</span>
            </div>
            
            {/* Logout Button */}
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleLogout}
              className="rounded-full h-9 w-9 p-0 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-slate-500 hover:text-rose-600"
            >
              <LogOut className="h-4.5 w-4.5" />
            </Button>
          </div>
        </header>
        
        <main className="flex-1 overflow-y-auto p-6 bg-slate-50/30 dark:bg-slate-950/20">
          <div className="max-w-[1600px] mx-auto space-y-6 animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
