import React from 'react'

export function Field({ label, required, children, hint }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-ink">{label}{required && <span className="text-danger"> *</span>}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function Input(props) {
  return <input {...props} className={"w-full px-3 py-2 rounded-lg border border-borderc bg-surface focus:border-brand outline-none text-sm " + (props.className || '')} />
}

export function Select({ children, ...props }) {
  return <select {...props} className={"w-full px-3 py-2 rounded-lg border border-borderc bg-surface focus:border-brand outline-none text-sm " + (props.className || '')}>{children}</select>
}

export function Textarea(props) {
  return <textarea {...props} className={"w-full px-3 py-2 rounded-lg border border-borderc bg-surface focus:border-brand outline-none text-sm resize-y " + (props.className || '')} />
}

export function Button({ variant = 'primary', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
  const variants = {
    primary: 'bg-brand text-white hover:bg-brand-dark',
    secondary: 'bg-surface border border-borderc text-ink hover:bg-base',
    saffron: 'bg-saffron text-white hover:bg-saffron-dark',
    danger: 'bg-danger text-white hover:brightness-90',
    ghost: 'text-brand-dark hover:bg-brand-tint',
  }
  return <button {...props} className={`${base} ${variants[variant]} ${className}`} />
}
