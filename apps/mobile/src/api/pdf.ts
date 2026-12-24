/**
 * PDF + file transport — preserves the backend's raw-bytes contract exactly:
 * POST /files/papers (and materials/file) expect `Content-Type: application/pdf`
 * with raw PDF bytes — NOT multipart. PDF-only, `%PDF-` magic bytes, per-user
 * quota, and the HOST-HONEST size ceiling (Ω+2.0): the product cap is 20 MiB,
 * but *.vercel.app APIs ride Vercel Functions whose bodies cap at 4.5 MB
 * (verified live 2026-11-11) — the backend enforces/advertises 4 MiB there
 * (/api/v1/status → data.maxPdfUploadBytes) and this mirror derives the same
 * number from the API base so the app never names a limit the host refuses.
 */
import { File, FileMode, Paths, UploadType } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import { API_BASE, ApiError, NETWORK_ERROR } from "./client";
import { useSession } from "@/auth/session";

/** 20 MiB — the PRODUCT cap (self-hosted / non-Vercel backends). */
export const PDF_MAX_BYTES = 20 * 1024 * 1024;

/** 4 MiB — the Vercel Functions transfer ceiling (under the 4.5 MB wall). */
export const VERCEL_PDF_MAX_BYTES = 4 * 1024 * 1024;

/** The effective ceiling for the CONFIGURED API host — derived, never hand-typed. */
export function effectivePdfMaxBytes(apiBase: string = API_BASE): number {
  const hostname = new URL(apiBase).hostname.toLowerCase();
  return hostname.endsWith(".vercel.app") ? VERCEL_PDF_MAX_BYTES : PDF_MAX_BYTES;
}

export function effectivePdfMaxMiB(apiBase: string = API_BASE): number {
  return Math.round(effectivePdfMaxBytes(apiBase) / (1024 * 1024));
}

/** Pick a single PDF via the system document picker (null when canceled). */
export async function pickPdf(): Promise<File | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ["application/pdf"] });
  return picked.canceled ? null : picked.result;
}

/**
 * Deep validation mirroring frontend/src/lib/pdfUpload.ts:
 * PDF-only by MIME/name, ≤20MB, and real `%PDF-` magic bytes (not just extension).
 */
export async function validatePdf(file: File): Promise<void> {
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
    throw new ApiError("PDF_ONLY", "الملف يجب أن يكون بصيغة PDF فقط.", 400);
  }
  if (file.size > effectivePdfMaxBytes()) {
    throw new ApiError(
      "PAYLOAD_TOO_LARGE",
      `حجم الملف يتجاوز الحد الأقصى المسموح (${effectivePdfMaxMiB()} ميغابايت).`,
      413,
    );
  }
  if (file.size <= 0) {
    throw new ApiError("EMPTY", "محتوى الملف فارغ.", 400);
  }
  let head: Uint8Array;
  try {
    const handle = file.open(FileMode.ReadOnly);
    try {
      head = await handle.readBytes(5);
    } finally {
      handle.close();
    }
  } catch {
    throw new ApiError("FILE_UNREADABLE", "تعذّرت قراءة الملف — اختره مجدداً.", 400);
  }
  if (!hasPdfHeader(head)) {
    throw new ApiError("BAD_PDF", "محتوى الملف ليس PDF صالحًا (بصمة الملف لا تطابق).", 400);
  }
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  return bytes.length >= 5 && String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-";
}

/**
 * Raw PDF upload with progress against a backend endpoint.
 * The endpoint path/query comes from the caller (papers vs materials differ).
 */
export async function uploadRawPdf(
  file: File,
  path: string,
  onProgress?: (fraction: number) => void,
): Promise<unknown> {
  const token = useSession.getState().accessToken;
  const res = await file.upload(`${API_BASE}${path}`, {
    uploadType: UploadType.BINARY_CONTENT,
    headers: {
      "Content-Type": "application/pdf",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    onProgress: ({ bytesSent, totalBytes }: { bytesSent: number; totalBytes: number }) => {
      if (totalBytes > 0 && onProgress) onProgress(Math.min(1, bytesSent / totalBytes));
    },
  });
  let parsed: { data?: unknown; error?: { code?: string; message?: string } } | null = null;
  try {
    parsed = JSON.parse(res.body ?? "{}");
  } catch {
    parsed = null;
  }
  if (res.status >= 400) {
    throw new ApiError(
      parsed?.error?.code ?? "UPLOAD_FAILED",
      parsed?.error?.message ?? `فشل رفع الملف (رمز ${res.status}).`,
      res.status,
    );
  }
  return parsed?.data ?? parsed;
}

const DOWNLOAD_TIMEOUT_MS = 20_000;

/** Accept the backend's two protected PDF namespaces under the configured API only. */
function protectedPdfUrl(url: string | null | undefined): string {
  const base = API_BASE.replace(/\/+$/, "");
  const apiPrefix = new URL(base).pathname.replace(/\/+$/, "");
  const relative = url?.startsWith(`${base}/`)
    ? url.slice(base.length)
    : url?.startsWith(`${apiPrefix}/files/`)
      ? url.slice(apiPrefix.length)
      : url;
  if (!relative || !/^\/files\/(papers|materials)\/[^/?#\\]+\.pdf(?:\?[^#]*)?$/i.test(relative)) {
    throw new ApiError("BAD_URL", "رابط الملف غير صالح.", 400);
  }
  // Rebuild under the trusted base rather than fetch a caller-supplied origin.
  return `${base}${relative}`;
}

function abortError(): Error {
  return Object.assign(new Error("تم إلغاء تنزيل الملف."), { name: "AbortError" });
}

/** Download an authenticated PDF to the app cache (returns a local File). */
export async function downloadAuthenticated(
  url: string | null | undefined,
  suggestedName: string,
  signal?: AbortSignal,
): Promise<File> {
  if (signal?.aborted) throw abortError();
  const abs = protectedPdfUrl(url);
  const token = useSession.getState().accessToken;
  if (!token) throw new ApiError("UNAUTHENTICATED", "يلزم تسجيل الدخول للمتابعة.", 401);

  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, DOWNLOAD_TIMEOUT_MS);
  let bytes: Uint8Array;
  try {
    // Expo's native fetch honors redirect:error on Android and iOS. The
    // protected file handlers return bytes themselves, not redirects.
    const res = await expoFetch(abs, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: "error",
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiError("DOWNLOAD_FAILED", `تعذّر تنزيل الملف (رمز ${res.status}).`, res.status);
    }
    bytes = new Uint8Array(await res.arrayBuffer());
    if (controller.signal.aborted) throw abortError();
  } catch (error) {
    if (signal?.aborted) throw abortError();
    if (controller.signal.aborted) throw new ApiError("TIMEOUT", "انتهت مهلة تنزيل الملف — أعد المحاولة.", 0);
    if (error instanceof ApiError) throw error;
    throw new ApiError(NETWORK_ERROR, "تعذّر الاتصال بخادم أُلارا لتنزيل الملف.", 0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
  if (!hasPdfHeader(bytes)) throw new ApiError("BAD_PDF", "محتوى الملف ليس PDF صالحًا.", 400);
  const safe = suggestedName.replace(/\.pdf$/i, "").replace(/[^\w.\-]+/g, "_").slice(0, 96) || "document";
  const local = new File(Paths.cache, `ula-${safe}-${Date.now()}.pdf`);
  try {
    await local.write(bytes);
  } catch {
    throw new ApiError("FILE_UNWRITABLE", "تعذّر حفظ الملف على الجهاز — أعد المحاولة.", 0);
  }
  if (signal?.aborted) {
    // A native write already in flight cannot be aborted. Clean up instead
    // of handing a stale file back to a route that closed during the write.
    try { local.delete(); } catch { /* Best-effort temporary file cleanup. */ }
    throw abortError();
  }
  return local;
}
