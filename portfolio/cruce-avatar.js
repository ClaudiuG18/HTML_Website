const sharp = require("sharp");

// Accept only small JPEG thumbnails. Re-encoding removes any embedded metadata.
module.exports = async function normalizeAvatar(data) {
  const prefix = "data:image/jpeg;base64,";
  if (typeof data !== "string" || data.length > 32768 || !data.startsWith(prefix))
    throw new Error("avatar");
  const bytes = Buffer.from(data.slice(prefix.length), "base64");
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
    throw new Error("avatar");
  const output = await sharp(bytes, { limitInputPixels: 256 * 256 })
    .rotate().resize(144,144).jpeg({ quality: 82 }).toBuffer();
  return prefix + output.toString("base64");
};
