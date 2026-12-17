#!/usr/bin/env python3
"""Toshi Drawing Desk: sliding gate generator v1.0 (17-12-2026)

Prompt -> parameters -> DXF (AutoCAD) + PDF (A3, title block) + BOM/cut-list Excel + STEP 3D (SolidWorks) + params JSON.
PRELIMINARY drawings for quotation / concept only. Wind load, foundation and safety (EN 12453 / EN 13241) are checked by an engineer.

Usage:
  python sliding_gate.py --opening 4000 --height 1800 [--frame 50x50x2] [--bar 25x25x1.6] [--pitch 120]
                         [--midrails 1] [--overlap 200] [--clearance 80] [--material "MS painted"]
                         [--dwg TOSHI-GATE-SL-4018] [--rev A] [--project "..."] [--client "..."] [--out DIR]
  python sliding_gate.py --params my_gate.params.json [--out DIR]   (re-make from a saved params file)
Needs: ezdxf, pymupdf, openpyxl (cadquery optional: STEP). Install once: bash scripts/drawing/setup.sh
"""
import argparse, json, math, os, sys, datetime

VERSION = 'sliding_gate.py v1.0 (17-12-2026)'
STEEL = 7.85e-3  # kg per (mm2 * m)


def shs_kgm(a, t):
    """Square hollow section a x a x t (mm) -> kg/m (mean-line formula, approx +-3 %)."""
    return round(4 * (a - t) * t * STEEL, 3)


def parse_sec(s):
    p = [float(x) for x in str(s).lower().replace('*', 'x').split('x')]
    if len(p) == 2:
        p = [p[0], p[0], p[1]]
    if len(p) != 3 or p[0] != p[1]:
        raise SystemExit('Section must look like 50x50x2 (square hollow section)')
    return p[0], p[2]


def today_ist():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).strftime('%d-%m-%Y')


def build(P):
    """Geometry + BOM from parameters (all mm)."""
    W, H = P['opening'], P['height']
    a, t = parse_sec(P['frame'])
    b, tb = parse_sec(P['bar'])
    L = W + P['overlap']                      # leaf length
    y0 = P['clearance']                       # underside of bottom rail above ground
    fh = H - y0                               # frame height
    if fh < 4 * a or L < 6 * a:
        raise SystemExit('Size too small for this frame section')
    members = []                              # (name, section, x, y, w, h) rectangles in elevation
    members.append(('Bottom rail', 'frame', 0, y0, L, a))
    members.append(('Top rail', 'frame', 0, H - a, L, a))
    members.append(('End stile', 'frame', 0, y0 + a, a, fh - 2 * a))
    members.append(('End stile', 'frame', L - a, y0 + a, a, fh - 2 * a))
    m = int(P['midrails'])
    for i in range(m):
        yc = y0 + fh * (i + 1) / (m + 1)
        members.append(('Mid rail', 'frame', a, yc - a / 2, L - 2 * a, a))
    inner = L - 2 * a
    n = int((inner - b) // P['pitch']) + 1
    x_first = a + (inner - (n - 1) * P['pitch'] - b) / 2
    bar_len = fh - 2 * a
    for i in range(n):
        members.append(('Vertical bar', 'bar', x_first + i * P['pitch'], y0 + a, b, bar_len))
    gap = P['pitch'] - b
    wheels = [300, L - 300]
    track = 2 * L
    kf, kb = shs_kgm(a, t), shs_kgm(b, tb)
    bom = [
        ('Top + bottom rail', 'SHS %gx%gx%g' % (a, a, t), 2, L, kf),
        ('End stile', 'SHS %gx%gx%g' % (a, a, t), 2, fh - 2 * a, kf),
    ]
    if m:
        bom.append(('Mid rail', 'SHS %gx%gx%g' % (a, a, t), m, L - 2 * a, kf))
    bom.append(('Vertical bar', 'SHS %gx%gx%g' % (b, b, tb), n, bar_len, kb))
    hw = [('V-groove wheel with bracket', 'Ø%g' % P['wheel'], 2), ('Guide roller set (top)', 'on post', 1),
          ('Ground track (V-angle / round bar)', 'length %g' % track, 1), ('End stopper', '-', 2), ('Gate stopper / catcher', '-', 1)]
    steel = sum(q * l / 1000 * k for _, _, q, l, k in bom)
    return dict(L=L, y0=y0, fh=fh, a=a, t=t, b=b, tb=tb, n=n, gap=gap, members=members, wheels=wheels, track=track,
                bom=bom, hw=hw, steel=round(steel, 1), kf=kf, kb=kb)


def pick_scale(L, H):
    for s in (10, 15, 20, 25, 30, 40, 50, 75, 100):  # gate area on A3: 270 x 190 mm (notes column right, title block below)
        if (L + 700) / s <= 270 and (H + 700) / s <= 190:
            return s
    return 100


def bx_notes(S, L):
    return max(L + 25 * S, -30 * S + 295 * S)


def make_dxf(P, G, path):
    import ezdxf
    from ezdxf.enums import TextEntityAlignment
    S = pick_scale(G['L'], P['height'])
    doc = ezdxf.new('R2013', setup=True)
    doc.units = 6  # mm
    for name, col in (('FRAME', 7), ('BARS', 8), ('HW', 5), ('DIM', 1), ('TITLE', 7), ('NOTES', 3), ('BORDER', 7)):
        doc.layers.add(name, color=col)
    ds = doc.dimstyles.new('TOSHI')
    ds.dxf.dimtxt = 2.5 * S; ds.dxf.dimasz = 2.5 * S; ds.dxf.dimexe = 1.5 * S; ds.dxf.dimexo = 1 * S
    ds.dxf.dimgap = 0.8 * S; ds.dxf.dimdec = 0; ds.dxf.dimtad = 1; ds.dxf.dimclrt = 1; ds.dxf.dimclrd = 1; ds.dxf.dimclre = 1
    msp = doc.modelspace()

    def rect(x, y, w, h, layer):
        msp.add_lwpolyline([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], close=True, dxfattribs={'layer': layer})

    def text(s, x, y, h, layer='NOTES', color=None, align=TextEntityAlignment.BOTTOM_LEFT):
        e = msp.add_text(s, height=h, dxfattribs={'layer': layer, **({'color': color} if color else {})})
        e.set_placement((x, y), align=align)
        return e

    L, H, y0, a = G['L'], P['height'], G['y0'], G['a']
    for nm, sec, x, y, w, h in G['members']:
        rect(x, y, w, h, 'FRAME' if sec == 'frame' else 'BARS')
    for wx in G['wheels']:
        msp.add_circle((wx, P['wheel'] / 2), P['wheel'] / 2, dxfattribs={'layer': 'HW'})
        msp.add_line((wx, P['wheel'] / 2), (wx, y0), dxfattribs={'layer': 'HW'})
    # ground + track (gate closed position, travel to the left)
    bx0, by0 = -30 * S, H / 2 + 5 * S - 168.5 * S  # A3 border at 1:S, gate centred above the title block (ground line at y = 0)
    BW, BH = 420 * S, 297 * S
    msp.add_line((bx0 + 5 * S, 0), (L + 300, 0), dxfattribs={'layer': 'HW'})
    text('GROUND / TRACK LEVEL - track %g long (closed leaf + travel, gate opens to the left)' % G['track'], 0, -8 * S, 2.3 * S)
    # opening (clear) marked by the two posts
    po = P['overlap'] / 2
    for px in (po - 150, po + P['opening']):
        rect(px, 0, 150, H + 200, 'HW')
    text('Post', po - 150, H + 230, 2 * S); text('Catcher post', po + P['opening'], H + 230, 2 * S)
    # dimensions
    def dim(p1, p2, base, angle=0):
        d = msp.add_linear_dim(base=base, p1=p1, p2=p2, angle=angle, dimstyle='TOSHI', dxfattribs={'layer': 'DIM'})
        d.render()
    dim((0, H), (L, H), (0, H + 12 * S))
    dim((po, H + 200), (po + P['opening'], H + 200), (0, H + 20 * S))
    dim((L, 0), (L, H), (L + 12 * S, 0), angle=90)
    dim((L, 0), (L, y0), (L + 22 * S, 0), angle=90)
    xb = G['members'][-1][2]
    dim((xb - P['pitch'], y0 + G['fh'] * 0.3), (xb, y0 + G['fh'] * 0.3), (0, y0 + G['fh'] * 0.3 + 6 * S))
    text('%d bars %s @ %g c/c (gap %g)' % (G['n'], 'SHS %gx%gx%g' % (G['b'], G['b'], G['tb']), P['pitch'], G['gap']), 0, -14 * S, 2.3 * S, 'NOTES', 1)
    # section A-A detail (drawn at 1:5 -> factor S/5 bigger)
    k = S / 5.0
    dx, dy = bx_notes(S, L), H - 25 * S
    text('SECTIONS  1:5', dx, dy + 30 * S, 3 * S, 'NOTES')
    rect(dx, dy, a * k, a * k, 'FRAME'); rect(dx + G['t'] * k, dy + G['t'] * k, (a - 2 * G['t']) * k, (a - 2 * G['t']) * k, 'FRAME')
    bx = dx + a * k + 15 * S
    rect(bx, dy, G['b'] * k, G['b'] * k, 'BARS'); rect(bx + G['tb'] * k, dy + G['tb'] * k, (G['b'] - 2 * G['tb']) * k, (G['b'] - 2 * G['tb']) * k, 'BARS')
    text('Frame SHS %gx%gx%g' % (a, a, G['t']), dx, dy - 6 * S, 2.2 * S); text('Bar SHS %gx%gx%g' % (G['b'], G['b'], G['tb']), bx, dy - 12 * S, 2.2 * S)
    # notes
    notes = ['NOTES', '1. All dimensions in mm.', '2. Material: %s. All joints fully welded, ground smooth.' % P['material'],
             '3. Finish: %s.' % P['finish'], '4. Leaf %g = clear opening %g + overlap %g.' % (L, P['opening'], P['overlap']),
             '5. Approx. steel weight %g kg (frame + bars, no hardware).' % G['steel'],
             '6. PRELIMINARY: wind load, foundation, safety edges / EN 12453 to be checked by engineer.']
    import textwrap
    nx, ny = dx, dy - 30 * S
    for i, s in enumerate(notes):
        for j, part in enumerate(textwrap.wrap(s, 46, subsequent_indent='   ')):
            text(part, nx, ny, 2.2 * S if i else 2.8 * S); ny -= 4.2 * S
    # border + title block (A3 at 1:S)
    msp.add_lwpolyline([(bx0, by0), (bx0 + BW, by0), (bx0 + BW, by0 + BH), (bx0, by0 + BH)], close=True, dxfattribs={'layer': 'BORDER'})
    tw, th = 180 * S, 40 * S
    tx, ty = bx0 + BW - tw, by0
    msp.add_lwpolyline([(tx, ty), (tx + tw, ty), (tx + tw, ty + th), (tx, ty + th)], close=True, dxfattribs={'layer': 'TITLE'})
    for yy in (30, 20, 10):
        msp.add_line((tx, ty + yy * S), (tx + tw, ty + yy * S), dxfattribs={'layer': 'TITLE'})
    msp.add_line((tx + 100 * S, ty), (tx + 100 * S, ty + 20 * S), dxfattribs={'layer': 'TITLE'})
    text('TOSHI AUTOMATION SOLUTIONS LIMITED', tx + 3 * S, ty + 32.5 * S, 4 * S, 'TITLE')
    text('SLIDING GATE %g x %g - GA%s' % (P['opening'], P['height'], (' - ' + P['project']) if P.get('project') else ''), tx + 3 * S, ty + 22.5 * S, 3.2 * S, 'TITLE')
    text('Dwg: %s' % P['dwg'], tx + 3 * S, ty + 12.5 * S, 3 * S, 'TITLE'); text('Rev %s  %s' % (P['rev'], P['date']), tx + 103 * S, ty + 12.5 * S, 3 * S, 'TITLE')
    text('Scale 1:%d  mm  A3%s' % (S, ('  Client: ' + P['client']) if P.get('client') else ''), tx + 3 * S, ty + 2.5 * S, 2.6 * S, 'TITLE')
    text('PRELIMINARY', tx + 103 * S, ty + 2.5 * S, 3.5 * S, 'TITLE', 1)
    text('Not for fabrication without engineer approval', bx0 + 5 * S, by0 + 3 * S, 2.5 * S, 'NOTES', 1)
    doc.header['$INSUNITS'] = 4
    doc.saveas(path)
    return doc, S, (bx0, by0, BW, BH)


def make_pdf(doc, box, path):
    from ezdxf.addons.drawing import Frontend, RenderContext, pymupdf, layout, config
    msp = doc.modelspace()
    be = pymupdf.PyMuPdfBackend()
    cfg = config.Configuration(color_policy=config.ColorPolicy.BLACK, background_policy=config.BackgroundPolicy.WHITE, lineweight_scaling=0.5)
    Frontend(RenderContext(doc), be, config=cfg).draw_layout(msp)
    page = layout.Page(420, 297, layout.Units.mm, margins=layout.Margins.all(5))
    with open(path, 'wb') as f:
        f.write(be.get_pdf_bytes(page, settings=layout.Settings(fit_page=True)))


def make_xlsx(P, G, path):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    wb = Workbook(); ws = wb.active; ws.title = 'BOM'
    hdr = Font(bold=True, color='FFFFFF'); fill = PatternFill('solid', fgColor='1D2330')
    ws.append(['TOSHI AUTOMATION SOLUTIONS LIMITED · %s rev %s · %s · PRELIMINARY' % (P['dwg'], P['rev'], P['date'])]); ws['A1'].font = Font(bold=True)
    ws.append([])
    ws.append(['#', 'Item', 'Section', 'Qty', 'Cut length (mm)', 'Total (m)', 'kg/m', 'Weight (kg)'])
    for c in ws[3]:
        c.font = hdr; c.fill = fill
    r0 = 4
    for i, (nm, sec, q, l, k) in enumerate(G['bom']):
        r = r0 + i
        ws.append([i + 1, nm, sec, q, round(l), '=D%d*E%d/1000' % (r, r), k, '=F%d*G%d' % (r, r)])
    rl = r0 + len(G['bom'])
    ws.append(['', 'Steel total (approx.)', '', '', '', '=SUM(F%d:F%d)' % (r0, rl - 1), '', '=SUM(H%d:H%d)' % (r0, rl - 1)])
    for c in ws[rl]:
        c.font = Font(bold=True)
    ws.append([])
    ws.append(['', 'Hardware', 'Size', 'Qty'])
    for c in ws[rl + 2]:
        c.font = Font(bold=True)
    for nm, sz, q in G['hw']:
        ws.append(['', nm, sz, q])
    ws.append([]); ws.append(['', 'kg/m = 4 x (a - t) x t x 0.00785 (mean-line formula, approx.). Weights are estimates, check with supplier.'])
    for col, w in zip('ABCDEFGH', (5, 34, 18, 7, 16, 11, 9, 13)):
        ws.column_dimensions[col].width = w
    cl = wb.create_sheet('Cut list')
    cl.append(['Section', 'Cut length (mm)', 'Qty', 'Used for'])
    for c in cl[1]:
        c.font = hdr; c.fill = fill
    for nm, sec, q, l, k in G['bom']:
        cl.append([sec, round(l), q, nm])
    for col, w in zip('ABCD', (20, 16, 8, 24)):
        cl.column_dimensions[col].width = w
    pr = wb.create_sheet('Parameters')
    for k, v in P.items():
        pr.append([k, v])
    pr.column_dimensions['A'].width = 16; pr.column_dimensions['B'].width = 40
    wb.save(path)


def make_step(P, G, path):
    try:
        import cadquery as cq
    except Exception:
        return 'STEP skipped: CadQuery not installed (bash scripts/drawing/setup.sh)'
    parts = []
    for nm, sec, x, y, w, h in G['members']:
        s, t = (G['a'], G['t']) if sec == 'frame' else (G['b'], G['tb'])
        horiz = w > h
        length = w if horiz else h
        tube = cq.Workplane('XY').rect(s, s).rect(s - 2 * t, s - 2 * t).extrude(length)
        if horiz:   # along X
            tube = tube.rotate((0, 0, 0), (0, 1, 0), 90).translate((x, 0, y + s / 2))
        else:       # along Z (vertical)
            tube = tube.translate((x + s / 2, 0, y))
        parts.append(tube.val())
    for wx in G['wheels']:
        parts.append(cq.Workplane('XZ').center(wx, P['wheel'] / 2).circle(P['wheel'] / 2).extrude(15, both=True).val())
    comp = cq.Compound.makeCompound(parts)
    cq.exporters.export(cq.Workplane().add(comp), path)
    return ''


def main():
    ap = argparse.ArgumentParser(description=VERSION)
    ap.add_argument('--params'); ap.add_argument('--opening', type=float); ap.add_argument('--height', type=float)
    ap.add_argument('--frame', default='50x50x2'); ap.add_argument('--bar', default='25x25x1.6'); ap.add_argument('--pitch', type=float, default=120)
    ap.add_argument('--midrails', type=int, default=1); ap.add_argument('--overlap', type=float, default=200); ap.add_argument('--clearance', type=float, default=80)
    ap.add_argument('--wheel', type=float, default=100); ap.add_argument('--material', default='MS (IS 2062)'); ap.add_argument('--finish', default='Primer + PU paint')
    ap.add_argument('--dwg'); ap.add_argument('--rev', default='A'); ap.add_argument('--project', default=''); ap.add_argument('--client', default='')
    ap.add_argument('--out', default='icloud/drawing-desk/work/gates'); ap.add_argument('--no-step', action='store_true')
    A = ap.parse_args()
    if A.params:
        P = json.load(open(A.params))
        P['date'] = today_ist()
        for k in ('rev', 'dwg'):
            if getattr(A, k) and k == 'dwg':
                P[k] = A.dwg
    else:
        if not A.opening or not A.height:
            ap.error('--opening and --height are needed (or --params file)')
        P = dict(type='sliding-track', opening=A.opening, height=A.height, frame=A.frame, bar=A.bar, pitch=A.pitch, midrails=A.midrails,
                 overlap=A.overlap, clearance=A.clearance, wheel=A.wheel, material=A.material, finish=A.finish,
                 rev=A.rev, project=A.project, client=A.client, date=today_ist(),
                 dwg=A.dwg or 'TOSHI-GATE-SL-%02d%02d' % (round(A.opening / 100), round(A.height / 100)))
    P['generator'] = VERSION
    if P['pitch'] - parse_sec(P['bar'])[0] > 100:
        print('WARNING: gap between bars > 100 mm (child safety): reduce pitch', file=sys.stderr)
    G = build(P)
    out = os.path.join(A.out, '%s-rev%s' % (P['dwg'], P['rev']))
    os.makedirs(out, exist_ok=True)
    base = os.path.join(out, '%s-rev%s' % (P['dwg'], P['rev']))
    res = {'folder': out, 'files': [], 'steel_kg': G['steel'], 'bars': G['n'], 'gap_mm': G['gap'], 'leaf_mm': G['L'], 'warnings': []}
    doc, S, box = make_dxf(P, G, base + '.dxf'); res['files'].append(base + '.dxf'); res['scale'] = '1:%d' % S
    try:
        make_pdf(doc, box, base + '.pdf'); res['files'].append(base + '.pdf')
    except Exception as e:
        res['warnings'].append('PDF skipped: %s' % e)
    make_xlsx(P, G, base + '_BOM.xlsx'); res['files'].append(base + '_BOM.xlsx')
    if not A.no_step:
        w = make_step(P, G, base + '.step')
        res['warnings'].append(w) if w else res['files'].append(base + '.step')
    json.dump(P, open(base + '.params.json', 'w'), indent=1); res['files'].append(base + '.params.json')
    if G['gap'] > 100:
        res['warnings'].append('Gap between bars %g mm > 100 mm (child safety)' % G['gap'])
    print(json.dumps(res, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    main()
