import firebaseConfig from "../../firebase-applet-config.json";

const PUBLIC_FB_IMAGE_PREFIX = "/api/public/fb-image/";
const SAFE_IMAGE_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;
const STRICT_BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;
const ALLOWED_MIME_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_BASE64_LEN = 750_000;
const MAX_BINARY_BYTES = 600_000;

interface FirestoreStringField {
  stringValue?: string;
}

interface FirestoreDocResponse {
  fields?: {
    mimeType?: FirestoreStringField;
    dataBase64?: FirestoreStringField;
  };
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function matchesMimeMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.byteLength < 12) return false;
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

/** Serves immutable compressed product images from Firestore with magic-byte verification and caching. */
export async function handleFirestoreImageRequest(request: Request): Promise<Response | null> {
  let pathname: string;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return null;
  }

  if (!pathname.startsWith(PUBLIC_FB_IMAGE_PREFIX)) return null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  const imageId = pathname.slice(PUBLIC_FB_IMAGE_PREFIX.length);
  if (!SAFE_IMAGE_ID_REGEX.test(imageId)) {
    return new Response("Not found", { status: 404 });
  }

  const projectId = encodeURIComponent(firebaseConfig.projectId);
  const databaseId = encodeURIComponent(firebaseConfig.firestoreDatabaseId);
  const apiKey = encodeURIComponent(firebaseConfig.apiKey);
  const endpoint = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/product_images/${encodeURIComponent(imageId)}?key=${apiKey}`;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "GET",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return new Response("Could not load image", { status: 502 });
  }

  if (!res.ok) {
    return new Response("Not found", { status: res.status === 404 ? 404 : 502 });
  }

  let doc: FirestoreDocResponse;
  try {
    doc = (await res.json()) as FirestoreDocResponse;
  } catch {
    return new Response("Invalid image data", { status: 502 });
  }

  const mimeType = doc.fields?.mimeType?.stringValue ?? "";
  const dataBase64 = doc.fields?.dataBase64?.stringValue ?? "";
  if (
    !ALLOWED_MIME_TYPES.has(mimeType) ||
    dataBase64.length < 16 ||
    dataBase64.length > MAX_BASE64_LEN ||
    !STRICT_BASE64_REGEX.test(dataBase64)
  ) {
    return new Response("Invalid image data", { status: 404 });
  }

  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = base64ToBytes(dataBase64);
  } catch {
    return new Response("Invalid image encoding", { status: 502 });
  }

  if (bytes.byteLength < 12 || bytes.byteLength > MAX_BINARY_BYTES) {
    return new Response("Invalid image data", { status: 404 });
  }
  if (!matchesMimeMagicBytes(bytes, mimeType)) {
    return new Response("Invalid image format", { status: 404 });
  }

  return new Response(request.method === "HEAD" ? null : bytes, {
    status: 200,
    headers: {
      "content-type": mimeType,
      "content-length": String(bytes.byteLength),
      "x-content-type-options": "nosniff",
      "cross-origin-resource-policy": "same-origin",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
