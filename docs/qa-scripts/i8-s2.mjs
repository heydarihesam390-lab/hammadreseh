import fs from 'fs'; import sharp from 'sharp';
const terms = JSON.parse(process.argv[2]);
const rows = [];
for (const [k, t] of terms) {
  const r = await fetch(`https://search.icons8.com/api/iconsets/v5/search?term=${encodeURIComponent(t)}&amount=5&platform=${process.argv[3]||'sf-regular'}`).then(r => r.json()).catch(() => null);
  const cells = [];
  for (const it of (r?.icons || []).slice(0, 5)) {
    const f = `/home/user/qa/i8/cand/${process.argv[3]||'sf-regular'}--${it.commonName}.png`;
    if (!fs.existsSync(f)) { const x = await fetch(`https://img.icons8.com/${process.argv[3]||'sf-regular'}/100/${it.commonName}.png`); if (x.ok) fs.writeFileSync(f, Buffer.from(await x.arrayBuffer())); }
    if (fs.existsSync(f)) cells.push({ f, cn: it.commonName });
  }
  rows.push({ k: k + ' / ' + t, cells });
}
const N = 5, W = 260 + N * 170, RH = 90;
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${rows.length * RH}">`; const comp = [];
rows.forEach((r, i) => { svg += `<text x="6" y="${i * RH + 50}" font-size="15" font-family="sans-serif" font-weight="bold">${r.k}</text>`; r.cells.forEach((c, j) => { svg += `<text x="${260 + j * 170}" y="${i * RH + 84}" font-size="12" font-family="sans-serif">${c.cn}</text>`; comp.push({ f: c.f, left: 280 + j * 170, top: i * RH + 4 }); }); });
svg += '</svg>';
const inputs = await Promise.all(comp.map(async c => ({ input: await sharp(c.f).resize(64, 64).flatten({ background: '#fff' }).toBuffer(), left: c.left, top: c.top })));
await sharp({ create: { width: W, height: Math.max(rows.length * RH, 10), channels: 3, background: '#fff' } }).composite([{ input: Buffer.from(svg), left: 0, top: 0 }, ...inputs]).png().toFile(process.argv[4]);
