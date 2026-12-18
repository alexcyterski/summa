const paths = {
  arrow: 'M5 15l7-7 7 7',
  graph: 'M2 12c5 0 4-9 8-9s3 18 7 18 3-9 5-9M2 12h1m4 0h1m8 0h1',
  table: 'M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2M2 9h20M2 15h20M9 9v12m7-12v12',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3.5 2',
  palette:
    'M12 22a10 10 0 1 1 10-10c0 3-2 4-4 4h-2q-3 0-2 3t-2 3M7 10a.65.65 0 1 0 0 .1M11 6.5a.65.65 0 1 0 0 .1M16 7.5a.65.65 0 1 0 0 .1M18 12a.65.65 0 1 0 0 .1',
  keyboard:
    'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
  popup: 'M10 4H5q-2 0-2 2v13q0 2 2 2h13q2 0 2-2v-5M14 3h7v7m0-7L10 14',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2M15 5V4q0-2-2-2H5Q3 2 3 4v9q0 2 2 2',
  close: 'M6 6l12 12M18 6 6 18',
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  home: 'M3 11l9-8 9 8M5 10v11h5v-6h4v6h5V10',
  play: 'M7 4.5v15l12-7.5z',
  pause: 'M8 5v14M16 5v14',
}
export const $ = (selector) => document.querySelector(selector)
export const icon = (id) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[id] + '"/></svg>'
export function decorate() {
  for (const el of document.querySelectorAll('[data-icon]')) {
    el.innerHTML = icon(el.dataset.icon)
    if (el.ariaLabel) el.title = el.ariaLabel
  }
}

export const catalog = {
  'Calculus & algebra': [
    ['deriv', 'expression, x value'],
    ['integral', 'expression, lower, upper'],
    ['solve', 'expression, lower, upper'],
    ['sigma', 'expression, first, last'],
    ['root', 'degree, value'],
    ['logbase', 'value, base'],
    ['log2', 'x'],
  ],
  Statistics: ['mean', 'median', 'min', 'max', 'sum', 'prod', 'stdev', 'variance'].map((n) => [
    n,
    'a, b, …',
  ]),
  'Linear regression': ['slope', 'intercept', 'corr'].map((n) => [n, 'x₁, y₁, x₂, y₂, …']),
  Matrices: [['det', '4 or 9 entries, row by row']],
  Probability: [
    ['ncr', 'n, r'],
    ['npr', 'n, r'],
    ['rand', ''],
    ['randint', 'low, high'],
    ['normalcdf', 'low, high, μ, σ'],
    ['normalpdf', 'x, μ, σ'],
    ['invnorm', 'area, μ, σ'],
    ['binompdf', 'n, p, k'],
    ['binomcdf', 'n, p, k'],
    ['poissonpdf', 'λ, k'],
  ],
  Numbers: [
    ['abs', 'x'],
    ['mod', 'a, b'],
    ['gcd', 'a, b'],
    ['lcm', 'a, b'],
    ['hypot', 'a, b'],
    ['round', 'x, digits'],
    ...['floor', 'ceil', 'int', 'frac', 'sign', 'deg', 'rad'].map((n) => [n, 'x']),
  ],
  Hyperbolic: ['sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh'].map((n) => [n, 'x']),
}

// CODATA 2022 values, as SciPy publishes them. Each entry is
// [symbol, name, value as calculator input, unit].
export const physics = [
  ['c', 'Speed of light', '299792458', 'm/s'],
  ['g', 'Standard gravity', '9.80665', 'm/s²'],
  ['G', 'Gravitational constant', '6.6743E-11', 'm³/(kg·s²)'],
  ['h', 'Planck constant', '6.62607015E-34', 'J·s'],
  ['ħ', 'Reduced Planck constant', '1.054571817646E-34', 'J·s'],
  ['e', 'Elementary charge', '1.602176634E-19', 'C'],
  ['Nₐ', 'Avogadro constant', '6.02214076E23', '1/mol'],
  ['k', 'Boltzmann constant', '1.380649E-23', 'J/K'],
  ['R', 'Gas constant', '8.31446261815324', 'J/(mol·K)'],
  ['F', 'Faraday constant', '96485.33212331', 'C/mol'],
  ['mₑ', 'Electron mass', '9.1093837139E-31', 'kg'],
  ['mₚ', 'Proton mass', '1.67262192595E-27', 'kg'],
  ['ε₀', 'Vacuum permittivity', '8.8541878188E-12', 'F/m'],
  ['μ₀', 'Vacuum permeability', '1.25663706127E-6', 'N/A²'],
  ['σ', 'Stefan–Boltzmann constant', '5.670374419E-8', 'W/(m²·K⁴)'],
  ['atm', 'Standard atmosphere', '101325', 'Pa'],
]
const superscript = (n) =>
  [...n].map((ch) => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(ch)] ?? '⁻').join('')
// Show 6.62607015E-34 as 6.62607015 × 10⁻³⁴.
export const scientific = (text) =>
  text.replace(/E(-?\d+)$/, (_, power) => ' × 10' + superscript(power))
