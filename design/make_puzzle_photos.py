"""Рисует четыре картинки-заглушки для «Головоломки» (src/features/puzzle/img/*.webp).
Это временные рисунки: настоящие фотографии загружаются в редакторе («Головоломка»).
Запуск из папки gift:  python3 design/make_puzzle_photos.py   (нужны playwright и Pillow)."""
import base64, io, math, random
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src/features/puzzle/img"
CAT = (ROOT / "src/features/cat/img/neutral.png").read_bytes()
CAT_URI = "data:image/png;base64," + base64.b64encode(CAT).decode()

def rnd(seed):
    r = random.Random(seed)
    return r

def snow(seed, n, y0=0, y1=1000, rmin=2, rmax=6, op=.9):
    r = rnd(seed)
    return "".join(f'<circle cx="{r.uniform(0,1000):.0f}" cy="{r.uniform(y0,y1):.0f}" r="{r.uniform(rmin,rmax):.1f}" fill="#fff" opacity="{r.uniform(.45,op):.2f}"/>' for _ in range(n))

def pine(x, y, k, body="#2f5b60", snowc="#f3f7ff"):
    tiers = ""
    for i in range(4):
        w = (70 - i * 13) * k; top = y - (150 - i * 30) * k; base = y - (60 - i * 30) * k + 40 * k * 0
        yy = y - i * 44 * k
        tiers += f'<path d="M{x} {yy-110*k} L{x+w} {yy-8*k} L{x-w} {yy-8*k}Z" fill="{body}"/>'
        tiers += f'<path d="M{x} {yy-110*k} L{x+w*.55} {yy-48*k} Q{x} {yy-30*k} {x-w*.55} {yy-48*k}Z" fill="{snowc}" opacity=".92"/>'
    return f'<rect x="{x-8*k}" y="{y}" width="{16*k}" height="{30*k}" fill="#5b3f46"/>' + tiers

def scene_house():
    stars = "".join(f'<circle cx="{r[0]}" cy="{r[1]}" r="{r[2]}" fill="#fff6d8" opacity="{r[3]}"/>' for r in [(random.Random(i).randint(20,980), random.Random(i+99).randint(20,420), random.Random(i+7).choice([1.6,2.4,3.2]), .85) for i in range(70)])
    windows = "".join(f'<rect x="{x}" y="{y}" width="58" height="66" rx="5" fill="#ffd27a"/><path d="M{x+29} {y}v66M{x} {y+33}h58" stroke="#8a5a44" stroke-width="5"/><rect x="{x-4}" y="{y+64}" width="66" height="9" fill="#f6efe6"/>' for x, y in [(395, 585), (545, 585)])
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#272f66"/><stop offset=".55" stop-color="#6b79b3"/><stop offset="1" stop-color="#d4c3e4"/></linearGradient>
<radialGradient id="g" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d8" stop-opacity=".55"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient></defs>
<rect width="1000" height="1000" fill="url(#s)"/>{stars}
<circle cx="760" cy="200" r="190" fill="url(#g)"/><circle cx="760" cy="200" r="78" fill="#fff6d8"/><circle cx="738" cy="182" r="14" fill="#efe2bd"/><circle cx="785" cy="226" r="10" fill="#efe2bd"/>
<path d="M0 560 Q200 470 420 540 T1000 500 V1000 H0Z" fill="#a8b6dc"/>
<path d="M0 650 Q250 580 520 640 T1000 610 V1000 H0Z" fill="#dfe8f6"/>
<path d="M0 780 Q300 720 600 770 T1000 740 V1000 H0Z" fill="#fbfdff"/>
{pine(120,700,1.35)}{pine(230,730,.9)}{pine(880,690,1.5)}{pine(790,740,.85)}
<g transform="translate(0 40)"><rect x="350" y="560" width="300" height="200" fill="#8b5d63"/><path d="M325 570 L500 440 L675 570Z" fill="#5a4670"/><path d="M325 570 L500 440 L560 482 Q500 520 440 505 Q380 500 325 570Z" fill="#fbfdff" opacity=".95"/><path d="M322 572 L678 572 L678 590 L322 590Z" fill="#fbfdff"/>
<rect x="590" y="455" width="40" height="80" fill="#6d4a58"/><rect x="584" y="445" width="52" height="16" fill="#fbfdff"/>{windows}<rect x="468" y="660" width="64" height="100" rx="30 30 0 0" fill="#6a3d52"/><circle cx="518" cy="715" r="5" fill="#f2c879"/></g>
<g opacity=".8"><circle cx="618" cy="470" r="22" fill="#fff" opacity=".5"/><circle cx="640" cy="425" r="30" fill="#fff" opacity=".4"/><circle cx="672" cy="372" r="38" fill="#fff" opacity=".3"/></g>
<g stroke="#b99a8c" stroke-width="9" stroke-linecap="round">{"".join(f'<path d="M{x} 840 v-60"/>' for x in range(30,990,50))}<path d="M20 805H990M20 835H990"/></g>
<g fill="#fff">{"".join(f'<ellipse cx="{x}" cy="780" rx="12" ry="7"/>' for x in range(30,990,50))}</g>
<path d="M0 860 Q300 820 560 860 T1000 850 V1000 H0Z" fill="#fbfdff"/>
{snow(3,160,0,1000)}
</svg>'''

def ball(x, y, r, c):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/><path d="M{x-r*.5} {y-r*.4} a{r*.7} {r*.7} 0 0 1 {r*.6} {-r*.3}" stroke="#fff" stroke-opacity=".7" stroke-width="{max(2,r/5)}" fill="none" stroke-linecap="round"/><rect x="{x-r*.25}" y="{y-r-9}" width="{r*.5}" height="10" fill="#d8b46a"/>'

def gift(x, y, w, h, c, rb):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{c}"/><rect x="{x+w/2-9}" y="{y}" width="18" height="{h}" fill="{rb}"/><rect x="{x}" y="{y+h*.28}" width="{w}" height="14" fill="{rb}" opacity=".9"/><path d="M{x+w/2} {y} c-40-40-62-4-8 2 M{x+w/2} {y} c40-40 62-4 8 2" stroke="{rb}" stroke-width="12" fill="none" stroke-linecap="round"/>'

def scene_tree():
    tiers = ""
    cols = ["#5f8a8c", "#6b9997", "#78a8a3", "#87b6b0", "#99c4be"]
    for i, (top, base, half) in enumerate([(430, 800, 300), (330, 690, 255), (240, 580, 210), (160, 470, 165), (95, 360, 120)]):
        tiers += f'<path d="M500 {top} C{500+half*.25} {top+(base-top)*.45} {500+half*.7} {base-60} {500+half} {base} Q{500+half*.5} {base+36} 500 {base} Q{500-half*.5} {base+36} {500-half} {base} C{500-half*.7} {base-60} {500-half*.25} {top+(base-top)*.45} 500 {top}Z" fill="{cols[i]}" stroke="#4f7579" stroke-width="5"/>'
        tiers += f'<path d="M{500-half+14} {base-4} q40 -22 90 -16 M{500+half-14} {base-4} q-40 -22 -90 -16" stroke="#fbf8ff" stroke-width="12" fill="none" stroke-linecap="round"/>'
    gar = ""
    for k, (a, b, c) in enumerate([((410, 220), (500, 300), (590, 230)), ((350, 340), (500, 440), (650, 350)), ((290, 470), (500, 590), (710, 480)), ((230, 610), (500, 740), (770, 620))]):
        gar += f'<path d="M{a[0]} {a[1]} Q{b[0]} {b[1]} {c[0]} {c[1]}" stroke="#f4f0ff" stroke-width="4" fill="none"/>'
        for i in range(7 + k * 2):
            t = (i + .5) / (7 + k * 2); x = (1-t)**2*a[0]+2*(1-t)*t*b[0]+t*t*c[0]; y = (1-t)**2*a[1]+2*(1-t)*t*b[1]+t*t*c[1]+6
            col = ["#ffe9a8", "#ffc3de", "#e2d2ff", "#d3efff"][(i + k) % 4]
            gar += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="17" fill="{col}" opacity=".3"/><circle cx="{x:.0f}" cy="{y:.0f}" r="8" fill="{col}"/>'
    balls = "".join(ball(x, y, r, c) for x, y, r, c in [(500,300,22,"#f29cc0"),(430,400,24,"#9b82dc"),(585,420,22,"#8fc6ee"),(380,520,26,"#f6c4da"),(500,520,24,"#f2c879"),(630,545,26,"#d5a6e6"),(330,670,28,"#9b82dc"),(450,650,25,"#f29cc0"),(560,670,27,"#8fc6ee"),(690,680,28,"#f6c4da"),(250,760,24,"#f2c879"),(790,760,24,"#9b82dc")])
    star = '<path d="M500 20 L526 80 L592 86 L542 130 L558 196 L500 162 L442 196 L458 130 L408 86 L474 80Z" fill="#ffe29a" stroke="#c9914f" stroke-width="6" stroke-linejoin="round"/>'
    gifts = gift(150, 840, 140, 110, "#cdb4f0", "#fff") + gift(300, 880, 100, 80, "#f7bcd6", "#fbf4ea") + gift(640, 850, 150, 120, "#bcdcf7", "#fff") + gift(810, 890, 120, 70, "#f2c879", "#fbf4ea")
    stripes = "".join(f'<rect x="{x}" y="0" width="50" height="720" fill="#fff" opacity=".12"/>' for x in range(0, 1000, 100))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6d3df"/><stop offset="1" stop-color="#bda0b8"/></linearGradient>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6270"/><stop offset="1" stop-color="#c0928a"/></linearGradient>
<radialGradient id="l" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient></defs>
<rect width="1000" height="1000" fill="url(#w)"/>{stripes}<rect y="720" width="1000" height="280" fill="url(#f)"/>{"".join(f'<path d="M{500+(i-10)*90} 720 L{500+(i-10)*360} 1000" stroke="#6f4a5c" stroke-opacity=".45" stroke-width="3"/>' for i in range(21))}
<path d="M0 716H1000V730H0Z" fill="#f6e9e2"/>
<ellipse cx="500" cy="905" rx="470" ry="80" fill="#8e3b59" opacity=".88"/><ellipse cx="500" cy="905" rx="420" ry="64" fill="none" stroke="#f3dcd8" stroke-width="5" stroke-dasharray="3 14" stroke-linecap="round"/><ellipse cx="500" cy="905" rx="370" ry="52" fill="#eed6d8"/>
<circle cx="500" cy="480" r="470" fill="url(#l)"/>
<rect x="470" y="800" width="60" height="100" fill="#9a7391"/>
{tiers}{gar}{balls}{star}{gifts}
<g fill="#4f7a72"><path d="M0 18 Q250 90 500 18 T1000 18" stroke="#4f7a72" stroke-width="14" fill="none"/></g>
{"".join(f'<circle cx="{x}" cy="{y}" r="9" fill="#ffe2a0"/><circle cx="{x}" cy="{y}" r="22" fill="#ffe2a0" opacity=".3"/>' for x, y in [(120,56),(300,76),(500,60),(700,76),(880,56)])}
</svg>'''

def scene_cat():
    logs = "".join(f'<circle cx="{x}" cy="{y}" r="34" fill="#7a4f3c"/><circle cx="{x}" cy="{y}" r="22" fill="#d9ab83"/><circle cx="{x}" cy="{y}" r="9" fill="none" stroke="#a87455" stroke-width="3"/>' for x, y in [(880,825),(940,800),(990,835)])
    bricks = "".join(f'<rect x="{560+(i%6)*62+(i//6%2)*18}" y="{490+(i//6)*38}" width="58" height="34" rx="3" fill="{"#6d3c45" if i%3 else "#7c4850"}" opacity=".8"/>' for i in range(30))
    flame = lambda d, f, dl: f'<path d="{d}" fill="{f}"><animate attributeName="opacity" values="1;.9;1" dur="1s"/></path>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6d3df"/><stop offset="1" stop-color="#c8aec3"/></linearGradient>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6270"/><stop offset="1" stop-color="#c0928a"/></linearGradient>
<linearGradient id="st" x1="0" x2="1"><stop offset="0" stop-color="#d9c6c6"/><stop offset=".2" stop-color="#f6ece4"/><stop offset=".8" stop-color="#efe2dc"/><stop offset="1" stop-color="#c4aeb4"/></linearGradient>
<radialGradient id="warm" cx=".78" cy=".62" r=".6"><stop offset="0" stop-color="#ffb46a" stop-opacity=".6"/><stop offset="1" stop-color="#ffb46a" stop-opacity="0"/></radialGradient></defs>
<rect width="1000" height="1000" fill="url(#w)"/>{"".join(f'<rect x="{x}" width="46" height="700" fill="#fff" opacity=".12"/>' for x in range(0,1000,92))}
<rect y="700" width="1000" height="300" fill="url(#f)"/>{"".join(f'<path d="M{500+(i-10)*90} 700 L{500+(i-10)*340} 1000" stroke="#6f4a5c" stroke-opacity=".45" stroke-width="3"/>' for i in range(21))}
<rect y="696" width="1000" height="14" fill="#f6e9e2"/>
<g transform="translate(0 0)"><path d="M500 140 q60 -20 120 0 t120 0" fill="none" stroke="#4f7a72" stroke-width="0"/></g>
<rect x="520" y="380" width="460" height="330" fill="url(#st)"/><rect x="500" y="352" width="500" height="30" fill="#fbf4ea"/><rect x="510" y="382" width="480" height="20" fill="#d6c0c2"/>
<path d="M560 710 V520 q170 -140 340 0 V710Z" fill="#3a2433"/>{bricks}
<path d="M560 710 V520 q170 -140 340 0 V710Z" fill="#ff9a50" opacity=".28"/>
<path d="M600 700 c-20 -80 40 -100 30 -180 55 40 55 80 50 105 25 -15 20 -50 20 -50 60 50 35 100 30 125Z" fill="#e8703f"/>
<path d="M680 700 c-40 -90 40 -130 30 -230 75 65 50 110 80 145 20 -20 20 -50 20 -50 40 60 20 110 -15 135Z" fill="#f08a45"/>
<path d="M650 700 c-15 -60 45 -75 42 -135 50 45 30 75 60 85 15 -15 17 -35 17 -35 25 40 10 70 -10 85Z" fill="#ffc25f"/>
<path d="M700 700 c-15 -40 25 -55 30 -95 40 35 50 70 20 95Z" fill="#ffefb0"/>
<path d="M590 690 l240 36 M600 726 l236 -40" stroke="#5a3529" stroke-width="30" stroke-linecap="round"/>
<path d="M520 380 Q700 480 900 380 Q950 400 980 372" fill="none" stroke="#4f7a72" stroke-width="26" stroke-linecap="round"/><path d="M530 384 Q700 470 900 384" fill="none" stroke="#78a8a3" stroke-width="12" stroke-dasharray="3 14" stroke-linecap="round"/>
{"".join(f'<circle cx="{x}" cy="{y}" r="11" fill="#b4466b"/>' for x, y in [(600,430),(680,448),(760,440),(840,430)])}
{"".join(f'<g><circle cx="{x+10}" cy="{352-h-22}" r="30" fill="#ffd98a" opacity=".3"/><rect x="{x}" y="{352-h}" width="20" height="{h}" fill="#fff6e6"/><path d="M{x+10} {352-h-30} q14 20 0 28 q-14 -8 0 -28Z" fill="#ffb347"/></g>' for x, h in [(540,70),(580,52),(920,60),(955,76)])}
<g transform="translate(700 400)"><path d="M0 0h48v90q0 16 -16 28l-22 14q-18 8 -24 -8t12 -26l8 -8Z" fill="#a8436a"/><path d="M-2 -6h52v22H-2Z" fill="#fbf4ea"/></g>
<rect width="1000" height="1000" fill="url(#warm)"/>
<ellipse cx="320" cy="850" rx="330" ry="90" fill="#8e3b59" opacity=".9"/><ellipse cx="320" cy="850" rx="290" ry="72" fill="none" stroke="#f3dcd8" stroke-width="6" stroke-dasharray="3 16" stroke-linecap="round"/><ellipse cx="320" cy="850" rx="250" ry="58" fill="#eed6d8"/>
<ellipse cx="320" cy="842" rx="170" ry="26" fill="#3d2440" opacity=".22"/>
<image href="{CAT_URI}" x="130" y="465" width="400" height="378" style="image-rendering:pixelated"/>
<g><path d="M80 120 Q350 250 600 110" fill="none" stroke="#4f7a72" stroke-width="16"/><g>{"".join(f'<circle cx="{x}" cy="{y}" r="10" fill="#ffe2a0"/><circle cx="{x}" cy="{y}" r="26" fill="#ffe2a0" opacity=".3"/>' for x,y in [(190,164),(340,198),(480,170)])}</g></g>
<g>{logs}</g><path d="M850 840 h140 l-18 90 h-110Z" fill="#b58a6c"/><path d="M856 870h128M860 900h120" stroke="#8c6650" stroke-width="5"/>
{snow(11,40,0,0)}
</svg>'''

def lily(cx, cy, rot, s, c1, c2):
    petals = ""
    for i in range(6):
        a = rot + i * 60
        petals += f'<g transform="rotate({a} {cx} {cy})"><path d="M{cx} {cy} C{cx+30*s} {cy-30*s} {cx+28*s} {cy-100*s} {cx} {cy-135*s} C{cx-28*s} {cy-100*s} {cx-30*s} {cy-30*s} {cx} {cy}Z" fill="{c1 if i%2 else c2}" stroke="#b98cc4" stroke-width="3"/><path d="M{cx} {cy-14*s} Q{cx+3*s} {cy-70*s} {cx} {cy-118*s}" stroke="#a873b8" stroke-width="3" fill="none"/>' + "".join(f'<circle cx="{cx+dx*s}" cy="{cy-dy*s}" r="{2.6*s}" fill="#a873b8"/>' for dx, dy in [(-9,40),(8,52),(-3,70),(10,34)]) + "</g>"
    stamens = "".join(f'<g transform="rotate({rot+i*60+30} {cx} {cy})"><path d="M{cx} {cy} L{cx} {cy-62*s}" stroke="#d8b46a" stroke-width="{3*s}"/><ellipse cx="{cx}" cy="{cy-66*s}" rx="{5*s}" ry="{11*s}" fill="#e08a4a"/></g>' for i in range(3))
    return petals + stamens + f'<circle cx="{cx}" cy="{cy}" r="{9*s}" fill="#e9d56a"/>'

def scene_lilies():
    stems = "".join(f'<path d="M{x} {y} C{x+dx} {y+160} {500+dx/3} 640 {500+k*18} 760" stroke="#4f8a63" stroke-width="12" fill="none" stroke-linecap="round"/>' for x, y, dx, k in [(500,340,0,0),(330,470,-40,-1),(690,450,40,1),(250,600,-30,-2),(760,610,40,2)])
    leaves = "".join(f'<path d="M{x} {y} q{dx} -70 {dx*2} 0 q{-dx} 40 {-dx*2} 0Z" fill="#6aa97a" transform="rotate({r} {x} {y})"/>' for x, y, dx, r in [(470,650,60,-30),(540,620,60,25),(420,570,50,-55),(590,560,50,50),(380,700,55,-70),(630,690,55,70)])
    flowers = lily(500, 340, 10, 1.08, "#f7bcd6", "#fdeaf3") + lily(330, 470, 40, .95, "#cdb4f0", "#efe6fb") + lily(690, 450, 0, .95, "#bcdcf7", "#e3f1fc") + lily(250, 600, 20, .78, "#fdeaf3", "#f7bcd6") + lily(760, 610, 50, .78, "#efe6fb", "#cdb4f0")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6cdea"/><stop offset=".55" stop-color="#f3e2ea"/><stop offset="1" stop-color="#fbf3e8"/></linearGradient>
<linearGradient id="v" x1="0" x2="1"><stop offset="0" stop-color="#9c82cc"/><stop offset=".45" stop-color="#cfc0ec"/><stop offset="1" stop-color="#8870ba"/></linearGradient></defs>
<rect width="1000" height="1000" fill="url(#s)"/>
{"".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" opacity=".35"/>' for x, y, r in [(120,160,90),(860,120,70),(900,360,50),(80,420,60),(520,80,50)])}
<rect y="860" width="1000" height="140" fill="#fbf8ff"/><path d="M0 860 Q250 820 500 860 T1000 850 V1000 H0Z" fill="#fff"/>
<ellipse cx="500" cy="905" rx="250" ry="34" fill="#4b3650" opacity=".18"/>
{stems}{leaves}
<path d="M395 750 H605 Q630 760 626 800 Q600 905 500 912 Q400 905 374 800 Q370 760 395 750Z" fill="url(#v)" stroke="#6f58a3" stroke-width="5"/>
<path d="M382 788 H618 M390 830 H610" stroke="#fbf4ea" stroke-width="9" stroke-dasharray="2 16" stroke-linecap="round"/>
<path d="M395 750 H605" stroke="#6f58a3" stroke-width="12" stroke-linecap="round"/>
<path d="M455 760 Q500 800 545 760 Q500 740 455 760Z" fill="#c96f8c"/><path d="M470 770 l-50 90 M530 770 l50 90" stroke="#c96f8c" stroke-width="12" stroke-linecap="round"/>
{flowers}
{"".join(f'<g transform="translate({x} {y}) scale({s})" stroke="#bcdcf7" stroke-width="5" stroke-linecap="round"><path d="M0-22v44M-19-11l38 22M19-11l-38 22"/></g>' for x, y, s in [(110,300,1.2),(890,260,1),(130,700,.9),(880,740,1.3),(60,520,.7),(940,520,.8)])}
{snow(5,90,0,1000,2,5,.8)}
</svg>'''

SCENES = {"house": scene_house, "tree": scene_tree, "cat": scene_cat, "lilies": scene_lilies}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1100, "height": 1100})
        for name, fn in SCENES.items():
            pg.set_content(f'<body style="margin:0;background:#fff"><div style="width:1100px;height:1100px">{fn()}</div></body>')
            pg.evaluate("document.querySelector('svg').setAttribute('width','1100');document.querySelector('svg').setAttribute('height','1100')")
            pg.wait_for_timeout(200)
            png = pg.screenshot(clip={"x": 0, "y": 0, "width": 1100, "height": 1100})
            im = Image.open(io.BytesIO(png)).convert("RGB").resize((1024, 1024), Image.LANCZOS)
            im.save(OUT / f"{name}.webp", "WEBP", quality=86, method=6)
            print(name, (OUT / f"{name}.webp").stat().st_size)
        b.close()
