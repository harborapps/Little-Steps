// Babysitter info sheet maker: fill in once, then make a one-page sheet to share or print.
import { store } from './store.js';
import { $, esc, sheet, toast, isNative, todayStr, fmtDate } from './util.js';
import { kids, kidName, babyState, activeKid } from './baby.js';
import { kidDot } from './kids.js';
import { routineText } from './bedtime.js';

export async function shareText(title, text) {
  try { if (navigator.share) { await navigator.share({ title, text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const B = window.CapBridge;
  if (isNative() && B?.Share) { try { await B.Share.share({ title, text, dialogTitle: title }); return; } catch {} }
  try { await navigator.clipboard.writeText(text); toast('Copied — paste it into a text or email'); } catch { toast('Could not share — press and hold to copy'); }
}
export function printSheet() {
  document.body.classList.add('printing');
  setTimeout(() => { try { window.print(); } catch {} document.body.classList.remove('printing'); }, 50);
}

const ageText = (b) => (b.ageDays < 730 ? `${Math.floor(b.ageDays / 30.44)} months` : `${Math.floor(b.ageDays / 365.25)} years`);

function sheetData() {
  const f = store.family().sitter || {};
  const born = kids().filter((k) => babyState(k).mode === 'born');
  const docs = store.all('places').filter((p) => p.phone && ['Pediatrician', 'Hospital', 'Urgent care'].includes(p.type));
  const people = store.all('people').filter((p) => p.phone);
  const plan = store.get('eplan', 'main') || {};
  return { f, born, docs, people, plan };
}

export function sheetText() {
  const { f, born, docs, people, plan } = sheetData();
  const tn = f.tonight || {};
  let t = 'BABYSITTER INFO\n\nEMERGENCY: call 911 first, then us.\nPoison Control: 1-800-222-1222\n';
  if (f.address || plan.address) t += `Address (for 911): ${f.address || plan.address}\n`;
  if (tn.date === todayStr() && (tn.where || tn.back || tn.reach)) t += `\nTONIGHT\n${tn.where ? `We’ll be at: ${tn.where}\n` : ''}${tn.back ? `Home by: ${tn.back}\n` : ''}${tn.reach ? `Reach us: ${tn.reach}\n` : ''}${tn.notes ? `${tn.notes}\n` : ''}`;
  if (f.parents) t += `\nPARENTS\n${f.parents}\n`;
  for (const k of born) {
    const b = babyState(k);
    t += `\n${kidName(k).toUpperCase()} (${ageText(b)})\nAllergies: ${k.allergies || 'None known'}\n`;
    if (k.healthNotes) t += `Health & medicine: ${k.healthNotes}\n`;
    if (k.routine) t += `Feeding & naps: ${k.routine}\n`;
    const bt = routineText(k);
    if (bt) t += bt + '\n';
    if (k.comfort) t += `What soothes them: ${k.comfort}\n`;
    if (k.rules) t += `Rules: ${k.rules}\n`;
  }
  if (docs.length) t += `\nDOCTORS\n${docs.map((d) => `${d.name}: ${d.phone}`).join('\n')}\n`;
  if (people.length) t += `\nBACKUP CONTACTS\n${people.map((d) => `${d.name}${d.relation ? ' (' + d.relation + ')' : ''}: ${d.phone}`).join('\n')}\n`;
  if (plan.meetNear) t += `\nIf there’s a fire: get the kids out, meet at ${plan.meetNear}, then call 911.\n`;
  if (f.house) t += `\nHOUSE NOTES\n${f.house}\n`;
  t += '\nSAFE SLEEP: babies sleep alone, on their back, in the crib — no blankets, pillows or toys. Never shake a baby; if crying gets to be too much, put baby safely in the crib and call us.';
  return t;
}

export function renderSitter(host) {
  const list = kids().filter((k) => babyState(k).mode === 'born');
  let kid = list.find((k) => k.id === activeKid()?.id) || list[0];
  const draw = () => {
    const f = store.family().sitter || {};
    const tn = f.tonight?.date === todayStr() ? f.tonight : {};
    const field = (id, label, val, ph, area) => `<label class="f"><span>${label}</span>${area ? `<textarea id="${id}" placeholder="${esc(ph)}">${esc(val || '')}</textarea>` : `<input id="${id}" value="${esc(val || '')}" placeholder="${esc(ph)}" autocomplete="off">`}</label>`;
    host.innerHTML = `<p class="small muted">Fill this in once. Doctors, backup contacts, bedtime routines and your emergency meeting place are added automatically. Then tap <b>Make the sheet</b> to share or print it.</p>
      <button class="btn full" id="si-make">Make the sheet</button>
      <details class="topic" open style="margin-top:12px"><summary>Tonight <span class="tag">${esc(fmtDate(todayStr()))}</span></summary><div class="in">
        ${field('si-where', 'Where we’ll be', tn.where, 'Dinner at Rosa’s, 123 Main St')}
        <div class="grid2">${field('si-back', 'Home by', tn.back, '10:30 PM')}${field('si-reach', 'Best way to reach us', tn.reach, 'Text Mom')}</div>
        ${field('si-tnotes', 'Anything else tonight', tn.notes, 'Pizza money on the counter', true)}</div></details>
      ${list.length ? `<details class="topic" open><summary>Each child</summary><div class="in">
        ${list.length > 1 ? `<div class="seg" id="si-k">${list.map((k) => `<button class="chip ${k.id === kid?.id ? 'on' : ''}" data-k="${esc(k.id)}">${kidDot(k.color)}${esc(kidName(k))}</button>`).join('')}</div>` : ''}
        ${field('si-all', 'Allergies', kid.allergies, 'None known')}
        ${field('si-med', 'Health & medicine', kid.healthNotes, 'e.g. vitamin D drop in the morning — already given', true)}
        ${field('si-rout', 'Feeding & naps', kid.routine, 'e.g. 5 oz bottle around 6; nap 1–3', true)}
        ${field('si-comf', 'What soothes them', kid.comfort, 'White noise, rocking, the blue pacifier', true)}
        ${field('si-rules', 'Rules', kid.rules, 'Screen time, snacks, bedtime rules…', true)}
        <p class="hint">Bedtime steps come from the Bedtime chart in the Baby tab.</p></div></details>` : '<p class="small">Add a child’s birth date to fill in their details.</p>'}
      <details class="topic"><summary>Home & parents</summary><div class="in">
        ${field('si-parents', 'Parents’ phone numbers', f.parents, 'Mom 555-…, Dad 555-…', true)}
        ${field('si-addr', 'Home address (for 911)', f.address, '')}
        ${field('si-house', 'House notes', f.house, 'Wi-Fi, where the first-aid kit is, pets, doors to keep locked…', true)}</div></details>
      <button class="btn ghost full" id="si-save">Save</button>`;
    $('#si-save', host).onclick = () => { save(); toast('Saved'); };
    $('#si-make', host).onclick = () => { save(); preview(); };
    $('#si-k', host)?.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; save(); kid = store.get('kids', b.dataset.k); draw(); });
  };
  const v = (id) => $(id, host)?.value.trim() ?? '';
  const save = () => {
    if (kid && $('#si-all', host)) { kid = { ...store.get('kids', kid.id), allergies: v('#si-all'), healthNotes: v('#si-med'), routine: v('#si-rout'), comfort: v('#si-comf'), rules: v('#si-rules') }; store.put('kids', kid); }
    store.setFamily({ sitter: { parents: v('#si-parents'), address: v('#si-addr'), house: v('#si-house'), tonight: { date: todayStr(), where: v('#si-where'), back: v('#si-back'), reach: v('#si-reach'), notes: v('#si-tnotes') } } });
  };
  draw();
}

function preview() {
  const t = sheetText();
  const s = sheet(`<div class="print-area"><h2>Babysitter info</h2><pre class="plan-card">${esc(t)}</pre></div>
    <div class="row gap wrap no-print"><button class="btn" id="sp-share">Share</button>${isNative() ? '' : '<button class="btn ghost" id="sp-print">Print</button>'}</div>
    <p class="hint no-print">Share sends it as a text — to the sitter, a grandparent or daycare.</p>`);
  $('#sp-share', s).onclick = () => shareText('Babysitter info', t);
  $('#sp-print', s)?.addEventListener('click', printSheet);
}
