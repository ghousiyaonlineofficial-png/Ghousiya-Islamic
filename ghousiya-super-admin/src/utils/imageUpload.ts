/**
 * Client-side JPEG image compression for Spark-tier Firestore storage.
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
          // If still over, scale down further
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
