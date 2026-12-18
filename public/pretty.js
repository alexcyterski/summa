// Two-dimensional rendering of calculator expressions, like a MathPrint
// calculator: stacked fractions, raised exponents, radicals and big operators.
// The source text stays the single source of truth. This module only draws it
// and maps screen positions and cursor moves back to offsets in that text.

const TOKEN = /(?:\d+\.?\d*|\.\d+)(?:e[+\-−]?\d+)?|log2|[a-z]+|\s+|[\s\S]/giy
const aliases = { π: 'pi', τ: 'tau', θ: 'theta', '√': 'sqrt', '∛': 'cbrt' }
const symbols = { '×': '*', '*': '*', '÷': '÷', '/': '/', '−': '-', '-': '-', '²': 'sq', '³': 'sq' }
const constants = new Set(['pi', 'e', 'tau'])
const rank = { '+': 1, '-': 1, '*': 2, '/': 2, '÷': 2, '^': 4 }
const names = {
  pi: 'π',
  tau: 'τ',
  theta: 'θ',
  ans: 'Ans',
  asin: 'sin⁻¹',
  acos: 'cos⁻¹',
  atan: 'tan⁻¹',
  asinh: 'sinh⁻¹',
  acosh: 'cosh⁻¹',
  atanh: 'tanh⁻¹',
  log2: 'log₂',
  ncr: 'nCr',
  npr: 'nPr',
  randint: 'randInt',
  invnorm: 'invNorm',
}
const operators = { '+': '+', '-': '−', '*': '×', '÷': '÷' }
// Multi-box functions insert all their boxes at once, so each one is a place
// the cursor can reach. The number is where the cursor starts: the first box
// in reading order, such as the lower limit of an integral.
export const templates = {
  integral: ['integral(,,)', 10],
  sigma: ['sigma(,,)', 7],
  deriv: ['deriv(,)', 6],
  root: ['root(,)', 5],
  logbase: ['logbase(,)', 9],
}
// Whether a function is drawn as a symbol rather than its name.
export const symbolic = (name) =>
  Object.hasOwn(templates, name) ||
  Object.hasOwn(names, name) ||
  ['abs', 'sqrt', 'cbrt', 'exp'].includes(name)

function lex(text) {
  const tokens = []
  TOKEN.lastIndex = 0
  for (let m; (m = TOKEN.exec(text)); ) {
    const raw = m[0],
      s = m.index,
      e = s + raw.length
    if (/^\s/.test(raw)) continue
    if (/^[\d.]/.test(raw) && raw !== '.') tokens.push({ kind: 'num', value: raw, raw, s, e })
    else if (/^[a-z]/i.test(raw)) tokens.push({ kind: 'word', value: raw.toLowerCase(), raw, s, e })
    else if (aliases[raw]) tokens.push({ kind: 'word', value: aliases[raw], raw, s, e })
    else tokens.push({ kind: 'sym', value: symbols[raw] || raw, raw, s, e })
  }
  return tokens
}

// A forgiving copy of the evaluator's grammar in math.js, so that the drawing
// always groups terms exactly as the calculation does, even mid-edit.
function parse(tokens) {
  let i = 0
  const peek = (k = 0) => tokens[i + k]
  const is = (t, value) => t?.kind === 'sym' && t.value === value
  const operand = (t) => t && (t.kind !== 'sym' || ['(', '-', '+'].includes(t.value))
  function call() {
    const name = tokens[i++],
      open = tokens[i++],
      slots = []
    let s = open.e,
      close = null
    for (;;) {
      const node = operand(peek()) ? expression() : null
      const t = peek()
      if (is(t, ',') || is(t, ')')) {
        slots.push({ node, s, e: t.s })
        i++
        if (t.value === ')') {
          close = t
          break
        }
        s = t.e
        continue
      }
      slots.push({ node, s, e: node ? node.e : s })
      break
    }
    const e = close ? close.e : slots.at(-1).e
    return { type: 'call', name: name.value, raw: name.raw, s: name.s, e, open, slots, close }
  }
  function primary() {
    const t = peek()
    if (!t) return null
    if (t.kind === 'num') {
      i++
      return { type: 'num', s: t.s, e: t.e, raw: t.raw }
    }
    if (t.kind === 'word') {
      const v = t.value
      if (!constants.has(v) && v.length > 1 && v !== 'ans' && v !== 'theta' && is(peek(1), '('))
        return call()
      i++
      return { type: 'name', s: t.s, e: t.e, raw: t.raw, value: v }
    }
    if (is(t, '(')) {
      i++
      const inner = operand(peek()) ? expression() : null
      // More parts after commas, as in a parametric pair (cos(t), sin(t)).
      const rest = []
      while (is(peek(), ',')) {
        const comma = tokens[i++]
        rest.push({ comma, node: operand(peek()) ? expression() : null })
      }
      const close = is(peek(), ')') ? tokens[i++] : null
      const end = close?.e ?? rest.at(-1)?.node?.e ?? rest.at(-1)?.comma.e ?? inner?.e ?? t.e
      return { type: 'group', s: t.s, e: end, open: t, inner, rest, close }
    }
    if (is(t, '-') || is(t, '+')) {
      i++
      const arg = expression(3)
      return { type: 'neg', s: t.s, e: arg?.e ?? t.e, op: t, arg }
    }
    return null
  }
  function expression(min = 0) {
    let left = primary()
    for (let t; (t = peek()); ) {
      if (is(t, '!') || is(t, '%') || is(t, 'sq')) {
        if (t.value === 'sq' && min > 4) break
        i++
        left = { type: 'post', s: left?.s ?? t.s, e: t.e, op: t, arg: left }
        continue
      }
      const implicit = t.kind !== 'sym' || t.value === '('
      const r = implicit ? 2 : rank[t.value]
      if (!r || r < min || (implicit && !left)) break
      if (!implicit) i++
      const right = expression(r + (t.value === '^' && !implicit ? 0 : 1))
      left = {
        type: 'bin',
        op: implicit ? 'impl' : t.value,
        tok: implicit ? null : t,
        left,
        right,
        s: left?.s ?? t.s,
        e: right?.e ?? t.e,
      }
    }
    return left
  }
  const top = []
  while (i < tokens.length) {
    const node = expression()
    if (node) top.push(node)
    if (i < tokens.length) {
      const t = tokens[i++]
      top.push({ type: 'junk', s: t.s, e: t.e, raw: t.raw, value: t.value })
    }
  }
  return top
}

// Display items. Ranged items (with s and e) map to source text; the rest are
// static decoration. Rows are horizontal runs that the cursor can enter.
const glyph = (text, s, e, cls = '') => ({ t: 'g', text, s, e, cls })
// Record which template a slot row belongs to, so Backspace can tell when a
// template is empty and remove it whole.
function own(owner, ...rows) {
  owner.rows = rows.filter(Boolean)
  for (const r of owner.rows) r.owner = owner
  return owner
}
function build(text) {
  const row = (items, s, e, slot = true) => {
    // Show spaces the user typed so the cursor can step over them.
    const filled = []
    let at = s
    for (const item of items) {
      if (at != null && item.s != null && item.s > at && !text.slice(at, item.s).trim())
        filled.push(glyph(' ', at, item.s, 'space'))
      filled.push(item)
      if (item.e != null) at = item.e
    }
    return { items: filled, s, e, slot }
  }
  const fixed = (...texts) =>
    row(
      texts.map((t) => glyph(t)),
      undefined,
      undefined,
      false,
    )
  function slot(node, at) {
    if (node?.type === 'group' && !node.rest.length)
      return row(items(node.inner), node.open.e, node.close ? node.close.s : node.e)
    return node ? row(items(node), node.s, node.e) : row([], at, at)
  }
  const argument = (call, k) => {
    const part = call.slots[k]
    return part ? row(items(part.node), part.s, part.e) : row([], undefined, undefined)
  }
  function number(node, out) {
    const raw = node.raw
    for (let k = 0; k < raw.length; k++) {
      const s = node.s + k,
        ch = raw[k]
      if (/e/i.test(ch)) {
        const plus = raw[k + 1] === '+'
        out.push(glyph('ᴇ', s, s + (plus ? 2 : 1)))
        if (plus) k++
      } else out.push(glyph(ch === '-' ? '−' : ch, s, s + 1))
    }
  }
  function special(node, out) {
    const { name, slots, open } = node
    const head = [node.s, open.e],
      whole = [node.s, node.e]
    const n = slots.length
    if ((name === 'sqrt' || name === 'cbrt' || name === 'abs') && n === 1) {
      const body = argument(node, 0)
      const t = name === 'abs' ? 'abs' : 'rad'
      const index = name === 'cbrt' ? fixed('3') : null
      out.push(own({ t, s: node.s, e: node.e, index, body }, body))
      return true
    }
    if (name === 'root' && n <= 2) {
      const index = argument(node, 0),
        body = argument(node, 1)
      out.push(own({ t: 'rad', s: node.s, e: node.e, index, body }, index, body))
      return true
    }
    if (name === 'exp' && n === 1) {
      const power = argument(node, 0)
      out.push(glyph('e', ...head))
      out.push(own({ t: 'sup', s: open.e, e: node.e, del: whole, row: power }, power))
      return true
    }
    if ((name === 'integral' || name === 'sigma') && n <= 3) {
      const sigma = name === 'sigma'
      const lower = argument(node, 1),
        upper = argument(node, 2)
      if (sigma) lower.items.unshift(glyph('x'), glyph('='))
      const body = { t: 'box', ...argument(node, 0) }
      out.push(
        own(
          { t: 'big', s: node.s, e: open.e, del: whole, sigma, upper, lower },
          body,
          upper,
          lower,
        ),
      )
      if (sigma) out.push(glyph('('), body, glyph(')'))
      else out.push(body, glyph('d', undefined, undefined, 'dx'), glyph('x'))
      return true
    }
    if (name === 'deriv' && n <= 2) {
      const at = argument(node, 1)
      at.items.unshift(glyph('x'), glyph('='))
      const body = { t: 'box', ...argument(node, 0) }
      const d = {
        t: 'frac',
        s: node.s,
        e: open.e,
        del: whole,
        num: fixed('d'),
        den: fixed('d', 'x'),
      }
      out.push(own(d, body, at), glyph('('), body, glyph(')'), { t: 'at', row: at })
      return true
    }
    if (name === 'logbase' && n <= 2) {
      const base = argument(node, 1)
      const body = { t: 'box', ...argument(node, 0) }
      own({ del: whole }, body, base)
      out.push(glyph('log', ...head, 'fn'), { t: 'sub', row: base }, glyph('('), body, glyph(')'))
      return true
    }
    return false
  }
  function items(node, out = []) {
    if (!node) return out
    switch (node.type) {
      case 'num':
        number(node, out)
        break
      case 'name':
        if (names[node.value] || constants.has(node.value))
          out.push(glyph(names[node.value] || node.raw, node.s, node.e, 'const'))
        else for (let k = node.s; k < node.e; k++) out.push(glyph(text[k], k, k + 1))
        break
      case 'junk':
        out.push(glyph(node.raw, node.s, node.e, /^[=,]$/.test(node.raw) ? 'op' : ''))
        break
      case 'group': {
        const inner = items(node.inner)
        for (const part of node.rest) {
          inner.push(glyph(',', part.comma.s, part.comma.e, 'op'))
          items(part.node, inner)
        }
        // Parentheses around a fraction or a big operator grow to fit it.
        if (inner.some((item) => item.t === 'frac' || item.t === 'big')) {
          const body = row(inner, node.open.e, node.close ? node.close.s : node.e)
          out.push({ t: 'paren', s: node.s, e: node.e, open: node.open, close: node.close, body })
          break
        }
        out.push(glyph('(', node.open.s, node.open.e), ...inner)
        if (node.close) out.push(glyph(')', node.close.s, node.close.e))
        break
      }
      case 'neg':
        out.push(glyph(node.op.value === '-' ? '−' : '+', node.op.s, node.op.e, 'neg'))
        items(node.arg, out)
        break
      case 'post':
        items(node.arg, out)
        out.push(glyph(node.op.raw, node.op.s, node.op.e))
        break
      case 'bin': {
        const { op, tok, left, right } = node
        if (op === '/') {
          // Keep a leading minus outside the bar, as in −¾.
          const lift = left?.type === 'neg' && left.op.value === '-' ? left.op : null
          if (lift) out.push(glyph('−', lift.s, lift.e, 'neg'))
          const num = slot(lift ? left.arg : left, tok.s),
            den = slot(right, tok.e)
          const s = lift ? lift.e : node.s
          out.push(own({ t: 'frac', s, e: node.e, num, den }, num, den))
        } else if (op === '^') {
          items(left, out)
          const power = slot(right, tok.e)
          out.push(own({ t: 'sup', s: tok.s, e: node.e, row: power }, power))
        } else {
          items(left, out)
          if (op !== 'impl') out.push(glyph(operators[op], tok.s, tok.e, 'op'))
          items(right, out)
        }
        break
      }
      case 'call':
        if (special(node, out)) break
        out.push(glyph((names[node.name] || node.raw) + '(', node.s, node.open.e, 'fn'))
        node.slots.forEach((part, k) => {
          items(part.node, out)
          const next = node.slots[k + 1]
          if (next) out.push(glyph(',', part.e, next.s))
        })
        if (node.close) out.push(glyph(')', node.close.s, node.close.e))
        break
    }
    return out
  }
  const top = []
  for (const node of parse(lex(text))) items(node, top)
  return row(top, 0, text.length)
}

const svgNS = 'http://www.w3.org/2000/svg'
function stretchy(cls, d) {
  const svg = document.createElementNS(svgNS, 'svg')
  svg.setAttribute('viewBox', '0 0 10 20')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.classList.add(cls)
  const path = document.createElementNS(svgNS, 'path')
  path.setAttribute('d', d)
  path.setAttribute('vector-effect', 'non-scaling-stroke')
  svg.append(path)
  return svg
}

// Draw an expression into a container. Returns the cursor stops: a map from
// source offset to where the cursor is drawn for that offset.
export function render(container, text, { caret = null, selection = null, placeholder = '' } = {}) {
  const rows = [],
    glyphs = []
  let pair = 0
  const [selA, selB] = selection || [0, 0]
  const span = (cls) => {
    const el = document.createElement('span')
    el.className = cls
    return el
  }
  function rowElement(row, cls = '', attrs) {
    const el = span('mrow ' + cls)
    if (attrs) Object.assign(el.dataset, attrs)
    const ranged = row.items.filter((item) => item.s != null)
    if (!ranged.length) el.classList.add('empty')
    if (!row.slot) el.classList.add('fixed')
    // Rows are listed parent first, so where a parent and a child share an
    // offset the inner position wins: that is where typed text will go.
    const desc = { row, el, items: [], stops: [] }
    rows.push(desc)
    const position = new Map()
    row.items.forEach((item, k) => {
      const node = itemElement(item)
      position.set(item, k)
      desc.items.push(node)
      el.append(node)
    })
    const at = (item, after) =>
      item ? desc.items[position.get(item) + (after ? 1 : 0)] || null : null
    if (row.slot && row.s != null) desc.stops.push([row.s, at(ranged[0])])
    for (const item of ranged) desc.stops.push([item.s, at(item)], [item.e, at(item, true)])
    if (row.slot && row.e != null) {
      const last = ranged.at(-1)
      desc.stops.push([row.e, last && last.e === row.e ? at(last, true) : null])
    }
    return el
  }
  function itemElement(item) {
    let el
    if (item.t === 'g') {
      el = span('g ' + item.cls)
      el.textContent = item.text
      if (item.s != null) glyphs.push(item)
    } else if (item.t === 'frac') {
      el = span('frac')
      const id = String(++pair)
      el.append(
        rowElement(item.num, 'num', { slot: 'up', pair: id }),
        rowElement(item.den, 'den', { slot: 'down', pair: id }),
      )
    } else if (item.t === 'sup' || item.t === 'sub' || item.t === 'abs' || item.t === 'at') {
      el = span(item.t)
      el.append(rowElement(item.row || item.body))
    } else if (item.t === 'rad') {
      el = span('rad' + (item.index ? ' indexed' : ''))
      if (item.index) el.append(rowElement(item.index, 'index'))
      el.append(stretchy('sign', 'M0 12.5 2.2 11.2 5.4 19.4 10 0.6'), rowElement(item.body, 'body'))
    } else if (item.t === 'paren') {
      el = span('paren')
      el.append(stretchy('open', 'M8 1Q2 10 8 19'), rowElement(item.body))
      if (item.close) el.append(stretchy('close', 'M2 1Q8 10 2 19'))
      // The bracket characters can be deleted like any glyph.
      glyphs.push(item.open, ...(item.close ? [item.close] : []))
    } else if (item.t === 'big') {
      el = span('big' + (item.sigma ? ' sigma' : ''))
      const sign = span('symbol')
      sign.textContent = item.sigma ? 'Σ' : '∫'
      const id = String(++pair)
      const limits = span('limits')
      // Lower limit first, so the cursor visits it before the upper one.
      limits.append(
        rowElement(item.lower, 'lower', { slot: 'down', pair: id }),
        rowElement(item.upper, 'upper', { slot: 'up', pair: id }),
      )
      el.append(sign, limits)
    } else if (item.t === 'box') {
      el = rowElement(item, 'box')
    }
    if (item.s != null && selection) {
      const [s, e] = item.del || [item.s, item.e]
      if (s < e && s >= selA && e <= selB) el.classList.add('sel')
    }
    return el
  }
  const root = rowElement(build(text), 'root')
  if (!text && placeholder) {
    const hint = span('placeholder')
    hint.textContent = placeholder
    root.append(hint)
  }
  container.replaceChildren(root)
  const anchors = new Map()
  for (const desc of rows)
    for (const [offset, before] of desc.stops) anchors.set(offset, { desc, before })
  const stops = [...anchors.keys()].sort((a, b) => a - b)
  // The same stops in reading order, for the arrow keys. It differs from
  // text order where the drawing reorders arguments, as ∫ and Σ do.
  const here = new Map()
  for (const offset of stops) {
    const { desc, before } = anchors.get(offset)
    if (!here.has(desc.el)) here.set(desc.el, [])
    here.get(desc.el).push([before, offset])
  }
  const order = []
  const walk = (el) => {
    const marks = here.get(el) || []
    for (const child of el.children) {
      for (const [before, offset] of marks) if (before === child) order.push(offset)
      walk(child)
    }
    for (const [before, offset] of marks) if (!before) order.push(offset)
  }
  walk(root)
  let caretEl = null
  if (caret != null && stops.length) {
    const { desc, before } = anchors.get(nearest(stops, caret))
    caretEl = span('caret')
    desc.el.insertBefore(caretEl, before)
  }
  return { anchors, stops, order, glyphs, caret: caretEl }
}

// Draw a read-only expression, e.g. in history. The source text stays
// available to screen readers and text search when label is set.
export function paint(el, text, before = '', after = '', label = false) {
  const view = document.createElement('span')
  view.className = 'math'
  render(view, text)
  if (label) {
    view.ariaHidden = 'true'
    const source = document.createElement('span')
    source.className = 'source'
    source.textContent = label === true ? text : label
    el.replaceChildren(before, view, source, after)
  } else el.replaceChildren(before, view, after)
}

function nearest(stops, offset) {
  let best = stops[0]
  for (const s of stops) if (Math.abs(s - offset) <= Math.abs(best - offset)) best = s
  return best
}

function anchorPoint({ desc, before }) {
  const box = desc.el.getBoundingClientRect()
  let x
  if (before) x = before.getBoundingClientRect().left
  else if (desc.items.length) x = desc.items.at(-1).getBoundingClientRect().right
  else x = box.left + box.width / 2
  return { x, top: box.top, bottom: box.bottom }
}

function matchingParens(text) {
  const match = {},
    stack = []
  for (let k = 0; k < text.length; k++) {
    if (text[k] === '(') stack.push(k)
    else if (text[k] === ')' && stack.length) match[stack.pop()] = k
  }
  return match
}

// Wire a hidden text input to a rendered view of its contents. The input
// keeps focus, keystrokes and accessibility; the view draws the math and the
// cursor.
export function mathField(input, view, { fit, onSelect } = {}) {
  let layout = null,
    drawn = null,
    dragFrom = null,
    tapped = null
  // Redraw only when the text, selection or focus changed, or when forced
  // because the space to fit into changed.
  function update(force = false) {
    const focused = document.activeElement === input
    const a = input.selectionStart ?? input.value.length,
      b = input.selectionEnd ?? a
    const state = [input.value, a, b, focused, input.placeholder].join('\u0000')
    if (!force && layout && state === drawn) return
    drawn = state
    layout = render(view, input.value, {
      caret: focused && a === b ? a : null,
      selection: a !== b ? [a, b] : null,
      placeholder: input.placeholder,
    })
    fit?.(view, layout)
    reveal()
  }
  function reveal() {
    const box = view.getBoundingClientRect()
    const target = layout.caret?.getBoundingClientRect()
    if (!target) {
      view.scrollLeft = view.scrollWidth
      return
    }
    const pad = 12
    if (target.left < box.left + pad) view.scrollLeft -= box.left + pad - target.left
    else if (target.right > box.right - pad) view.scrollLeft += target.right - box.right + pad
  }
  function offsetAt(x, y) {
    let best = input.value.length,
      score = Infinity
    for (const [offset, anchor] of layout.anchors) {
      const p = anchorPoint(anchor)
      const d = Math.abs(p.x - x) + 3 * Math.max(0, p.top - y, y - p.bottom)
      if (d < score) {
        score = d
        best = offset
      }
    }
    return best
  }
  // The neighbouring stop in reading order. An offset that is not a stop,
  // such as one set by the browser, steps in text order instead.
  function step(at, direction) {
    const k = layout.order.indexOf(at)
    if (k !== -1) return layout.order[k + direction]
    if (direction < 0) return layout.stops.findLast((s) => s < at)
    return layout.stops.find((s) => s > at)
  }
  function select(a, b = a) {
    input.setSelectionRange(Math.min(a, b), Math.max(a, b), a > b ? 'backward' : 'forward')
    update()
    onSelect?.()
  }
  input.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !layout) return
    e.preventDefault()
    input.focus({ preventScroll: true })
    dragFrom = tapped = offsetAt(e.clientX, e.clientY)
    if (e.shiftKey) select(input.selectionStart, dragFrom)
    else select(dragFrom)
    input.setPointerCapture?.(e.pointerId)
  })
  input.addEventListener('pointermove', (e) => {
    if (dragFrom == null || !e.buttons || e.pointerType !== 'mouse') return
    select(dragFrom, offsetAt(e.clientX, e.clientY))
  })
  input.addEventListener('pointerup', () => (dragFrom = null))
  input.addEventListener('pointercancel', () => (dragFrom = tapped = null))
  input.addEventListener('mousedown', (e) => e.preventDefault())
  // Touch browsers place their own caret after the tap; put ours back.
  input.addEventListener('click', () => {
    if (tapped != null && input.selectionStart === input.selectionEnd) select(tapped)
    tapped = null
  })
  input.addEventListener('focus', update)
  input.addEventListener('blur', update)
  return {
    update,
    move(direction) {
      const a = input.selectionStart,
        b = input.selectionEnd
      let to
      if (a !== b) to = direction < 0 ? a : b
      else to = step(a, direction) ?? a
      select(to)
    },
    // Move between the top and bottom of a fraction or a pair of limits.
    vertical(direction) {
      const a = input.selectionStart
      const here = layout.anchors.get(a)
      if (!here || a !== input.selectionEnd) return false
      const want = direction > 0 ? 'up' : 'down'
      const x = anchorPoint(here).x
      for (let slot = here.desc.el.closest('[data-slot]'); slot; ) {
        if (slot.dataset.slot !== want) {
          const target = view.querySelector(
            '[data-pair="' + slot.dataset.pair + '"][data-slot="' + want + '"]',
          )
          let best = null,
            score = Infinity
          for (const [offset, anchor] of layout.anchors) {
            if (!target?.contains(anchor.desc.el)) continue
            const d = Math.abs(anchorPoint(anchor).x - x)
            if (d < score) {
              score = d
              best = offset
            }
          }
          if (best != null) {
            select(best)
            return true
          }
        }
        slot = slot.parentElement?.closest('[data-slot]')
        if (!view.contains(slot)) break
      }
      return false
    },
    // Work out what Backspace does at a collapsed cursor: step into a
    // template, delete an empty template, or delete the glyph before it.
    back() {
      const text = input.value,
        c = input.selectionStart
      // Deletion works on the text before the cursor; moves follow the
      // drawing, so leaving the integrand goes to the upper limit.
      const prev = layout.stops.findLast((s) => s < c)
      const back = step(c, -1) ?? prev
      if (prev == null) return back == null ? null : { move: back }
      const here = layout.anchors.get(c)
      const owner = here?.desc.row.owner
      if (owner && here.desc.row.s === c) {
        const empty = owner.rows.every((r) => !r.items.some((item) => item.s != null))
        if (!empty) return { move: back }
        const [s, e] = owner.del || [owner.s, owner.e]
        return { value: text.slice(0, s) + text.slice(e), caret: s }
      }
      if (!layout.glyphs.some((g) => g.s < c && g.e > prev)) return { move: back }
      const match = matchingParens(text)
      const cut = new Set()
      for (let k = prev; k < c; k++) {
        cut.add(k)
        if (text[k] === '(' && match[k] >= c) cut.add(match[k])
      }
      let value = ''
      for (let k = 0; k < text.length; k++) if (!cut.has(k)) value += text[k]
      return { value, caret: prev }
    },
  }
}
