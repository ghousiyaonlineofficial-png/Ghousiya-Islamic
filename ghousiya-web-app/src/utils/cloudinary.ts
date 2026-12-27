const CLOUDINARY_CLOUD_NAME = "ahhs5h8y";
const CLOUDINARY_UPLOAD_PRESET = "ml_default";

async function compressToDataUrl(file: File, maxDim = 900, quality = 0.72): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

export async function uploadWebImage(file: File, maxDim = 1080): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file.");
  }
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: "POST",
      body: formData,
    });
    if (res.ok) {
      const json = (await res.json()) as { secure_url?: string };
      if (json.secure_url && json.secure_url.startsWith("https://")) {
        return json.secure_url;
      }
    }
  } catch {
    // Fallback to compressed Data URL when offline or blocked
  }
  const dataUrl = await compressToDataUrl(file, maxDim, 0.72);
  if (dataUrl.length > 260000) {
    return compressToDataUrl(file, 640, 0.56);
  }
  return dataUrl;
}
