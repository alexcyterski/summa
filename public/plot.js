import { compile, format } from './math.js'
import { $ } from './ui.js'

const canvas = $('canvas'),
  ctx = canvas.getContext('2d')
const labels = ['Y₁', 'Y₂', 'Y₃', 'Y₄']
export function plotter(getState, choose) {
  let cx = 0,
    cy = 0,
    unit = 1,
    frame,
    drag,
    marker,
    tracing = false
  const compiled = [{}, {}, {}, {}]
  function getFn(i, text, angle) {
    const cached = compiled[i]
    if (cached.text === text && cached.angle === angle) return cached.fn
    let fn = null
    if (text) {
      try {
        fn = compile(text, angle)
      } catch {
        fn = false
      }
    }
    compiled[i] = { text, angle, fn }
    return fn
  }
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
    const { view, curves, index, angle, vars, mode } = getState()
    if (view === 'calc') return
    $('#curve').textContent = labels[index]
    $('#curve').style.color = color(index)
    const fns = curves.map((text, i) => getFn(i, text, angle))
    // One scope per frame: only x changes between samples.
    const scope = { ...vars }
    function sample(i, x) {
      try {
        scope.x = x
        return fns[i](scope, 1024)
      } catch {
        return NaN
      }
    }
    if (view === 'table') {
      const start = $('#start').valueAsNumber,
        step = $('#step').valueAsNumber
      const head = labels
        .map((s, i) => '<th style="color:' + color(i) + '">' + s + '</th>')
        .join('')
      let html = '<thead><tr><th>x</th>' + head + '</tr></thead><tbody>'
      let rows = ''
      for (let j = 0; j < 100; j++) {
        const x = start + step * j
        if (!isFinite(x) || !step) break
        rows += '<tr><td>' + format(x) + '</td>'
        fns.forEach((fn, i) => {
          const y = fn ? sample(i, x) : NaN
          rows += '<td>' + (isFinite(y) ? format(y, mode) : '—') + '</td>'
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
    $('#trace').textContent = fns[index] === false ? 'Check expression' : ''
    fns.forEach((fn, i) => {
      if (!fn) return
      ctx.beginPath()
      ctx.strokeStyle = i ? color(i) : css('accent')
      ctx.lineWidth = 2.3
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
      ctx.stroke()
      if (i === index && marker != null) {
        const x = (marker - ox) / scale,
          y = sample(i, x)
        if (isFinite(y)) {
          ctx.fillStyle = ctx.strokeStyle
          ctx.beginPath()
          ctx.arc(marker, oy - y * scale, 4, 0, Math.PI * 2)
          ctx.fill()
          $('#trace').textContent = 'x ' + format(x) + '   y ' + format(y, mode)
        } else {
          $('#trace').textContent = 'x ' + format(x) + '   y —'
        }
      }
    })
  }
  const pixels = () => Math.min(canvas.clientWidth / 12, canvas.clientHeight / 5) * unit
  function zoom(factor, px, py) {
    const oldScale = pixels()
    unit = Math.max(1e-5, Math.min(1e5, unit * factor))
    const newScale = pixels()
    if (px != null && oldScale && newScale) {
      const delta = 1 / oldScale - 1 / newScale
      cx += (px - canvas.clientWidth / 2) * delta
      cy -= (py - canvas.clientHeight / 2) * delta
    }
    update()
  }
  $('#plus').onclick = () => zoom(1.5)
  $('#minus').onclick = () => zoom(1 / 1.5)
  $('#home').onclick = () => {
    cx = cy = 0
    unit = 1
    marker = null
    tracing = false
    update()
  }
  $('#curve').onclick = () => choose(labels)
  $('#start').oninput = $('#step').oninput = update
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY > 0 ? 0.85 : 1 / 0.85, e.offsetX, e.offsetY)
    if (!tracing) marker = e.offsetX
  }
  // Active touch/mouse pointers, keyed by id, in canvas coordinates.
  const pointers = new Map()
  let pinch = null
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
    marker = null
  }
  function movePinch() {
    const [[ax, ay], [bx, by]] = [...pointers.values()]
    unit = Math.max(
      1e-5,
      Math.min(1e5, (pinch.unit * Math.hypot(bx - ax, by - ay)) / pinch.distance),
    )
    const scale = pixels()
    if (!scale) return
    cx = pinch.x - ((ax + bx) / 2 - canvas.clientWidth / 2) / scale
    cy = pinch.y + ((ay + by) / 2 - canvas.clientHeight / 2) / scale
  }
  canvas.onpointerdown = (e) => {
    tracing = false
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, local(e))
    canvas.classList.add('dragging')
    if (pointers.size === 2) startPinch()
    else if (pointers.size === 1) {
      startDrag(local(e))
      marker = e.offsetX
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
      cx = drag[2] - (x - drag[0]) / pixels()
      cy = drag[3] + (y - drag[1]) / pixels()
    } else if (!getState().curves[getState().index]) {
      return
    }
    marker = e.offsetX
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
      pinch = drag = null
      canvas.classList.remove('dragging')
    }
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release
  // Keep Safari's page zoom gesture from competing with the graph pinch.
  canvas.addEventListener('gesturestart', (e) => e.preventDefault())
  canvas.onpointerleave = (e) => {
    if (e.pointerType === 'mouse' && !tracing) {
      marker = null
      update()
    }
  }
  new ResizeObserver(update).observe(canvas)
  update.stopTrace = () => {
    tracing = false
    marker = null
    update()
  }
  update.moveTrace = (direction) => {
    if (!tracing) return false
    const step = Math.max(1, canvas.clientWidth / 100)
    marker = Math.max(0, Math.min(canvas.clientWidth, marker + step * direction))
    update()
    return true
  }
  update.control = (action, menu, row, notify) => {
    if (action === 'trace') {
      tracing = true
      marker = canvas.clientWidth / 2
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
    const fields = [
      ['Center x', cx],
      ['Center y', cy],
      ['Width', canvas.clientWidth / pixels()],
    ]
    const inputs = fields.map(([title, value]) => {
      const field = document.createElement('input')
      field.type = 'number'
      field.step = 'any'
      field.ariaLabel = title
      field.value = format(value)
      row(title).append(field)
      return field
    })
    const applyButton = row('Apply', () => {
      const [x, y, span] = inputs.map((field) => field.valueAsNumber)
      if (![x, y, span].every(Number.isFinite) || span <= 0) {
        notify?.('Enter a positive width')
        return
      }
      cx = x
      cy = y
      zoom(canvas.clientWidth / (span * pixels()))
    })
    for (const field of inputs)
      field.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          applyButton.click()
        }
      }
  }
  return update
}
