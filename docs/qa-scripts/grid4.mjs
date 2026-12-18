import sharp from 'sharp';
// node grid4.mjs out.png img1 img2 ... (scaled to height H, side by side)
const [,, out, ...imgs] = process.argv;
const H = 640;
const bufs = await Promise.all(imgs.map(f => sharp(f).resize({ height: H }).toBuffer({ resolveWithObject: true })));
const W = bufs.reduce((a, b) => a + b.info.width + 8, 0);
let x = 0; const comp = [];
for (const b of bufs) { comp.push({ input: b.data, left: x, top: 0 }); x += b.info.width + 8; }
await sharp({ create: { width: W, height: H, channels: 3, background: '#888' } }).composite(comp).png().toFile(out);
