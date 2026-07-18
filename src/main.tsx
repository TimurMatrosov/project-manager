import React from 'react'
import ReactDOM from 'react-dom/client'
import { Provider } from 'react-redux'
import { Router } from './router/router'
import { store } from './store/store'
import { AuthInitializer } from './components/AuthInitializer'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Provider store={store}>
      <AuthInitializer>
        <Router />
      </AuthInitializer>
    </Provider>
  </React.StrictMode>,
)
