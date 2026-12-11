import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { loadAuth } from './lib/auth.svelte.js';

loadAuth();

mount(App, { target: document.getElementById('app') });
