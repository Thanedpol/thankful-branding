import { compressImage } from "@/lib/compress-image";

/** Shop cards and product pages crop covers to 16:9. */
const W = 1600;
const H = 900;

/**
 * Fit a book cover (or any image narrower than 16:9) onto a 16:9 canvas, so the
 * shop shows all of it instead of cropping the title off. The canvas takes the
 * cover's own edge colour. Images already close to 16:9 pass through untouched.
 * Browser only.
 */
export async function frameCover(file: File): Promise<{ file: File; framed: boolean }> {
  const plain = async () => ({ file: await compressImage(file).catch(() => file), framed: false });
  if (file.type === "image/gif" || file.type === "image/svg+xml") return plain();

  try {
    const img = await createImageBitmap(file);
    if (img.width / img.height >= 1.5) return plain();

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return plain();
    ctx.imageSmoothingQuality = "high";

    // Background: the colour just inside the cover's top-left corner, copied 1:1
    // over white so a transparent corner gives white.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1, 1);
    const inset = Math.floor(Math.min(img.width, img.height) * 0.02);
    ctx.drawImage(img, inset, inset, 1, 1, 0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, W, H);

    const scale = Math.min((H - 120) / img.height, (W - 160) / img.width);
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 22;
    ctx.drawImage(img, Math.round((W - w) / 2), Math.round((H - h) / 2), w, h);

    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.9));
    if (!blob) return plain();
    const ext = blob.type === "image/webp" ? "webp" : "png";
    const name = `${file.name.replace(/\.[^.]+$/, "")}-16x9.${ext}`;
    return { file: new File([blob], name, { type: blob.type }), framed: true };
  } catch {
    return plain();
  }
}
