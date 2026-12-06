const jpeg = require("jpeg-js");

// Bake contrast into JPEG pixels because many mail clients strip CSS filters.
function variants(buffer) {
  const image = jpeg.decode(buffer, {
    useTArray: true, maxResolutionInMP: 1.5, maxMemoryUsageInMB: 64,
    tolerantDecoding: false
  });
  if (Math.max(image.width, image.height) > 1200) throw Error("Image exceeds 1200 pixels");
  return [0.20, 0.32, 0.44].map(factor => {
    const pixels = Buffer.from(image.data);
    for (let i = 0; i < pixels.length; i += 4) {
      const luminance = 0.299 * pixels[i] + 0.587 * pixels[i+1] + 0.114 * pixels[i+2];
      for (let channel = 0; channel < 3; channel++) {
        pixels[i+channel] = Math.round((0.65 * pixels[i+channel] + 0.35 * luminance) * factor);
      }
    }
    return jpeg.encode({width:image.width, height:image.height, data:pixels}, 72).data;
  });
}
module.exports = {variants};
