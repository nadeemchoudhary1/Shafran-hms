import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { StoreProvider } from './demo/store/StoreContext.jsx'
import { AuthProvider } from './demo/store/AuthContext.jsx'
import { ToastProvider } from './components/Toast.jsx'
import { I18nProvider } from './i18n/I18nContext.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <I18nProvider>
      <BrowserRouter basename="/hospital">
        <StoreProvider>
          <AuthProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </AuthProvider>
        </StoreProvider>
      </BrowserRouter>
    </I18nProvider>
  </React.StrictMode>,
)
