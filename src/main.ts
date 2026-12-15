import { mount } from 'svelte'
import './theme.css'
import App from './App.svelte'

const target = document.getElementById('app')!
target.textContent = ''
export default mount(App, { target })
