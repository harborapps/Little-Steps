// Growth chart: logged weight and height/length against percentile curves.
// Birth to 2 years: WHO growth standards (what US pediatricians use). 2 to 20 years: CDC growth charts.
import { store } from './store.js';
import { $, esc, sheet, closeSheet, parseDate } from './util.js';
import { LMS } from './who-lms.js';
import { CDC } from './cdc-lms.js';
import { kids, kidName, activeKid, kidOf, setActiveKid } from './baby.js';
import { kidDot } from './kids.js';

const KG_LB = 2.20462, CM_IN = 0.393701;
const WHO_LINES = [[-1.881, '3rd'], [-1.036, '15th'], [0, '50th'], [1.036, '85th'], [1.881, '97th']];
const CDC_LINES = [[-1.645, '5th'], [-1.036, '15th'], [0, '50th'], [1.036, '85th'], [1.645, '95th']];

// Series rows are [month, L, M, S].
const whoSeries = (k) => LMS[k].map((r, i) => [i, ...r]);
function series(range, kind, gender) {
  if (gender !== 'male' && gender !== 'female') return null;
  return range === 'infant' ? whoSeries(`${kind === 'w' ? 'wfa' : 'lhfa'}_${gender}`) : CDC[`${kind === 'w' ? 'wt' : 'ht'}_${gender}`];
}
function lmsAt(rows, month) {
  if (month <= rows[0][0]) return rows[0].slice(1);
  const last = rows[rows.length - 1];
  if (month >= last[0]) return last.slice(1);
  let lo = 0, hi = rows.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (rows[mid][0] <= month) lo = mid; else hi = mid; }
  const a = rows[lo], b = rows[hi], f = (month - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * f);
}
const valueAt = ([L, M, S], z) => (L === 0 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L));
const zOf = ([L, M, S], x) => (L === 0 ? Math.log(x / M) / S : (Math.pow(x / M, L) - 1) / (L * S));
function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
const MONTH_MS = 30.4375 * 86400000;

function points(kid) {
  if (!kid?.birthDate) return [];
  const birth = parseDate(kid.birthDate).getTime();
  return store.all('log').filter((e) => e.type === 'growth' && kidOf(e) === kid.id).map((e) => {
    const lb = Number(e.lb || 0) + Number(e.oz || 0) / 16;
    return { t: e.t, month: (e.t - birth) / MONTH_MS, kg: lb ? lb / KG_LB : null, cm: e.inches ? Number(e.inches) / CM_IN : null };
  }).filter((p) => p.month >= -0.1).sort((a, b) => a.t - b.t);
}

export function percentile(kid, kind, p) {
  const range = p.month < 24 ? 'infant' : 'child';
  const rows = series(range, kind, kid.gender);
  const x = kind === 'w' ? p.kg : p.cm;
  if (!rows || !x || p.month > 240) return null;
  return Math.round(phi(zOf(lmsAt(rows, p.month), x)) * 100);
}

// Draws the chart UI into `host`. Returns a cleanup function.
export function renderGrowth(host, kidIn) {
  const kid = kidIn || activeKid();
  let kind = 'w';
  const ageMo = () => (kid?.birthDate ? (Date.now() - parseDate(kid.birthDate).getTime()) / MONTH_MS : 0);
  let range = ageMo() >= 24 ? 'child' : 'infant';
  host.innerHTML = `
    <div class="seg wrap-seg" id="gr-kind"><button class="chip on" data-v="w">Weight</button><button class="chip" data-v="l">Height</button><span style="flex:1"></span><button class="chip" data-r="infant">Birth–2 yrs</button><button class="chip" data-r="child">2–20 yrs</button></div>
    <div id="gr-sum"></div>
    <div class="fig" id="gr-fig" style="min-height:300px"><svg></svg></div>
    <p class="hint" id="gr-note"></p>
    <button class="btn soft" id="gr-add">+ Add a measurement</button>`;
  const fig = $('#gr-fig', host), svg = $('svg', fig);
  const draw = () => {
    const W = fig.clientWidth, H = fig.clientHeight;
    if (!W || !kid) return;
    const inf = range === 'infant';
    const pts = points(kid).filter((p) => (inf ? p.month <= 24.5 : p.month >= 23.5));
    const rows = series(range, kind, kid.gender);
    const conv = kind === 'w' ? (kg) => kg * KG_LB : (cm) => cm * CM_IN;
    const lines = inf ? WHO_LINES : CDC_LINES;
    const minM = inf ? 0 : 24;
    const lastM = Math.max(minM, ...pts.map((p) => p.month), Math.min(ageMo(), inf ? 24 : 240));
    const maxM = inf ? Math.max(6, Math.min(24, Math.ceil(lastM / 3) * 3 + 3)) : Math.max(72, Math.min(240, Math.ceil((lastM + 24) / 12) * 12));
    let lo = Infinity, hi = -Infinity;
    if (rows) for (let m = minM; m <= maxM; m += inf ? 0.5 : 3) { lo = Math.min(lo, conv(valueAt(lmsAt(rows, m), lines[0][0] - 0.2))); hi = Math.max(hi, conv(valueAt(lmsAt(rows, m), lines[4][0] + 0.2))); }
    for (const p of pts) { const v = kind === 'w' ? p.kg : p.cm; if (v) { lo = Math.min(lo, conv(v)); hi = Math.max(hi, conv(v)); } }
    if (!isFinite(lo)) { lo = kind === 'w' ? 4 : 18; hi = kind === 'w' ? 40 : 45; }
    lo = Math.floor(lo); hi = Math.ceil(hi);
    const pad = { l: 34, r: 40, t: 10, b: 28 };
    const x = (m) => pad.l + ((m - minM) / (maxM - minM)) * (W - pad.l - pad.r);
    const y = (v) => H - pad.b - ((v - lo) / (hi - lo)) * (H - pad.t - pad.b);
    let g = '';
    const span = hi - lo;
    const step = span > 120 ? 20 : span > 60 ? 10 : span > 20 ? 5 : 2;
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${v}</text>`;
    if (inf) {
      const ms = maxM > 12 ? 3 : maxM > 6 ? 2 : 1;
      for (let m = 0; m <= maxM; m += ms) g += `<text x="${x(m)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${m}</text>`;
    } else {
      const ys = maxM - minM > 120 ? 2 : 1;
      for (let yr = 2; yr * 12 <= maxM; yr += ys) g += `<text x="${x(yr * 12)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${yr}</text>`;
    }
    g += `<text x="${W - pad.r + 14}" y="${H - 8}" font-size="11" fill="var(--muted)">${inf ? 'mo' : 'yrs'}</text><text x="${pad.l - 6}" y="${pad.t + 2}" text-anchor="end" font-size="11" fill="var(--muted)">${kind === 'w' ? 'lb' : 'in'}</text>`;
    if (rows) for (const [z, lab] of lines) {
      let d = '';
      const st = inf ? 0.25 : 1;
      for (let m = minM; m <= maxM + 0.001; m += st) d += `${d ? 'L' : 'M'}${x(m).toFixed(1)},${y(conv(valueAt(lmsAt(rows, m), z))).toFixed(1)}`;
      const end = y(conv(valueAt(lmsAt(rows, maxM), z)));
      g += `<path d="${d}" fill="none" stroke="${z === 0 ? 'var(--sky)' : 'color-mix(in srgb,var(--sky) 45%,transparent)'}" stroke-width="${z === 0 ? 2 : 1.2}"/><text x="${W - pad.r + 4}" y="${end + 4}" font-size="10" fill="var(--muted)">${lab}</text>`;
    }
    const ps = pts.filter((p) => (kind === 'w' ? p.kg : p.cm));
    const col = esc(kid.color || 'var(--coral)');
    const X = (p) => x(Math.max(minM, Math.min(p.month, maxM))), Y = (p) => y(conv(kind === 'w' ? p.kg : p.cm));
    if (ps.length > 1) g += `<path d="${ps.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)},${Y(p).toFixed(1)}`).join('')}" fill="none" stroke="${col}" stroke-width="2.5"/>`;
    for (const p of ps) g += `<circle cx="${X(p)}" cy="${Y(p)}" r="5" fill="${col}" stroke="var(--bg)" stroke-width="2"/>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = g;
  };
  const chips = () => host.querySelectorAll('#gr-kind [data-r]').forEach((c) => c.classList.toggle('on', c.dataset.r === range));
  const summary = () => {
    const el = $('#gr-sum', host);
    $('#gr-note', host).textContent = range === 'infant'
      ? 'Curves: WHO growth standards (3rd, 15th, 50th, 85th, 97th percentiles), used by US pediatricians from birth to 2 years. Add measurements from the Log. One reading means little — the pediatrician looks at the trend.'
      : 'Curves: CDC growth charts for 2 to 20 years (5th, 15th, 50th, 85th, 95th percentiles). From age 2, measure standing height without shoes. The pediatrician looks at the trend, not one reading.';
    chips();
    if (!kid?.birthDate) { el.innerHTML = `<p class="small">Add the birth date for ${esc(kidName(kid))} to use the growth chart.</p>`; return; }
    if (!kid.gender) { el.innerHTML = `<p class="small">Choose Boy or Girl in ${esc(kidName(kid))}’s Edit screen to see the percentile curves (they differ for boys and girls).</p>`; return; }
    const ps = points(kid).filter((p) => (kind === 'w' ? p.kg : p.cm));
    const last = ps[ps.length - 1];
    if (!last) { el.innerHTML = `<p class="small muted">No ${kind === 'w' ? 'weight' : 'height'} logged yet.</p>`; return; }
    const pc = percentile(kid, kind, last);
    const v = kind === 'w' ? `${Math.floor(last.kg * KG_LB)} lb ${((last.kg * KG_LB % 1) * 16).toFixed(1)} oz` : `${(last.cm * CM_IN).toFixed(1)} in`;
    el.innerHTML = `<div class="card sky"><b>Latest: ${esc(v)}</b>${pc != null ? ` · about the ${ordinal(Math.max(1, Math.min(99, pc)))} percentile` : ''}<div class="small">${esc(new Date(last.t).toLocaleDateString())}</div></div>`;
  };
  const ro = new ResizeObserver(draw);
  ro.observe(fig);
  const refresh = () => { summary(); draw(); };
  $('#gr-kind', host).onclick = (e) => {
    const b = e.target.closest('[data-v],[data-r]');
    if (!b) return;
    if (b.dataset.v) { kind = b.dataset.v; host.querySelectorAll('#gr-kind [data-v]').forEach((c) => c.classList.toggle('on', c === b)); }
    if (b.dataset.r) range = b.dataset.r;
    refresh();
  };
  $('#gr-add', host).onclick = () => { closeSheet(); location.hash = '#baby-log'; setTimeout(() => document.querySelector('[data-q=growth]')?.click(), 250); };
  refresh();
  return () => ro.disconnect();
}

// Sheet version (guide links and shortcuts)
export function openGrowth() {
  const list = kids();
  let kid = activeKid();
  let stop = () => {};
  const s = sheet(`<h2>Growth chart</h2>
    ${list.length > 1 ? `<div class="seg" id="gr-kids">${list.map((k) => `<button class="chip ${k.id === kid?.id ? 'on' : ''}" data-k="${esc(k.id)}">${kidDot(k.color)}${esc(kidName(k, list))}</button>`).join('')}</div>` : ''}
    <div id="gr-host"></div>`, { onClose: () => stop() });
  stop = renderGrowth($('#gr-host', s), kid);
  $('#gr-kids', s)?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    kid = store.get('kids', b.dataset.k); setActiveKid(kid.id);
    s.querySelectorAll('#gr-kids .chip').forEach((c) => c.classList.toggle('on', c === b));
    stop(); stop = renderGrowth($('#gr-host', s), kid);
  });
}
