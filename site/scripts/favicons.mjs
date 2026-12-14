// Renders the favicon set from public/favicon.svg. Run by hand: `node scripts/favicons.mjs`.
//
// The SVG is the only drawing; this script produces the raster sizes search engines and phones
// ask for, plus a PNG-compressed multi-image ICO. It writes a file only when its bytes change, so
// a second run is a no-op. Not part of `build`: the outputs are committed.

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import sharp from "sharp";

const publicDir = join(import.meta.dirname, "..", "public");
const source = join(publicDir, "favicon.svg");
const ground = "#0B0C12";

const svg = await readFile(source);

// Render at 2x the target so librsvg's raster is downsampled, not upscaled.
async function render(size, { opaque = false } = {}) {
	const density = Math.ceil((size * 2 * 72) / 100);
	let image = sharp(svg, { density }).resize(size, size);
	if (opaque) image = image.flatten({ background: ground });
	return image.png().toBuffer();
}

const files = new Map();
for (const size of [48, 96, 192, 512]) {
	files.set(`favicon-${size}.png`, await render(size));
}
files.set("apple-touch-icon.png", await render(180, { opaque: true }));

// Windows ICO: 6-byte header, one 16-byte directory entry per image, then the PNG payloads.
// 16, 32 and 48 are what browsers and Windows actually pick from a favicon.ico.
const icoSizes = [16, 32, 48];
const images = [];
for (const size of icoSizes) {
	images.push(await render(size));
}
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(images.length, 4);
const directory = Buffer.alloc(16 * images.length);
let offset = header.length + directory.length;
images.forEach((image, index) => {
	const entry = directory.subarray(index * 16, (index + 1) * 16);
	entry.writeUInt8(icoSizes[index], 0); // width
	entry.writeUInt8(icoSizes[index], 1); // height
	entry.writeUInt8(0, 2); // palette colour count
	entry.writeUInt8(0, 3); // reserved
	entry.writeUInt16LE(1, 4); // colour planes
	entry.writeUInt16LE(32, 6); // bits per pixel
	entry.writeUInt32LE(image.length, 8);
	entry.writeUInt32LE(offset, 12);
	offset += image.length;
});
files.set("favicon.ico", Buffer.concat([header, directory, ...images]));

let written = 0;
for (const [name, bytes] of files) {
	const target = join(publicDir, name);
	const current = await readFile(target).catch((error) => {
		if (error.code === "ENOENT") return null;
		throw error;
	});
	if (current?.equals(bytes)) continue;
	await writeFile(target, bytes);
	written += 1;
}

console.log(`favicons: ${files.size} icons, ${written} written`);
