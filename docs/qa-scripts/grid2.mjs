import sharp from 'sharp';
const [,, out, ...files] = process.argv;
const w = 760, h = 475;
const imgs = await Promise.all(files.map(f => sharp(f).resize(w, h, { fit: 'contain', position: 'top' }).toBuffer()));
const cols = 2, rows = Math.ceil(imgs.length / cols);
await sharp({ create: { width: w * cols + 8, height: h * rows + 8 * (rows - 1), channels: 3, background: '#777' } })
  .composite(imgs.map((input, i) => ({ input, left: (i % cols) * (w + 8), top: Math.floor(i / cols) * (h + 8) }))).png().toFile(out);
