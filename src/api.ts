// صيدليتي — صفحة التحميل: the two calls to the Edge Function `download`. Whatever comes back is checked here again:
// only plain text and numbers reach the page, and only a GitHub file address is ever opened.
import { FUNCTIONS_URL } from "./config";
import { safeFileUrl, type Platform } from "./download-rules";

export interface FileInfo {
  name: string;
  size: number;
  sha256: string | null;
}
export interface LinkInfo {
  holder: string;
  expires: string;
  left: number;
  version: string;
  windows: FileInfo | null;
  android: FileInfo | null;
}

export const NET_FAIL = "مقدرناش نوصل للسيرفر. اتأكد من النت وجرّب تاني.";

/** `text` is always Arabic, written by us; `code` tells the page what happened (BAD_CODE, EXPIRED, NET …) */
export class DownloadError extends Error {
  constructor(readonly code: string, text: string) {
    super(text);
  }
}

async function call(body: Record<string, string>, fetcher: typeof fetch): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetcher(`${FUNCTIONS_URL}/download`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new DownloadError("NET", NET_FAIL);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // not JSON: handled below
  }
  const o = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  if (!res.ok || o.ok !== true) throw new DownloadError(typeof o.code === "string" ? o.code : "FAIL", typeof o.error === "string" && o.error ? o.error : NET_FAIL);
  return o;
}

function file(v: unknown): FileInfo | null {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  if (!o || typeof o.name !== "string" || typeof o.size !== "number" || !(o.size > 0)) return null;
  return { name: o.name, size: o.size, sha256: typeof o.sha256 === "string" && /^[0-9a-f]{64}$/.test(o.sha256) ? o.sha256 : null };
}

export async function linkInfo(code: string, fetcher: typeof fetch = (...a) => fetch(...a)): Promise<LinkInfo> {
  const o = await call({ action: "info", code }, fetcher);
  return {
    holder: typeof o.holder === "string" ? o.holder : "",
    expires: typeof o.expires === "string" ? o.expires : "",
    left: typeof o.left === "number" && o.left > 0 ? Math.floor(o.left) : 0,
    version: typeof o.version === "string" ? o.version : "",
    windows: file(o.windows),
    android: file(o.android),
  };
}

export async function fileAddress(code: string, platform: Platform, fetcher: typeof fetch = (...a) => fetch(...a)): Promise<{ url: string; left: number }> {
  const o = await call({ action: "get", code, platform }, fetcher);
  const url = safeFileUrl(o.url);
  if (!url) throw new DownloadError("FAIL", NET_FAIL);
  return { url, left: typeof o.left === "number" && o.left > 0 ? Math.floor(o.left) : 0 };
}

export type Device = "windows" | "android" | "other";
/** the device in the customer's hand; only decides which box comes first and the hint above them */
export function deviceOf(ua: string): Device {
  if (/android/i.test(ua)) return "android";
  if (/windows nt/i.test(ua)) return "windows";
  return "other";
}
