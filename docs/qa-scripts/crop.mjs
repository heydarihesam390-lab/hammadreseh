import sharp from 'sharp';
const src = '/home/user/uploads/seedream-5.0-pro_a_هدست_داخل_گوشم_رو_حذ.jpeg';
await sharp(src).extract({ left: 245, top: 130, width: 1300, height: 1300 }).resize(384, 384).webp({ quality: 82 }).toFile('/home/user/hammadreseh/src/assets/hesam.webp');
await sharp(src).extract({ left: 245, top: 130, width: 1300, height: 1300 }).resize(384, 384).png().toFile('/home/user/qa/shots/hesam-check2.png');
