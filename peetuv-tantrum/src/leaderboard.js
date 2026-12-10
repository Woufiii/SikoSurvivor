// Žebříček: společný přes Supabase REST, jinak / při výpadku lokální
import { LEADERBOARD } from './config.js';

const LOCAL_KEY = 'peetuv_tantrum_board';
const NAME_KEY = 'peetuv_tantrum_name';
export const TOP_N = 10;

export const isOnline = () => !!(LEADERBOARD.url && LEADERBOARD.key);

export function cleanName(s) {
  return String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}
export const lastName = () => localStorage.getItem(NAME_KEY) || '';

function localRows() {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || []; } catch { return []; }
}
function sortRows(rows) {
  return rows.sort((a, b) => b.score - a.score || String(a.created_at).localeCompare(String(b.created_at))).slice(0, TOP_N);
}

async function api(path, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(`${LEADERBOARD.url.replace(/\/$/, '')}/rest/v1/${path}`, {
      ...opts,
      signal: ctrl.signal,
      headers: { apikey: LEADERBOARD.key, 'Content-Type': 'application/json', ...(opts.headers || {}) }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.status === 204 || res.status === 201 ? null : await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// { rows, online, error }
export async function fetchTop() {
  if (isOnline()) {
    try {
      const rows = await api(`${LEADERBOARD.table}?select=name,score,wave,created_at&order=score.desc,created_at.asc&limit=${TOP_N}`);
      return { rows, online: true };
    } catch (e) {
      return { rows: sortRows(localRows()), online: false, error: true };
    }
  }
  return { rows: sortRows(localRows()), online: false };
}

export async function qualifies(score) {
  if (score <= 0) return false;
  const { rows } = await fetchTop();
  return rows.length < TOP_N || score > rows[rows.length - 1].score;
}

// uloží skóre, vrátí { rows, online, error, entry }
export async function submitScore(name, score, wave) {
  name = cleanName(name) || 'Anonym';
  localStorage.setItem(NAME_KEY, name);
  const entry = { name, score: Math.floor(score), wave, created_at: new Date().toISOString() };
  // lokální kopie vždy (záloha i pro offline)
  localStorage.setItem(LOCAL_KEY, JSON.stringify(sortRows([...localRows(), entry])));
  let error = false;
  if (isOnline()) {
    try {
      await api(LEADERBOARD.table, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name, score: entry.score, wave }) });
    } catch (e) { error = true; }
  }
  const top = await fetchTop();
  return { ...top, error: error || top.error, entry };
}
