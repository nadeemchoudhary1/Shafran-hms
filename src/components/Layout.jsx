import React, { useState } from 'react'
import Sidebar from './Sidebar.jsx'
import Header from './Header.jsx'
import { useAuth } from '../demo/store/AuthContext.jsx'

export default function Layout({ title, children }) {
  const { currentUser } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen flex bg-base">
      <Sidebar role={currentUser.role} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 min-w-0 flex flex-col">
        <Header title={title} onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 px-4 sm:px-6 py-5 sm:py-6 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
