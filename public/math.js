// Compile a closed arithmetic grammar into reusable functions of a scope.
// No JavaScript source evaluation, property access or external bindings.
const { abs, PI, E, floor, sqrt, exp, log, round } = Math
export const constants = { pi: PI, e: E, tau: 2 * PI }
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
const mean = (xs) => sum(xs) / xs.length
const variance = (xs) => {
  const m = mean(xs)
  return sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1)
}
function gcd(a, b) {
  if (![a, b].every(Number.isSafeInteger)) return NaN
  while (b) [a, b] = [b, a % b]
  return abs(a)
}
function choices(n, r, ordered = false) {
  if (![n, r].every(Number.isSafeInteger) || r < 0 || n < r) return NaN
  if (!ordered) r = Math.min(r, n - r)
  let v = 1
  for (let i = 1; i <= r && isFinite(v); i++) v *= (n - i + 1) / (ordered ? 1 : i)
  return round(v)
}
function normal(x) {
  // Standard normal CDF, Abramowitz and Stegun 26.2.17
  if (x === 0) return 0.5
  const t = 1 / (1 + 0.2316419 * abs(x))
  const tail =
    (exp((-x * x) / 2) / sqrt(2 * PI)) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return x < 0 ? tail : 1 - tail
}
function regression(xs, what) {
  if (xs.length < 4 || xs.length % 2) fail('Enter pairs of x, y')
  const x = xs.filter((_, i) => i % 2 === 0),
    y = xs.filter((_, i) => i % 2 === 1)
  const mx = mean(x),
    my = mean(y)
  let xx = 0,
    xy = 0,
    yy = 0
  for (let i = 0; i < x.length; i++) {
    xx += (x[i] - mx) ** 2
    xy += (x[i] - mx) * (y[i] - my)
    yy += (y[i] - my) ** 2
  }
  if (what === 'corr') return xy / sqrt(xx * yy)
  return what === 'slope' ? xy / xx : my - (xy / xx) * mx
}
function determinant(xs) {
  const [a, b, c, d, e, f, g, h, i] = xs
  if (xs.length === 4) return a * d - b * c
  if (xs.length === 9) return a * (e * i - h * f) - b * (d * i - f * g) + c * (d * h - e * g)
  fail('Use a 2×2 or 3×3 matrix')
}
function invnorm(area, m = 0, sd = 1) {
  if (!(area > 0 && area < 1 && sd > 0)) return NaN
  let a = -10,
    b = 10
  for (let i = 0; i < 56; i++) {
    const mid = (a + b) / 2
    if (normal(mid) < area) a = mid
    else b = mid
  }
  return m + (sd * (a + b)) / 2
}
function binomial(n, p, k, cumulative) {
  if (![n, k].every(Number.isSafeInteger) || n < 0 || n > 1000 || p < 0 || p > 1 || k < 0 || k > n)
    return NaN
  if (p === 0) return +(cumulative || k === 0)
  if (p === 1) return +(k === n)
  // Accumulate in log space to avoid overflow in the coefficient.
  let term = n * Math.log1p(-p),
    total = exp(term)
  for (let i = 1; i <= k; i++) {
    term += log((n - i + 1) / i) + log(p) - Math.log1p(-p)
    if (cumulative) total += exp(term)
  }
  return cumulative ? Math.min(1, total) : exp(term)
}
function poisson(m, k) {
  if (!Number.isSafeInteger(k) || m < 0 || k < 0 || k > 170) return NaN
  if (m === 0) return +(k === 0)
  let logP = -m + k * log(m)
  for (let i = 2; i <= k; i++) logP -= log(i)
  return exp(logP)
}
function snapTrig(value) {
  return abs(value) < 1e-15 ? 0 : value
}
const unary = {
  abs,
  sqrt,
  ln: log,
  log: Math.log10,
  log2: Math.log2,
  exp,
  floor,
  ceil: Math.ceil,
  int: Math.trunc,
  frac: (x) => x - Math.trunc(x),
  sign: Math.sign,
  cbrt: Math.cbrt,
  fact: (n) => choices(n, n, true),
  rad: (x) => (x * PI) / 180,
  deg: (x) => (x * 180) / PI,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  asinh: Math.asinh,
  acosh: Math.acosh,
  atanh: Math.atanh,
}
const binary = {
  poissonpdf: poisson,
  gcd,
  lcm: (a, b) => {
    const d = gcd(a, b)
    if (!Number.isFinite(d)) return NaN
    return d === 0 ? 0 : abs((a / d) * b)
  },
  mod: (a, b) => a % b,
  ncr: (n, r) => choices(n, r),
  npr: (n, r) => choices(n, r, true),
  root: (n, x) => (x < 0 && abs(n % 2) === 1 ? -((-x) ** (1 / n)) : x ** (1 / n)),
  logbase: (x, b) => log(x) / log(b),
  hypot: Math.hypot,
  pow: Math.pow,
  randint: (a, b) =>
    Number.isSafeInteger(a) && Number.isSafeInteger(b) && a <= b
      ? floor(Math.random() * (b - a + 1)) + a
      : NaN,
}
const lists = {
  det: determinant,
  slope: (xs) => regression(xs, 'slope'),
  intercept: (xs) => regression(xs, 'intercept'),
  corr: (xs) => regression(xs, 'corr'),
  sum,
  mean,
  variance,
  stdev: (xs) => sqrt(variance(xs)),
  min: (xs) => Math.min(...xs),
  max: (xs) => Math.max(...xs),
  prod: (xs) => xs.reduce((x, y) => x * y, 1),
  median: (xs) => {
    const i = xs.length / 2
    xs.sort((a, b) => a - b)
    return (xs[floor(i)] + xs[Math.ceil(i) - 1]) / 2
  },
}
function fail(message) {
  throw new Error(message)
}
function finite(x) {
  if (!Number.isFinite(x)) fail('Outside real range')
  return x
}
function numeric(name, f, a, b) {
  if (name === 'deriv') {
    const h = Math.max(1, abs(a)) * 1e-5
    return (f(a + h) - f(a - h)) / (2 * h)
  }
  if (name === 'solve') {
    let fa = f(a),
      fb = f(b)
    if (!fa) return a
    if (!fb) return b
    if (fa * fb > 0) fail('Bracket a root')
    for (let i = 0; i < 80; i++) {
      const mid = (a + b) / 2,
        y = f(mid)
      if (abs(y) < 1e-12) return mid
      if (fa * y < 0) b = mid
      else {
        a = mid
        fa = y
      }
    }
    if (abs(f(a)) > 1e-7) fail('No root found')
    return a
  }
  if (name === 'sigma') {
    if (![a, b].every(Number.isSafeInteger) || b < a || b - a > 10000) fail('Check sum limits')
    let s = 0
    for (let i = a; i <= b; i++) s += f(i)
    return s
  }
  const h = (b - a) / 512
  let s = f(a) + f(b)
  for (let i = 1; i < 512; i++) s += (i % 2 ? 4 : 2) * f(a + i * h)
  return (s * h) / 3
}

const precedence = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 }
const operators = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '^': (a, b) => a ** b,
}
export function compile(source, angle = 'RAD') {
  if (source.length > 512) fail('Expression too long')
  const scale = angle === 'DEG' ? PI / 180 : 1
  const trig = {
    sin: (x) => snapTrig(Math.sin(x * scale)),
    cos: (x) => snapTrig(Math.cos(x * scale)),
    tan: (x) => (abs(Math.cos(x * scale)) < 1e-14 ? NaN : snapTrig(Math.tan(x * scale))),
    asin: (x) => Math.asin(x) / scale,
    acos: (x) => Math.acos(x) / scale,
    atan: (x) => Math.atan(x) / scale,
  }
  const input = source
    .toLowerCase()
    .replaceAll('π', ' pi ')
    .replaceAll('√', ' sqrt ')
    .replaceAll('∛', ' cbrt ')
    .replaceAll('τ', ' tau ')
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('−', '-')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
  const tokens = input.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|log2|[a-z]+|[^\s]/g) || []
  let i = 0,
    budget
  const peek = () => tokens[i]
  const take = () => tokens[i++]
  const expect = (t) => {
    if (take() !== t) fail('Expected ' + t)
  }
  const number = (t) => t && /^[.\d]/.test(t) && t !== '.'
  const word = (t) => t && /^[a-z]/.test(t)
  function call(name) {
    take()
    const args = []
    if (peek() !== ')') {
      args.push(expression())
      while (peek() === ',') {
        take()
        args.push(expression())
      }
    }
    expect(')')
    const count = (...ns) => {
      if (!ns.includes(args.length)) fail(name + ' needs ' + ns.join(' or ') + ' arguments')
    }
    if (['deriv', 'integral', 'solve', 'sigma'].includes(name)) {
      count(name === 'deriv' ? 2 : 3)
      return (s) =>
        numeric(
          name,
          (x) => {
            if (--budget < 0) fail('Calculation limit')
            return finite(args[0]({ ...s, x }))
          },
          args[1](s),
          args[2]?.(s),
        )
    }
    let fn
    if (Object.hasOwn(unary, name)) {
      count(1)
      fn = unary[name]
    } else if (Object.hasOwn(trig, name)) {
      count(1)
      fn = trig[name]
    } else if (Object.hasOwn(binary, name)) {
      count(2)
      fn = binary[name]
    } else if (Object.hasOwn(lists, name)) {
      if (!args.length) fail('Enter a list')
      fn = (...xs) => lists[name](xs)
    } else if (name === 'rand') {
      count(0)
      fn = Math.random
    } else if (name === 'round') {
      count(1, 2)
      fn = (x, d = 0) => (Number.isSafeInteger(d) ? round(x * 10 ** d) / 10 ** d : NaN)
    } else if (name === 'normalcdf') {
      count(2, 4)
      fn = (a, b, m = 0, sd = 1) =>
        sd > 0 && a <= b ? normal((b - m) / sd) - normal((a - m) / sd) : NaN
    } else if (name === 'normalpdf' || name === 'invnorm') {
      count(1, 3)
      fn =
        name === 'invnorm'
          ? invnorm
          : (x, m = 0, sd = 1) =>
              sd > 0 ? exp(-0.5 * ((x - m) / sd) ** 2) / (sd * sqrt(2 * PI)) : NaN
    } else if (name === 'binompdf' || name === 'binomcdf') {
      count(3)
      fn = (n, p, k) => binomial(n, p, k, name === 'binomcdf')
    } else fail('Unknown function')
    return (s) => finite(fn(...args.map((arg) => arg(s))))
  }
  function expression(min = 0) {
    const t = take()
    let left
    if (number(t)) {
      const n = finite(Number(t))
      left = () => n
      if (number(peek())) fail('Check decimal')
    } else if (t === '(') {
      left = expression()
      expect(')')
    } else if (t === '-' || t === '+') {
      const v = expression(3)
      left = t === '-' ? (s) => -v(s) : v
    } else if (Object.hasOwn(constants, t)) left = () => constants[t]
    else if (word(t) && (t.length === 1 || t === 'ans')) {
      left = (s) => (Object.hasOwn(s, t) ? finite(s[t]) : fail('Set ' + t + ' first'))
    } else if (word(t) && peek() === '(') left = call(t)
    else fail('Check expression')
    while (peek()) {
      const a = left,
        op = peek()
      if (op === '!' || op === '%') {
        take()
        left = op === '!' ? (s) => finite(unary.fact(a(s))) : (s) => a(s) / 100
        continue
      }
      const implicit = op === '(' || word(op) || number(op)
      const rank = implicit ? 2 : precedence[op]
      if (!rank || rank < min) break
      if (!implicit) take()
      const b = expression(rank + (op === '^' ? 0 : 1))
      const fn = operators[implicit ? '*' : op]
      left = (s) => finite(fn(a(s), b(s)))
    }
    return left
  }
  const run = expression()
  if (peek()) fail('Unexpected ' + peek())
  return (scope = {}, limit = 20000) => {
    budget = limit
    return finite(run(scope))
  }
}

export function calculate(text, angle, vars = {}) {
  const assign = text.match(/^\s*([a-df-z])\s*=/i)
  const value = compile(text.slice(assign?.[0].length || 0), angle)(vars)
  if (assign) vars[assign[1].toLowerCase()] = value
  return value
}
export function format(x, mode = 'FLOAT') {
  if (Object.is(x, -0)) x = 0
  if (mode === 'SCI') return x.toExponential(7)
  if (mode === 'FIX 2') return x.toFixed(2).replace(/^-0\.00$/, '0.00')
  if (mode === 'FRAC') {
    for (let d = 1; d <= 10000; d++) {
      const n = round(x * d)
      if (Number.isSafeInteger(n) && abs(x - n / d) < 1e-12 && (n || !x))
        return d === 1 ? String(n) : n + '/' + d
    }
  }
  return String(Number(x.toPrecision(12)))
}
