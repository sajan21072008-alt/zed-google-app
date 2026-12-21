import {
  addDoc,
  collection,
  count,
  deleteDoc,
  doc,
  getAggregateFromServer,
  serverTimestamp,
  sum,
} from "firebase/firestore";

import { auth, db } from "./firebase";
import { handleFirestoreError, OperationType } from "./firestore-errors";

export const PUBLIC_FB_IMAGE_PREFIX = "/api/public/fb-image/";
export const MAX_RAW_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload check
export const MAX_FIRESTORE_STORAGE_BYTES = 1024 * 1024 * 1024; // 1 GB Free-tier cap
const MAX_COMPRESSED_BASE64_LEN = 700_000; // Safely below Firestore's 1 MB document limit
const MAX_COMPRESSED_BINARY_BYTES = 600_000; // Matches firestore.rules sizeBytes cap
const SAFE_IMAGE_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;
const ALLOWED_INPUT_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export interface CompressedProductImage {
  mimeType: "image/webp" | "image/jpeg" | "image/png";
  dataBase64: string;
  sizeBytes: number;
  width: number;
  height: number;
}

export interface FirestoreStorageUsage {
  usedBytes: number;
  limitBytes: number;
  fileCount: number;
}

export class ImageUploadError extends Error {
  code: "AUTH_REQUIRED" | "INVALID_TYPE" | "FILE_TOO_LARGE" | "STORAGE_FULL" | "COMPRESS_FAILED";
  constructor(
    code:
      | "AUTH_REQUIRED"
      | "INVALID_TYPE"
      | "FILE_TOO_LARGE"
      | "STORAGE_FULL"
      | "COMPRESS_FAILED",
    message: string,
  ) {
    super(message);
    this.code = code;
  }
}

export function formatStorageBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function hasValidRasterMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  // WebP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  // AVIF
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(
      bytes[8] ?? 0,
      bytes[9] ?? 0,
      bytes[10] ?? 0,
      bytes[11] ?? 0,
    );
    if (brand === "avif" || brand === "avis" || brand === "mif1") return true;
  }
  return false;
}

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new ImageUploadError("COMPRESS_FAILED", `"${file.name}" could not be read as an image.`));
    };
    img.src = objectUrl;
  });
}

function canvasToBase64(
  canvas: HTMLCanvasElement,
  mimeType: "image/webp" | "image/jpeg",
  quality: number,
): { mimeType: "image/webp" | "image/jpeg"; dataBase64: string } {
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const commaIdx = dataUrl.indexOf(",");
  const header = commaIdx >= 0 ? dataUrl.slice(0, commaIdx) : "";
  const actualMime: "image/webp" | "image/jpeg" = header.includes("image/webp")
    ? "image/webp"
    : "image/jpeg";
  return {
    mimeType: actualMime,
    dataBase64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : "",
  };
}

function estimateBase64Bytes(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

/** Validates magic bytes, resizes, and compresses a raster image to fit safely in Firestore. */
export async function compressImageForFirestore(file: File): Promise<CompressedProductImage> {
  if (!ALLOWED_INPUT_TYPES.has(file.type.toLowerCase())) {
    throw new ImageUploadError(
      "INVALID_TYPE",
      `"${file.name}" isn't supported. Use JPG, PNG, WebP, or AVIF.`,
    );
  }
  if (file.size <= 0) {
    throw new ImageUploadError("COMPRESS_FAILED", `"${file.name}" is empty.`);
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new ImageUploadError(
      "FILE_TOO_LARGE",
      `Max file size exceeded: "${file.name}" is ${formatStorageBytes(file.size)} (limit is 5 MB).`,
    );
  }

  const headBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!hasValidRasterMagicBytes(headBytes)) {
    throw new ImageUploadError(
      "INVALID_TYPE",
      `"${file.name}" isn't a valid JPG, PNG, WebP, or AVIF image file.`,
    );
  }

  const img = await loadHtmlImage(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new ImageUploadError("COMPRESS_FAILED", `"${file.name}" has invalid image dimensions.`);
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new ImageUploadError("COMPRESS_FAILED", "Image compression isn't supported in this browser.");
  }

  const maxSides = [1000, 820, 680];
  const qualities = [0.82, 0.68, 0.54, 0.42];
  for (const maxSide of maxSides) {
    const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of qualities) {
      const encoded = canvasToBase64(canvas, "image/webp", quality);
      const sizeBytes = estimateBase64Bytes(encoded.dataBase64);
      if (
        encoded.dataBase64.length >= 16 &&
        encoded.dataBase64.length <= MAX_COMPRESSED_BASE64_LEN &&
        sizeBytes >= 1 &&
        sizeBytes <= MAX_COMPRESSED_BINARY_BYTES
      ) {
        return {
          mimeType: encoded.mimeType,
          dataBase64: encoded.dataBase64,
          sizeBytes,
          width,
          height,
        };
      }
    }
  }

  throw new ImageUploadError(
    "FILE_TOO_LARGE",
    `Max file size exceeded: "${file.name}" is too detailed to fit under 1 MB. Try a smaller photo.`,
  );
}

/** Reads total stored image bytes and count via server-side aggregation without downloading image bodies. */
export async function getFirestoreImageStorageUsage(): Promise<FirestoreStorageUsage> {
  try {
    const snap = await getAggregateFromServer(collection(db, "product_images"), {
      totalBytes: sum("sizeBytes"),
      fileCount: count(),
    });
    const data = snap.data();
    return {
      usedBytes:
        typeof data.totalBytes === "number" && Number.isFinite(data.totalBytes)
          ? data.totalBytes
          : 0,
      limitBytes: MAX_FIRESTORE_STORAGE_BYTES,
      fileCount:
        typeof data.fileCount === "number" && Number.isFinite(data.fileCount) ? data.fileCount : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "product_images");
  }
}

/** Compresses and saves an image inside Firestore `product_images`, enforcing auth and the 1 GB cap. */
export async function uploadProductImageToFirestore(file: File): Promise<string> {
  if (!auth.currentUser) {
    throw new ImageUploadError("AUTH_REQUIRED", "Please sign in again before uploading images.");
  }

  const compressed = await compressImageForFirestore(file);
  const usage = await getFirestoreImageStorageUsage();
  if (usage.usedBytes + compressed.sizeBytes > MAX_FIRESTORE_STORAGE_BYTES) {
    throw new ImageUploadError(
      "STORAGE_FULL",
      `1 GB Firebase storage limit is full (${formatStorageBytes(usage.usedBytes)} used). Delete unused images before uploading more.`,
    );
  }

  try {
    const ref = await addDoc(collection(db, "product_images"), {
      mimeType: compressed.mimeType,
      dataBase64: compressed.dataBase64,
      sizeBytes: compressed.sizeBytes,
      width: compressed.width,
      height: compressed.height,
      created_at: serverTimestamp(),
    });
    return `${PUBLIC_FB_IMAGE_PREFIX}${ref.id}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "product_images");
  }
}

/** Best-effort cleanup of Firestore-stored product images when their owning product is removed. */
export async function deleteFirestoreImagesByUrls(urls: string[]): Promise<void> {
  const uniqueIds = new Set<string>();
  for (const url of urls) {
    if (typeof url !== "string" || !url.startsWith(PUBLIC_FB_IMAGE_PREFIX)) continue;
    const id = url.slice(PUBLIC_FB_IMAGE_PREFIX.length);
    if (SAFE_IMAGE_ID_REGEX.test(id)) uniqueIds.add(id);
  }
  await Promise.allSettled(
    Array.from(uniqueIds, (id) => deleteDoc(doc(db, "product_images", id))),
  );
}
