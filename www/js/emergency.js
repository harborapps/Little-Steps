// Family emergency plan card (based on Ready.gov's family plan): meeting places, an out-of-area contact,
// everyone's medical needs, utility shutoffs and a go-bag — shareable as one card.
import { store } from './store.js';
import { $, esc, sheet, toast, fmtDate, isNative } from './util.js';
import { kids, kidName, babyState } from './baby.js';
import { renderSos } from './places.js';
import { shareText, printSheet } from './sitter.js';

const FIELDS = [
  ['Who lives here', [
    ['adults', 'Adults (name · phone · medical needs or allergies)', 'Mom · 555-… · none\nDad · 555-… · penicillin allergy', true],
    ['pets', 'Pets (name · vet phone)', 'Max (dog) · vet 555-…', true],
  ]],
  ['Where we meet', [
    ['meetNear', 'Right outside the home (e.g. fire)', 'The mailbox at the end of the driveway', false],
    ['meetFar', 'Outside the neighborhood (if we can’t go home)', 'Grandma’s house, or the library on Main St', false],
    ['evac', 'If we have to leave town', 'Aunt Lisa’s in Rochester · take I-90 East', false],
  ]],
  ['Who we call', [
    ['outName', 'Out-of-area contact (everyone texts this person)', 'Uncle Joe', false],
    ['outPhone', 'Their phone', '555-…', false],
    ['school', 'Daycare or school (name · phone · pickup plan)', '', true],
  ]],
  ['Home', [
    ['address', 'Home address (for 911)', '', false],
    ['shutoffs', 'Water, gas and electric shutoffs are…', 'Water: basement by the front wall · Breaker box: garage', true],
    ['safety', 'Fire extinguisher, first-aid kit, flashlight are…', 'Under the kitchen sink · hall closet', true],
    ['insurance', 'Health and home insurance companies & phones', '', true],
  ]],
];

const plan = () => store.get('eplan', 'main') || {};

export function cardText() {
  const p = plan();
  const docs = store.all('places').filter((x) => x.phone && ['Pediatrician', 'OB / Midwife', 'Hospital', 'Urgent care', 'Pharmacy'].includes(x.type));
  let t = 'FAMILY EMERGENCY PLAN\n\nLife-threatening emergency: call 911\nPoison Control: 1-800-222-1222\n';
  if (p.address) t += `Home: ${p.address}\n`;
  if (p.outName || p.outPhone) t += `\nOUT-OF-AREA CONTACT (text them if calls won’t go through)\n${[p.outName, p.outPhone].filter(Boolean).join(' · ')}\n`;
  if (p.meetNear || p.meetFar || p.evac) {
    t += '\nMEETING PLACES\n';
    if (p.meetNear) t += `Near home: ${p.meetNear}\n`;
    if (p.meetFar) t += `Outside the neighborhood: ${p.meetFar}\n`;
    if (p.evac) t += `If we leave town: ${p.evac}\n`;
  }
  t += '\nFAMILY\n';
  if (p.adults) t += p.adults + '\n';
  for (const k of kids()) {
    const b = babyState(k);
    if (b.mode !== 'born') continue;
    t += `${kidName(k)} · born ${fmtDate(k.birthDate, { month: 'short', day: 'numeric', year: 'numeric' })}${k.allergies ? ` · allergies: ${k.allergies}` : ''}${k.healthNotes ? ` · ${k.healthNotes}` : ''}\n`;
  }
  if (p.pets) t += `Pets: ${p.pets}\n`;
  if (p.school) t += `\nDAYCARE / SCHOOL\n${p.school}\n`;
  if (docs.length) t += `\nDOCTORS & PHARMACY\n${docs.map((d) => `${d.name} (${d.type}): ${d.phone}`).join('\n')}\n`;
  if (p.insurance) t += `\nINSURANCE\n${p.insurance}\n`;
  if (p.shutoffs) t += `\nSHUTOFFS\n${p.shutoffs}\n`;
  if (p.safety) t += `\nSAFETY GEAR\n${p.safety}\n`;
  return t.trim();
}

export function renderEmergency(host) {
  host.innerHTML = `<div id="em-sos"></div>
    <div class="sec-title"><h2>Family emergency plan</h2></div>
    <p class="small muted">Decide now, while it’s calm: where you’ll meet, who everyone texts, and where the shutoffs are. Kids’ birthdays, allergies and your doctors fill in automatically. Then share the card with everyone who looks after your kids.</p>
    <div class="row gap wrap"><button class="btn" id="em-view">Show plan card</button><button class="btn ghost" id="em-bag">Go-bag checklist</button></div>
    <div id="em-form" style="margin-top:12px"></div>`;
  renderSos($('#em-sos', host));
  const p = plan();
  $('#em-form', host).innerHTML = FIELDS.map(([sec, fields]) => `<details class="topic" ${!p.meetNear || sec === 'Where we meet' ? 'open' : ''}><summary>${esc(sec)}</summary><div class="in">${fields.map(([k, label, ph, area]) => `<label class="f"><span>${esc(label)}</span>${area ? `<textarea data-k="${k}" placeholder="${esc(ph)}">${esc(p[k] || '')}</textarea>` : `<input data-k="${k}" value="${esc(p[k] || '')}" placeholder="${esc(ph)}" autocomplete="off">`}</label>`).join('')}</div></details>`).join('')
    + `<button class="btn full" id="em-save">Save plan</button>`;
  const save = () => {
    const out = { ...plan(), id: 'main' };
    host.querySelectorAll('[data-k]').forEach((i) => (out[i.dataset.k] = i.value.trim()));
    store.put('eplan', out);
  };
  $('#em-save', host).onclick = () => { save(); toast('Emergency plan saved'); };
  $('#em-view', host).onclick = () => { save(); showCard(); };
  $('#em-bag', host).onclick = async () => (await import('./tools.js')).open('gobag');
}

function showCard() {
  const t = cardText();
  const s = sheet(`<div class="print-area"><h2>Family emergency plan</h2><pre class="plan-card">${esc(t)}</pre></div>
    <div class="row gap wrap no-print"><button class="btn" id="ec-share">Share</button>${isNative() ? '' : '<button class="btn ghost" id="ec-print">Print</button>'}</div>
    <p class="hint no-print">Tip: keep a printed copy on the fridge and in the go-bag, and take a screenshot as your phone’s lock-screen backup.</p>`);
  $('#ec-share', s).onclick = () => shareText('Family emergency plan', t);
  $('#ec-print', s)?.addEventListener('click', printSheet);
}
