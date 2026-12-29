import { chapters, lessons } from './lessons.js'
import { createScene } from './scene.js'

const $ = id => document.getElementById(id)
const KEY = 'homelab-progress'
let done = {}
try { done = JSON.parse(localStorage.getItem(KEY)) || {} } catch {}
const finished = l => l.goals.every((_, i) => done[l.id]?.includes(i))

let chapter, lesson, state, tab = 'network', picked, hint, trip = 0, result
const still = matchMedia('(prefers-reduced-motion: reduce)')

const scene = createScene($('stage'), {
  onPick: id => { picked = id; scene.select(id); showTab('parts') },
  onCable: id => { if (id in state) set(id, !state[id]) },
})

const TABS = { overview: 'Overview', parts: 'Parts', network: 'Network', numbers: 'Numbers' }
$('tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button role="tab" id="tab-${k}" aria-controls="panel" data-tab="${k}">${v}</button>`).join('')
$('tabs').onclick = e => e.target.dataset.tab && showTab(e.target.dataset.tab)
$('tabs').onkeydown = e => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], keys = Object.keys(TABS)
  if (!step) return
  showTab(keys[(keys.indexOf(tab) + step + keys.length) % keys.length])
  $('tab-' + tab).focus()
}

function showTab(name) {
  tab = name
  for (const b of $('tabs').children) { b.setAttribute('aria-selected', b.dataset.tab === tab); b.tabIndex = b.dataset.tab === tab ? 0 : -1 }
  $('panel').setAttribute('aria-labelledby', 'tab-' + tab)
  ;({ overview, parts, network, numbers })[tab]()
}

const goalDone = i => done[lesson.id]?.includes(i)
const goalsHtml = (extra = () => '') => `<h3>Try this</h3><ul class="goals">${lesson.goals.map((g, i) => `<li class="${goalDone(i) ? 'done' : ''}"><span>${g}</span>${goalDone(i) ? '' : extra(i)}</li>`).join('')}</ul>`

// A hint holds the settings that complete a goal. Show only the steps that are still left.
function steps(i) {
  const want = { ...lesson.state, ...lesson.hints[i] }
  const left = lesson.controls.flatMap(([title, ...cs]) => cs.filter(c => state[c.toggle || c.choice] !== want[c.toggle || c.choice]).map(c => c.toggle
    ? [c.label, want[c.toggle] ? c.on || 'Plugged in' : c.off || 'Unplugged'] : [title, c.options.find(([v]) => v === want[c.choice])[1]]))
  return `<ol id="hint">${left.map(([name, value]) => `<li><b>${name}</b>: change to <b>${value}</b></li>`).join('')}<li>Select <b>${lesson.action(want)}</b></li></ol>`
}
const hintHtml = i => `<button id="h${i}" data-hint="${i}" aria-expanded="${hint === i}" ${hint === i ? 'aria-controls="hint"' : ''} aria-label="${hint === i ? 'Hide' : 'Show'} hint: ${lesson.goals[i].replace(/"/g, '&quot;')}">${hint === i ? 'Hide' : 'Show'} hint</button>${hint === i ? steps(i) : ''}`

function overview() {
  $('panel').innerHTML = `<h2>${lesson.title}</h2><p>${lesson.overview}</p>${goalsHtml()}<button class="go" id="start">Go to the network</button>`
  $('start').onclick = () => showTab('network')
}

function parts() {
  $('panel').innerHTML = `<h2>Parts</h2><div class="parts">${Object.entries(lesson.parts).map(([id, p]) =>
    `<button data-part="${id}" class="${id === picked ? 'on' : ''}"><b>${p.label}</b><span>${p.info}</span></button>`).join('')}</div>`
  $('panel').onclick = e => {
    const b = e.target.closest('[data-part]')
    if (!b) return
    picked = b.dataset.part
    scene.select(picked)
    for (const x of $('panel').querySelectorAll('[data-part]')) x.classList.toggle('on', x === b)
  }
  $('panel').querySelector('.on')?.scrollIntoView({ block: 'nearest' })
}

function network() {
  const control = (c, g, i) => c.toggle
    ? `<button class="toggle" id="c${g}-${i}" aria-pressed="${state[c.toggle]}" data-key="${c.toggle}" data-value="${!state[c.toggle]}">${c.label}<i>${state[c.toggle] ? c.on || 'Plugged in' : c.off || 'Unplugged'}</i></button>`
    : `<div class="choice">${c.options.map(([v, t], j) => `<button id="c${g}-${i}-${j}" aria-pressed="${state[c.choice] === v}" data-key="${c.choice}" data-value='${JSON.stringify(v)}'>${t}</button>`).join('')}</div>`
  const [name, value] = lesson.status(state)
  $('panel').innerHTML = `<h2>${lesson.title}</h2><p>${lesson.intro}</p>
    <button class="go" id="run">${lesson.action(state)}</button>
    <p class="result ${result ? (result.ok ? 'ok' : 'bad') : ''}" id="result" role="status">${result ? result.msg : 'Press the button to send a request.'}</p>
    <p class="status"><b>${name}</b> ${value}</p>
    ${lesson.controls.map(([title, ...cs], g) => `<section role="group" aria-label="${title.replace(/"/g, '')}"><h3>${title}</h3>${cs.map((c, i) => control(c, g, i)).join('')}</section>`).join('')}
    <section>${goalsHtml(hintHtml)}</section>
    <section><h3>Live diagram</h3>${diagram()}</section>`
  $('panel').onclick = e => {
    const b = e.target.closest('[data-key]')
    if (b) { set(b.dataset.key, JSON.parse(b.dataset.value)); $(b.id)?.focus() }
    const h = e.target.closest('[data-hint]')
    if (h) { hint = hint === +h.dataset.hint ? null : +h.dataset.hint; const y = $('panel').scrollTop; network(); $('panel').scrollTop = y; $(h.id).focus({ preventScroll: true }) }
  }
  $('run').onclick = send
}

function diagram() {
  const P = lesson.parts
  return `<svg viewBox="0 0 360 200" role="img" aria-label="Network diagram">
    ${Object.entries(lesson.cables).map(([id, c]) => { const [x1, y1] = P[c.a].d, [x2, y2] = P[c.b].d
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${state[id] === false ? 'cut' : ''}"/>` }).join('')}
    ${Object.entries(P).map(([id, p]) => `<g class="${state[id + 'On'] === false ? 'off' : ''}"><circle cx="${p.d[0]}" cy="${p.d[1]}" r="13"/><text x="${p.d[0]}" y="${p.d[1] + (p.d[1] > 100 ? 32 : -22)}">${p.label}</text></g>`).join('')}
    <circle id="dot" r="7" visibility="hidden"/></svg>`
}

function numbers() {
  const m = lesson.math
  $('panel').innerHTML = `<h2>${m.title}</h2><p>${m.text}</p>
    ${m.inputs.map(([k, label, min, max, step, v, unit]) => `<label for="n-${k}">${label}<output id="o-${k}">${v} ${unit}</output></label><input type="range" id="n-${k}" min="${min}" max="${max}" step="${step}" value="${v}">`).join('')}
    <dl id="sums"></dl><p class="formula">${m.formula}</p><p>${m.note}</p>`
  const calc = () => {
    const v = {}
    for (const [k, , , , , , unit] of m.inputs) { v[k] = +$('n-' + k).value; $('o-' + k).textContent = `${v[k]} ${unit}` }
    $('sums').innerHTML = m.calc(v).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')
  }
  $('panel').oninput = calc
  calc()
}

function clear() {
  trip++
  result = null
  scene.movePacket(null)
  scene.screen('Ready', 'idle')
}
function set(key, value) {
  clear()
  state[key] = value
  scene.update(state)
  showTab('network')
}

function moveDot(hop, f, kind) {
  const dot = $('dot')
  if (!dot) return
  if (!hop) return dot.setAttribute('visibility', 'hidden')
  const [x1, y1] = lesson.parts[hop.from].d, [x2, y2] = lesson.parts[hop.to].d
  dot.setAttribute('visibility', 'visible'); dot.setAttribute('class', kind)
  dot.setAttribute('cx', x1 + (x2 - x1) * f); dot.setAttribute('cy', y1 + (y2 - y1) * f)
}
const glide = (hop, kind, id) => new Promise(next => {
  const t0 = performance.now()
  const step = t => {
    if (id !== trip) return next()
    const f = Math.min(Math.max((t - t0) / 750, 0), 1)
    scene.movePacket(hop, f, kind); moveDot(hop, f, kind)
    f < 1 ? requestAnimationFrame(step) : next()
  }
  requestAnimationFrame(step)
})

async function send() {
  clear()
  const id = trip, r = lesson.run(state)
  $('result').className = 'result'; $('result').textContent = 'Sending...'
  scene.screen('Sending...', 'idle')
  if (!still.matches) for (const leg of r.legs) for (const hop of leg.hops) { await glide(hop, leg.kind, id); if (id !== trip) return }
  scene.movePacket(null); moveDot(null)
  result = r
  scene.screen(r.screen, r.ok ? 'ok' : 'bad')
  done[lesson.id] = [...new Set([...(done[lesson.id] || []), ...r.goals])]
  try { localStorage.setItem(KEY, JSON.stringify(done)) } catch {}
  bar()
  if (tab === 'network') { const y = $('panel').scrollTop; network(); $('panel').scrollTop = y; $('run').focus({ preventScroll: true }) }
}

function bar() {
  $('chapter').innerHTML = chapters.map((c, i) => `<option value="${i}" ${c === chapter ? 'selected' : ''} ${c.lessons.length ? '' : 'disabled'}>${i + 1}. ${c.title}${!c.lessons.length ? ' - coming soon' : c.lessons.every(finished) ? ' ✓' : ''}</option>`).join('')
  $('lessons').innerHTML = chapter.lessons.map((l, i) => `<button data-i="${i}" class="${finished(l) ? 'done' : ''}" ${l === lesson ? 'aria-current="step"' : ''}><b>${i + 1}</b><span>${l.title}<i>${finished(l) ? 'Complete' : `${done[l.id]?.length || 0} of ${l.goals.length} done`}</i></span></button>`).join('')
  const n = chapter.lessons.filter(finished).length
  $('progress').textContent = `${n} of ${chapter.lessons.length} lessons complete`
  $('meter').style.width = n / chapter.lessons.length * 100 + '%'
}
$('lessons').onclick = e => { const b = e.target.closest('[data-i]'); if (b) open(chapter.lessons[+b.dataset.i]) }
$('chapter').onchange = e => { const all = chapters[e.target.value].lessons; open(all.find(l => !finished(l)) || all[0]) }

function open(l) {
  lesson = l; chapter = chapters.find(c => c.lessons.includes(l)); state = { ...lesson.state }; picked = hint = null
  scene.load(lesson, state)
  clear(); bar(); showTab('network')
  $('panel').scrollTop = 0
  $('lessons').children[chapter.lessons.indexOf(l)].scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
$('views').onclick = e => { const b = e.target.closest('[data-view]'); if (b) scene.view(b.dataset.view) }

await Promise.race([document.fonts.load('700 40px Barlow'), new Promise(r => setTimeout(r, 1500))]).catch(() => {})
open(lessons.find(l => !finished(l)) || lessons[0])
$('loading').remove()
