import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './project.css'
import App from './App.tsx'
import { resumeSolverIsolation } from './logic/wmt'

// Finish turning on the logic checker's isolation if it was switched on.
resumeSolverIsolation()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
