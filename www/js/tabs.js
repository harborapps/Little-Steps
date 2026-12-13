// The Baby and Family tabs. Each has a row of sections so everything has one obvious home.
import { $, esc, getPrefs, setPrefs } from './util.js';
import { kids, activeKid, kidName, babyState } from './baby.js';
import { switcherHtml, bindSwitcher, editKid } from './kids.js';
import * as log from './log.js';
import * as places from './places.js';
import { renderGrowth } from './growth.js';
import { renderBedtime } from './bedtime.js';
import { renderEmergency } from './emergency.js';
import { renderSitter } from './sitter.js';
import { firsts } from './care.js';
import { open as openTool } from './tools.js';
import { todoCardHtml, bindTodoCard } from './plan.js';

// [key, chip label, heading shown above the section]
const BABY_SECS = [['log', 'Log', 'Feeding & diaper log'], ['growth', 'Growth', 'Growth chart'], ['health', 'Health', 'Health'], ['bedtime', 'Bedtime', ''], ['firsts', 'Firsts', 'Firsts']];
const FAMILY_SECS = [['places', 'Places', 'Doctors & places'], ['people', 'People', 'People'], ['emergency', 'Emergency', 'Emergency'], ['sitter', 'Sitter', 'Babysitter info sheet'], ['plans', 'Plans', 'Plans & lists']];

let cleanupFn = null;
function cleanup() { cleanupFn?.(); cleanupFn = null; places.cleanup(); }

const segHtml = (secs, cur, tab) => `<nav class="seg sections" aria-label="Sections">${secs.map(([k, t]) => `<a class="chip ${k === cur ? 'on' : ''}" href="#${tab}-${k}" ${k === cur ? 'aria-current="page"' : ''}>${esc(t)}</a>`).join('')}</nav>`
  + ((h) => (h ? `<h2 class="sec-h">${esc(h)}</h2>` : ''))(secs.find(([k]) => k === cur)?.[2]);
const card = (tool, title, sub, icon) => `<button class="item tool-row" data-tool="${tool}"><span class="tool-ico">${icon}</span><div class="body"><div class="title">${esc(title)}</div><div class="meta">${esc(sub)}</div></div><span class="chev" aria-hidden="true"></span></button>`;
const bindTools = (el) => el.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => openTool(b.dataset.tool)));

// ---------- Baby ----------
export const baby = {
  cleanup,
  render(el, sub) {
    cleanup();
    const sec = BABY_SECS.some(([k]) => k === sub) ? sub : getPrefs().babySec || 'log';
    setPrefs({ babySec: sec });
    const list = kids();
    if (!list.length) {
      el.innerHTML = `<h1>Baby</h1><div class="card coral"><p>Add your baby on <a href="#today">Today</a> first — then the log, growth chart, bedtime chart and more live here.</p></div>`;
      return;
    }
    const k = activeKid();
    el.innerHTML = `<h1>${list.length > 1 ? 'Kids' : esc(kidName(k))}</h1>${segHtml(BABY_SECS, sec, 'baby')}
      ${sec !== 'log' ? switcherHtml() : ''}<div id="sec"></div>`;
    bindSwitcher(el, () => baby.render(el, sec));
    const body = $('#sec', el);
    if (sec === 'log') log.render(body, { embedded: true });
    if (sec === 'growth') {
      cleanupFn = renderGrowth(body, k);
      body.insertAdjacentHTML('beforeend', `<div class="sec-title"><h2>Development</h2></div>${card('milestones', 'Milestone checklist', 'What most kids do by each age (CDC)', '📈')}`);
      bindTools(body);
    }
    if (sec === 'health') {
      const born = babyState(k).mode === 'born';
      body.innerHTML = `<div class="list">
        ${card('shots', 'Shots & health record', 'Vaccines and medicines given, with dates', '💉')}
        ${card('med', 'Give medicine', 'Log a dose and see when the next one is allowed', '💊')}
        ${card('foods', 'New foods & allergens', 'First foods and any reactions', '🥕')}
        ${card('milk', 'Milk stash', 'Pumped milk in the fridge and freezer', '🍼')}
        ${card('temp', 'Take temperature', 'Log a temperature reading', '🌡️')}
        </div>${!born ? '<p class="hint" style="margin-top:10px">Most of these are for after birth.</p>' : ''}
        <div class="sec-title"><h2>Allergies & health notes</h2></div>
        <div class="card flat"><div class="small">${k.allergies ? `<b>Allergies:</b> ${esc(k.allergies)}` : 'No allergies noted.'}${k.healthNotes ? `<br>${esc(k.healthNotes)}` : ''}</div><a class="btn ghost small" href="#family-sitter" style="margin-top:8px">Edit on the babysitter sheet</a></div>`;
      bindTools(body);
    }
    if (sec === 'bedtime') renderBedtime(body, k);
    if (sec === 'firsts') {
      const host = document.createElement('div');
      body.appendChild(host);
      firsts(host);
    }
  },
};

// ---------- Family ----------
export const family = {
  cleanup,
  render(el, sub) {
    cleanup();
    const sec = FAMILY_SECS.some(([k]) => k === sub) ? sub : getPrefs().familySec || 'places';
    setPrefs({ familySec: sec });
    el.innerHTML = `<h1>Family</h1>${segHtml(FAMILY_SECS, sec, 'family')}<div id="sec"></div>`;
    const body = $('#sec', el);
    if (sec === 'places' || sec === 'people') places.renderSection(body, sec);
    if (sec === 'emergency') renderEmergency(body);
    if (sec === 'sitter') renderSitter(body);
    if (sec === 'plans') {
      const pregnant = kids().some((x) => x.dueDate && !x.birthDate);
      body.innerHTML = `${todoCardHtml() || ''}
        <div class="list">
        ${card('todos', 'To-dos', 'Split the jobs between you', '✅')}
        ${card('mom', 'Mom’s health', 'Blood pressure, weight, symptoms, mood', '❤️')}
        ${card('paperwork', 'After-birth paperwork', 'Insurance, birth certificate, leave — with due dates', '📄')}
        </div>
        <div class="sec-title"><h2>Checklists</h2></div>
        <div class="list">
        ${card('essentials', 'Baby essentials by age', 'What you’ll need, with shop links', '🛍️')}
        ${card('before', 'Before baby arrives', 'Health, home and paperwork', '🏠')}
        ${card('bag', 'Hospital bag', 'For mom, baby and partner', '🧳')}
        ${card('proof', 'Babyproofing', 'Before crawling', '🛡️')}
        ${card('gobag', 'Emergency go-bag', '3 days of supplies for everyone', '🎒')}
        </div>
        <div class="sec-title"><h2>${pregnant ? 'Getting ready' : 'Pregnancy'}</h2></div>
        <div class="list">
        ${card('plan', 'Birth plan', 'Your wishes on one page', '📝')}
        ${card('names', 'Baby names', 'Add names and rate them together', '⭐')}
        </div>`;
      bindTools(body);
      bindTodoCard(body);
    }
  },
};
