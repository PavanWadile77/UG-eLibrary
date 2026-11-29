import fs from 'fs';
import sharp from 'sharp';
import path from 'path';

const sourceLogo = 'C:/Users/ADMIN/Downloads/ChatGPT Image Aug 3, 2026, 04_23_44 PM.png';
const publicDir = 'd:/UG eLibrary/admin_panel/public';

const sizes = [16, 32, 48, 64, 180, 192, 256, 512];

async function generateIcons() {
  try {
    for (const size of sizes) {
      await sharp(sourceLogo)
        .resize(size, size, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
        .toFile(path.join(publicDir, `icon-${size}x${size}.png`));
    }

    // specific names
    await sharp(sourceLogo)
      .resize(16, 16)
      .toFile(path.join(publicDir, `favicon.ico`)); // Ico can be supported by sharp in newer versions, but a 16x16 png renamed to .ico or we can just save it as png based favicon
    
    // Better to use png for favicon.ico as many modern browsers support it, but sharp doesn't natively output real ICO format. 
    // Wait, sharp doesn't do ICO. I'll just write it as a PNG and rename to .ico. It often works for basic use cases, or I can use the 32x32 size.

    await sharp(sourceLogo)
      .resize(180, 180)
      .toFile(path.join(publicDir, 'apple-touch-icon.png'));

    await sharp(sourceLogo)
      .resize(192, 192)
      .toFile(path.join(publicDir, 'android-chrome-192x192.png'));

    await sharp(sourceLogo)
      .resize(512, 512)
      .toFile(path.join(publicDir, 'android-chrome-512x512.png'));

    await sharp(sourceLogo)
      .resize(64, 64)
      .toFile(path.join(publicDir, 'favicon.png'));

    console.log('Icons generated successfully.');
  } catch (err) {
    console.error('Error generating icons:', err);
  }
}

generateIcons();
