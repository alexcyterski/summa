# Using Summa

- Type immediately or tap the keys. Press **Enter** or **=** to evaluate. Missing closing parentheses are added on evaluation. Use **Backspace** to delete, **Escape** to clear, **↑ / ↓** to browse history, and **?** for shortcuts.
- **2nd** activates the alternate legends for one keypress. **math** lists functions and their argument order. **sto→** stores the current expression's value. You can also type `a=12` and press Enter. Variable names are case-insensitive single letters except `e`, which is Euler's number.
- Expressions are drawn as you would write them, like a MathPrint calculator: stacked fractions, raised powers, radicals, |x|, and ∫ or Σ with their limits. Type `/` or tap **2nd → Y=** (**n/d**) for a fraction and `^` for an exponent. Press **→** to leave the box and **↑ / ↓** to move between the top and bottom of a fraction. Backspace in an empty box removes it. Functions from **math**, such as ∫ and Σ, arrive with every box: **← / →** visit them left to right, and you can tap any box to type in it.
- **RAD / DEG** controls trig input and inverse trig output. **FLOAT** opens decimal, scientific, and fraction display options. **Ans** and chained operations retain the underlying numeric value.
- **graph** plots a function of x. Try `sin(x)` in radians. Select **Y₁** to switch between four functions. Clear an equation to remove its curve. Drag to pan, hover or tap to trace the selected curve, and use the wheel or zoom buttons to change scale. The corner icon toggles the keypad. Enter expands the graph.
- **2nd → graph** opens the table, which uses the same functions. Edit Start and Step to generate 100 rows. Step must be nonzero.
- The palette offers six themes. Your theme, angle unit and number format are saved in the current browser.
- Choose **Share link** in **mode**, **help**, or **Y=** to copy a link encoding the current expression or curves in the URL hash. Shared links are decoded locally in the browser.
- The outward arrow on wide screens opens a fresh, resizable calculator window. Your browser controls whether it opens as a window or a tab. Move and resize it with the operating system's window controls.

## Saved history

Open **History** to review completed calculations or select an expression to edit. Summa saves expressions and numeric results in local storage for this site and browser profile. The newest 100 entries are kept for up to 30 days each. Older entries are removed while Summa is running or the next time you open it.

**History → Clear history** deletes the saved entries across open Summa windows without changing the theme. The keypad’s **clear** key only clears the current input. On a shared device, anyone using the same browser profile can view the saved history.

Your current expression, **Ans**, variables and graph functions belong to the current window. They reset on reload. If you recall an expression with variables, evaluating it again uses their current values. If the browser blocks storage, history is available only while the page stays open.

## Keypad

On a phone, scientific functions and numbers share a five-column keypad. In wider windows they sit side by side. Tap **help** on either layout for a quick reference.

| Control | Action |
| --- | --- |
| **2nd** | Use the blue label above a key once. For example, **2nd → ^** enters π. |
| **alpha** | Enter a letter. Use **2nd → alpha** to lock letter entry, then **alpha** to unlock. |
| **← / →** | Move the cursor. After **trace**, move the selected point along a graph. |
| **↑ / ↓** | Move between the parts of a fraction. Elsewhere, recall expressions or cycle through the four graph functions. |
| **Center hexagon** | Evaluate the expression, like **enter**. |
| **Y=** | Choose a function to edit. |
| **2nd → Y=** | Insert a fraction (**n/d**). The value before the cursor becomes the numerator. |
| **window** | Set the graph center and visible width. |
| **zoom** | Zoom in, zoom out or reset the view. |
| **2nd → window** | Edit the table's starting value. |
| **Home icon** | Return to the calculator. |

## Expression examples

| Expression | Meaning |
| --- | --- |
| `2pi + 3(4+1)` | Implicit products |
| `6.02E23`, `2*e` | Scientific notation and Euler's constant |
| `200*15%` | 30. A postfix percent divides by 100 |
| `root(3,-8)`, `logbase(81,3)` | Real roots and arbitrary bases |
| `ncr(52,5)`, `binomcdf(10,0.5,4)` | Combinations and cumulative probability |
| `normalcdf(-1,1)`, `invnorm(0.975)` | Standard normal area and quantile |
| `stdev(4,5,6)`, `variance(4,5,6)` | Sample statistics |
| `slope(1,4,2,7,3,10)` | Linear regression with alternating x and y values |
| `det(1,2,3,4)` | Determinant, with entries in row order |
| `solve(x^2-2,0,2)` | Find a zero in a sign-changing interval |
| `deriv(x^3,2)` | Numerical derivative at x = 2 |
| `integral(sin(x),0,pi)` | Definite integral, approximately 2 in radians |
| `sigma(x^2,1,5)` | Sum over integers 1 through 5 |

Use explicit multiplication between adjacent letter names. Powers associate to the right and bind more tightly than unary minus. Products, implicit multiplication and division have equal precedence and associate to the left.

## Numerical scope

Summa uses real JavaScript floating-point numbers. It does not emulate TI firmware, execute TI programs or perform symbolic algebra. Floating display rounds to 12 significant digits. Fraction mode looks for a close rational with denominator up to 10,000. Very small trig outputs are snapped to zero. Expect numerical error near singularities, with extreme probabilities, and with very large or small inputs.

Integration uses 512 Simpson subintervals. Derivatives use centered differences. Root finding uses bisection and assumes continuity. Plots sample once per horizontal CSS pixel, so narrow features or discontinuities may be missed. Numeric loops have evaluation limits, with a tighter budget per plot and table sample. Binomial inputs are capped at 1,000 trials, Poisson counts at 170. Expressions are limited to 512 characters in Calculator and 256 per curve.
