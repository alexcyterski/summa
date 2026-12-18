import { calculate, format } from './math.js'
import { icon, decorate, catalog, physics, scientific, $ } from './ui.js'
import { createHistory } from './history.js'
import { keypad } from './keypad.js'
import { plotter, kinds, label } from './plot.js'
import { sliders } from './sliders.js'
import { mathField, paint, symbolic, templates } from './pretty.js'

decorate()
const entry = $('#entry'),
  equation = $('#equation'),
  dialog = $('dialog')
const previous = $('#previous'),
  main = $('main')
const vars = { ans: 0 }
// Function, polar and parametric graphs each keep four curves.
const sets = { FUNC: ['', '', '', ''], POL: ['', '', '', ''], PAR: ['', '', '', ''] }
let graph = 'FUNC',
  curves = sets.FUNC
let view = 'calc',
  index = 0,
  done = false,
  second = false,
  alpha = false,
  recall = 0,
  draft = '',
  lastExpr = '',
  timer
function load(key, fallback) {
  try {
    return localStorage.getItem('summa-' + key) || fallback
  } catch {
    return fallback
  }
}
function save(key, value) {
  try {
    localStorage.setItem('summa-' + key, value)
  } catch {
    /* Private mode */
  }
}
let angle = load('angle', 'RAD'),
  mode = load('format', 'FLOAT')
$('#plot-angle').textContent = $('#angle').textContent = angle
$('#format').textContent = mode
const themes = {
  sky: 'Sky Blue',
  mint: 'Summa Mint',
  indigo: 'Ultraviolet',
  solar: 'Solar Flare',
  ice: 'Glacier',
  paper: 'Blueprint',
}
function theme(name) {
  document.documentElement.dataset.theme = Object.hasOwn(themes, name) ? name : 'sky'
  $('meta[name="theme-color"]').content = getComputedStyle(document.body).backgroundColor
}
theme(load('theme', 'sky'))
window.addEventListener('storage', (event) => {
  if (event.key === 'summa-theme' || event.key === null) {
    theme(load('theme', 'sky'))
    draw()
    if (dialog.open && $('#title').textContent === 'Themes') $('#theme').click()
  }
})
const input = () => (view === 'calc' ? entry : equation)
// Shrink long or tall expressions to fit the display, down to a legible size.
function fitEntry(box) {
  box.style.fontSize = ''
  const content = box.firstElementChild
  if (!box.clientWidth || !content.offsetWidth) return
  const base = parseFloat(getComputedStyle(box).fontSize)
  const room = $('#screen').clientHeight * (previous.textContent ? 0.52 : 0.72)
  const scale = Math.min(
    1,
    (box.clientWidth - 4) / content.offsetWidth,
    room / content.offsetHeight,
  )
  if (scale < 1) box.style.fontSize = Math.max(19, base * scale) + 'px'
}
const fields = new Map([
  [entry, mathField(entry, $('#entry-view'), { fit: fitEntry })],
  [equation, mathField(equation, $('#equation-view'))],
])
const field = () => fields.get(input())
// Refit the expression when rotation or a window resize changes the space.
new ResizeObserver(() => caret(true)).observe($('#screen'))
function focus() {
  input().focus({ preventScroll: true })
}
function toast(message) {
  const el = $('#toast')
  el.textContent = ''
  requestAnimationFrame(() => (el.textContent = message))
  clearTimeout(timer)
  timer = setTimeout(() => (el.textContent = ''), 1600)
}

function menu(title) {
  $('#title').textContent = title
  $('#contents').replaceChildren()
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  $('#contents').scrollTop = 0
  queueMicrotask(() => {
    if (!dialog.open) return
    const target =
      dialog.querySelector('#contents input') ||
      dialog.querySelector('#contents .row.active') ||
      dialog.querySelector('#contents button:not(.secondary)') ||
      dialog.querySelector('#contents button') ||
      $('#close')
    target.focus()
    target.scrollIntoView({ block: 'nearest' })
  })
}
function row(text, callback, detail = '', active = false) {
  const item = document.createElement(callback ? 'button' : 'div')
  item.className = 'row' + (active ? ' active' : '')
  if (active && callback) item.ariaCurrent = 'true'
  const label = document.createElement('span')
  label.textContent = text
  item.append(label)
  if (detail) {
    const info = document.createElement('small')
    info.textContent = detail
    item.append(info)
  }
  if (callback)
    item.onclick = () => {
      dialog.close()
      focus()
      callback()
    }
  $('#contents').append(item)
  return item
}
$('#close').onclick = () => dialog.close()
dialog.onclose = () => {
  if (!dialog.open) focus()
}
dialog.onclick = (e) => {
  const b = dialog.getBoundingClientRect()
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
    dialog.close()
}
$('#theme').onclick = () => {
  menu('Themes')
  for (const [id, name] of Object.entries(themes)) {
    const selected = document.documentElement.dataset.theme === id
    const item = row(
      name + (selected ? '  ✓' : ''),
      () => {
        theme(id)
        save('theme', id)
        draw()
      },
      '',
      selected,
    )
    const swatch = document.createElement('span')
    swatch.dataset.theme = id
    swatch.className = 'swatch'
    swatch.ariaHidden = 'true'
    swatch.innerHTML = '<i></i><i></i><i></i>'
    item.append(swatch)
  }
}
$('#plot-angle').onclick = $('#angle').onclick = () => {
  menu('Angle unit')
  for (const [key, name] of [
    ['RAD', 'Radians'],
    ['DEG', 'Degrees'],
  ])
    row(
      name,
      () => {
        angle = key
        $('#plot-angle').textContent = $('#angle').textContent = key
        save('angle', key)
        refresh()
      },
      key,
      key === angle,
    )
}
$('#format').onclick = () => {
  menu('Number format')
  for (const [key, name] of [
    ['FLOAT', 'Floating point'],
    ['FIX 2', 'Two decimal places'],
    ['SCI', 'Scientific'],
    ['FRAC', 'Fraction'],
    ['EXACT', 'Exact: π, roots and fractions'],
  ])
    row(
      name,
      () => {
        mode = key
        $('#format').textContent = key
        save('format', key)
        if (done) entry.value = format(vars.ans, mode)
        refresh()
      },
      key,
      key === mode,
    )
}
$('#copy').onclick = async () => {
  const value = entry.value || '0'
  try {
    await navigator.clipboard.writeText(value)
    toast('Copied')
  } catch {
    entry.select()
    toast('Selected for copying')
  }
}
const historyStore = createHistory(() => {
  recall = 0
  if (dialog.open && $('#title').textContent === 'History') $('#history').click()
})
$('#history').onclick = () => {
  const log = historyStore.read()
  menu('History')
  if (!log.length) row('No calculations yet')
  else {
    const clear = row(
      'Clear history',
      () => {
        historyStore.clear()
        recall = 0
      },
      '100 entries · 30 days',
    )
    clear.classList.add('secondary')
    log.forEach(([text, value], i) => {
      const item = row(text, () => replace(text), '', recall > 0 && i === recall - 1)
      paint(item.firstChild, text, '', '', true)
      const result = document.createElement('strong')
      paint(result, format(value, mode))
      item.append(result)
    })
  }
}
function shortcuts() {
  menu('Keyboard shortcuts')
  for (const [k, v] of [
    ['Evaluate', 'Enter or ='],
    ['Clear', 'Escape'],
    ['Recall history', '↑ / ↓'],
    ['Delete', 'Backspace'],
    ['Power, multiply, divide', '^   *   /'],
    ['Square root', 'sqrt(9)'],
    ['Assign a variable', 'a=42 then Enter'],
    ['Last answer', 'ans'],
    ['Graph / Table', 'Alt + 2 / 3'],
    ['Calculator', 'Alt + 1'],
    ['Shortcuts', '?'],
  ])
    row(k, null, v)
}
$('#keyboard').onclick = shortcuts
$('#popup').onclick = () => {
  const win = window.open(location.href, '_blank', 'popup,width=430,height=740,resizable=yes')
  if (!win) toast('Allow pop-ups to open a window')
  else win.opener = null
}

function functions(category) {
  menu(category || 'Math functions')
  if (!category) {
    row('Keyboard shortcuts', shortcuts)
    row('Variables', () => variables(false))
    row('Physical constants', () => functions('Constants'))
  }
  for (const [section, items] of Object.entries(catalog)) {
    if (category && category !== section) continue
    const h = document.createElement('h3')
    h.textContent = section
    $('#contents').append(h)
    for (const [name, args] of items) {
      const item = row(name + '(', () => insert(name + '(' + (args ? '' : ')')), args)
      // Show symbols as they will be drawn, such as ∫ with empty limits.
      if (symbolic(name))
        paint(item.firstChild, templates[name]?.[0] ?? name + '()', '', '', name + '(')
    }
  }
  if (category && category !== 'Constants') return
  const h = document.createElement('h3')
  h.textContent = 'Constants'
  $('#contents').append(h)
  for (const [symbol, name, value, unit] of physics)
    row(symbol + '   ' + name, () => constant(value), scientific(value) + ' ' + unit)
}
// Insert a constant's value, multiplying by whatever precedes it.
function constant(value) {
  const el = input()
  const before = el.value.slice(0, el.selectionStart)
  const fresh = view === 'calc' && done && el.selectionStart === el.value.length
  insert(!fresh && /[\w.)!%πτθ²³]$/.test(before) ? '×' + value : value)
}
function variables(store) {
  menu(store ? 'Store value in' : 'Variables')
  const names = new Set([
    'x',
    'a',
    'b',
    'c',
    'd',
    'm',
    'n',
    'y',
    'z',
    ...Object.keys(vars),
    ...'abcdfghijklmnopqrstuvwxyz',
  ])
  names.delete('ans')
  for (const name of names)
    row(
      name,
      () => {
        if (!store) return insert(name)
        try {
          vars[name] = done || !entry.value ? vars.ans : calculate(entry.value, angle, { ...vars })
          toast(name + ' = ' + format(vars[name], mode))
          draw()
        } catch (e) {
          toast(e.message)
        }
      },
      name in vars ? format(vars[name], mode) : 'Unset',
    )
}

function shareUrl() {
  const params = new URLSearchParams()
  if (view === 'calc') {
    const expr = done ? lastExpr || entry.value : entry.value
    if (expr) params.set('e', expr)
  } else {
    params.set('v', view)
    if (graph !== 'FUNC') params.set('g', graph.toLowerCase())
    curves.forEach((curve, i) => {
      if (curve) params.set('y' + (i + 1), curve)
    })
    // Slider values, such as a:2,b:0.5, so a shared graph looks the same.
    const values = [...$('#sliders').querySelectorAll('input')]
      .map((el) => el.ariaLabel.replace('θ', 'theta'))
      .filter((name) => Object.hasOwn(vars, name))
      .map((name) => name + ':' + vars[name])
    if (values.length) params.set('p', values.join(','))
    if (view === 'table') {
      if ($('#start').value !== '-5') params.set('start', $('#start').value)
      if ($('#step').value !== '1') params.set('step', $('#step').value)
    }
  }
  if (angle === 'DEG') params.set('a', 'DEG')
  const hash = params.toString()
  return location.origin + location.pathname + (hash ? '#' + hash : '')
}
async function share() {
  try {
    await navigator.clipboard.writeText(shareUrl())
    toast('Link copied')
  } catch {
    toast('Unable to copy link')
  }
}
function applyHash() {
  const raw = location.hash.slice(1)
  if (!raw) return
  const params = new URLSearchParams(raw)
  const a = params.get('a')?.toUpperCase()
  if (a === 'RAD' || a === 'DEG') {
    angle = a
    $('#plot-angle').textContent = $('#angle').textContent = angle
  }
  // A graph link without a type is a function graph.
  const g = params.get('g')?.toUpperCase() ?? 'FUNC'
  if (params.has('v') || [1, 2, 3, 4].some((n) => params.has('y' + n)))
    setGraph(Object.hasOwn(kinds, g) ? g : 'FUNC')
  for (const part of (params.get('p') || '').split(',')) {
    const [, name, value] = part.match(/^([a-df-z]|theta):(-?[\d.]+(?:e[+-]?\d+)?)$/i) || []
    if (name && Number.isFinite(Number(value))) vars[name.toLowerCase()] = Number(value)
  }
  const hasCurveParam = [1, 2, 3, 4].some((n) => params.has('y' + n))
  let firstCurve = -1
  if (hasCurveParam) {
    for (let i = 0; i < curves.length; i++) {
      curves[i] = (params.get('y' + (i + 1)) || '').slice(0, equation.maxLength)
      if (curves[i] && firstCurve === -1) firstCurve = i
    }
    index = firstCurve === -1 ? 0 : firstCurve
    equation.value = curves[index]
  }
  const start = params.get('start')
  if (start != null && Number.isFinite(Number(start))) $('#start').value = start
  const step = params.get('step')
  if (step != null && Number.isFinite(Number(step)) && Number(step) !== 0) $('#step').value = step
  const expr = params.get('e')
  if (expr != null) {
    entry.value = expr.slice(0, entry.maxLength)
    done = false
    recall = 0
  }
  const v = params.get('v')
  const target = ['calc', 'graph', 'table'].includes(v)
    ? v
    : hasCurveParam && expr == null
      ? 'graph'
      : 'calc'
  if (target !== view) switchView(target)
  else refresh()
}

const draw = plotter(
  () => ({ view, index, curves, angle, vars, mode, graph }),
  (labels) => {
    menu('Functions')
    labels.forEach((name, i) =>
      row(
        name + ' = ' + (curves[i] || '…'),
        () => {
          index = i
          equation.value = curves[i]
          draw()
        },
        '',
        index === i,
      ),
    )
    graphTypes(true)
    row('Share link', share, 'Copy URL')
  },
  (names) => {
    knobs.sync(names)
    knobs.refresh()
  },
)
const knobs = sliders($('#sliders'), {
  read: (name) => (Object.hasOwn(vars, name) ? vars[name] : undefined),
  write(name, value) {
    vars[name] = value
    draw()
  },
  edit: sliderMenu,
})
// Choose between function, polar and parametric graphs.
function graphTypes(inline = false) {
  if (inline) {
    const h = document.createElement('h3')
    h.textContent = 'Graph type'
    $('#contents').append(h)
  } else menu('Graph type')
  for (const [key, kind] of Object.entries(kinds))
    row(kind.name, () => setGraph(key), kind.form, key === graph)
}
const placeholders = {
  FUNC: 'Enter function of x',
  POL: 'Enter r in terms of θ',
  PAR: 'Enter (x, y) in terms of t',
}
function setGraph(next) {
  if (next === graph) return
  draw.stopTrace()
  graph = next
  curves = sets[graph]
  equation.value = curves[index]
  equation.placeholder = placeholders[graph]
  equation.ariaLabel = placeholders[graph].replace('Enter ', '')
  variableKey()
  refresh()
}
// The X key enters the graph's variable in Graph and Table views.
function variableKey() {
  pad.variable(view === 'calc' ? 'x' : kinds[graph].symbol)
  faces()
}
function sliderMenu(name) {
  const { value, min, max, step } = knobs.range(name)
  menu('Slider ' + (name === 'theta' ? 'θ' : name))
  const inputs = [
    ['Value', value],
    ['Minimum', min],
    ['Maximum', max],
    ['Step', step],
  ].map(([title, number]) => {
    const field = document.createElement('input')
    field.autocomplete = 'off'
    field.spellcheck = false
    field.ariaLabel = title
    field.value = format(number)
    row(title).append(field)
    return field
  })
  const apply = row('Apply', () => {
    let values
    try {
      values = inputs.map((field) => calculate(field.value, angle, { ...vars }))
    } catch {
      return toast('Check the slider values')
    }
    const [v, lo, hi, st] = values
    if (!(lo < hi) || !(st > 0)) return toast('Use a minimum below the maximum and a positive step')
    knobs.configure(name, { value: v, min: Math.min(lo, v), max: Math.max(hi, v), step: st })
  })
  for (const field of inputs)
    field.onkeydown = (e) => {
      if (e.key === 'Enter') {
        // Keep the global Enter handler from acting once the dialog closes.
        e.preventDefault()
        e.stopPropagation()
        apply.click()
      }
    }
}
function setExpanded(expanded) {
  main.classList.toggle('expanded', expanded)
  $('#expand').ariaPressed = String(expanded)
}
function switchView(next) {
  // Window and zoom keep a trace, or integral limits being chosen, going.
  if (next !== view) {
    draw.stopTrace()
    knobs.stop()
  }
  view = next
  variableKey()
  const calc = view === 'calc'
  for (const b of document.querySelectorAll('nav button'))
    b.ariaPressed = String(b.dataset.view === view)
  main.classList.toggle('plotting', !calc)
  setExpanded(!calc && window.innerHeight < 400)
  $('.plot').hidden = calc
  $('nav').hidden = calc
  $('.toolbar').hidden = $('.readout').hidden = !calc
  $('#chart').hidden = view !== 'graph'
  $('#values').hidden = view !== 'table'
  focus()
  refresh()
}
for (const b of document.querySelectorAll('nav button'))
  b.onclick = () => switchView(b.dataset.view)
$('#expand').onclick = () => {
  setExpanded(!main.classList.contains('expanded'))
  focus()
}

// Draw the visible field. It skips the work when nothing has changed, so
// the selectionchange that follows each edit costs nothing.
function caret(force = false) {
  $('#copy').hidden = !entry.value
  $('#show').hidden = !(done && integralOf(lastExpr))
  field().update(force)
}
function refresh() {
  if (view !== 'calc') {
    curves[index] = equation.value
    draw()
  } else {
    $('.readout').classList.toggle('result', done)
    if (!done) {
      previous.textContent = ''
      if (entry.value && !/rand/i.test(entry.value)) {
        try {
          const result = calculate(entry.value, angle, { ...vars })
          if (String(result) !== entry.value) paint(previous, format(result, mode), '= ')
        } catch {
          /* Incomplete input */
        }
      }
    }
  }
  // Draw after the preview line is set, since the fit depends on it.
  caret(view === 'calc')
}
function replace(value) {
  input().value = value
  if (view === 'calc') done = false
  focus()
  refresh()
}
function insert(text, typing = false) {
  const el = input()
  if (view === 'graph') draw.stopTrace()
  if (view === 'calc') {
    if (done && el.selectionStart === el.value.length) {
      el.value = /^[+×÷−*/^!%\-]/.test(text) ? 'Ans' : ''
    }
    done = false
    recall = 0
  }
  const before = el.value.slice(0, el.selectionStart)
  const selected = el.value.slice(el.selectionStart, el.selectionEnd)
  // Functions come with their closing parenthesis, and ∫, Σ and the like
  // with every box, so the arrow keys and taps can reach each part.
  // `back` is how far the cursor sits from the end of the inserted text.
  let back = 0
  const name = text.slice(0, -1)
  if (!typing && name && text.endsWith('(')) {
    ;[text, back] = Object.hasOwn(templates, name)
      ? [templates[name][0], templates[name][0].length - templates[name][1]]
      : [text + ')', 1]
  } else if (typing && text === '(' && !selected) {
    // Typed by name, the boxes fill in typing order, starting at the first.
    const word = before.match(/[a-z]+$/i)?.[0].toLowerCase()
    if (Object.hasOwn(templates, word)) {
      text = templates[word][0].slice(word.length)
      back = text.length - 1
    }
  }
  // Disambiguate adjoining identifiers and Euler's number from exponent notation.
  if (
    (text === 'e' && !typing && /[0-9.]$/.test(before)) ||
    (!typing && /^[a-z]/i.test(text) && text !== 'E' && /[a-z]$/i.test(before))
  )
    text = '×' + text
  // Fractions and powers open a box for the cursor, as on a MathPrint
  // calculator; the arrow keys or a closing parenthesis leave it.
  if (text === '/') {
    if (selected) text = '(' + selected + ')/()'
    else if (/[\w.)!%πτ²³]$/.test(before)) text = '/()'
    else [text, back] = ['()/()', 3]
    back += 1
  } else if (text === '^') {
    text = '^()'
    back = 1
  } else if (text === ',' && !selected) {
    // A comma only separates function arguments, so step out of any
    // exponent or fraction box that ends at the cursor first.
    let at = el.selectionEnd
    while (el.value[at] === ')' && !isCall(el.value, at)) at++
    el.setSelectionRange(at, at)
    // In a template, a comma moves to the next box instead of adding one.
    if (el.value[at] === ',' && Object.hasOwn(templates, enclosing(el.value, at) ?? '')) {
      el.setSelectionRange(at + 1, at + 1)
      focus()
      return refresh()
    }
  } else if (text === ')' && !selected && el.value[el.selectionEnd] === ')') {
    el.setSelectionRange(el.selectionEnd + 1, el.selectionEnd + 1)
    focus()
    return refresh()
  }
  if (el.value.length + text.length - (el.selectionEnd - el.selectionStart) > el.maxLength)
    return toast('Expression too long')
  el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end')
  if (back) el.setSelectionRange(el.selectionEnd - back, el.selectionEnd - back)
  focus()
  refresh()
}
// The name of the function whose parentheses contain offset `at`.
function enclosing(text, at) {
  let depth = 0
  for (let k = at - 1; k >= 0; k--) {
    if (text[k] === ')') depth++
    else if (text[k] === '(' && depth-- === 0)
      return text
        .slice(0, k)
        .match(/[a-z]+\d*$/i)?.[0]
        .toLowerCase()
  }
}
// Whether the parenthesis closing at `at` belongs to a function call.
function isCall(text, at) {
  let depth = 0
  for (let k = at; k >= 0; k--) {
    if (text[k] === ')') depth++
    else if (text[k] === '(' && --depth === 0)
      return /(?:[a-z]{2,}\d*|[√∛])$/i.test(text.slice(0, k))
  }
  return true
}
// Replace the whole text and place the cursor, as Backspace does.
function edit(value, at) {
  const el = input()
  el.value = value
  el.setSelectionRange(at, at)
  if (view === 'calc') {
    done = false
    recall = 0
  }
  focus()
  refresh()
}
// Finish any outstanding groups when Enter is pressed.
function complete(text) {
  const open = text.split('(').length - text.split(')').length
  return text + ')'.repeat(Math.max(0, open))
}
// Start or clear a shaded integral on the graph.
function shade() {
  if (view !== 'graph') switchView('graph')
  if (draw.clearShade()) return
  const problem = draw.integral()
  if (problem) toast(problem)
}
$('#shade').onclick = () => {
  shade()
  focus()
}
// The integrand and limits of a calculation that is one integral, such as
// integral(x^(2),0,3), or null.
function integralOf(text) {
  const match = /^\s*integral\(/i.exec(text)
  if (!match || !text.trimEnd().endsWith(')')) return null
  const inner = text.trimEnd().slice(match[0].length, -1),
    parts = []
  let depth = 0,
    from = 0
  for (let k = 0; k < inner.length; k++) {
    if (inner[k] === '(') depth++
    else if (inner[k] === ')' && --depth < 0) return null
    else if (inner[k] === ',' && depth === 0) {
      parts.push(inner.slice(from, k))
      from = k + 1
    }
  }
  parts.push(inner.slice(from))
  return parts.length === 3 && parts.every((part) => part.trim()) ? parts : null
}
// Graph the last integral's integrand and shade its area.
$('#show').onclick = () => {
  const [body, lower, upper] = integralOf(lastExpr)
  let a, b
  try {
    a = calculate(lower, angle, { ...vars })
    b = calculate(upper, angle, { ...vars })
  } catch (e) {
    return toast(e.message)
  }
  setGraph('FUNC')
  let slot = curves.indexOf(body)
  if (slot === -1) slot = curves.indexOf('')
  if (slot === -1) {
    slot = index
    toast('Replaced ' + label(graph, slot))
  }
  curves[slot] = body
  index = slot
  equation.value = body
  switchView('graph')
  setExpanded(true)
  draw.showIntegral(slot, a, b)
}
function evaluate() {
  // Enter sets the next limit while an integral is being chosen.
  if (view === 'graph' && draw.pick()) return
  if (view !== 'calc') {
    replace(complete(equation.value))
    if (view === 'graph') setExpanded(true)
    return
  }
  const text = done ? lastExpr : complete(entry.value)
  if (!text) return
  try {
    const result = calculate(text, angle, vars)
    vars.ans = result
    lastExpr = text
    historyStore.add(text, result)
    recall = 0
    done = true
    paint(previous, text, '', ' =')
    previous.scrollLeft = previous.scrollWidth
    entry.value = format(result, mode)
    refresh()
  } catch (e) {
    previous.textContent = e.message
  }
}
function sign() {
  const el = input()
  if (view === 'calc' && done) {
    vars.ans = -vars.ans
    lastExpr = ''
    entry.value = format(vars.ans, mode)
    previous.textContent = '−Ans ='
    return refresh()
  }
  const end = el.selectionEnd
  const part = el.value.slice(0, end)
  const last = part.match(/(?:\d*\.?\d+(?:e[+\-−]?\d+)?|[a-z]+|π)$/i)?.[0] || ''
  let start = el.selectionStart !== end ? el.selectionStart : end - last.length
  if (el.selectionStart === end && part.endsWith(')')) {
    let depth = 0
    while (start > 0) {
      const char = part[--start]
      if (char === ')') depth++
      if (char === '(' && --depth === 0) break
    }
    start -= part.slice(0, start).match(/(?:[a-z]+|log2|√|∛)$/i)?.[0].length || 0
  }
  const neg = /(^|[+−*/×÷^(,\-])[−-]$/.test(part.slice(0, start))
  el.setSelectionRange(neg ? start - 1 : start, start)
  insert(neg ? '' : '−')
  el.setSelectionRange(end + (neg ? -1 : 1), end + (neg ? -1 : 1))
  caret()
}
function moveVertical(direction, history = false) {
  if (!history && field().vertical(direction)) return
  if (view !== 'calc') {
    index = (index - direction + curves.length) % curves.length
    equation.value = curves[index]
    draw()
    return
  }
  const log = historyStore.read()
  if (!recall) draft = done ? '' : entry.value
  recall = Math.max(0, Math.min(log.length, recall + direction))
  replace(recall ? log[recall - 1][0] : draft)
}

function act(action, typing = false) {
  const el = input()
  focus()
  if (action === 'shift') {
    alpha = false
    second = !second
    return faces()
  }
  if (action === 'alpha' || action === 'lock') {
    second = false
    alpha = action === 'lock' ? 'locked' : !alpha
    return faces()
  }
  if (second || alpha === true) {
    second = alpha = false
    faces()
  }
  if (Object.hasOwn(catalog, action)) return functions(action)
  switch (action) {
    case 'left':
    case 'right': {
      if (view === 'graph' && draw.moveTrace(action === 'left' ? -1 : 1)) return
      return field().move(action === 'left' ? -1 : 1)
    }
    case 'recall':
      return moveVertical(1, true)
    case 'up':
      return moveVertical(1)
    case 'down':
      return moveVertical(-1)
    case 'tableSetup':
      switchView('table')
      $('#start').focus()
      return $('#start').select()
    case 'formula':
      switchView('graph')
      return $('#curve').click()
    case 'calc':
    case 'graph':
    case 'table':
      return switchView(action)
    case 'window':
    case 'zoom':
    case 'trace':
      switchView('graph')
      return draw.control(action, menu, row, toast)
    case 'modes':
      menu('Mode')
      row('Angle unit', () => $('#angle').click(), angle)
      row('Number format', () => $('#format').click(), mode)
      row('Graph type', () => graphTypes(), kinds[graph].name)
      row('Theme', () => $('#theme').click())
      row('Share link', share, 'Copy URL')
      return
    case 'shade':
      return shade()
    case 'help':
      menu('Using Summa')
      row('Keyboard shortcuts', shortcuts)
      row('Share link', share, 'Copy URL')
      {
        const link = document.createElement('a')
        link.className = 'row'
        link.href = '/guide'
        link.innerHTML = '<span>Full guide</span><small>Reference &amp; examples</small>'
        $('#contents').append(link)
      }
      row('Blue labels', null, 'Tap 2nd, then a key')
      row('Letters', null, 'Tap alpha, then a letter')
      row('Store a value', null, 'Enter a number, then sto→')
      row('Recall an entry', null, 'Use the up and down arrows')
      row('Edit a formula', null, 'Use the left and right arrows')
      row('Fractions', null, 'Tap 2nd, then Y=, or type /')
      row('Powers', null, 'Tap ^, then → to leave the exponent')
      row('Graph a function', null, 'Tap graph and type sin(x)')
      row('Trace a curve', null, 'Tap trace, then use ← and →')
      row('Shade an integral', null, 'Tap 2nd, then trace, and pick two limits')
      row('Polar and parametric', null, 'Tap Y=, then choose a graph type')
      row('Sliders', null, 'Graph a·sin(b·x) to get sliders for a and b')
      row('View a table', null, 'Tap 2nd, then graph')
      row('Calculator', null, 'Tap the home icon')
      return
    case 'theme':
    case 'history':
    case 'format':
    case 'angle':
      return $('#' + action).click()
    case 'insert':
      menu('Insert')
      for (const symbol of ['π', 'e', 'Ans', '%', '!', '(', ')', ','])
        row(symbol, () => insert(symbol))
      return
    case 'clear':
      recall = 0
      return replace('')
    case 'back':
      if (view === 'calc' && done) return replace('')
      if (el.selectionEnd === el.selectionStart) {
        const step = field().back()
        if (!step) return
        if (step.move == null) return edit(step.value, step.caret)
        el.setSelectionRange(step.move, step.move)
        return caret()
      }
      return insert('')
    case 'more':
      return functions()
    case 'variables':
      return variables(false)
    case 'store':
      return variables(view === 'calc')
    case 'sign':
      return sign()
    case 'confirm':
    case 'equals':
      return evaluate()
    default:
      insert(action, typing)
  }
}
const pad = keypad($('#keys'), act, icon)
function faces() {
  $('#shift').hidden = !second && !alpha
  $('#shift').textContent = second ? '2nd' : alpha === 'locked' ? 'Alpha lock' : 'Alpha'
  pad.render(second, alpha)
}
faces()
caret()
for (const el of [entry, equation]) {
  el.oninput = () => {
    if (el === entry) {
      done = false
      recall = 0
    }
    refresh()
  }
  el.onpaste = () => {
    if (el === entry && done) entry.select()
  }
}
document.addEventListener('selectionchange', () => caret())
document.addEventListener('keydown', (e) => {
  if (dialog.open || e.ctrlKey || e.metaKey || e.isComposing) return
  const k = e.key
  if (e.altKey) {
    if (['1', '2', '3'].includes(k)) {
      e.preventDefault()
      switchView(['calc', 'graph', 'table'][k - 1])
    }
    return
  }
  if (e.target.type === 'number' || e.target.type === 'range') {
    if (k === 'Escape') {
      e.preventDefault()
      focus()
    }
    return
  }
  if (e.target.closest('button') && ['Enter', ' '].includes(k)) return
  if (k === 'Escape' && (second || alpha)) {
    e.preventDefault()
    return act(second ? 'shift' : 'alpha')
  }
  if (k === 'Escape' && view === 'graph' && draw.cancelPick()) {
    e.preventDefault()
    return
  }
  if (k === 'Escape' && main.classList.contains('expanded')) {
    e.preventDefault()
    setExpanded(false)
    return focus()
  }
  if (
    view === 'graph' &&
    (k === 'ArrowLeft' || k === 'ArrowRight') &&
    draw.moveTrace(k === 'ArrowLeft' ? -1 : 1)
  ) {
    e.preventDefault()
    return
  }
  if (k === '?') {
    e.preventDefault()
    return shortcuts()
  }
  if (
    (k === 'ArrowLeft' || k === 'ArrowRight') &&
    !e.shiftKey &&
    (e.target === entry || e.target === equation)
  ) {
    e.preventDefault()
    return act(k === 'ArrowLeft' ? 'left' : 'right')
  }
  if (['ArrowUp', 'ArrowDown'].includes(k)) {
    e.preventDefault()
    return moveVertical(k === 'ArrowUp' ? 1 : -1)
  }
  if (k === '=' && view === 'calc' && /^\s*[a-df-z]\s*$/i.test(entry.value) && !done) {
    e.preventDefault()
    return insert('=')
  }
  const map = {
    Enter: 'equals',
    '=': 'equals',
    Escape: 'clear',
    Backspace: 'back',
    '*': '×',
    '/': '/',
    '-': '−',
  }
  const action = map[k] || k
  if (!map[k] && (k.length !== 1 || !/^[a-z0-9.+^!%(),πθ ]$/i.test(k))) return
  e.preventDefault()
  const b = pad.buttons.find((b) => b.dataset.action === action)
  if (b) {
    b.classList.add('pressed')
    setTimeout(() => b.classList.remove('pressed'), 100)
  }
  act(action, true)
})
window.addEventListener('hashchange', applyHash)
applyHash()
focus()
