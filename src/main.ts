import { mount } from 'svelte'
import './theme.css'
import App from './App.svelte'
import { applyTheme } from './lib/themes'

// Thème appliqué avant l'affichage (dernier choix connu sur cet appareil), pour éviter un flash de l'ancien.
try { applyTheme(localStorage.getItem('theme')) } catch { applyTheme(null) }

// Ancien cache audio (textes modifiés depuis) : à jeter.
if (typeof caches !== 'undefined') void caches.delete('audio').catch(() => {})

const target = document.getElementById('app')!
target.textContent = ''
export default mount(App, { target })
