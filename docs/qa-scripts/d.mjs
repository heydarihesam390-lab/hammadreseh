import sharp from 'sharp';
const f = process.argv.slice(2);
const a = await sharp(f[0]).raw().toBuffer({ resolveWithObject: true }); const c = await sharp(f[1]).raw().toBuffer();
const W = a.info.width, ch = a.info.channels; const pts = [];
for (let i = 0; i < c.length; i += ch) if (a.data[i] !== c[i] || a.data[i+1] !== c[i+1] || a.data[i+2] !== c[i+2]) pts.push([(i/ch)%W, Math.floor(i/ch/W), [a.data[i],a.data[i+1],a.data[i+2]], [c[i],c[i+1],c[i+2]]]);
console.log(JSON.stringify(pts));
