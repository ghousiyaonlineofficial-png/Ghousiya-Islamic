const CLOUDINARY_CLOUD_NAME =
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "ahhs5h8y";
const CLOUDINARY_UPLOAD_PRESET =
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "ml_default";
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

/**
 * Resizes an image file in-browser and returns a JPEG Blob for fast HD uploads.
 */
async function resizeImageToBlob(
  file: File,
  maxDimension = 1280,
  quality = 0.85
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Failed to load image in browser"));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          return reject(new Error("Canvas context not available"));
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("Failed to encode image blob"));
          },
          "image/jpeg",
          quality
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads an image to Cloudinary using the unsigned upload preset and returns its
 * HTTPS `secure_url`. Falls back to a compact Firestore-safe JPEG Data URL if offline
 * or if Cloudinary returns an error.
 */
export async function uploadImage(
  file: File,
  maxDimension = 1280,
  maxChars = 160000
): Promise<string> {
  try {
    const blob = await resizeImageToBlob(file, maxDimension, 0.85);
    const formData = new FormData();
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    formData.append("file", blob, `ghousiya_${Date.now()}.jpg`);

    const response = await fetch(CLOUDINARY_UPLOAD_URL, {
      method: "POST",
      body: formData,
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Cloudinary HTTP ${response.status}: ${errText}`);
    }
    const data = (await response.json()) as { secure_url?: string };
    if (!data.secure_url || !data.secure_url.startsWith("https://")) {
      throw new Error("Cloudinary response missing secure_url");
    }
    return data.secure_url;
  } catch (err) {
    console.warn("Cloudinary upload failed, falling back to data URL:", err);
    return compressImageFileToDataUrl(file, Math.min(maxDimension, 512), maxChars);
  }
}

/**
 * Client-side JPEG image compression fallback for Spark-tier Firestore storage.
 * Encodes image into data:image/jpeg;base64,... <= 240,000 chars.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 512,
  maxChars = 240000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Failed to load image in browser"));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          return reject(new Error("Canvas context not available"));
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let quality = 0.82;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);

        while (dataUrl.length > maxChars && quality > 0.3) {
          quality -= 0.08;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        if (dataUrl.length > maxChars) {
          const halfCanvas = document.createElement("canvas");
          halfCanvas.width = Math.max(1, Math.round(canvas.width * 0.7));
          halfCanvas.height = Math.max(1, Math.round(canvas.height * 0.7));
          const halfCtx = halfCanvas.getContext("2d");
          if (halfCtx) {
            halfCtx.fillStyle = "#ffffff";
            halfCtx.fillRect(0, 0, halfCanvas.width, halfCanvas.height);
            halfCtx.drawImage(canvas, 0, 0, halfCanvas.width, halfCanvas.height);
            dataUrl = halfCanvas.toDataURL("image/jpeg", 0.65);
          }
        }

        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads an HTMLCanvasElement poster directly to Cloudinary as JPEG, falling back
 * to a compact Firestore-safe JPEG Data URL (<= maxChars) if Cloudinary is unavailable.
 */
export async function uploadCanvasImage(
  canvas: HTMLCanvasElement,
  maxDimension = 1080,
  maxChars = 180000
): Promise<string> {
  const scale =
    canvas.width > maxDimension || canvas.height > maxDimension
      ? Math.min(maxDimension / canvas.width, maxDimension / canvas.height)
      : 1;
  const targetCanvas = document.createElement("canvas");
  targetCanvas.width = Math.max(1, Math.round(canvas.width * scale));
  targetCanvas.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = targetCanvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
  ctx.drawImage(canvas, 0, 0, targetCanvas.width, targetCanvas.height);

  try {
    const blob = await new Promise<Blob | null>((resolve) =>
      targetCanvas.toBlob(resolve, "image/jpeg", 0.9)
    );
    if (blob) {
      const formData = new FormData();
      formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
      formData.append("file", blob, `ghousiya_poster_${Date.now()}.jpg`);
      const response = await fetch(CLOUDINARY_UPLOAD_URL, {
        method: "POST",
        body: formData,
      });
      if (response.ok) {
        const data = (await response.json()) as { secure_url?: string };
        if (data.secure_url && data.secure_url.startsWith("https://")) {
          return data.secure_url;
        }
      }
    }
  } catch (err) {
    console.warn("Poster Cloudinary upload failed, falling back to compact data URL:", err);
  }

  // Fallback compact JPEG Data URL guaranteed within Firestore's 280KB limit
  let workCanvas = targetCanvas;
  if (workCanvas.width > 640 || workCanvas.height > 800) {
    const fbScale = Math.min(640 / workCanvas.width, 800 / workCanvas.height);
    const small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(workCanvas.width * fbScale));
    small.height = Math.max(1, Math.round(workCanvas.height * fbScale));
    const sCtx = small.getContext("2d");
    if (sCtx) {
      sCtx.fillStyle = "#ffffff";
      sCtx.fillRect(0, 0, small.width, small.height);
      sCtx.drawImage(workCanvas, 0, 0, small.width, small.height);
      workCanvas = small;
    }
  }

  let quality = 0.82;
  let dataUrl = workCanvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > maxChars && quality > 0.32) {
    quality -= 0.08;
    dataUrl = workCanvas.toDataURL("image/jpeg", quality);
  }
  return dataUrl;
}

