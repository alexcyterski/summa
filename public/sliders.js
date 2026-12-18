// Sliders for the variables a graph reads besides its own, such as a and b
// in a·sin(b·x). Moving one stores the variable, as sto→ would.
import { format } from './math.js'
import { icon } from './ui.js'

const shown = (name) => (name === 'theta' ? 'θ' : name)
// Round to the slider's step without floating-point noise.
const snap = (value, step) => Number((Math.round(value / step) * step).toPrecision(12))

export function sliders(container, { read, write, edit }) {
  let current = ''
  const rows = new Map(),
    settings = new Map(),
    // Animated variables, each with its exact position and direction.
    playing = new Map()
  let frame = null,
    last = 0
  // A range that holds the value: ±10 for everyday values, else the next
  // power of ten.
  function settle(name) {
    if (settings.has(name)) return settings.get(name)
    const value = read(name) ?? 1
    const size = Math.abs(value) <= 10 ? 10 : 10 ** Math.ceil(Math.log10(Math.abs(value)))
    const range = { min: -size, max: size, step: size / 100 }
    settings.set(name, range)
    return range
  }
  function show(name) {
    const row = rows.get(name)
    if (!row) return
    const value = read(name) ?? 1,
      range = settle(name)
    // A value stored elsewhere, such as a=50 in the calculator, widens the range.
    if (value < range.min) range.min = value
    if (value > range.max) range.max = value
    const { min, max, step } = range
    if (row.input.dataset.range !== [min, max, step].join()) {
      Object.assign(row.input, { min, max, step })
      row.input.dataset.range = [min, max, step].join()
    }
    if (Number(row.input.value) !== value) row.input.value = value
    const text = shown(name) + ' = ' + format(value)
    if (row.label.textContent !== text) row.label.textContent = text
    const on = String(playing.has(name))
    if (row.play.ariaPressed !== on) {
      row.play.ariaPressed = on
      row.play.innerHTML = icon(on === 'true' ? 'pause' : 'play')
    }
  }
  function tick(time) {
    const dt = Math.min(100, time - (last || time))
    last = time
    for (const [name, motion] of playing) {
      const { min, max, step } = settle(name)
      // One sweep across the range takes four seconds.
      motion.at += (motion.direction * (max - min) * dt) / 4000
      if (motion.at >= max || motion.at <= min) {
        motion.at = Math.max(min, Math.min(max, motion.at))
        motion.direction *= -1
      }
      write(name, snap(motion.at, step))
      show(name)
    }
    frame = playing.size ? requestAnimationFrame(tick) : null
  }
  function toggle(name) {
    if (playing.has(name)) playing.delete(name)
    else {
      const { min, max } = settle(name)
      const at = Math.max(min, Math.min(max, read(name) ?? 1))
      playing.set(name, { at, direction: at >= max ? -1 : 1 })
    }
    if (playing.size && frame == null) {
      last = 0
      frame = requestAnimationFrame(tick)
    }
    show(name)
  }
  function stop() {
    playing.clear()
    if (frame != null) cancelAnimationFrame(frame)
    frame = null
    for (const name of rows.keys()) show(name)
  }
  // Show one slider per variable name, keeping those already shown.
  function sync(names) {
    const key = names.join()
    if (key === current) return
    current = key
    for (const [name, row] of rows)
      if (!names.includes(name)) {
        row.el.remove()
        rows.delete(name)
        playing.delete(name)
      }
    for (const name of names) {
      if (rows.has(name)) continue
      const el = document.createElement('div')
      el.className = 'slider'
      const play = document.createElement('button')
      play.className = 'play'
      play.ariaLabel = 'Animate ' + shown(name)
      play.onclick = () => toggle(name)
      const label = document.createElement('button')
      label.className = 'name'
      label.title = 'Set the value and range'
      label.onclick = () => edit(name)
      const input = document.createElement('input')
      input.type = 'range'
      input.ariaLabel = shown(name)
      input.oninput = () => {
        playing.delete(name)
        write(name, Number(input.value))
        show(name)
      }
      el.append(play, label, input)
      rows.set(name, { el, play, label, input })
      show(name)
    }
    // Keep alphabetical order.
    for (const name of names) container.append(rows.get(name).el)
  }
  return {
    sync,
    stop,
    // Redraw every slider from the stored variables.
    refresh: () => rows.forEach((_, name) => show(name)),
    range: (name) => ({ ...settle(name), value: read(name) ?? 1 }),
    configure(name, { value, min, max, step }) {
      playing.delete(name)
      settings.set(name, { min, max, step })
      write(name, value)
      show(name)
    },
  }
}
