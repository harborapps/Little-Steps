// Bedtime routine chart: a picture chart kids tap through each night, with times worked back from bedtime.
import { store } from './store.js';
import { $, esc, toast, todayStr, uid, fmtTime } from './util.js';
import { kidName, babyState } from './baby.js';

const ICONS = ['🛁', '👶', '🍼', '🤗', '📖', '🎵', '😴', '🪥', '🚽', '👕', '🧸', '🌙', '💧', '🦷', '🙏', '💤', '🧴', '🎒', '🥛', '💡'];
const TEMPLATES = {
  baby: { label: 'Baby (under 1)', bedtime: '19:00', steps: [['🛁', 'Bath', 10], ['🧴', 'Lotion & diaper', 5], ['👶', 'Pajamas or sleep sack', 5], ['🍼', 'Feed', 20], ['🤗', 'Burp & cuddle', 5], ['📖', 'Book', 5], ['🎵', 'Song', 5], ['😴', 'Into the crib, on the back', 0]] },
  toddler: { label: 'Toddler (1–3)', bedtime: '19:30', steps: [['🧸', 'Clean up toys', 5], ['🛁', 'Bath', 15], ['👕', 'Pajamas', 5], ['🪥', 'Brush teeth', 3], ['🚽', 'Potty or diaper', 5], ['📖', 'Two books', 10], ['🎵', 'Song & cuddle', 5], ['🌙', 'Lights out', 0]] },
  kid: { label: 'Kid (4+)', bedtime: '20:00', steps: [['🧸', 'Tidy up', 5], ['🎒', 'Pack backpack', 5], ['🛁', 'Bath or shower', 15], ['👕', 'Pajamas & pick tomorrow’s clothes', 5], ['🪥', 'Brush teeth', 3], ['🚽', 'Potty', 3], ['📖', 'Reading time', 15], ['🌙', 'Lights out', 0]] },
};
const toMin = (t) => { const [h, m] = (t || '19:30').split(':').map(Number); return h * 60 + m; };
const toHHMM = (m) => { m = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export const getRoutine = (kid) => (kid ? store.get('routines', kid.id) : null);

// Start time of each step, counted back from bedtime (the last step is "lights out" at bedtime).
function timed(r) {
  let t = toMin(r.bedtime) - r.steps.reduce((a, s) => a + Number(s.min || 0), 0);
  return r.steps.map((s) => { const at = t; t += Number(s.min || 0); return { ...s, at: toHHMM(at) }; });
}
export function routineText(kid) {
  const r = getRoutine(kid);
  if (!r?.steps?.length) return '';
  return `Bedtime ${fmtTime(r.bedtime)}:\n` + timed(r).map((s) => `  ${fmtTime(s.at)}  ${s.t}`).join('\n');
}

const doneKey = (kid) => `bf.bed.${kid.id}.${todayStr()}`;
const loadDone = (kid) => { try { return new Set(JSON.parse(localStorage.getItem(doneKey(kid))) || []); } catch { return new Set(); } };
const saveDone = (kid, set) => { try { localStorage.setItem(doneKey(kid), JSON.stringify([...set])); } catch {} };

export function renderBedtime(host, kid) {
  if (!kid) { host.innerHTML = '<div class="empty">Add a child first.</div>'; return; }
  let mode = 'tonight';
  const draw = () => {
    const r = getRoutine(kid);
    if (!r?.steps?.length) return pickTemplate();
    if (mode === 'edit') return edit(r);
    const done = loadDone(kid);
    const steps = timed(r);
    const all = steps.length && steps.every((s) => done.has(s.id));
    host.innerHTML = `<div class="row between gap wrap"><div><h2 style="margin:0">${esc(kidName(kid))}’s bedtime</h2><div class="small muted">Lights out at ${esc(fmtTime(r.bedtime))} · start at ${esc(fmtTime(steps[0].at))}</div></div><button class="btn ghost small" id="bt-edit">Edit</button></div>
      <div class="stars-row" aria-label="${done.size} of ${steps.length} done">${steps.map((s) => `<span class="${done.has(s.id) ? 'on' : ''}">★</span>`).join('')}</div>
      ${all ? `<div class="card sun bt-done"><div class="big-emoji">🌟</div><h3>All done — sweet dreams!</h3><button class="btn ghost small" id="bt-reset">Start over</button></div>` : ''}
      <div class="bt-steps">${steps.map((s, i) => `<button class="bt-step ${done.has(s.id) ? 'done' : ''}" data-s="${esc(s.id)}" aria-pressed="${done.has(s.id)}"><span class="bt-ico">${esc(s.i)}</span><span class="bt-t"><b>${esc(s.t)}</b><small>${esc(fmtTime(s.at))}${s.min ? ` · ${s.min} min` : ''}</small></span><span class="bt-check">${done.has(s.id) ? '✓' : i + 1}</span></button>`).join('')}</div>
      <p class="hint">Tap each step when it’s done. The chart resets every day. A steady routine at the same time each night helps kids fall asleep — and makes it easy for a sitter to follow.</p>`;
    $('#bt-edit', host).onclick = () => { mode = 'edit'; draw(); };
    $('#bt-reset', host)?.addEventListener('click', () => { saveDone(kid, new Set()); draw(); });
    host.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => {
      const d = loadDone(kid);
      d.has(b.dataset.s) ? d.delete(b.dataset.s) : d.add(b.dataset.s);
      saveDone(kid, d);
      draw();
    });
  };
  const pickTemplate = () => {
    const b = babyState(kid);
    const age = b.mode === 'born' ? b.ageDays : -1;
    const best = age < 0 || age < 365 ? 'baby' : age < 365 * 3.5 ? 'toddler' : 'kid';
    host.innerHTML = `<h2>Bedtime routine</h2><p class="small muted">A picture chart ${esc(kidName(kid))} can follow each night. Pick a starting point, then change anything.</p>
      <div class="list">${Object.entries(TEMPLATES).map(([k, t]) => `<button class="item" style="width:100%;text-align:left;cursor:pointer" data-t="${k}"><div class="body"><div class="title">${esc(t.label)} ${k === best ? '<span class="tag ok">Suggested</span>' : ''}</div><div class="meta">${t.steps.map((s) => s[0]).join(' ')} · lights out ${esc(fmtTime(t.bedtime))}</div></div></button>`).join('')}
      <button class="item" style="width:100%;text-align:left;cursor:pointer" data-t="blank"><div class="body"><div class="title">Start from scratch</div></div></button></div>`;
    host.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => {
      const t = TEMPLATES[b.dataset.t];
      store.put('routines', { id: kid.id, bedtime: t?.bedtime || '19:30', steps: t ? t.steps.map(([i, tt, min]) => ({ id: uid(), i, t: tt, min })) : [{ id: uid(), i: '🌙', t: 'Lights out', min: 0 }] });
      mode = t ? 'tonight' : 'edit';
      draw();
    });
  };
  const edit = (r) => {
    let steps = r.steps.map((s) => ({ ...s }));
    let bed = r.bedtime;
    let pick = null; // step id whose icon is being chosen
    const paint = () => {
      host.innerHTML = `<div class="row between gap"><h2 style="margin:0">Edit routine</h2><button class="btn small" id="bt-save">Done</button></div>
        <label class="f" style="margin-top:12px"><span>Lights out at</span><input type="time" id="bt-bed" value="${esc(bed)}"></label>
        <div class="list">${steps.map((s, i) => `<div class="item bt-row" data-id="${esc(s.id)}">
          <button class="bt-icon-btn" data-ico aria-label="Change picture">${esc(s.i)}</button>
          <div class="body"><input data-f="t" value="${esc(s.t)}" aria-label="Step"><div class="row gap" style="margin-top:6px"><input data-f="min" type="number" min="0" max="120" inputmode="numeric" value="${esc(s.min)}" style="max-width:90px" aria-label="Minutes"><span class="hint">min</span>
          <span style="flex:1"></span><button class="btn ghost small" data-mv="-1" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn ghost small" data-mv="1" ${i < steps.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button><button class="btn ghost small" data-rm aria-label="Remove">✕</button></div>
          ${pick === s.id ? `<div class="bt-icons">${ICONS.map((ic) => `<button data-pick="${ic}">${ic}</button>`).join('')}</div>` : ''}</div></div>`).join('')}</div>
        <button class="btn soft" id="bt-add" style="margin-top:10px">+ Add a step</button>
        <button class="btn ghost small" id="bt-new" style="margin-top:10px">Start over with a template</button>`;
    };
    const sync = () => { bed = $('#bt-bed', host)?.value || bed; syncRows(); };
    const syncRows = () => host.querySelectorAll('.bt-row').forEach((row) => {
      const s = steps.find((x) => x.id === row.dataset.id);
      s.t = $('[data-f=t]', row).value.trim() || s.t;
      s.min = Math.max(0, Math.min(120, Number($('[data-f=min]', row).value) || 0));
    });
    host.onclick = (e) => {
      if (mode !== 'edit') return;
      const row = e.target.closest('.bt-row');
      const id = row?.dataset.id;
      if (e.target.closest('#bt-save')) {
        sync();
        if (!steps.length) return toast('Add at least one step');
        store.put('routines', { id: kid.id, bedtime: bed || '19:30', steps });
        mode = 'tonight'; host.onclick = null; draw(); return;
      }
      if (e.target.closest('#bt-add')) { sync(); steps.push({ id: uid(), i: '⭐', t: 'New step', min: 5 }); pick = null; paint(); return; }
      if (e.target.closest('#bt-new')) { store.remove('routines', kid.id); mode = 'tonight'; host.onclick = null; draw(); return; }
      if (!id) return;
      const i = steps.findIndex((x) => x.id === id);
      if (e.target.closest('[data-ico]')) { sync(); pick = pick === id ? null : id; paint(); }
      else if (e.target.closest('[data-pick]')) { sync(); steps[i].i = e.target.closest('[data-pick]').dataset.pick; pick = null; paint(); }
      else if (e.target.closest('[data-mv]')) { sync(); const j = i + Number(e.target.closest('[data-mv]').dataset.mv); [steps[i], steps[j]] = [steps[j], steps[i]]; paint(); }
      else if (e.target.closest('[data-rm]')) { sync(); steps.splice(i, 1); paint(); }
    };
    paint();
  };
  draw();
}
