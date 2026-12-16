import React from 'react'
import { NavLink } from 'react-router-dom'
import { NAV } from './navConfig.js'
import { useTranslation } from '../i18n/I18nContext.jsx'

export default function Sidebar({ role, open, onClose }) {
  const { t } = useTranslation()
  const items = NAV[role] || []
  return (
    <>
      {open && <div className="fixed inset-0 bg-ink/40 z-30 lg:hidden" onClick={onClose} aria-hidden />}
      <aside className={
        "fixed lg:sticky top-0 left-0 h-screen w-64 bg-ink text-white flex flex-col z-40 transition-transform lg:translate-x-0 " +
        (open ? 'translate-x-0' : '-translate-x-full')
      }>
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-white/10">
          <div className="shrink-0 bg-white rounded-lg p-1">
            <img src="/favicon.png" alt="Shafran Medical Center" className="h-8 w-auto object-contain" />
          </div>
          <div>
            <p className="font-display font-semibold leading-tight">Shafran Hospital</p>
            <p className="text-[11px] text-white/50 leading-tight">{t(`roles.${role}`)}</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 flex flex-col gap-0.5">
          {items.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors " +
                (isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white')
              }
            >
              <span className="text-base w-5 text-center" aria-hidden>{item.icon}</span>
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-white/10 text-[11px] text-white/40">
          {new Date().getFullYear()} &copy; Shafran Medical Center. <br />All rights reserved.
        </div>
      </aside>
    </>
  )
}
