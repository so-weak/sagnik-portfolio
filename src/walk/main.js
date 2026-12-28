import { initUI } from '../ui.js';
import { startEngine } from './engine.js';
import { KEYS } from './timeline.js';
import loaders from 'virtual:chapters';
import { createLook, look3 } from 'virtual:look';
import { createMats } from 'virtual:materials';
import { createLife } from 'virtual:life';

try { initUI(); } catch (e) { console.error(e); }
const canvas = document.getElementById('world');
if (canvas) startEngine({ canvas, keys: KEYS, loaders, createLook, createMats, createLife, look3 });
