// Converts a picture to WebP in the browser, before it is uploaded.
//
// - Files that are already WebP are returned untouched (no re-encoding).
// - The canvas is never filled with a background colour, so transparent PNG
//   pixels (diagrams) stay transparent.
// - If the browser cannot produce WebP, or the picture cannot be read, this
//   throws an ImageConversionError with a clear message. It never falls back to
//   uploading the original file, because canvas.toBlob silently returns PNG when
//   WebP encoding is unsupported, and we check for that below.

export const WEBP_QUALITY = 0.85;

export class ImageConversionError extends Error {
  constructor(message) {
    super(message);
    this.name = "ImageConversionError";
  }
}

const fileLabel = (file) => file?.name || "Pasted image";

// "Diagram.final.png" -> "Diagram.final"; falls back to a readable name
function withoutExtension(name) {
  const base = (name || "").trim().replace(/\.[^./\\]+$/, "");
  return base || "Pasted image";
}

export function isWebP(file) {
  return file?.type === "image/webp" || /\.webp$/i.test(file?.name ?? "");
}

/**
 * Returns a WebP version of `file`, or the file itself if it is already WebP.
 * @param {File|Blob} file
 * @returns {Promise<File>}
 */
export async function convertToWebP(file) {
  if (!file) throw new ImageConversionError("No picture was selected.");
  if (isWebP(file)) return file;

  const label = fileLabel(file);

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageConversionError(
      `${label}: this picture could not be read. Use a PNG, JPG or GIF file and try again.`,
    );
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new ImageConversionError(`${label}: this browser could not prepare the picture for conversion.`);
    }
    // No fillRect here on purpose: that would wipe out transparency.
    ctx.drawImage(bitmap, 0, 0);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", WEBP_QUALITY));

    if (!blob || blob.type !== "image/webp") {
      throw new ImageConversionError(
        `${label}: this browser cannot convert pictures to WebP, so the picture was not uploaded. Try a current version of Chrome, Edge, Firefox or Safari.`,
      );
    }

    return new File([blob], `${withoutExtension(file.name)}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close?.();
  }
}
