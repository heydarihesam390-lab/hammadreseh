import sharp from 'sharp';
// node grid.mjs out.png H img...
const [,, out, Hs, ...imgs] = process.argv; const H = +Hs;
const bufs = await Promise.all(imgs.map(f => sharp(f).resize({ height: H }).toBuffer({ resolveWithObject: true })));
const W = bufs.reduce((a, b) => a + b.info.width + 6, 0);
let x = 0; const comp = [];
for (const b of bufs) { comp.push({ input: b.data, left: x, top: 0 }); x += b.info.width + 6; }
await sharp({ create: { width: W, height: H, channels: 3, background: '#777' } }).composite(comp).png().toFile(out);
