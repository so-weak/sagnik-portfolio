// Theme palettes. Uniform values are raw sRGB (the ink shaders write sRGB directly).
import * as THREE from 'three';

export const THEMES = {
  vellum: {
    paper: '#D6C39A', edge: '#B0935E', ink: '#2A1A10', accent: '#A31D18', gold: '#8A5F14',
    shade: '#2A1A10', height: 0,
    //      paper      wash       dark       red        green      ochre      blue       glass      brick
    tones: ['#D6C39A', '#C1AE88', '#5A4630', '#A31D18', '#5E7B5A', '#A87A24', '#3E6C8A', '#C9C7AE', '#A65A3A'],
  },
  blueprint: {
    paper: '#0F2F55', edge: '#0A2140', ink: '#E8EEF0', accent: '#FF7A61', gold: '#E9BE68',
    shade: '#041428', height: 0.32,
    tones: ['#0F2F55', '#1D426C', '#071B36', '#D9604E', '#3F8578', '#C29A52', '#3F7FB4', '#2C5A86', '#9C5E55'],
  },
  umber: {
    paper: '#1E130D', edge: '#120A06', ink: '#E4D2AB', accent: '#E4513D', gold: '#D9A84A',
    shade: '#050302', height: 0.28,
    tones: ['#1E130D', '#34241A', '#0C0704', '#B83A2A', '#55765A', '#A67E34', '#3F6680', '#453628', '#8C4A32'],
  },
  red: {
    paper: '#98191A', edge: '#6E0F12', ink: '#F6E7CB', accent: '#1A0C08', gold: '#F2C463',
    shade: '#2E0305', height: 0.3,
    tones: ['#98191A', '#AB322A', '#4E0A0D', '#1A0C08', '#4F7058', '#D9A546', '#394F74', '#B65347', '#B25530'],
  },
};

export const hexToVec3 = (hex, v = new THREE.Vector3()) => {
  const n = parseInt(hex.slice(1), 16);
  return v.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
