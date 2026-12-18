# Builds layered SVGs for the "open book with the app letter ه" icon.
# Letter outline is taken from DejaVu Sans Bold (U+0647), converted to a path.
# Run: python3 icon-source/build-book-letter-layers.py
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from pathlib import Path

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
OUT = Path(__file__).parent / 'layers-book-letter'
OUT.mkdir(exist_ok=True)

font = TTFont(FONT)
gs = font.getGlyphSet()
glyph = font.getBestCmap()[0x0647]
b = BoundsPen(gs); gs[glyph].draw(b)
xmin, ymin, xmax, ymax = b.bounds
TARGET_H = 88.0            # letter height in the 512 art space (fits inside the pages)
s = TARGET_H / (ymax - ymin)
cx_glyph = (xmin + xmax) / 2
# centre on the book's pages (x=256) and vertically on y=318 (between the page tops and bottoms)
tx = 256 - cx_glyph * s
ty = 322 + (ymin + ymax) / 2 * s
# SVG y is down; font y is up -> flip
pen = SVGPathPen(gs)
tp = TransformPen(pen, (s, 0, 0, -s, tx, ty))
gs[glyph].draw(tp)
letter_d = pen.getCommands()

book_d_left = 'M250 268 C214 244 170 238 132 246 L132 352 C172 346 214 354 250 380 Z'
book_d_right = 'M262 268 C298 244 342 238 380 246 L380 352 C340 346 298 354 262 380 Z'

(OUT / '01-book-glass.svg').write_text(
 f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
 f'<path fill-rule="evenodd" d="{book_d_left} {book_d_right} {letter_d}" fill="#B8C3FF"/></svg>\n')
(OUT / '02-letter-knockout.svg').unlink(missing_ok=True)
(OUT / '03-dot.svg').write_text(
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
 '<circle cx="352" cy="150" r="20" fill="#7ED8C4"/></svg>\n')
print('letter bounds', round(xmin), round(ymin), round(xmax), round(ymax), 'scale', round(s,3))
