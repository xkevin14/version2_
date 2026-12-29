import '@fontsource/marcellus'
import '@fontsource-variable/hanken-grotesk'
import { createRoot } from 'react-dom/client'
import App from './App'
import { report } from './film'
import './styles.css'

createRoot(document.getElementById('root')!).render(<App />)
report('program')
