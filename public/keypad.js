// Each key has a primary label and action, followed by an optional secondary pair.
// An action can be an expression fragment or an app command.
const faces = {
  second: ['2nd', 'shift'],
  alpha: ['alpha', 'alpha', 'A-lock', 'lock'],
  math: ['math', 'more', 'matrix', 'Matrices'],
  inverse: ['x⁻¹', '^(-1)', 'ⁿ√', 'root('],
  square: ['x²', '^2', '√', '√('],
  log: ['log', 'log(', '10ˣ', '10^('],
  ln: ['ln', 'ln(', 'eˣ', 'exp('],
  store: ['sto→', 'store', 'rcl', 'variables'],
  help: ['help', 'help', 'theme', 'theme'],
  graph: ['graph', 'graph', 'table', 'table'],
  home: ['home', 'calc'],
  clear: ['clear', 'clear', 'history', 'history'],
  power: ['^', '^', 'π', 'π'],
  divide: ['÷', '÷', 'e', 'e'],
  times: ['×', '×', 'x!', '!'],
  minus: ['−', '−'],
  plus: ['+', '+', 'mem', 'variables'],
  enter: ['enter', 'equals', 'entry', 'recall'],
  formula: ['Y=', 'formula', 'n/d', '/'],
  window: ['window', 'window', 'tblset', 'tableSetup'],
  zoom: ['zoom', 'zoom', 'format', 'format'],
  trace: ['trace', 'trace', '∫dx', 'shade'],
  mode: ['mode', 'modes', 'exit', 'calc'],
  del: ['del', 'back', 'ins', 'insert'],
  x: ['X', 'x', 'τ', 'tau'],
  stats: ['stats', 'Statistics', 'reg', 'Linear regression'],
  root: ['√', '√(', '∛', 'cbrt('],
  solve: ['solve', 'solve(', 'calc', 'Calculus & algebra'],
  vars: ['vars', 'variables', 'distr', 'Probability'],
  sin: ['sin', 'sin(', 'sin⁻¹', 'asin('],
  cos: ['cos', 'cos(', 'cos⁻¹', 'acos('],
  tan: ['tan', 'tan(', 'tan⁻¹', 'atan('],
  comma: [',', ',', 'EE', 'E'],
  open: ['(', '(', 'abs', 'abs('],
  close: [')', ')', 'mod', 'mod('],
  7: ['7', '7', 'u', 'u'],
  8: ['8', '8', 'v', 'v'],
  9: ['9', '9', 'w', 'w'],
  4: ['4', '4', 'nPr', 'npr('],
  5: ['5', '5', 'nCr', 'ncr('],
  6: ['6', '6', 'rand', 'rand()'],
  1: ['1', '1', 'mean', 'mean('],
  2: ['2', '2', 'sum', 'sum('],
  3: ['3', '3', 'prod', 'prod('],
  0: ['0', '0', 'catalog', 'more'],
  point: ['.', '.', '%', '%'],
  sign: ['(−)', 'sign', 'ans', 'Ans'],
  pi: ['π', 'π', 'angle', 'angle'],
  percent: ['%', '%', 'frac', 'frac('],
  answer: ['ans', 'Ans', 'round', 'round('],
}

const alphaKeys =
  'math inverse square log ln store help root solve vars sin cos tan comma open close 7 8 9 4 5 6 1 2 3 0'.split(
    ' ',
  )
const names = {
  second: 'Second functions',
  home: 'Calculator home',
  sign: 'Change sign',
  clear: 'Clear expression',
  del: 'Delete',
  enter: 'Enter',
  store: 'Store value',
  formula: 'Edit function',
  point: 'Decimal point',
}

// Draw an inset rounded polygon. Insetting perpendicular to each edge keeps
// the white seams equally wide even where the staggered columns meet.
function outline(points, inset, radius) {
  const edges = points.map(([x, y], i) => {
    const [u, v] = points[(i + 1) % points.length]
    const length = Math.hypot(u - x, v - y)
    return [(u - x) / length, (v - y) / length]
  })
  const anchors = points.map(([x, y], i) => {
    const [a, b] = edges.at(i - 1)
    const [c, d] = edges[i]
    const offset = inset / (1 + a * c + b * d)
    const px = x - (b + d) * offset,
      py = y + (a + c) * offset
    return [px - a * radius, py - b * radius, px, py, px + c * radius, py + d * radius]
  })
  return (
    'path("M' +
    anchors
      .map(([x, y, a, b, c, d]) => x + ' ' + y + ' Q' + a + ' ' + b + ' ' + c + ' ' + d)
      .join(' L') +
    ' Z")'
  )
}

function layout(container, nodes) {
  const width = container.clientWidth,
    height = container.clientHeight
  if (!width || !height) return
  const wide = matchMedia('(min-aspect-ratio: 11/10)').matches
  const w = width / (wide ? 9 : 5),
    h = height / (wide ? 6 : 10)
  const inset = Math.max(0.8, Math.min(w, h) * 0.013)
  const radius = Math.min(w * 0.1, h * 0.145)
  const tip = Math.min(0.14, (0.25 * h) / w)
  const used = new Set()
  container.style.setProperty('--unit', Math.min(w * 0.18, h * 0.27) + 'px')
  function place(name, points, xLabel) {
    used.add(name)
    const node = nodes[name]
    node.hidden = false
    const xs = points.map(([x]) => x),
      ys = points.map(([, y]) => y)
    const left = Math.min(...xs),
      top = Math.min(...ys)
    const right = Math.max(...xs),
      bottom = Math.max(...ys)
    const shape = points.map(([x, y]) => [(x - left) * w, (y - top) * h])
    Object.assign(node.style, {
      left: left * w + 'px',
      top: top * h + 'px',
      width: (right - left) * w + 'px',
      height: (bottom - top) * h + 'px',
      clipPath: outline(shape, inset, radius),
      backgroundPosition: -left * w + 'px ' + -top * h + 'px',
      backgroundSize: width + 'px ' + height + 'px',
    })
    node.style.setProperty(
      '--offset',
      ((xLabel ?? (left + right) / 2) - (left + right) / 2) * w + 'px',
    )
  }

  // A half-row offset creates the zigzag at the two edges and the middle seam.
  function side(column, list) {
    list.forEach((name, i) => {
      const l = column,
        r = column + 1,
        y = i + 0.5
      const a = l === 0 ? 0 : tip,
        b = r === (wide ? 9 : 5) ? 0 : tip
      const pts = [
        [l + a, y],
        [r - b, y],
      ]
      if (b) pts.push([r + b, y + 0.5])
      pts.push([r - b, y + 1], [l + a, y + 1])
      if (a) pts.push([l + (name === 'home' ? tip * 3 : -a), y + 0.5])
      place(name, pts, l + 0.5 + (name === 'home' ? tip : 0))
    })
  }
  function row(start, y, list) {
    list.forEach((name, i) => {
      const l = start + (i * 3) / list.length,
        r = start + ((i + 1) * 3) / list.length
      const a = i === 0 ? tip : 0,
        b = i === list.length - 1 ? tip : 0
      const pts = [
        [l + a, y],
        [r - b, y],
      ]
      if (b) pts.push([r + b, y + 0.5])
      pts.push([r - b, y + 1], [l + a, y + 1])
      if (a) pts.push([l - a, y + 0.5])
      place(name, pts, (l + r) / 2)
    })
  }
  row(1, 0, ['formula', 'window', 'zoom', 'trace'])
  for (const [y, first, next] of [
    [1, 'mode', 'del'],
    [2, 'x', 'stats'],
  ]) {
    place(first, [
      [1 + tip, y],
      [1.75, y],
      [1.75, y + 1],
      [1 + tip, y + 1],
      [1 - tip, y + 0.5],
    ])
    place(
      next,
      [
        [1.75, y],
        [y === 1 ? 2.86 : 2.3, y],
        [y === 1 ? 2.3 : 2.86, y + 1],
        [1.75, y + 1],
      ],
      2.11,
    )
  }
  place('pad', [
    [2.86, 1],
    [4 - tip, 1],
    [4 + tip * 3, 2],
    [4 - tip, 3],
    [2.86, 3],
    [2.3, 2],
  ])
  row(1, 3, ['root', 'solve', 'vars'])
  row(1, 4, ['sin', 'cos', 'tan'])
  const numbers = [
    ['7', '8', '9'],
    ['4', '5', '6'],
    ['1', '2', '3'],
    ['0', 'point', 'sign'],
  ]
  if (wide) {
    side(0, ['second', 'alpha', 'math', 'store', 'help'])
    side(4, ['graph', 'home', 'square', 'power', 'inverse'])
    side(8, ['divide', 'times', 'minus', 'plus', 'enter'])
    row(1, 5, ['log', 'ln', 'pi'])
    row(5, 0, ['open', 'close', 'clear'])
    row(5, 1, ['comma', 'percent', 'answer'])
    numbers.forEach((keys, i) => row(5, 2 + i, keys))
  } else {
    side(0, ['second', 'alpha', 'math', 'inverse', 'square', 'log', 'ln', 'store', 'help'])
    side(4, ['graph', 'home', 'clear', 'power', 'divide', 'times', 'minus', 'plus', 'enter'])
    row(1, 5, ['comma', 'open', 'close'])
    numbers.forEach((keys, i) => row(1, 6 + i, keys))
  }
  for (const [name, node] of Object.entries(nodes)) node.hidden = !used.has(name)
}

export function keypad(container, act, icon) {
  const nodes = {}
  const repeatable = new Set(['back', 'left', 'right'])
  function button(parent, action, caption) {
    const b = document.createElement('button')
    b.dataset.action = action
    b.ariaLabel = caption
    let hold,
      repeat,
      repeated = false
    const stop = () => {
      clearTimeout(hold)
      clearInterval(repeat)
      hold = repeat = undefined
    }
    b.onpointerdown = (e) => {
      e.preventDefault()
      stop()
      repeated = false
      if (e.button !== 0 || !repeatable.has(b.dataset.action)) return
      hold = setTimeout(() => {
        if (!repeatable.has(b.dataset.action)) return
        repeated = true
        act(b.dataset.action)
        repeat = setInterval(() => {
          if (repeatable.has(b.dataset.action)) act(b.dataset.action)
          else stop()
        }, 75)
      }, 400)
    }
    b.onpointerup = () => {
      stop()
      if (repeated) setTimeout(() => (repeated = false), 0)
    }
    b.onpointercancel = b.onpointerleave = () => {
      stop()
      repeated = false
    }
    b.onclick = () => {
      if (repeated) {
        repeated = false
        return
      }
      act(b.dataset.action)
    }
    parent.append(b)
    return b
  }
  for (const [name, [label, action]] of Object.entries(faces)) {
    const b = button(container, action, names[name] || label)
    nodes[name] = b
    b.dataset.key = name
    b.className = 'key'
    if (/^\d$/.test(name)) b.classList.add('digit')
    if (['divide', 'times', 'minus', 'plus'].includes(name)) b.classList.add('operator')
  }
  const pad = document.createElement('div')
  nodes.pad = pad
  pad.className = 'key pad'
  container.append(pad)
  for (const [action, caption] of [
    ['up', 'Previous entry'],
    ['left', 'Move left'],
    ['confirm', 'Confirm'],
    ['right', 'Move right'],
    ['down', 'Next entry'],
  ]) {
    const b = button(pad, action, caption)
    if (action !== 'confirm') b.innerHTML = icon('arrow')
  }
  const resize = () => layout(container, nodes)
  new ResizeObserver(resize).observe(container)
  resize()
  return {
    buttons: [...container.querySelectorAll('button')],
    // The X key enters the graph's variable: x, θ or t.
    variable(symbol) {
      faces.x[0] = symbol === 'x' ? 'X' : symbol === 't' ? 'T' : symbol
      faces.x[1] = symbol
    },
    render(second, alpha) {
      nodes.second.ariaPressed = String(second)
      nodes.alpha.ariaPressed = String(!!alpha)
      for (const [name, [label, action, alt, alternate]] of Object.entries(faces)) {
        const b = nodes[name]
        const idx = alphaKeys.indexOf(name)
        const letter = alpha && idx !== -1 ? String.fromCharCode(97 + idx) : ''
        const swapped = second && !!alternate
        b.classList.toggle('shifted', swapped || !!letter)
        b.dataset.action = letter || (swapped ? alternate : action)
        b.ariaLabel = letter || (swapped ? alt : names[name] || label)
        const primary = name === 'home' ? icon('home') : label
        const main = letter ? letter.toUpperCase() : swapped ? alt : primary
        const small = swapped || letter ? primary : alt
        b.classList.toggle('long', main.length >= 6 && name !== 'home')
        b.innerHTML =
          (small ? '<small aria-hidden="true">' + small + '</small>' : '') +
          '<span>' +
          main +
          '</span>'
      }
    },
  }
}
