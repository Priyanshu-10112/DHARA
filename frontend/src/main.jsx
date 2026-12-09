import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { CORRIDOR_ID, LEGACY_CORRIDOR_ID } from './mock/corridorId'

// Keep previously shared case, map and notice links usable.
const url = new URL(window.location.href)
if (url.pathname.split('/').includes(LEGACY_CORRIDOR_ID) ||
    ['align', 'landowner', 'q'].some(key => url.searchParams.get(key) === LEGACY_CORRIDOR_ID)) {
  url.pathname = url.pathname.split('/').map(part => part === LEGACY_CORRIDOR_ID ? CORRIDOR_ID : part).join('/')
  for (const key of ['align', 'landowner', 'q']) {
    if (url.searchParams.get(key) === LEGACY_CORRIDOR_ID) url.searchParams.set(key, CORRIDOR_ID)
  }
  window.history.replaceState(window.history.state, '', url)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
