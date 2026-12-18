import fs from 'fs'; import sharp from 'sharp';
const s = JSON.parse(fs.readFileSync('/home/user/qa/i8/search.json'));
const N = +process.argv[2] || 4;
const rows = [];
for (const [k, list] of Object.entries(s)) {
  const cells = [];
  for (const it of list.slice(0, N)) {
    const f = `/home/user/qa/i8/cand/${it.cn}.png`;
    if (!fs.existsSync(f)) { const r = await fetch(`https://img.icons8.com/sf-regular/100/${it.cn}.png`); if (r.ok) fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); await new Promise(r => setTimeout(r, 60)); }
    if (fs.existsSync(f)) cells.push({ f, cn: it.cn });
  }
  rows.push({ k, cells });
}
// contact sheets of 17 rows each
const W = 200 + N * 170, RH = 90;
for (let p = 0; p * 17 < rows.length; p++) {
  const part = rows.slice(p * 17, p * 17 + 17);
  const comp = []; let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${part.length * RH}">`;
  part.forEach((r, i) => {
    svg += `<text x="6" y="${i * RH + 50}" font-size="18" font-family="sans-serif" font-weight="bold">${r.k}</text>`;
    r.cells.forEach((c, j) => { svg += `<text x="${200 + j * 170}" y="${i * RH + 84}" font-size="12" font-family="sans-serif">${c.cn}</text>`; comp.push({ input: c.f, left: 220 + j * 170, top: i * RH + 4, resize: 1 }); });
  });
  svg += '</svg>';
  const inputs = await Promise.all(comp.map(async c => ({ input: await sharp(c.input).resize(64, 64).flatten({ background: '#fff' }).toBuffer(), left: c.left, top: c.top })));
  await sharp({ create: { width: W, height: part.length * RH, channels: 3, background: '#fff' } }).composite([{ input: Buffer.from(svg), left: 0, top: 0 }, ...inputs]).png().toFile(`/home/user/qa/i8/sheet${p}.png`);
}
console.log('sheets', Math.ceil(rows.length / 17));
