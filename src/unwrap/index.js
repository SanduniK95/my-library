// The unwrap lab: each way of unwrapping the blind-date parcel, side by side, so they can be
// compared on the same parcel (the switch is on the blind-date screen). Only on the
// unwrap-lab branch; the one we choose goes to main on its own.
import * as classic from './classic.jsx';
import * as paper3d from './paper3d.jsx';
import * as webgl from './webgl.jsx';
import * as three from './three.jsx';

export const STYLES = [
  { key: 'classic', name: 'Today', ...classic },
  { key: 'paper3d', name: 'Paper 3D', ...paper3d },
  { key: 'webgl', name: 'WebGL peel', ...webgl },
  { key: 'three', name: 'three.js', ...three },
];

const KEY = 'unwrapStyle';
export const savedStyle = () => {
  const k = localStorage.getItem(KEY);
  return STYLES.find((s) => s.key === k) || STYLES[0];
};
export const saveStyle = (key) => localStorage.setItem(KEY, key);
