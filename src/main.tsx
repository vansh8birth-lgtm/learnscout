import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ResearchProvider } from './context/ResearchContext'
import './styles/index.css'
import './styles/christmas-theme.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <ResearchProvider>
        <App />
      </ResearchProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
