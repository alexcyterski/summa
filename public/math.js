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
const density = (z) => exp((-z * z) / 2) / sqrt(2 * PI)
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
// Derivatives of one-argument functions at u, given the value v there. The
// step functions (floor, int, sign and so on) have none: deriv falls back
// to finite differences for them.
const slopes = {
  abs: (u) => Math.sign(u),
  sqrt: (u, v) => 0.5 / v,
  ln: (u) => 1 / u,
  log: (u) => 1 / (u * Math.LN10),
  log2: (u) => 1 / (u * Math.LN2),
  exp: (u, v) => v,
  cbrt: (u, v) => 1 / (3 * v * v),
  rad: () => PI / 180,
  deg: () => 180 / PI,
  sinh: (u) => Math.cosh(u),
  cosh: (u) => Math.sinh(u),
  tanh: (u, v) => 1 - v * v,
  asinh: (u) => 1 / sqrt(u * u + 1),
  acosh: (u) => 1 / sqrt(u * u - 1),
  atanh: (u) => 1 / (1 - u * u),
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
// Thrown while differentiating a function that has no derivative rule.
const noRule = new Error('No derivative rule')
// Centered difference, the fallback for functions without a rule. The step
// is rounded so that a + h and a - h are exactly 2h apart.
function centered(f, a) {
  const step = Math.max(1, abs(a)) * 1e-5,
    h = a + step - a
  return (f(a + h) - f(a - h)) / (2 * h)
}
// Boole's rule over 512 subintervals: Simpson's rule on 512 and on 256
// intervals of the same samples, extrapolated, so smooth integrands such as
// sin(x) from 0 to π come out exact to about 15 digits.
export function integrate(f, a, b) {
  const n = 512,
    h = (b - a) / n
  let ends = f(a) + f(b),
    odd = 0,
    twos = 0,
    fours = 0
  for (let i = 1; i < n; i++) {
    const y = f(a + i * h)
    if (i % 2) odd += y
    else if (i % 4) twos += y
    else fours += y
  }
  const fine = (h / 3) * (ends + 4 * odd + 2 * (twos + fours)),
    coarse = ((2 * h) / 3) * (ends + 4 * twos + 2 * fours)
  return fine + (fine - coarse) / 15
}
// d/dx of a^b, where each argument is a [value, derivative] pair.
function power([a, da], [b, db]) {
  const v = a ** b
  if (!db) return [v, da ? b * a ** (b - 1) * da : 0]
  if (a > 0) return [v, v * (db * log(a) + (da ? (b * da) / a : 0))]
  throw noRule
}
function numeric(name, f, a, b) {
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
  return integrate(f, a, b)
}

const precedence = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 }
const operators = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '^': (a, b) => a ** b,
}
// The same operators on [value, derivative] pairs.
const chains = {
  '+': ([a, da], [b, db]) => [a + b, da + db],
  '-': ([a, da], [b, db]) => [a - b, da - db],
  '*': ([a, da], [b, db]) => [a * b, da * b + a * db],
  '/': ([a, da], [b, db]) => [a / b, (da - (a / b) * db) / b],
  '^': power,
}
// Derivatives of functions of several arguments, from their [value,
// derivative] pairs and the value v of the result.
const gradients = {
  pow: (args) => power(...args)[1],
  hypot: ([[a, da], [b, db]], v) => (a * da + b * db) / v,
  logbase: ([[x, dx], [b, db]], v) => (dx / x - (v * db) / b) / log(b),
  root: ([[n, dn], [x, dx]], v) =>
    dn ? v * (dx / (n * x) - (dn * log(abs(x))) / (n * n)) : dx ? (v * dx) / (n * x) : 0,
  // The normal distribution's own μ and σ must be constants here.
  normalcdf: ([[a, da], [b, db], [m, dm] = [0, 0], [sd, dsd] = [1, 0]]) => {
    if (dm || dsd) throw noRule
    return (density((b - m) / sd) * db - density((a - m) / sd) * da) / sd
  },
  normalpdf: ([[x, dx], [m, dm] = [0, 0], [sd, dsd] = [1, 0]], v) => {
    if (dm || dsd) throw noRule
    return (-(x - m) / (sd * sd)) * v * dx
  },
  sum: (args) => sum(args.map((p) => p[1])),
  mean: (args) => mean(args.map((p) => p[1])),
}
// Evaluate f and its derivative with respect to x, as a [value, slope] pair.
function dual(f, s) {
  if (!f.d) throw noRule
  return f.d(s)
}
const withSlope = (f, d) => Object.assign(f, { d })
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
  const turns = {
    sin: (u) => scale * snapTrig(Math.cos(u * scale)),
    cos: (u) => -scale * snapTrig(Math.sin(u * scale)),
    tan: (u) => scale / Math.cos(u * scale) ** 2,
    asin: (u) => 1 / (scale * sqrt(1 - u * u)),
    acos: (u) => -1 / (scale * sqrt(1 - u * u)),
    atan: (u) => 1 / (scale * (1 + u * u)),
  }
  const input = source
    .toLowerCase()
    .replaceAll('π', ' pi ')
    .replaceAll('θ', ' theta ')
    .replaceAll('√', ' sqrt ')
    .replaceAll('∛', ' cbrt ')
    .replaceAll('τ', ' tau ')
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('−', '-')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
  const tokens = input.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|log2|[a-z]+|[^\s]/g) || []
  // Variables the expression reads, such as x, a or theta.
  const names = new Set()
  let i = 0,
    budget
  const peek = () => tokens[i]
  const take = () => tokens[i++]
  const expect = (t) => {
    if (take() !== t) fail('Expected ' + t)
  }
  const number = (t) => t && /^[.\d]/.test(t) && t !== '.'
  const word = (t) => t && /^[a-z]/.test(t)
  function calculus(name, args) {
    const [body, from, to] = args
    const at = (s) => (x) => {
      if (--budget < 0) fail('Calculation limit')
      return finite(body({ ...s, x }))
    }
    if (name === 'deriv') {
      // Differentiate exactly with dual numbers where every function has a
      // rule, and fall back to a centered difference where one does not.
      const slope = (s) => {
        const a = from(s)
        if (--budget < 0) fail('Calculation limit')
        let d = NaN
        try {
          d = dual(body, { ...s, x: a })[1]
        } catch (e) {
          if (e !== noRule) throw e
        }
        if (abs(d) === Infinity) fail('Outside real range')
        return Number.isFinite(d) ? d : centered(at(s), a)
      }
      return withSlope(slope, (s) => {
        if (dual(from, s)[1]) throw noRule
        return [slope(s), 0]
      })
    }
    const value = (s) => numeric(name, at(s), from(s), to(s))
    return withSlope(value, (s) => {
      const [a, da] = dual(from, s),
        [b, db] = dual(to, s)
      const v = value(s)
      if (!da && !db) return [v, 0]
      // The integrand's x is its own, so only the limits move with x.
      if (name !== 'integral') throw noRule
      const f = at(s)
      return [v, (db && f(b) * db) - (da && f(a) * da)]
    })
  }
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
      return calculus(name, args)
    }
    let fn,
      rule = null
    if (Object.hasOwn(unary, name)) {
      count(1)
      fn = unary[name]
      if (slopes[name]) rule = ([[u, du]], v) => (du ? slopes[name](u, v) * du : 0)
    } else if (Object.hasOwn(trig, name)) {
      count(1)
      fn = trig[name]
      rule = ([[u, du]]) => (du ? turns[name](u) * du : 0)
    } else if (Object.hasOwn(binary, name)) {
      count(2)
      fn = binary[name]
      rule = gradients[name]
    } else if (Object.hasOwn(lists, name)) {
      if (!args.length) fail('Enter a list')
      fn = (...xs) => lists[name](xs)
      rule = gradients[name]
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
      rule = gradients.normalcdf
    } else if (name === 'normalpdf' || name === 'invnorm') {
      count(1, 3)
      fn =
        name === 'invnorm'
          ? invnorm
          : (x, m = 0, sd = 1) => (sd > 0 ? density((x - m) / sd) / sd : NaN)
      if (name === 'normalpdf') rule = gradients.normalpdf
    } else if (name === 'binompdf' || name === 'binomcdf') {
      count(3)
      fn = (n, p, k) => binomial(n, p, k, name === 'binomcdf')
    } else fail('Unknown function')
    const value = (s) => finite(fn(...args.map((arg) => arg(s))))
    if (!rule) return value
    return withSlope(value, (s) => {
      const pairs = args.map((arg) => dual(arg, s))
      const v = finite(fn(...pairs.map((p) => p[0])))
      // A constant argument list has no slope, even where the rule would
      // divide by zero, as hypot(0, 0) does.
      return [v, pairs.some((p) => p[1]) ? rule(pairs, v) : 0]
    })
  }
  function expression(min = 0) {
    const t = take()
    let left
    if (number(t)) {
      const n = finite(Number(t))
      left = withSlope(
        () => n,
        () => [n, 0],
      )
      if (number(peek())) fail('Check decimal')
    } else if (t === '(') {
      left = expression()
      expect(')')
    } else if (t === '-' || t === '+') {
      const v = expression(3)
      left =
        t === '-'
          ? withSlope(
              (s) => -v(s),
              (s) => dual(v, s).map((n) => -n),
            )
          : v
    } else if (Object.hasOwn(constants, t)) {
      const c = constants[t]
      left = withSlope(
        () => c,
        () => [c, 0],
      )
    } else if (word(t) && (t.length === 1 || t === 'ans' || t === 'theta')) {
      names.add(t)
      const get = (s) => (Object.hasOwn(s, t) ? finite(s[t]) : fail('Set ' + t + ' first'))
      left = withSlope(get, (s) => [get(s), t === 'x' ? 1 : 0])
    } else if (word(t) && peek() === '(') left = call(t)
    else fail('Check expression')
    while (peek()) {
      const a = left,
        op = peek()
      if (op === '!' || op === '%') {
        take()
        left =
          op === '!'
            ? (s) => finite(unary.fact(a(s)))
            : withSlope(
                (s) => a(s) / 100,
                (s) => dual(a, s).map((n) => n / 100),
              )
        continue
      }
      const implicit = op === '(' || word(op) || number(op)
      const rank = implicit ? 2 : precedence[op]
      if (!rank || rank < min) break
      if (!implicit) take()
      const b = expression(rank + (op === '^' ? 0 : 1))
      const key = implicit ? '*' : op
      const fn = operators[key],
        chain = chains[key]
      left = withSlope(
        (s) => finite(fn(a(s), b(s))),
        (s) => {
          const [v, d] = chain(dual(a, s), dual(b, s))
          return [finite(v), d]
        },
      )
    }
    return left
  }
  const run = expression()
  if (peek()) fail('Unexpected ' + peek())
  return Object.assign(
    (scope = {}, limit = 20000) => {
      budget = limit
      return finite(run(scope))
    },
    { names },
  )
}

// Split a parametric pair such as "(cos(t), sin(t))" into its two parts.
// The outer parentheses are optional. Returns null for anything else.
export function pair(source) {
  let text = source.trim(),
    depth = 0
  const cuts = []
  const wrapped = (t) => {
    if (t[0] !== '(') return false
    for (let k = 0, d = 0; k < t.length; k++) {
      if (t[k] === '(') d++
      else if (t[k] === ')' && --d === 0) return k === t.length - 1
    }
    return false
  }
  if (wrapped(text)) text = text.slice(1, -1)
  for (let k = 0; k < text.length; k++) {
    if (text[k] === '(') depth++
    else if (text[k] === ')') depth--
    else if (text[k] === ',' && depth === 0) cuts.push(k)
  }
  if (cuts.length !== 1) return null
  const parts = [text.slice(0, cuts[0]), text.slice(cuts[0] + 1)]
  return parts.every((part) => part.trim()) ? parts : null
}

export function calculate(text, angle, vars = {}) {
  const assign = text.match(/^\s*([a-df-z])\s*=/i)
  const value = compile(text.slice(assign?.[0].length || 0), angle)(vars)
  if (assign) vars[assign[1].toLowerCase()] = value
  return value
}
// The fraction p/q with the smallest q strictly between lo and hi, where
// 0 <= lo < hi, found from continued fractions.
function simplest(lo, hi, depth = 0) {
  const f = floor(lo)
  if (f + 1 < hi || depth > 60) return [f + 1, 1]
  const [p, q] = simplest(1 / (hi - f), 1 / (lo - f), depth + 1)
  return [f * p + q, p]
}
// The fraction n/d with the smallest denominator up to limit within
// tolerance of x, other than 0 for a nonzero x.
function ratio(x, limit, tolerance = 1e-12) {
  const ok = (n, d) =>
    d <= limit && Number.isSafeInteger(n) && abs(x - n / d) < tolerance && (n || !x)
  if (!Number.isFinite(x)) return null
  if (abs(x) < tolerance) return x ? null : [0, 1]
  // Search a slightly wider interval: its simplest fraction can only have a
  // smaller denominator, and the check below decides.
  const slack = tolerance * 1.01 + abs(x) * 1e-15
  const [p, q] = simplest(abs(x) - slack, abs(x) + slack)
  const n = Math.sign(x) * p
  if (ok(n, q)) return [n, q]
  if (q > limit) return null
  // Rounding in the search can land just outside the interval: check the
  // denominators the slow way.
  for (let d = 1; d <= limit; d++) if (ok(round(x * d), d)) return [round(x * d), d]
  return null
}
// Split n into s² × k with k squarefree, as [s, k].
function surd(n) {
  let s = 1,
    k = n
  for (let f = 2; f * f <= k; f++)
    while (k % (f * f) === 0) {
      k /= f * f
      s *= f
    }
  return [s, k]
}
const coefficient = (n) => (n === 1 ? '' : n === -1 ? '-' : String(n))
const over = (top, d) => (d === 1 ? top : top + '/' + d)
const roots = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30].map((k) => [
  k,
  sqrt(k),
])
const close = (x, y) => abs(x - y) <= 2e-14 * Math.max(1, abs(x))
// Recognize simple closed forms: fractions, rational multiples of π, square
// roots such as √(2)/2, and sums such as (1+√(5))/2. The result is an
// expression the calculator can read back.
function exact(x) {
  const r = ratio(x, 10000)
  if (r) return over(String(r[0]), r[1])
  const p = ratio(x / PI, 1000)
  if (p && close(x, (p[0] * PI) / p[1])) return over(coefficient(p[0]) + 'π', p[1])
  // x = s√k / q exactly when x² is rational.
  const q = ratio(x * x, 10000, 1e-14 * Math.max(1, x * x))
  if (q && q[0] > 0 && q[0] * q[1] <= 1e9) {
    const [s, k] = surd(q[0] * q[1])
    const g = gcd(s, q[1]),
      top = (Math.sign(x) * s) / g,
      d = q[1] / g
    if (k > 1 && k <= 1000 && d <= 100 && close(x, (top * sqrt(k)) / d))
      return over(coefficient(top) + '√(' + k + ')', d)
  }
  // Larger values hold too few digits after the point to tell these apart.
  if (abs(x) >= 1000) return null
  for (const [k, root] of roots)
    for (let d = 1; d <= 12; d++)
      for (let b = -12; b <= 12; b++) {
        const t = x * d - b * root,
          a = round(t)
        if (abs(t - a) > 1e-12 * Math.max(1, abs(x * d)) || !a || !b) continue
        if (!close(x * d, a + b * root)) continue
        if (gcd(gcd(abs(a), abs(b)), d) !== 1) continue
        const sum = a + (b < 0 ? '-' : '+') + coefficient(abs(b)) + '√(' + k + ')'
        return d === 1 ? sum : '(' + sum + ')/' + d
      }
  return null
}
export function format(x, mode = 'FLOAT') {
  if (Object.is(x, -0)) x = 0
  if (mode === 'SCI') return x.toExponential(7)
  if (mode === 'FIX 2') return x.toFixed(2).replace(/^-0\.00$/, '0.00')
  if (mode === 'FRAC') {
    const r = ratio(x, 10000)
    if (r) return over(String(r[0]), r[1])
  }
  if (mode === 'EXACT') {
    const form = exact(x)
    if (form) return form
  }
  return String(Number(x.toPrecision(12)))
}
