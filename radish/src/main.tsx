import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './project.css'
import App from './App.tsx'

// Force overflow:hidden via JS - CSS may be overridden by Tailwind v4
document.documentElement.style.setProperty('overflow', 'hidden', 'important')
document.documentElement.style.setProperty('height', '100%', 'important')
document.body.style.setProperty('overflow', 'hidden', 'important')
document.body.style.setProperty('height', '100%', 'important')
document.body.style.setProperty('margin', '0', 'important')
const root = document.getElementById('root')!
root.style.setProperty('overflow', 'hidden', 'important')
root.style.setProperty('height', '100%', 'important')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
