#!/usr/bin/env python3
"""Toshi Drawing Desk: revision compare v1.0 (17-12-2026)

Compares two PDF drawings (old rev vs new rev) page by page and makes a PDF of the NEW rev with red boxes
around every changed area, plus a first page listing the changes by drawing zone (columns 1-8 left->right,
rows A-F top->bottom). Prints a JSON summary. Read-only on the inputs.

Usage: python compare_pdf.py OLD.pdf NEW.pdf OUT.pdf [--dpi 100] [--sens 60]
Needs: pymupdf (bash scripts/drawing/setup.sh)
"""
import sys, json, argparse

VERSION = 'compare_pdf.py v1.0 (17-12-2026)'


def gray(page, dpi):
    import pymupdf
    pix = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY, alpha=False)
    return pix.width, pix.height, pix.samples, pix.stride


def boxes_for(pa, pb, dpi, sens, cell=12, minpx=5):
    wa, ha, sa, ra = gray(pa, dpi)
    wb, hb, sb, rb = gray(pb, dpi)
    w, h = min(wa, wb), min(ha, hb)
    cw, ch = (w + cell - 1) // cell, (h + cell - 1) // cell
    hot = set()
    for y in range(h):
        oa, ob = y * ra, y * rb
        la, lb = sa[oa:oa + w], sb[ob:ob + w]
        if la == lb:
            continue
        cy = y // cell
        for x in range(w):
            if abs(la[x] - lb[x]) > sens:
                hot.add((x // cell, cy))
    # cells with enough changed pixels: count again per cell (cheap: only hot cells)
    keep = set()
    for (cx, cy) in hot:
        n = 0
        for y in range(cy * cell, min(h, cy * cell + cell)):
            la, lb = sa[y * ra + cx * cell: y * ra + min(w, cx * cell + cell)], sb[y * rb + cx * cell: y * rb + min(w, cx * cell + cell)]
            n += sum(1 for p, q in zip(la, lb) if abs(p - q) > sens)
            if n >= minpx:
                break
        if n >= minpx:
            keep.add((cx, cy))
    # merge touching cells (1-cell gap) into boxes
    seen, out = set(), []
    for c in keep:
        if c in seen:
            continue
        st, grp = [c], []
        seen.add(c)
        while st:
            x, y = st.pop(); grp.append((x, y))
            for dx in (-2, -1, 0, 1, 2):
                for dy in (-2, -1, 0, 1, 2):
                    nb = (x + dx, y + dy)
                    if nb in keep and nb not in seen:
                        seen.add(nb); st.append(nb)
        xs, ys = [g[0] for g in grp], [g[1] for g in grp]
        f = 72.0 / dpi
        out.append([min(xs) * cell * f, min(ys) * cell * f, (max(xs) + 1) * cell * f, (max(ys) + 1) * cell * f])
    return out, (w * 72.0 / dpi, h * 72.0 / dpi)


def zone(b, size):
    W, H = size
    cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    return 'ABCDEF'[min(5, int(cy / H * 6))] + str(min(8, int(cx / W * 8) + 1))


def main():
    ap = argparse.ArgumentParser(description=VERSION)
    ap.add_argument('old'); ap.add_argument('new'); ap.add_argument('out')
    ap.add_argument('--dpi', type=int, default=100); ap.add_argument('--sens', type=int, default=60)
    A = ap.parse_args()
    import pymupdf
    da, db = pymupdf.open(A.old), pymupdf.open(A.new)
    res = {'tool': VERSION, 'old': A.old, 'new': A.new, 'out': A.out, 'pages_old': len(da), 'pages_new': len(db), 'changes': []}
    out = pymupdf.open()
    out.insert_pdf(db)
    for i in range(min(len(da), len(db))):
        bx, size = boxes_for(da[i], db[i], A.dpi, A.sens)
        pg = out[i]
        for n, b in enumerate(sorted(bx, key=lambda r: (r[1], r[0])), 1):
            r = pymupdf.Rect(b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3)
            pg.draw_rect(r, color=(0.85, 0.1, 0.1), width=1.6)
            pg.insert_text((r.x0, max(8, r.y0 - 2)), str(n), fontsize=9, color=(0.85, 0.1, 0.1))
            res['changes'].append({'page': i + 1, 'no': n, 'zone': zone(b, size), 'box_pt': [round(v) for v in b]})
    if len(da) != len(db):
        res['note'] = 'Page count differs: old %d, new %d (extra pages not compared)' % (len(da), len(db))
    # summary page first
    sp = out.new_page(0, width=842, height=595)
    lines = ['REVISION COMPARE  (red boxes = changed areas in the NEW drawing)', '', 'Old: ' + A.old, 'New: ' + A.new, '',
             'Changes found: %d' % len(res['changes'])]
    lines += ['  Page %d  #%d  zone %s' % (c['page'], c['no'], c['zone']) for c in res['changes'][:40]]
    if len(res['changes']) > 40:
        lines.append('  ... %d more' % (len(res['changes']) - 40))
    if res.get('note'):
        lines += ['', res['note']]
    lines += ['', 'Zones: columns 1-8 left to right, rows A-F top to bottom.', 'Pixel compare only: the bot reads both drawings to say WHAT changed in each box.', VERSION]
    y = 50
    for l in lines:
        sp.insert_text((40, y), l, fontsize=11 if y > 50 else 14); y += 16
    out.save(A.out)
    print(json.dumps(res, indent=1))


if __name__ == '__main__':
    main()
