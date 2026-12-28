"""Render decorative fixtures; none of these SVGs is experimental or patient data."""
from pathlib import Path
from math import sin, cos, exp, pi, radians
from random import Random

P=Path(__file__).resolve().parents[1]/"public"/"ps"
def render(i,title,tag,color,mark):
    doc=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 380" width="640" height="380" fill="none">
<title>{title} · concept illustration</title>
<defs>
 <radialGradient id="field"><stop stop-color="#213758"/><stop offset="1" stop-color="#07111e"/></radialGradient>
 <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" stroke="#758eb8" stroke-opacity=".20" stroke-width=".7"/></pattern>
 <linearGradient id="fill" x2="1" y2="1"><stop stop-color="{color}" stop-opacity=".30"/><stop offset="1" stop-color="{color}" stop-opacity=".045"/></linearGradient>
</defs><rect width="640" height="380" fill="url(#field)"/>
<rect x="24" y="42" width="592" height="292" rx="12" fill="url(#grid)" stroke="#45617e" stroke-width=".8"/>
<path d="M37 91V55H73 M567 55H603V91 M37 284v37H73 M603 284v37H567" stroke="{color}" opacity=".55"/>
<g color="{color}" font-family="ui-monospace,monospace">{mark}</g>
<text fill="#adc3df" x="28" y="27" font-family="monospace" font-size="13">{title.upper()}</text><text fill="{color}" x="612" y="27" text-anchor="end" font-family="monospace" font-size="12">0{i} / CONCEPT</text>
<text fill="#adc3df" x="29" y="359" font-family="monospace" font-size="12">{tag}</text>
</svg>'''
    (P/f"optical-project-{i}.svg").write_text(doc,encoding="utf-8")
def stroke(d, extra=''):
    return f'<path d="{d}" stroke="currentColor" stroke-width="1.7" {extra}/>'
def circle(x,y,r,extra=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" stroke="currentColor" {extra}/>'
def text(x,y,content):
    return f'<text x="{x}" y="{y}" fill="#aac6e3" font-size="12">{content}</text>'
# CT: a fan-beam view and an independently illustrated sinogram.
d=circle(211,183,94,'opacity=".34" stroke-dasharray="3 5"')+circle(211,183,54,'fill="url(#fill)"')+circle(230,168,12,'opacity=".67"')+circle(195,196,10,'opacity=".62"')
for k in range(11):
    theta=radians(-62+k*12.4)
    d+=stroke(f'M94 187L{211+92*cos(theta):.1f} {183+92*sin(theta):.1f}',f'opacity="{.18+(.24 if k in (0,5,10) else 0)}"')
d+=circle(94,187,5,'fill="currentColor"')+stroke('M351 100v153h244','opacity=".73"')
for z in range(6):
    arr=[(351+2.36*i,172+24*sin(i*.053+z*.46)+z*9) for i in range(101)]
    d+=stroke('M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in arr),f'opacity="{.62-z*.067}"')
render(1,'CTPhysics','FAN BEAM  /  SINOGRAM','#6dddee',d+text(105,302,'PROJECTION GEOMETRY')+text(396,279,'PROJECTION SPACE'))
# MR sequence: schematic RF, gradient and readout event lanes.
d=''
for k,name in enumerate(['RF','Gx','ADC']):
    y=105+k*71
    d+=text(65,y+4,name)+stroke(f'M111 {y}H577','opacity=".30"')
    if k==0:
        points=[(115+2.1*i,y-32*exp(-((i-55)/17)**2)*cos(i*.48)-28*exp(-((i-156)/17)**2)*cos(i*.59)) for i in range(220)]
        d+=stroke('M'+' L'.join(f'{x:.1f} {v:.1f}' for x,v in points))
    if k==1:
        d+=stroke(f'M151 {y}v-24h65v24h62v27h73v-27h61v-24h68v24')
    if k==2:
        for x in range(355,475,8):d+=stroke(f'M{x} {y-14}v28','opacity=".68"')
d+=stroke('M111 280H578m-7-5 7 5-7 5','opacity=".57"')
render(2,'MRQLab','TIME EVENT GRAPH  /  SEQUENCE SKETCH','#85aaff',d+text(521,304,'TIME →'))
# Segmentation: an abstract image cross section, not patient imagery.
d=''
for x in (208,437):
    d+=f'<ellipse cx="{x}" cy="181" rx="94" ry="78" stroke="#668db2" fill="#111e30"/>'
    for t in range(6):
        d+=f'<ellipse cx="{x+t%3*5}" cy="{180+t%4*3}" rx="{83-t*11}" ry="{65-t*8}" stroke="#668db2" opacity=".22"/>'
    d+=stroke(f'M{x-58} 184 C{x-55} 151 {x-34} 156 {x-20} 144 C{x+11} 128 {x+43} 158 {x+49} 185 C{x+44} 209 {x+28} 219 {x-8} 209 C{x-30} 205 {x-53} 211 {x-58} 184 Z','fill="url(#fill)" opacity=".88"')
d+=stroke('M308 182h31m-9-8 9 8-9 8')+circle(453,198,4,'fill="currentColor"')
render(4,'BodyDonor','SYNTHETIC MASK  /  VERSIONED REVISION','#a991ff',d+text(163,290,'BASE MASK')+text(384,290,'REVISED MASK'))
# Thermometry: localized analytic heat field.
d='<rect x="157" y="70" width="322" height="240" rx="8" fill="#111d31" stroke="#6a85a7"/>'
for k in range(11):
    y=75+k*23
    if y<310:d+=stroke(f'M160 {y}H477','opacity=".10"')
for k in range(14):
    x=162+k*24
    if x<480:d+=stroke(f'M{x} 74V307','opacity=".10"')
for k in range(16,0,-1):
    r=6+5*k
    d+=f'<ellipse cx="335" cy="177" rx="{r:.1f}" ry="{.69*r:.1f}" transform="rotate(-19 335 177)" fill="#f57668" fill-opacity="{.041+(16-k)*.005:.3f}" stroke="currentColor" stroke-opacity=".29"/>'
d+=stroke('M318 177h34m-17-16v32','opacity=".84"')
render(5,'Thermostat','SYNTHETIC THERMAL FIELD  /  PHASE-BASED MR','#ff9b78',d)
# Benchmark harness: schematic panel of parallel model runs.
rng=Random(1337)
d=''
for k in range(4):
    y=80+k*54
    d+=f'<rect x="126" y="{y}" width="391" height="38" rx="5" fill="#0a1828" stroke="#435873"/>'
    d+=text(141,y+23,f'T0{k+1}')
    for j in range(9):
        v=rng.uniform(.20,.78)
        d+=f'<rect x="{195+32*j}" y="{y+9}" width="20" height="20" rx="3" fill="currentColor" opacity="{v:.3f}"/>'
d+=stroke('M526 99h38v158h-38','opacity=".62"')+stroke('M564 178h27')
render(6,'philharmonie','BENCHMARK LANES  /  SCHEMATIC','#8fecba',d)
