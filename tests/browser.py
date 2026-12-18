"""Integration tests against an isolated static server and headless Chromium."""
import json
import re
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_metadata(page):
    home = "https://summa.page/"
    expect(page.locator("h1")).to_have_text("Summa")
    expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", home)
    expect(page.locator('link[rel="manifest"]')).to_have_attribute("href", "/manifest.webmanifest")
    expect(page.locator('link[rel="help"]')).to_have_attribute("href", "/guide")
    expect(page.locator('meta[property="og:url"]')).to_have_attribute("content", home)
    expect(page.locator('meta[property="og:locale"]')).to_have_attribute("content", "en_US")
    expect(page.locator('meta[property="og:title"]')).to_have_attribute("content", page.title())
    data = json.loads(page.locator('script[type="application/ld+json"]').text_content())
    assert {node["@type"] for node in data["@graph"]} == {"WebSite", "WebApplication"}
    for node in data["@graph"]:
        assert node["name"] == "Summa" and node["url"] == home
    app = next(node for node in data["@graph"] if node["@type"] == "WebApplication")
    assert app["inLanguage"] == "en" and app["screenshot"] == home + "preview.png"
    assert len(app["featureList"]) >= 4
    for selector, width, height in [
        ('meta[property="og:image"]', 1200, 630),
        ('link[rel="apple-touch-icon"]', 180, 180),
        ('link[rel="icon"][type="image/png"]', 96, 96),
    ]:
        image = page.locator(selector)
        src = image.get_attribute("href") or image.get_attribute("content")
        size = page.evaluate("""async path => {
            const img = new Image()
            img.src = path
            await img.decode()
            return [img.naturalWidth, img.naturalHeight]
        }""", "/" + src.removeprefix(home).lstrip("/"))
        assert size == [width, height], (src, size)


def check_preloads(page):
    """Every module the app imports is preloaded, so none waits on its importer."""
    public = Path(__file__).resolve().parents[1] / "public"
    imported = set()
    for script in public.glob("*.js"):
        imported |= set(re.findall(r"from '\./([\w-]+\.js)'", script.read_text()))
    preloaded = set(page.eval_on_selector_all(
        'link[rel="modulepreload"]', "links => links.map(l => l.getAttribute('href'))"))
    assert imported == preloaded, (imported, preloaded)


def check(page, url):
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    check_metadata(page)
    check_preloads(page)
    entry = page.locator("#entry")
    keyboard = page.keyboard
    press = keyboard.press

    def key(action):
        page.locator(f'#keys [data-action="{action}"]').click()

    def view(name):
        if page.locator('nav').is_visible():
            page.locator(f'[data-view="{name}"]').click()
        elif name != 'calc':
            if name == 'table':
                key("shift")
            key(name)

    def option(label):
        page.locator("dialog .row").filter(has_text=label).first.click()

    def resize(w, h):
        page.set_viewport_size({"width": w, "height": h})

    expect(entry).to_be_focused()
    key("1")
    key("2")
    key("left")
    key("+")
    key("confirm")
    expect(entry).to_have_value("3")
    key("up")
    expect(entry).to_have_value("1+2")
    key("down")
    expect(entry).to_have_value("")
    key("alpha")
    key("a")
    expect(entry).to_have_value("a")
    key("clear")
    key("shift")
    key("lock")
    key("b")
    key("a")
    key("alpha")
    expect(entry).to_have_value("b×a")
    key("clear")
    keyboard.type("2+3*4")
    press("Enter")
    expect(entry).to_have_value("14")
    for k in ["÷", "2", "equals"]:
        key(k)
    expect(entry).to_have_value("7")
    press("ArrowUp")
    expect(entry).to_have_value("Ans÷2")
    press("Escape")
    for k in ["√(", "9", "equals"]:
        key(k)
    expect(entry).to_have_value("3")
    key("sign")
    expect(entry).to_have_value("-3")
    key("clear")
    keyboard.type("(2+3)")
    key("sign")
    press("Enter")
    expect(entry).to_have_value("-5")
    key("clear")
    keyboard.type("2.5E-3")
    key("sign")
    expect(entry).to_have_value("−2.5E−3")
    press("Enter")
    expect(entry).to_have_value("-0.0025")
    key("clear")
    entry.fill("∛(8)")
    key("sign")
    expect(entry).to_have_value("−∛(8)")
    press("Enter")
    expect(entry).to_have_value("-2")
    key("clear")
    keyboard.type("1")
    press("Enter")
    keyboard.type("+1")
    press("Enter")
    expect(entry).to_have_value("2")
    press("Enter")
    expect(entry).to_have_value("3")
    key("clear")
    keyboard.type("b = 4")
    press("Enter")
    expect(entry).to_have_value("4")
    page.click("#angle")
    option("Degrees")
    for k in ["shift", "asin(", "1", ")", "equals"]:
        key(k)
    expect(entry).to_have_value("90")
    page.click("#history")
    expect(page.locator("dialog .row").nth(1)).to_be_focused()
    option("√(9)")
    expect(entry).to_have_value("√(9)")
    press("Escape")
    keyboard.type("1/3=")
    page.click("#format")
    option("Fraction")
    expect(entry).to_have_value("1/3")
    page.click("#format")
    expect(page.locator("dialog .row.active")).to_be_focused()
    option("Floating")
    press("Escape")
    keyboard.type("a=8")
    press("Enter")
    keyboard.type("a+1")
    press("Enter")
    expect(entry).to_have_value("9")
    press("Escape")
    keyboard.type("12")
    press("ArrowLeft")
    key("+")
    press("Enter")
    expect(entry).to_have_value("3")
    key("clear")
    key("more")
    option("mean(")
    keyboard.type("1,2,6)")
    press("Enter")
    expect(entry).to_have_value("3")
    for name in ["Ultraviolet", "Solar Flare", "Glacier", "Blueprint", "Summa Mint", "Sky Blue"]:
        page.click("#theme")
        expect(page.locator("dialog .row.active")).to_be_focused()
        option(name)
    page.reload()
    expect(page.locator("#angle")).to_have_text("DEG")
    with page.expect_popup() as popup:
        page.click("#popup")
    expect(popup.value.locator("#entry")).to_be_visible()
    popup.value.close()
    view("graph")
    keyboard.type("x^2")
    page.wait_for_function("""() => {
        const c = document.querySelector("canvas")
        return c.width && c.height && c.getContext("2d").getImageData(0,0,c.width,c.height)
          .data.some((v,i,a)=>i%4===0 && v===23 && a[i+1]===95 && a[i+2]===208)
    }""", timeout=3000)
    key("trace")
    expect(page.locator("#trace")).to_contain_text("x 0 ")
    key("right")
    page.wait_for_function("document.querySelector('#trace').textContent.includes('x 0.')")
    key("window")
    page.get_by_label("Width").fill("12")
    press("Enter")
    expect(page.locator("dialog")).to_be_hidden()
    key("window")
    page.get_by_label("Width").fill("0")
    press("Enter")
    expect(page.locator("#toast")).to_have_text("Enter a positive width")
    key("zoom")
    option("Zoom in")
    page.click("#plus")
    page.click("#home")
    press("ArrowDown")
    expect(page.locator("#curve")).to_have_text("Y₂")
    keyboard.type("x+2")
    press("ArrowDown")
    expect(page.locator("#curve")).to_have_text("Y₃")
    keyboard.type("sqrt(x)")
    key("trace")
    key("left")
    expect(page.locator("#trace")).to_contain_text("y —")
    key("clear")
    press("ArrowUp")
    expect(page.locator("#curve")).to_have_text("Y₂")
    key("calc")
    key("shift")
    key("table")
    expect(page.locator("tbody tr").first).to_have_text("-525-3——")
    page.fill("#start", "2")
    expect(page.locator("tbody tr").first).to_have_text("244——")
    page.locator("#start").focus()
    press("Escape")
    expect(page.locator("#equation")).to_be_focused()
    expect(page.locator("#equation")).to_have_value("x+2")
    page.fill("#step", "0")
    expect(page.locator("tbody .empty-table")).to_have_text("Enter a valid start and nonzero step")
    page.fill("#step", "1")
    view("calc")
    keyboard.type("sin(30)+sqrt(12.345)+1234")
    press("Enter")
    sizes = [
        (1536, 864), (1024, 768), (768, 1024), (700, 450), (430, 740),
        (390, 844), (381, 740), (361, 680), (360, 640), (320, 568),
        (280, 410), (520, 380), (844, 390), (650, 342),
    ]
    for w, h in sizes:
        resize(w, h)
        page.wait_for_function("document.querySelector('[data-key=pi]').hidden === !matchMedia('(min-aspect-ratio:11/10)').matches")
        gap = page.evaluate("""() => {
            const content = document.createRange()
            content.selectNodeContents(document.querySelector("h1"))
            return document.querySelector(".toolbar").getBoundingClientRect().left
                 - content.getBoundingClientRect().right
        }""")
        assert gap >= 6, (w, h, gap)
        for panel in ["graph", "table", "calc"]:
            view(panel)
            if not page.locator("#keys").is_visible():
                page.click("#expand")
            page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
            problem = page.evaluate("""() => {
              const center = selector => {
                const box = document.querySelector(selector).getBoundingClientRect()
                return box.y + box.height / 2
              }
              if (document.querySelector('#entry').offsetWidth &&
                  Math.abs(center('#entry') - center('#copy svg')) > 1)
                return 'Copy icon is misaligned'
              const all=[...document.querySelectorAll("header button, #keys button, #entry, #equation, #copy")]
                .filter(b=>b.offsetWidth)
              for(const b of all){
                const r=b.getBoundingClientRect()
                if(r.x<0||r.y<0||r.right>innerWidth+1||r.bottom>innerHeight+1||
                  !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
                  return b.outerHTML
              }
              return null
            }""")
            assert not problem, (w, h, panel, problem)
    resize(390, 844)
    key("clear")
    key("shift")
    key("π")
    key("÷")
    key("2")
    key("equals")
    expect(entry).to_have_value("1.57079632679")
    key("graph")
    key("calc")
    expect(entry).to_have_value("1.57079632679")
    page.goto(url + "/#e=2%2B3*4")
    expect(entry).to_have_value("2+3*4")
    expect(page.locator("#previous")).to_have_text("= 14")
    page.goto(url + "/#v=graph&y1=sin(x)&y2=cos(x)")
    expect(page.locator("#equation")).to_have_value("sin(x)")
    press("ArrowDown")
    expect(page.locator("#equation")).to_have_value("cos(x)")
    page.goto(url + "/guide.html")
    expect(page.locator("h1")).to_have_text("Using Summa")
    expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", "https://summa.page/guide")
    assert not errors, errors
    print(f"Metadata and browser checks passed across {len(sizes)} sizes and 3 views.")


def check_persistence(browser, url):
    context = browser.new_context()
    page = context.new_page()
    page.goto(url)
    page.click("#theme")
    page.get_by_text("Ultraviolet").click()
    page.keyboard.type("12+34=")
    expect(page.locator("#entry")).to_have_value("46")
    page.close()

    # Start a fresh page in the same browser profile.
    page = context.new_page()
    page.goto(url)
    expect(page.locator("html")).to_have_attribute("data-theme", "indigo")
    page.keyboard.press("ArrowUp")
    expect(page.locator("#entry")).to_have_value("12+34")
    page.click("#history")
    expect(page.locator("#contents strong")).to_have_text("46")

    other = context.new_page()
    other.goto(url)
    other.click("#theme")
    other.get_by_text("Glacier").click()
    expect(page.locator("html")).to_have_attribute("data-theme", "ice")
    other.keyboard.type("4^3=")
    expect(page.locator("#contents strong")).to_have_text(["64", "46"])
    other.click("#history")
    other.get_by_text("Clear history").click()
    expect(page.locator("#contents")).to_have_text("No calculations yet")
    other.close()
    page.reload()
    assert page.evaluate("localStorage.getItem('summa-history')") is None
    expect(page.locator("html")).to_have_attribute("data-theme", "ice")

    # Check rollover, then age the oldest row past the retention cutoff.
    page.evaluate("""() => {
        const rows = Array.from({length: 100}, (_, i) => [String(i), i, Date.now()])
        localStorage.setItem('summa-history', JSON.stringify(rows))
    }""")
    page.keyboard.type("10+5=")
    saved = page.evaluate("JSON.parse(localStorage.getItem('summa-history'))")
    assert len(saved) == 100 and saved[0][:2] == ["10+5", 15] and saved[-1][1] == 98
    page.evaluate("""() => {
        const rows = JSON.parse(localStorage.getItem('summa-history'))
        rows.at(-1)[2] -= 30 * 86400000
        rows[0][2] += 30 * 1000
        rows.push(['broken', null, Date.now()])
        localStorage.setItem('summa-history', JSON.stringify(rows))
    }""")
    page.reload()
    page.click("#history")
    expect(page.locator("#contents strong")).to_have_count(99)
    assert page.evaluate("JSON.parse(localStorage.getItem('summa-history')).length") == 99

    page.evaluate("localStorage.setItem('summa-history', 'corrupt')")
    page.reload()
    page.click("#history")
    expect(page.locator("#contents")).to_have_text("No calculations yet")

    # Simulate blocked storage. The calculator and in-memory history still work.
    page.add_init_script("""Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Disabled', 'SecurityError') }
    })""")
    page.reload()
    page.keyboard.type("3+4=")
    page.click("#history")
    expect(page.locator("#contents strong")).to_have_text("7")
    context.close()
    print("Repeat visits, cross-window updates, clearing, retention and storage fallback passed.")


def check_pinch(page):
    """Pinch the graph with two synthetic fingers and read back the window width."""
    box = page.locator("canvas").bounding_box()
    cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    cdp = page.context.new_cdp_session(page)

    def touch(kind, spread):
        points = [] if kind == "touchEnd" else [
            {"x": cx - spread, "y": cy, "id": 1},
            {"x": cx + spread, "y": cy, "id": 2},
        ]
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

    def pinch(start, end):
        touch("touchStart", start)
        for step in range(1, 9):
            touch("touchMove", start + (end - start) * step / 8)
        touch("touchEnd", 0)

    def span():
        page.locator('[data-key="window"]').tap()
        x = float(page.get_by_label("Center x").input_value())
        w = float(page.get_by_label("Width").input_value())
        page.locator("#close").tap()
        return x, w

    _, start = span()
    pinch(40, 120)
    x, zoomed = span()
    assert abs(zoomed - start / 3) < start * 0.02 and abs(x) < 0.05, (start, zoomed, x)
    pinch(120, 40)
    x, restored = span()
    assert abs(restored - start) < start * 0.02 and abs(x) < 0.05, (start, restored, x)


def check_math_print(browser, url):
    """Two-dimensional display: templates, cursor moves, Backspace and taps."""
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    entry, view, keyboard = page.locator("#entry"), page.locator("#entry-view"), page.keyboard
    press = keyboard.press

    def key(action):
        page.locator(f'#keys [data-action="{action}"]').click()

    def cursor():
        return page.evaluate("document.querySelector('#entry').selectionStart")

    # Typing / builds a fraction; the arrow key leaves the denominator.
    keyboard.type("1/2")
    expect(entry).to_have_value("1/(2)")
    expect(view.locator(".frac .num")).to_have_text("1")
    expect(view.locator(".frac .den")).to_have_text("2")
    press("ArrowRight")
    keyboard.type("+3")
    expect(entry).to_have_value("1/(2)+3")
    press("Enter")
    expect(entry).to_have_value("3.5")
    expect(page.locator("#previous .frac")).to_have_count(1)
    # ^ raises the cursor until → or a closing parenthesis.
    press("Escape")
    keyboard.type("2^3+1")
    expect(entry).to_have_value("2^(3+1)")
    expect(view.locator(".sup")).to_have_text("3+1")
    keyboard.type(")*2")
    press("Enter")
    expect(entry).to_have_value("32")
    # The n/d key opens an empty fraction; ↓ and ↑ move between its parts.
    press("Escape")
    key("shift")
    key("/")
    keyboard.type("3")
    key("down")
    keyboard.type("4")
    key("up")
    assert cursor() == 2
    key("down")
    key("right")
    key("+")
    keyboard.type("1")
    expect(entry).to_have_value("(3)/(4)+1")
    press("Enter")
    expect(entry).to_have_value("1.75")
    # Hidden brackets are skipped, so one press crosses into the denominator.
    press("Escape")
    keyboard.type("12/34")
    press("Home")
    for expected in [1, 2, 4, 5, 6, 7]:
        press("ArrowRight")
        assert cursor() == expected, (expected, cursor())
    # Backspace steps into a template, empties it, then removes it.
    press("Escape")
    keyboard.type("5+√(4)")
    for value in ["5+√(4)", "5+√()", "5+"]:
        press("Backspace")
        expect(entry).to_have_value(value)
    press("Escape")
    keyboard.type("sin(30)")
    press("Home")
    press("ArrowRight")
    press("Backspace")
    expect(entry).to_have_value("30")
    # A comma leaves an exponent box, so linear typing still works.
    press("Escape")
    keyboard.type("integral(x^2,0,3)")
    expect(view.locator(".big .upper")).to_have_text("3")
    press("Enter")
    expect(entry).to_have_value("9")
    # The menu shows symbols and inserts every box; the arrows visit them in
    # reading order: lower limit, upper limit, integrand, then out.
    key("more")
    expect(page.locator("dialog .row .math .big")).to_have_count(2)
    expect(page.locator("dialog .row").filter(has_text="solve(").locator(".math")).to_have_count(0)
    page.locator("dialog .row").filter(has_text="integral(").click()
    expect(entry).to_have_value("integral(,,)")
    keyboard.type("0")
    key("right")
    keyboard.type("3")
    key("right")
    keyboard.type("x")
    key("^2")
    key("right")
    keyboard.type("+1")
    expect(entry).to_have_value("integral(x^2,0,3)+1")
    press("Enter")
    expect(entry).to_have_value("10")
    # Tapping an empty box puts the cursor in it.
    press("Escape")
    key("more")
    page.locator("dialog .row").filter(has_text="sigma(").click()
    x, y = page.evaluate("""() => new Promise(done => requestAnimationFrame(() => {
        const r = document.querySelector('#entry-view .upper').getBoundingClientRect()
        done([r.left + r.width / 2, r.top + r.height / 2])
    }))""")
    page.mouse.click(x, y)
    assert cursor() == 8
    press("Escape")
    # Keypad functions close their parenthesis, so → leaves the box.
    key("√(")
    keyboard.type("9")
    key("right")
    keyboard.type("+1")
    expect(entry).to_have_value("√(9)+1")
    # Tapping the drawing puts the cursor next to the nearest character.
    press("Escape")
    keyboard.type("123+456")
    expect(view).to_have_text("123+456")
    x, y = page.evaluate("""() => new Promise(done => requestAnimationFrame(() => {
        const r = document.querySelectorAll('#entry-view .g')[1].getBoundingClientRect()
        done([r.left + r.width * 0.9, r.top + r.height / 2])
    }))""")
    page.mouse.click(x, y)
    assert cursor() == 2
    # A narrower window refits the expression without waiting for a keystroke.
    page.set_viewport_size({"width": 1280, "height": 800})
    keyboard.type("123456789+987654321")
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_function("""() => {
        const v = document.querySelector('#entry-view')
        return v.firstElementChild.offsetWidth <= v.clientWidth
    }""")
    press("Escape")
    page.click("#history")
    expect(page.locator("dialog .row .math .big")).to_have_count(2)
    expect(page.locator("dialog .row").filter(has_text="integral(x^(2),0,3)")).to_have_count(1)
    press("Escape")
    page.goto(url + "/#v=graph&y1=1%2F(1%2Bx%5E(2))")
    expect(page.locator("#equation-view .frac .den .sup")).to_have_text("2")
    assert not errors, errors
    page.close()
    print("Math display, templates and cursor movement passed.")


def check_graph_extras(browser, url):
    """Exact derivatives and answers, constants, shaded integrals, sliders,
    and polar and parametric graphs."""
    context = browser.new_context(viewport={"width": 1100, "height": 760})
    context.grant_permissions(["clipboard-read", "clipboard-write"])
    page = context.new_page()
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    entry, keyboard, trace = page.locator("#entry"), page.keyboard, page.locator("#trace")
    press = keyboard.press

    def key(action):
        page.locator(f'#keys [data-action="{action}"]').click()

    def option(label):
        page.locator("dialog .row").filter(has_text=label).first.click()

    def calc(text):
        press("Escape")
        keyboard.type(text)
        press("Enter")

    def clipboard():
        page.locator("#curve").click()
        option("Share link")
        expect(page.locator("#toast")).to_have_text("Link copied")
        return page.evaluate("navigator.clipboard.readText()")

    # A derivative of a line is its slope, exactly.
    for x in ["0", "1", "80", "-10"]:
        calc(f"deriv(7x,{x})")
        expect(entry).to_have_value("7")
    # Exact answers are drawn as textbook math and kept in history.
    page.click("#format")
    option("Exact")
    expect(page.locator("#format")).to_have_text("EXACT")
    calc("sin(pi/4)")
    expect(entry).to_have_value("√(2)/2")
    expect(page.locator("#entry-view .frac .rad")).to_have_count(1)
    calc("acos(-1)/4")
    expect(entry).to_have_value("π/4")
    page.click("#history")
    expect(page.locator("#contents strong .math").first).to_have_text("π4")
    press("Escape")
    page.click("#format")
    option("Floating")
    # Constants come from the math menu, multiplied by what precedes them.
    press("Escape")
    keyboard.type("2")
    key("more")
    option("Physical constants")
    expect(page.locator("#title")).to_have_text("Constants")
    option("Speed of light")
    expect(entry).to_have_value("2×299792458")
    press("Enter")
    expect(entry).to_have_value("599584916")

    # A calculated integral can be shaded on the graph.
    calc("integral(x^2,0,3)")
    expect(entry).to_have_value("9")
    page.click("#show")
    expect(page.locator("#equation")).to_have_value("x^(2)")
    expect(trace).to_have_text("∫ 0 → 3 = 9")
    expect(page.locator("#shade")).to_have_attribute("aria-pressed", "true")
    page.click("#expand")
    # The ∫ key clears it; pressing it again picks two limits on Y₂.
    key("shift")
    key("shade")
    expect(page.locator("#shade")).to_have_attribute("aria-pressed", "false")
    press("ArrowDown")
    keyboard.type("x")
    page.click("#home")
    page.click("#shade")
    expect(trace).to_contain_text("Lower limit?")
    press("Enter")
    expect(trace).to_contain_text("Upper limit?")
    key("window")
    width = float(page.get_by_label("Width").input_value())
    page.locator("#close").click()
    box = page.locator("canvas").bounding_box()
    page.mouse.click(box["x"] + box["width"] / 2 + 2 * box["width"] / width, box["y"] + 30)
    expect(trace).to_have_text("∫ 0 → 2 = 2")
    # Escape cancels picking without clearing the function.
    page.click("#shade")
    page.click("#shade")
    expect(trace).to_contain_text("Lower limit?")
    press("Escape")
    expect(trace).not_to_contain_text("limit")
    expect(page.locator("#equation")).to_have_value("x")

    # Variables in a curve become sliders, starting at 1.
    keyboard.type("*a+b")
    sliders = page.locator("#sliders .slider")
    expect(sliders).to_have_count(2)
    expect(sliders.nth(0).locator(".name")).to_have_text("a = 1")
    page.locator('#sliders input[aria-label="a"]').fill("2")
    expect(sliders.nth(0).locator(".name")).to_have_text("a = 2")
    sliders.nth(1).locator(".name").click()
    page.get_by_label("Value", exact=True).fill("-3")
    page.get_by_label("Maximum").fill("2π")
    press("Enter")
    expect(page.locator("dialog")).to_be_hidden()
    expect(page.locator("#keys")).to_be_visible()
    expect(sliders.nth(1).locator(".name")).to_have_text("b = -3")
    play = sliders.nth(1).locator(".play")
    play.click()
    expect(play).to_have_attribute("aria-pressed", "true")
    expect(sliders.nth(1).locator(".name")).not_to_have_text("b = -3")
    play.click()
    expect(play).to_have_attribute("aria-pressed", "false")
    sliders.nth(1).locator(".name").click()
    page.get_by_label("Value", exact=True).fill("1")
    press("Enter")
    link = clipboard()
    assert "p=a%3A2%2Cb%3A1" in link, link
    key("shift")
    key("table")
    expect(page.locator("tbody tr").first).to_have_text("-525-9——")
    key("graph")

    # Polar graphs use θ, which the X key enters.
    page.locator("#curve").click()
    option("Polar")
    expect(page.locator("#curve")).to_have_text("r₂")
    expect(page.locator('[data-key="x"] span')).to_have_text("θ")
    expect(page.locator("#equation")).to_have_value("")
    key("1")
    key("−")
    key("sin(")
    key("θ")
    expect(page.locator("#equation")).to_have_value("1−sin(θ)")
    key("trace")
    expect(trace).to_have_text("θ 0   r 1")
    key("right")
    expect(trace).to_contain_text("θ 0.0654498469498")
    key("window")
    expect(page.get_by_label("θ to")).to_have_value("6.28318530718")
    page.get_by_label("θ to").fill("π")
    press("Enter")
    key("trace")
    for _ in range(96):
        key("right")
    expect(trace).to_contain_text("θ 3.14159265359")
    assert "g=pol" in clipboard()

    # Parametric curves are (x, y) pairs in t.
    page.locator("#curve").click()
    option("Parametric")
    expect(page.locator("#curve")).to_have_text("P₂")
    keyboard.type("sin(t)")
    expect(trace).to_have_text("Enter (x, y) in terms of t")
    press("Escape")
    keyboard.type("(cos(t),sin(t))")
    expect(page.locator("#equation-view")).to_have_text("(cos(t),sin(t))")
    key("trace")
    expect(trace).to_have_text("t 0   x 1   y 0")
    key("shift")
    key("shade")
    expect(page.locator("#toast")).to_have_text("Integrals shade function graphs")
    key("shift")
    key("table")
    expect(page.locator("thead th").first).to_have_text("t")
    page.fill("#start", "0")
    expect(page.locator("tbody tr").first.locator("td").nth(2)).to_have_text("(1, 0)")
    key("calc")
    expect(page.locator('[data-key="x"] span')).to_have_text("X")

    # Shared links restore the graph type and slider values.
    page.goto(url + "/#v=graph&g=pol&y1=2sin(3θ)")
    expect(page.locator("#curve")).to_have_text("r₁")
    expect(page.locator("#equation-view")).to_have_text("2sin(3θ)")
    page.goto(url + "/#v=graph&y1=a*x&p=a:2.5")
    page.reload()
    expect(page.locator("#sliders .name")).to_have_text("a = 2.5")
    assert not errors, errors
    context.close()
    print("Exact answers, constants, shaded integrals, sliders, polar and parametric graphs passed.")


def check_touch(browser, url):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    page.set_default_timeout(4000)
    page.goto(url)

    def tap(name):
        page.locator(f'[data-key="{name}"]').tap()

    for key in ["sin", "second", "power", "divide", "6", "close", "enter"]:
        tap(key)
    expect(page.locator("#entry")).to_have_value("0.5")
    tap("graph")
    tap("x")
    tap("square")
    height = page.evaluate("document.querySelector('canvas').clientHeight")
    page.locator("#expand").tap()
    expect(page.locator("#keys")).to_be_hidden()
    page.wait_for_function(f"document.querySelector('canvas').clientHeight > {height} * 1.5")
    page.locator("#expand").tap()
    expect(page.locator("#keys")).to_be_visible()
    page.wait_for_function(f"document.querySelector('canvas').clientHeight === {height}")
    check_pinch(page)
    tap("second")
    tap("graph")
    expect(page.locator("tbody tr").first).to_have_text("-525———")
    tap("home")
    expect(page.locator("#entry")).to_have_value("0.5")
    tap("help")
    expect(page.locator("dialog")).to_be_visible()
    page.close()
    print("Touch input passed in a mobile Chromium viewport.")


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "public"
    handler = partial(QuietHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = p.chromium.launch(executable_path=shutil.which("chromium"))
        url = f"http://127.0.0.1:{server.server_port}"
        check(browser.new_page(), url)
        check_touch(browser, url)
        check_math_print(browser, url)
        check_graph_extras(browser, url)
        check_persistence(browser, url)
        browser.close()
        server.shutdown()
