import test from 'node:test'
import assert from 'node:assert/strict'
import { calculate, compile, format } from '../public/math.js'

function close(value, expected, epsilon = 1e-10) {
  assert.ok(Math.abs(value - expected) <= epsilon, `${value} ≠ ${expected}`)
}

const examples = [
  ['3+4×2÷(1−5)^2', 3.5],
  ['2^3^2', 512],
  ['-3^2', -9],
  ['3^-2', 1 / 9],
  ['(1+2)(4-1)', 9],
  ['2π', 2 * Math.PI],
  ['3√(16)', 12],
  ['∛(-27)', -3],
  ['200*15%', 30],
  ['6!', 720],
  ['-3!', -6],
  ['0!', 1],
  ['2.5E−3', 0.0025],
  ['log(100)+ln(e)+log2(8)', 6],
  ['logbase(81,3)', 4],
  ['root(3,-8)', -2],
  ['mod(10,3)+gcd(8,12)+lcm(6,9)', 23],
  ['ncr(52,5)', 2598960],
  ['npr(8,3)', 336],
  ['sin(pi/2)', 1],
  ['cos(π/2)', 0],
  ['atan(1)', Math.PI / 4],
  ['mean(5,3,1)', 3],
  ['median(2,8,5,1)', 3.5],
  ['stdev(2,4,6)', 2],
  ['variance(2,4,6)', 4],
  ['slope(1,4,2,7,3,10)', 3],
  ['intercept(1,4,2,7,3,10)', 1],
  ['corr(1,1,2,-1)', -1],
  ['det(1,2,3,4)', -2],
  ['det(2,0,1,0,2,3,0,0,4)', 16],
  ['deriv(x^2,3)', 6, 1e-8],
  ['integral(x^2,0,3)', 9],
  ['sigma(x^2,1,5)', 55],
  ['solve(x^2-2,0,2)', Math.SQRT2],
  ['normalcdf(-1,1)', 0.68268949, 1e-6],
  ['invnorm(.975)', 1.959964, 1e-5],
  ['normalpdf(0)', 1 / Math.sqrt(2 * Math.PI)],
  ['binompdf(10,.5,5)', 252 / 1024],
  ['binomcdf(4,.5,2)', 11 / 16],
  ['poissonpdf(1,0)', 1 / Math.E],
  ['poissonpdf(0,0)', 1],
  ['poissonpdf(0,1)', 0],
  ['poissonpdf(150,150)', 0.0325554095, 1e-8],
  ['lcm(10000000000,10000000000)', 1e10],
  ['lcm(0,5)+lcm(0,0)', 0],
]
for (const [text, expected, eps] of examples)
  test(text, () => close(calculate(text), expected, eps))
test('angle mode', () => {
  close(calculate('sin(30)', 'DEG'), 0.5)
  close(calculate('acos(-1)', 'DEG'), 180)
  assert.throws(() => calculate('tan(90)', 'DEG'))
})
test('variables and repeated function sampling', () => {
  const vars = { ans: 3 }
  calculate('A=2ans', 'RAD', vars)
  const y = compile('a*x+ans')
  close(y({ ...vars, x: 3 }), 21)
  close(y({ ...vars, x: 0 }), 3)
  assert.throws(() => calculate('a=1/0', 'RAD', vars))
  assert.equal(vars.a, 6)
})
test('formatting', () => {
  assert.equal(format(0.1 + 0.2), '0.3')
  assert.equal(format(1 / 3, 'FRAC'), '1/3')
  assert.equal(format(1 / 3, 'FIX 2'), '0.33')
  assert.equal(format(100, 'SCI'), '1.0000000e+2')
  assert.equal(format(-0, 'FIX 2'), '0.00')
  assert.equal(format(-0.001, 'FIX 2'), '0.00')
  assert.equal(format(-0, 'SCI'), '0.0000000e+0')
  assert.equal(format(-0, 'FRAC'), '0')
})
test('syntax, domains, input safety and numeric limits', () => {
  for (const text of [
    '',
    '1/0',
    'sqrt(-1)',
    '(-2)!',
    '1.2.3',
    'sin()',
    'ncr(2,3)',
    'foo(2)',
    '(()',
    '3+',
    'window.alert(1)',
    'constructor(1)',
    '__proto__',
    '1;2',
    '1'.repeat(513),
    'sigma(x,1,1e9)',
    'integral(integral(x,0,2),0,2)',
    'solve(x^2+1,-1,1)',
    'lcm(1.5,0)',
    'round(5,0.5)',
    'poissonpdf(1,1.5)',
    'poissonpdf(1,171)',
  ]) {
    assert.throws(() => calculate(text), undefined, text)
  }
})
