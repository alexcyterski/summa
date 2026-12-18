import { calculate, compile, format, integrate, pair } from './math.js'
import { $ } from './ui.js'

const canvas = $('canvas'),
  ctx = canvas.getContext('2d')
// Graph types. Each keeps its own four curves, named by prefix, and reads
// its own variable: x for functions, θ for polar curves, t for parametric.
export const kinds = {
  FUNC: { prefix: 'Y', variable: 'x', symbol: 'x', name: 'Function', form: 'y = f(x)' },
  POL: { prefix: 'r', variable: 'theta', symbol: 'θ', name: 'Polar', form: 'r = f(θ)' },
  PAR: {
    prefix: 'P',
    variable: 't',
    symbol: 't',
    name: 'Parametric',
    form: '(x, y) = (f(t), g(t))',
  },
}
export const label = (graph, i) => kinds[graph].prefix + '₁₂₃₄'[i]
const turn = (angle) => (angle === 'DEG' ? 360 : 2 * Math.PI)

export function plotter(getState, choose, onVariables) {
  let cx = 0,
    cy = 0,
    unit = 1,
    frame,
    drag,
    marker,
    tracing = false,
    // Trace position along a polar or parametric curve, by its parameter.
    traceT = null,
    // An integral to shade: picking is true while its limits are chosen.
    shade = null,
    fitTo = null,
    // Samples of the selected polar or parametric curve, in canvas pixels,
    // so a tap can find the nearest point.
    samples = []
  // θ and t ranges, or null for one full turn.
  const ranges = { POL: null, PAR: null }
  const compiled = [{}, {}, {}, {}]
  function build(text, angle, graph) {
    if (graph !== 'PAR') return compile(text, angle)
    const parts = pair(text)
    if (!parts) throw new Error('Enter (x, y)')
    const [fx, fy] = parts.map((part) => compile(part, angle))
    return Object.assign((scope, limit) => [fx(scope, limit), fy(scope, limit)], {
      names: new Set([...fx.names, ...fy.names]),
    })
  }
  function getFn(i, text, angle, graph) {
    const cached = compiled[i]
    if (cached.text === text && cached.angle === angle && cached.graph === graph) return cached.fn
    let fn = null
    if (text) {
      try {
        fn = build(text, angle, graph)
      } catch {
        fn = false
      }
    }
    compiled[i] = { text, angle, graph, fn }
    return fn
  }
  const span = (graph, angle) => ranges[graph] ?? [0, turn(angle)]
  const light = () => ['sky', 'paper'].includes(document.documentElement.dataset.theme)
  const color = (i) =>
    [
      'var(--accent)',
      light() ? '#c33255' : '#ff8e99',
      light() ? '#905900' : '#ffce74',
      light() ? '#6535aa' : '#ad9aff',
    ][i]
  function update() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(draw)
  }
  function draw() {
    const { view, curves, index, angle, vars, mode, graph } = getState()
    if (view === 'calc') return
    const kind = kinds[graph]
    $('#curve').textContent = label(graph, index)
    $('#curve').style.color = color(index)
    const fns = curves.map((text, i) => getFn(i, text, angle, graph))
    // Variables other than the curve's own become sliders. Unset ones
    // start at 1, so a new curve such as a·sin(b·x) draws at once.
    const names = new Set()
    for (const fn of fns) for (const name of fn?.names ?? []) names.add(name)
    names.delete(kind.variable)
    names.delete('ans')
    onVariables?.([...names].sort())
    const scope = { ...vars }
    for (const name of names) if (!Object.hasOwn(scope, name)) scope[name] = 1
    const flat = graph === 'PAR' ? [NaN, NaN] : NaN
    // One scope per frame: only the curve's variable changes between samples.
    function sample(i, t) {
      try {
        scope[kind.variable] = t
        return fns[i](scope, 1024)
      } catch {
        return flat
      }
    }
    const radians = angle === 'DEG' ? Math.PI / 180 : 1
    // A curve's point at parameter t in graph coordinates.
    function point(i, t) {
      if (graph === 'FUNC') return [t, sample(i, t)]
      if (graph === 'PAR') return sample(i, t)
      const r = sample(i, t)
      return [r * Math.cos(t * radians), r * Math.sin(t * radians)]
    }
    if (shade && (graph !== 'FUNC' || curves[shade.curve] !== shade.text)) shade = null
    $('#shade').ariaPressed = String(!!shade)
    if (view === 'table') {
      const start = $('#start').valueAsNumber,
        step = $('#step').valueAsNumber
      const head = curves
        .map((_, i) => '<th style="color:' + color(i) + '">' + label(graph, i) + '</th>')
        .join('')
      let html = '<thead><tr><th>' + kind.symbol + '</th>' + head + '</tr></thead><tbody>'
      let rows = ''
      for (let j = 0; j < 100; j++) {
        const t = start + step * j
        if (!isFinite(t) || !step) break
        rows += '<tr><td>' + format(t) + '</td>'
        fns.forEach((fn, i) => {
          const y = fn ? sample(i, t) : flat
          const cell =
            graph === 'PAR'
              ? y.every(isFinite)
                ? '(' + format(y[0], mode) + ', ' + format(y[1], mode) + ')'
                : '—'
              : isFinite(y)
                ? format(y, mode)
                : '—'
          rows += '<td>' + cell + '</td>'
        })
        rows += '</tr>'
      }
      if (!rows)
        rows =
          '<tr><td colspan="5" class="empty-table">Enter a valid start and nonzero step</td></tr>'
      $('table').innerHTML = html + rows + '</tbody>'
      return
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = window.devicePixelRatio
    if (!w || !h) return
    if (fitTo) {
      const { curve } = fitTo
      fit(fitTo, (x) => (fns[curve] ? sample(curve, x) : NaN))
    }
    // Resizing reallocates the bitmap, so do it only when the size changes.
    const pw = Math.round(w * dpr),
      ph = Math.round(h * dpr)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.lineWidth = ctx.globalAlpha = 1
    const style = getComputedStyle(canvas),
      css = (n) => style.getPropertyValue('--' + n)
    const scale = pixels(),
      ox = w / 2 - cx * scale,
      oy = h / 2 + cy * scale
    const raw = 54 / scale,
      base = 10 ** Math.floor(Math.log10(raw))
    const tick = base * [1, 2, 5, 10].find((v) => v * base >= raw)
    ctx.font = '11px monospace'
    ctx.fillStyle = css('soft')
    for (const horizontal of [true, false]) {
      const length = horizontal ? w : h,
        origin = horizontal ? ox : oy
      const first = Math.ceil(-origin / (tick * scale))
      for (let j = 0; j < length / 50 + 2; j++) {
        const k = first + j,
          p = origin + k * tick * scale
        if (p > length) break
        ctx.strokeStyle = css('fg')
        ctx.globalAlpha = k === 0 ? 0.5 : 0.11
        ctx.beginPath()
        ctx.moveTo(horizontal ? p : 0, horizontal ? 0 : p)
        ctx.lineTo(horizontal ? p : w, horizontal ? h : p)
        ctx.stroke()
        ctx.globalAlpha = 1
        if (k)
          ctx.fillText(
            format(k * tick * (horizontal ? 1 : -1)),
            horizontal ? p + 3 : Math.max(4, Math.min(w - 44, ox + 5)),
            horizontal ? Math.max(12, Math.min(h - 4, oy + 14)) : p - 3,
          )
      }
    }
    const lines = []
    if (fns[index] === false)
      lines.push(graph === 'PAR' ? 'Enter (x, y) in terms of t' : 'Check expression')
    const curveColor = (i) => (i ? color(i) : css('accent'))
    // Shade between the curve and the x-axis, below the curves themselves.
    if (shade && fns[shade.curve]) {
      const { a, b, curve } = shade
      ctx.fillStyle = ctx.strokeStyle = curveColor(curve)
      if (a != null && b != null) {
        const from = Math.max(0, Math.floor(ox + Math.min(a, b) * scale)),
          to = Math.min(w, Math.ceil(ox + Math.max(a, b) * scale))
        ctx.globalAlpha = 0.24
        let open = false
        ctx.beginPath()
        for (let p = from; p <= to; p++) {
          const x = Math.min(Math.max((p - ox) / scale, Math.min(a, b)), Math.max(a, b))
          const y = sample(curve, x)
          if (isFinite(y)) {
            if (!open) ctx.moveTo(ox + x * scale, oy)
            ctx.lineTo(ox + x * scale, oy - Math.max(-1e6, Math.min(1e6, y * scale)))
            open = true
          }
          if (open && (!isFinite(y) || p === to)) {
            ctx.lineTo(ox + x * scale, oy)
            open = false
          }
        }
        ctx.fill()
        ctx.globalAlpha = 1
        const value = integrate((x) => sample(curve, x), a, b)
        lines.push(
          '∫ ' +
            format(a, mode) +
            ' → ' +
            format(b, mode) +
            ' = ' +
            (isFinite(value) ? format(value, mode) : 'undefined'),
        )
      }
      ctx.lineWidth = 1.5
      ctx.setLineDash([5, 4])
      for (const x of [a, b]) {
        if (x == null) continue
        ctx.beginPath()
        ctx.moveTo(ox + x * scale, 0)
        ctx.lineTo(ox + x * scale, h)
        ctx.stroke()
      }
      ctx.setLineDash([])
      if (shade.picking)
        lines.push(a == null ? 'Lower limit? Tap or use ← → then enter' : 'Upper limit?')
    }
    const [t0, t1] = span(graph, angle)
    // Enough samples for smooth roses and spirals across the whole range.
    const steps = Math.min(8000, Math.max(240, Math.ceil((Math.abs(t1 - t0) / turn(angle)) * 1440)))
    samples = []
    fns.forEach((fn, i) => {
      if (!fn) return
      ctx.beginPath()
      ctx.strokeStyle = curveColor(i)
      ctx.lineWidth = 2.3
      if (graph === 'FUNC') {
        let prev = NaN
        for (let p = 0; p <= w; p++) {
          const y = oy - sample(i, (p - ox) / scale) * scale
          if (isFinite(y)) {
            if (!isFinite(prev) || (Math.abs(y - prev) > h && (y - oy) * (prev - oy) < 0))
              ctx.moveTo(p, y)
            else ctx.lineTo(p, y)
          }
          prev = y
        }
      } else {
        let last = null
        for (let j = 0; j <= steps; j++) {
          const t = t0 + ((t1 - t0) * j) / steps
          const [x, y] = point(i, t)
          const px = ox + x * scale,
            py = oy - y * scale
          if (!isFinite(px) || !isFinite(py)) {
            last = null
            continue
          }
          if (i === index) samples.push([t, px, py])
          // Lift the pen across an asymptote, where both ends are off screen.
          const away = (x, y) => x < -w || x > 2 * w || y < -h || y > 2 * h
          if (
            last &&
            !(Math.hypot(px - last[0], py - last[1]) > w + h && away(px, py) && away(...last))
          )
            ctx.lineTo(px, py)
          else ctx.moveTo(px, py)
          last = [px, py]
        }
      }
      ctx.stroke()
    })
    // The trace marker on the selected curve.
    const fn = fns[index]
    if (fn && graph === 'FUNC' && marker != null) {
      const x = (marker - ox) / scale,
        y = sample(index, x)
      if (isFinite(y)) {
        dot(marker, oy - y * scale, curveColor(index))
        lines.push('x ' + format(x) + '   y ' + format(y, mode))
      } else lines.push('x ' + format(x) + '   y —')
    } else if (fn && graph !== 'FUNC' && traceT != null) {
      const [x, y] = point(index, traceT)
      const head = kind.symbol + ' ' + format(traceT) + '   '
      if (isFinite(x) && isFinite(y)) {
        dot(ox + x * scale, oy - y * scale, curveColor(index))
        lines.push(
          head +
            (graph === 'POL'
              ? 'r ' + format(sample(index, traceT), mode)
              : 'x ' + format(x, mode) + '   y ' + format(y, mode)),
        )
      } else lines.push(head + (graph === 'POL' ? 'r —' : 'x —   y —'))
    }
    $('#trace').textContent = lines.join('\n')
  }
  function dot(x, y, fill) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(x, y, 4, 0, Math.PI * 2)
    ctx.fill()
  }
  const pixels = () => Math.min(canvas.clientWidth / 12, canvas.clientHeight / 5) * unit
  const clampUnit = (u) => Math.max(1e-5, Math.min(1e5, u))
  // Frame an integral: its limits across most of the width, and the curve
  // and the x-axis between them in view.
  function fit({ a, b }, f) {
    fitTo = null
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      lo = Math.min(a, b),
      hi = Math.max(a, b)
    const width = hi - lo || 2
    let bottom = 0,
      top = 0
    for (let k = 0; k <= 64; k++) {
      const y = f(lo + (width * k) / 64)
      if (isFinite(y)) {
        bottom = Math.min(bottom, y)
        top = Math.max(top, y)
      }
    }
    // x and y share one scale, so a tall curve would shrink the limits to
    // a sliver. Keep them across at least a third of the width.
    const across = w / (width * 1.5),
      scale = Math.min(across, Math.max((h * 0.8) / (top - bottom || 2), across / 3))
    unit = clampUnit(scale / Math.min(w / 12, h / 5))
    cx = (lo + hi) / 2
    // Center the area if it fits; otherwise keep the x-axis near the edge
    // the area grows away from.
    const room = h / scale
    if (top - bottom <= room * 0.9) cy = (top + bottom) / 2
    else cy = -bottom > top ? room * -0.45 : room * 0.45
  }
  function zoom(factor, px, py) {
    const oldScale = pixels()
    unit = clampUnit(unit * factor)
    const newScale = pixels()
    if (px != null && oldScale && newScale) {
      const delta = 1 / oldScale - 1 / newScale
      cx += (px - canvas.clientWidth / 2) * delta
      cy -= (py - canvas.clientHeight / 2) * delta
    }
    update()
  }
  // Point the trace at a place on the canvas: the x of a function, or the
  // nearest sample of a polar or parametric curve.
  function aim(px, py) {
    if (getState().graph === 'FUNC') {
      marker = px
      return
    }
    let best = null,
      score = Infinity
    for (const [t, x, y] of samples) {
      const d = (x - px) ** 2 + (y - py) ** 2
      if (d < score) {
        score = d
        best = t
      }
    }
    if (best != null) traceT = best
  }
  $('#plus').onclick = () => zoom(1.5)
  $('#minus').onclick = () => zoom(1 / 1.5)
  $('#home').onclick = () => {
    cx = cy = 0
    unit = 1
    marker = traceT = null
    tracing = false
    update()
  }
  $('#curve').onclick = () => choose(getState().curves.map((_, i) => label(getState().graph, i)))
  $('#start').oninput = $('#step').oninput = update
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY > 0 ? 0.85 : 1 / 0.85, e.offsetX, e.offsetY)
    if (!tracing) aim(e.offsetX, e.offsetY)
  }
  // Active touch/mouse pointers, keyed by id, in canvas coordinates.
  const pointers = new Map()
  let pinch = null,
    // Where a one-finger press began and how far it has moved, to tell a
    // tap that sets an integral limit from a drag that pans.
    press = null
  function local(e) {
    const box = canvas.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }
  function startDrag([x, y]) {
    drag = [x, y, cx, cy]
  }
  function startPinch() {
    const [[ax, ay], [bx, by]] = [...pointers.values()]
    const scale = pixels(),
      mx = (ax + bx) / 2,
      my = (ay + by) / 2
    pinch = {
      distance: Math.hypot(bx - ax, by - ay) || 1,
      unit,
      // Graph coordinates under the fingers' midpoint stay pinned there.
      x: cx + (mx - canvas.clientWidth / 2) / scale,
      y: cy - (my - canvas.clientHeight / 2) / scale,
    }
    drag = null
    press = null
    if (!shade?.picking) marker = traceT = null
  }
  function movePinch() {
    const [[ax, ay], [bx, by]] = [...pointers.values()]
    unit = clampUnit((pinch.unit * Math.hypot(bx - ax, by - ay)) / pinch.distance)
    const scale = pixels()
    if (!scale) return
    cx = pinch.x - ((ax + bx) / 2 - canvas.clientWidth / 2) / scale
    cy = pinch.y + ((ay + by) / 2 - canvas.clientHeight / 2) / scale
  }
  canvas.onpointerdown = (e) => {
    if (!shade?.picking) tracing = false
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, local(e))
    canvas.classList.add('dragging')
    if (pointers.size === 2) startPinch()
    else if (pointers.size === 1) {
      startDrag(local(e))
      press = { at: local(e), moved: 0 }
      aim(...local(e))
    }
    update()
  }
  canvas.onpointermove = (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, local(e))
    if (pinch) {
      if (pointers.size >= 2) movePinch()
      return update()
    }
    if (drag) {
      const [x, y] = local(e)
      if (press) press.moved = Math.max(press.moved, Math.hypot(x - press.at[0], y - press.at[1]))
      cx = drag[2] - (x - drag[0]) / pixels()
      cy = drag[3] + (y - drag[1]) / pixels()
    } else if (!getState().curves[getState().index]) {
      return
    }
    // The marker follows the pointer; a polar or parametric trace jumps to
    // the nearest point only on hover, since a drag moves the curve.
    if (getState().graph === 'FUNC') marker = e.offsetX
    else if (!drag) aim(e.offsetX, e.offsetY)
    update()
  }
  function release(e) {
    if (!pointers.delete(e.pointerId)) return
    if (pointers.size >= 2) startPinch()
    else if (pointers.size === 1) {
      // Continue panning with the remaining finger without jumping.
      pinch = null
      startDrag(pointers.values().next().value)
    } else {
      // A tap while choosing limits sets the next one.
      if (e.type === 'pointerup' && press && press.moved < 8 && shade?.picking) {
        marker = press.at[0]
        update.pick()
      }
      pinch = drag = press = null
      canvas.classList.remove('dragging')
    }
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release
  // Keep Safari's page zoom gesture from competing with the graph pinch.
  canvas.addEventListener('gesturestart', (e) => e.preventDefault())
  canvas.onpointerleave = (e) => {
    if (e.pointerType === 'mouse' && !tracing) {
      marker = traceT = null
      update()
    }
  }
  new ResizeObserver(update).observe(canvas)
  update.stopTrace = () => {
    tracing = false
    marker = traceT = null
    if (shade?.picking) shade = null
    update()
  }
  update.moveTrace = (direction) => {
    if (!tracing) return false
    const { graph, angle } = getState()
    if (graph === 'FUNC') {
      const step = Math.max(1, canvas.clientWidth / 100)
      marker = Math.max(0, Math.min(canvas.clientWidth, marker + step * direction))
    } else {
      const [t0, t1] = span(graph, angle)
      const t = (traceT ?? t0) + ((t1 - t0) / 96) * direction
      traceT = Math.max(Math.min(t0, t1), Math.min(Math.max(t0, t1), t))
    }
    update()
    return true
  }
  // Start choosing the limits of an integral of the selected function.
  // Returns a message when that is not possible.
  update.integral = () => {
    const { graph, curves, index } = getState()
    if (graph !== 'FUNC') return 'Integrals shade function graphs'
    if (!curves[index]) return 'Enter a function first'
    shade = { curve: index, text: curves[index], a: null, b: null, picking: true }
    // Continue from a running trace, or start in the middle.
    if (!tracing || marker == null) marker = canvas.clientWidth / 2
    tracing = true
    traceT = null
    update()
  }
  // Set the next limit at the trace marker. Returns whether it did.
  update.pick = () => {
    if (!shade?.picking || marker == null) return false
    // The roundest number within half a pixel of the marker.
    const scale = pixels(),
      exact = cx + (marker - canvas.clientWidth / 2) / scale
    let x = exact
    for (let digits = 0; digits <= 15; digits++) {
      const rounded = Number(exact.toFixed(digits))
      if (Math.abs(rounded - exact) * scale <= 0.5) {
        x = rounded
        break
      }
    }
    if (shade.a == null) shade.a = x
    else {
      shade.b = x
      shade.picking = tracing = false
      marker = null
    }
    update()
    return true
  }
  update.cancelPick = () => {
    if (!shade?.picking) return false
    update.stopTrace()
    return true
  }
  update.clearShade = () => {
    const had = !!shade
    shade = null
    if (had) {
      tracing = false
      marker = null
      update()
    }
    return had
  }
  update.shading = () => !!shade
  // Shade a finished integral and frame it.
  update.showIntegral = (curve, a, b) => {
    shade = { curve, text: getState().curves[curve], a, b, picking: false }
    fitTo = { curve, a, b }
    tracing = false
    marker = traceT = null
    update()
  }
  update.control = (action, menu, row, notify) => {
    const { graph, angle } = getState()
    if (action === 'trace') {
      tracing = true
      if (graph === 'FUNC') marker = canvas.clientWidth / 2
      else traceT = span(graph, angle)[0]
      return update()
    }
    if (action === 'zoom') {
      menu('Zoom')
      row('Zoom in', () => zoom(1.5))
      row('Zoom out', () => zoom(1 / 1.5))
      row('Reset view', () => $('#home').click())
      return
    }
    menu('Graph window')
    const symbol = kinds[graph].symbol
    const [t0, t1] = span(graph, angle)
    const fields = [
      ['Center x', cx],
      ['Center y', cy],
      ['Width', canvas.clientWidth / pixels()],
      ...(graph === 'FUNC'
        ? []
        : [
            [symbol + ' from', t0],
            [symbol + ' to', t1],
          ]),
    ]
    // Fields take expressions, so 2π works as a limit.
    const inputs = fields.map(([title, value]) => {
      const field = document.createElement('input')
      field.autocomplete = 'off'
      field.spellcheck = false
      field.ariaLabel = title
      field.value = format(value)
      row(title).append(field)
      return field
    })
    const applyButton = row('Apply', () => {
      let values
      try {
        values = inputs.map((field) => calculate(field.value, angle))
      } catch {
        return notify?.('Check the window values')
      }
      const [x, y, width, from, to] = values
      if (!(width > 0)) return notify?.('Enter a positive width')
      if (graph !== 'FUNC') {
        if (from === to) return notify?.('Enter two different ' + symbol + ' limits')
        ranges[graph] = [from, to]
      }
      cx = x
      cy = y
      zoom(canvas.clientWidth / (width * pixels()))
    })
    for (const field of inputs)
      field.onkeydown = (e) => {
        if (e.key === 'Enter') {
          // Keep the global Enter handler from acting once the dialog closes.
          e.preventDefault()
          e.stopPropagation()
          applyButton.click()
        }
      }
  }
  return update
}
