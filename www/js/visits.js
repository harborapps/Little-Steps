import { store } from './store.js';
import { $, esc, sheet, closeSheet, toast, ask, todayStr, addDays, fmtDate, fmtTime, parseDate, shareFile, isIOS, isNative } from './util.js';
import { babyState, weekDate, kids, kidName, activeKid, FIRST } from './baby.js';
import { kidDot } from './kids.js';
import { PRENATAL_PLAN, WELL_BABY, POSTPARTUM } from './content.js';
import { directionsUrl } from './places.js';

const C = 'appts';
let tab = 'upcoming';

export function upcoming() {
  const t = addDays(todayStr(), -1);
  return store.all(C).filter((a) => a.status !== 'done' && (a.date || '') >= t).sort(byDate);
}
// Who a visit is for: a child (a.kid), Mom, or the family. Visits from the single-baby version say 'Baby'.
function forLabel(a) {
  const list = kids();
  if (a.kid || a.who === 'Baby') {
    const k = list.find((x) => x.id === (a.kid || FIRST));
    return { text: k ? kidName(k, list) : 'Baby', color: k?.color };
  }
  return { text: a.who === 'Both' ? 'Family' : a.who || '' };
}
const byDate = (a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''));

export function render(el) {
  const all = store.all(C);
  const t = todayStr();
  const up = all.filter((a) => a.status !== 'done' && a.date >= addDays(t, -1)).sort(byDate);
  const past = all.filter((a) => !(a.status !== 'done' && a.date >= addDays(t, -1))).sort(byDate).reverse();
  const list = tab === 'upcoming' ? up : past;
  const hasDates = kids().some((k) => k.dueDate || k.birthDate);
  el.innerHTML = `<div class="row between gap"><h1>Visits</h1><button class="btn" id="v-add">+ Add</button></div>
    <div class="seg"><button class="chip ${tab === 'upcoming' ? 'on' : ''}" data-t="upcoming">Upcoming (${up.length})</button><button class="chip ${tab === 'past' ? 'on' : ''}" data-t="past">Past & done (${past.length})</button></div>
    ${hasDates ? `<div class="card sun"><div class="row between gap wrap"><div><b>Checkup schedule</b><div class="small">Add the usual prenatal, postpartum and well-baby checkups as “to book” reminders.</div></div><button class="btn small" id="v-plan">Add schedule</button></div></div>` : `<div class="card sun small">Set the due date or birth date on <a href="#today">Today</a> to add the recommended checkup schedule.</div>`}
    <div class="list">${list.length ? list.map((a) => itemHtml(a)).join('') : `<div class="empty">${tab === 'upcoming' ? 'No upcoming visits.' : 'Nothing here yet.'}</div>`}</div>`;
  el.querySelectorAll('[data-t]').forEach((c) => c.onclick = () => { tab = c.dataset.t; render(el); });
  $('#v-add', el).onclick = () => edit({});
  $('#v-plan', el)?.addEventListener('click', planSheet);
  bindItems($('.list', el));
}

export function itemHtml(a, compact = false) {
  const d = parseDate(a.date);
  const place = a.placeId ? store.get('places', a.placeId) : null;
  const cls = a.status === 'done' ? 'done' : a.status === 'plan' ? 'plan' : '';
  const fl = forLabel(a);
  return `<div class="item" data-id="${esc(a.id)}">
    <div class="when ${cls}"><small>${d ? esc(d.toLocaleDateString(undefined, { month: 'short' })) : ''}</small>${d ? d.getDate() : '?'}<small>${d ? esc(d.toLocaleDateString(undefined, { weekday: 'short' })) : ''}</small></div>
    <div class="body"><div class="title">${esc(a.title || 'Visit')} ${a.status === 'plan' ? '<span class="tag">To book</span>' : a.status === 'done' ? '<span class="tag ok">Done</span>' : ''}</div>
      <div class="meta">${fl.color ? kidDot(fl.color) : ''}${[fl.text ? `For ${fl.text}` : '', a.status === 'plan' ? (a.window ? `Aim for around ${fmtDate(a.date)} · ${a.window}` : `Around ${fmtDate(a.date)}`) : fmtTime(a.time), place?.name, a.by ? `added by ${a.by}` : ''].filter(Boolean).map(esc).join(' · ')}</div>
      ${!compact && a.questions ? `<div class="small" style="margin-top:4px"><b>Ask:</b> ${esc(a.questions)}</div>` : ''}
      ${!compact && a.notes ? `<div class="small muted" style="margin-top:4px">${esc(a.notes)}</div>` : ''}
      <div class="acts">
        <button class="btn ghost small" data-va="edit">${a.status === 'plan' ? 'Booked it' : 'Edit'}</button>
        ${a.status !== 'done' ? `<button class="btn ghost small" data-va="done">Done</button>` : ''}
        ${a.status !== 'plan' && a.status !== 'done' ? `<button class="btn ghost small" data-va="cal">Add to calendar</button>` : ''}
        ${place && (place.address || place.lat) ? `<a class="btn ghost small" href="${esc(directionsUrl(place))}" target="_blank" rel="noopener">Directions</a>` : ''}
        ${place?.phone ? `<a class="btn ghost small" href="tel:${esc(place.phone.replace(/[^\d+]/g, ''))}">Call</a>` : ''}
      </div></div></div>`;
}

export function bindItems(el) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-va]');
    if (!b) return;
    const a = store.get(C, b.closest('[data-id]').dataset.id);
    if (!a) return;
    if (b.dataset.va === 'edit') edit(a);
    if (b.dataset.va === 'done') { store.put(C, { ...a, status: 'done' }); toast('Marked done — add notes from the visit with Edit'); }
    if (b.dataset.va === 'cal') addToCalendar(a);
  });
}

function whoOptions(a) {
  const list = kids();
  const cur = a.kid ? `kid:${a.kid}` : a.who === 'Baby' ? `kid:${list.find((k) => k.id === FIRST) ? FIRST : list[0]?.id || ''}` : a.who || (a.id ? '' : `kid:${activeKid()?.id || ''}`);
  const opts = [['', '—'], ['Mom', 'Mom'], ...list.map((k) => [`kid:${k.id}`, kidName(k, list)]), ['Both', 'Family']];
  return opts.map(([v, t]) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
}

function edit(a) {
  const placesList = store.all('places').sort((x, y) => (x.name || '').localeCompare(y.name || ''));
  const s = sheet(`<h2>${a.id ? 'Edit visit' : 'New visit'}</h2>
    <label class="f"><span>What</span><input id="e-title" value="${esc(a.title || '')}" placeholder="e.g. Anatomy ultrasound" autocomplete="off"></label>
    <div class="grid2"><label class="f"><span>Date</span><input type="date" id="e-date" value="${esc(a.date || todayStr())}"></label>
    <label class="f"><span>Time</span><input type="time" id="e-time" value="${esc(a.time || '')}"></label></div>
    <div class="grid2"><label class="f"><span>For</span><select id="e-who">${whoOptions(a)}</select></label>
    <label class="f"><span>Status</span><select id="e-status">${[['booked', 'Booked'], ['plan', 'To book'], ['done', 'Done']].map(([v, t]) => `<option value="${v}" ${(a.status === 'plan' || !a.status ? 'booked' : a.status) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <label class="f"><span>Where</span><select id="e-place"><option value="">—</option>${placesList.map((p) => `<option value="${esc(p.id)}" ${a.placeId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select><span class="hint">Add doctors and hospitals in Family → Doctors & places.</span></label>
    <label class="f"><span>Questions to ask</span><textarea id="e-q" placeholder="Write them down as you think of them">${esc(a.questions || '')}</textarea></label>
    <label class="f"><span>Notes</span><textarea id="e-notes" placeholder="Results, weight, what the doctor said…">${esc(a.notes || '')}</textarea></label>
    <div class="row gap between">${a.id ? '<button class="btn ghost" id="e-del">Delete</button>' : '<span></span>'}<button class="btn" id="e-save">Save</button></div>`);
  $('#e-save', s).onclick = () => {
    const title = $('#e-title', s).value.trim();
    const date = $('#e-date', s).value;
    if (!title || !date) return toast('Add what and when');
    const wv = $('#e-who', s).value;
    const who = wv.startsWith('kid:') ? { who: 'Baby', kid: wv.slice(4) } : { who: wv, kid: '' };
    store.put(C, { ...a, title, date, time: $('#e-time', s).value, ...who, status: $('#e-status', s).value, placeId: $('#e-place', s).value, questions: $('#e-q', s).value.trim(), notes: $('#e-notes', s).value.trim(), window: $('#e-status', s).value === 'plan' ? a.window : '' });
    closeSheet();
  };
  $('#e-del', s)?.addEventListener('click', async () => { if (await ask('Delete this visit on both phones?', 'Delete')) { store.remove(C, a.id); closeSheet(); } });
}

function planSheet() {
  const list = kids().filter((k) => k.dueDate || k.birthDate);
  let kid = activeKid();
  if (!list.find((k) => k.id === kid?.id)) kid = list[0];
  const s = sheet(`<h2>Add checkup schedule</h2><p class="small muted">Adds the usual visits as “to book” reminders. Your provider sets the real dates — tap “Booked it” on each one to fill in the date and time.</p>
    ${list.length > 1 ? `<label class="f"><span>For</span><select id="p-kid">${list.map((k) => `<option value="${esc(k.id)}" ${k.id === kid.id ? 'selected' : ''}>${esc(kidName(k, kids()))}</option>`).join('')}</select></label>` : ''}
    <div id="p-opts"></div>
    <button class="btn full" id="p-go" style="margin-top:12px">Add</button>`);
  const opts = () => {
    const b = babyState(kid);
    $('#p-opts', s).innerHTML = `
    ${b.mode === 'pregnant' ? `<div class="checks"><label><input type="checkbox" id="p-pre" checked><span><b>Prenatal visits & tests</b> — from now until the due date</span></label></div>` : ''}
    <div class="checks"><label><input type="checkbox" id="p-pp" ${b.mode === 'pregnant' ? '' : 'checked'}><span><b>Mom’s postpartum visits</b> — within 3 weeks and by 12 weeks${b.mode === 'pregnant' ? ' (dates from the due date)' : ''}</span></label></div>
    <div class="checks"><label><input type="checkbox" id="p-well" ${b.mode === 'pregnant' ? '' : 'checked'}><span><b>Well-child checkups for ${esc(b.name)}</b> — 3–5 days to 3 years${b.mode === 'pregnant' ? ' (dates from the due date; tap Add schedule again after birth to move them)' : ''}</span></label></div>`;
  };
  opts();
  $('#p-kid', s)?.addEventListener('change', (e) => { kid = store.get('kids', e.target.value); opts(); });
  $('#p-go', s).onclick = () => {
    const b = babyState(kid);
    const existing = store.all(C);
    const have = new Map(existing.filter((a) => a.gen).map((a) => [a.gen, a]));
    const t = todayStr();
    // The first child keeps the original schedule ids so older data lines up.
    const sfx = kid.id === FIRST ? '' : `-${kid.id}`;
    let n = 0;
    const add = (gen, title, date, window, extra, shared) => {
      const ex = have.get(gen);
      if (ex) { // re-plan unbooked ones (e.g. moving from due date to real birth date)
        if (ex.status === 'plan' && ex.date !== date) { store.put(C, { ...ex, date }); n++; }
        return;
      }
      if (date < addDays(t, -3)) return;
      // twins share mom's visits: skip if the same visit is already there
      if (shared && existing.some((a) => a.title === title && a.date === date)) return;
      store.put(C, { gen, title, date, window, status: 'plan', ...extra });
      n++;
    };
    const mom = { who: 'Mom', kid: '' };
    if ($('#p-pre', s)?.checked) for (const [w, title, win] of PRENATAL_PLAN) add(`pre-${w}${sfx}`, title, weekDate(b.dueDate, w), win, mom, true);
    const base = b.mode === 'born' ? b.birthDate : b.dueDate;
    if ($('#p-pp', s).checked) for (const [d, title, win] of POSTPARTUM) add(`pp-${d}${sfx}`, title, addDays(base, d), win, mom, true);
    if ($('#p-well', s).checked) for (const [d, title] of WELL_BABY) add(`well-${d}${sfx}`, title, addDays(base, d), '', { who: 'Baby', kid: kid.id }, false);
    closeSheet();
    toast(n ? `Added or updated ${n} visits` : 'Those are already in your list');
  };
}

// ---------- calendar (.ics) ----------
function icsDate(date, time) {
  const d = date.replace(/-/g, '');
  return time ? `${d}T${time.replace(':', '')}00` : d;
}
function icsEsc(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
async function addToCalendar(a) {
  const place = a.placeId ? store.get('places', a.placeId) : null;
  const start = icsDate(a.date, a.time);
  let end;
  if (a.time) {
    const [h, m] = a.time.split(':').map(Number);
    const e = new Date(2000, 0, 1, h + 1, m);
    end = icsDate(a.date, `${String(e.getHours()).padStart(2, '0')}:${String(e.getMinutes()).padStart(2, '0')}`);
  } else end = addDays(a.date, 1).replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Little Steps//EN', 'BEGIN:VEVENT', `UID:${a.id}@littlesteps`, `DTSTAMP:${stamp}`,
    a.time ? `DTSTART:${start}` : `DTSTART;VALUE=DATE:${start}`, a.time ? `DTEND:${end}` : `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${icsEsc(a.title + (forLabel(a).text && forLabel(a).text !== 'Mom' ? ` (${forLabel(a).text})` : ''))}`, place ? `LOCATION:${icsEsc([place.name, place.address].filter(Boolean).join(', '))}` : '',
    `DESCRIPTION:${icsEsc([a.questions && 'Ask: ' + a.questions, place?.phone && 'Phone: ' + place.phone].filter(Boolean).join('\n'))}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:-P1D', 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:-PT2H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  if (isIOS() && !isNative()) {
    // Safari offers "Add to Calendar" when opening a calendar file
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    location.href = url;
    return;
  }
  await shareFile(`${(a.title || 'visit').replace(/\W+/g, '-').toLowerCase()}.ics`, ics, 'text/calendar');
}
