import test from 'node:test'
import assert from 'node:assert/strict'
import { calculate, compile, format, pair } from '../public/math.js'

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
test('derivatives are exact where every function has a rule', () => {
  for (const x of [0, 1, 80, -10, 3.3, 1e6]) assert.equal(calculate(`deriv(7x,${x})`), 7)
  for (const [text, expected] of [
    ['deriv(x^2,3)', 6],
    ['deriv(x^3,2)', 12],
    ['deriv(-x^2,3)', -6],
    ['deriv(sin(x),0)', 1],
    ['deriv(cos(x),π/2)', -1],
    ['deriv(e^x,1)', Math.E],
    ['deriv(exp(x),0)', 1],
    ['deriv(sqrt(x),4)', 0.25],
    ['deriv(ln(x),0.001)', 1000],
    ['deriv(1/x,2)', -0.25],
    ['deriv(hypot(x,4),3)', 0.6],
    ['deriv(mean(x,2x,3x),1)', 2],
    ['deriv(15%*x,1)', 0.15],
    ['deriv(5,2)', 0],
    ['deriv(abs(x),-2)', -1],
    ['deriv(integral(x^2,0,x),3)', 9],
    ['deriv(integral(x^2,0,5),3)', 0],
  ])
    assert.equal(calculate(text), expected, text)
  close(calculate('deriv(x^x,2)'), 4 * (Math.log(2) + 1), 1e-14)
  close(calculate('deriv(root(3,x),8)'), 1 / 12, 1e-15)
  close(calculate('deriv(logbase(x,2),4)'), 1 / (4 * Math.LN2), 1e-15)
  close(calculate('deriv(tan(x),π/4)'), 2, 1e-14)
  close(calculate('deriv(sin(x),0)', 'DEG'), Math.PI / 180, 1e-18)
  assert.equal(calculate('deriv(a*x^2,2)', 'RAD', { a: 3 }), 12)
  assert.equal(calculate('deriv(normalcdf(-9,x),0)'), 1 / Math.sqrt(2 * Math.PI))
  close(calculate('deriv(normalcdf(x,9,1,2),1)'), -1 / (2 * Math.sqrt(2 * Math.PI)), 1e-15)
  close(calculate('deriv(normalpdf(x),1)'), -Math.exp(-0.5) / Math.sqrt(2 * Math.PI), 1e-15)
})
test('derivatives fall back to finite differences without a rule', () => {
  close(calculate('deriv(deriv(x^3,x),2)'), 12, 1e-6)
  close(calculate('deriv(binompdf(10,x,3),0.5)'), (120 * (3 * 0.5 ** 9 - 7 * 0.5 ** 9)) / 1, 1e-6)
  assert.equal(calculate('deriv(floor(x),1.5)'), 0)
  for (const text of ['deriv(sqrt(x),0)', 'deriv(cbrt(x),0)', 'deriv(ln(x),-1)'])
    assert.throws(() => calculate(text), undefined, text)
})
test('integrals of smooth functions are accurate to about 15 digits', () => {
  close(calculate('integral(sin(x),0,π)'), 2, 1e-14)
  close(calculate('integral(e^x,0,1)'), Math.E - 1, 1e-14)
  close(calculate('integral(x^5-3x,-2,3)'), 665 / 6 - 7.5, 1e-12)
  assert.equal(format(calculate('integral(sin(x),0,π)')), '2')
})
test('exact answers', () => {
  for (const [text, expected] of [
    ['sin(π/4)', '√(2)/2'],
    ['cos(π/6)', '√(3)/2'],
    ['acos(-1)', 'π'],
    ['-π/6', '-π/6'],
    ['3π/4', '3π/4'],
    ['rad(1)', 'π/180'],
    ['sqrt(12)', '2√(3)'],
    ['1/sqrt(3)', '√(3)/3'],
    ['(1+sqrt(5))/2', '(1+√(5))/2'],
    ['tan(π/12)', '2-√(3)'],
    ['0.1+0.2', '3/10'],
    ['-0.75', '-3/4'],
    ['7', '7'],
    ['0', '0'],
    ['e', '2.71828182846'],
    ['ln(2)', '0.69314718056'],
    ['sqrt(2)+sqrt(3)', '3.14626436994'],
  ])
    assert.equal(format(calculate(text), 'EXACT'), expected, text)
  // Each exact form reads back as the same number.
  for (const text of ['sin(π/4)', '-π/6', '(1+sqrt(5))/2', 'sqrt(12)', 'tan(π/12)'])
    close(calculate(format(calculate(text), 'EXACT')), calculate(text), 1e-14)
})
test('polar and parametric input', () => {
  close(compile('1-sin(θ)')({ theta: Math.PI / 2 }), 0)
  close(compile('2θ')({ theta: 3 }), 6)
  assert.deepEqual(pair('(cos(t), sin(t))'), ['cos(t)', ' sin(t)'])
  assert.deepEqual(pair('t, t^2'), ['t', ' t^2'])
  assert.deepEqual(pair('(max(t,1),2)'), ['max(t,1)', '2'])
  for (const text of ['sin(t)', '(1,2,3)', '(1,)', 'max(1,2)']) assert.equal(pair(text), null, text)
})
test('compiled expressions list the variables they read', () => {
  assert.deepEqual([...compile('a*sin(b*x)+ans').names].sort(), ['a', 'ans', 'b', 'x'])
  assert.deepEqual([...compile('r*cos(θ)').names].sort(), ['r', 'theta'])
  assert.deepEqual([...compile('2pi+e').names], [])
})
