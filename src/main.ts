// صيدليتي — صفحة التحميل الخاصة download.saydaliti.site. Opens with the customer's link (#XXXX-XXXX-XXXX) or a typed
// code, asks the Edge Function `download` about it, and hands out each file on a press. Without a working link the
// page shows no file. All text goes in with textContent (a pharmacy's name can never become markup).
import "./styles.css";
import { deviceOf, DownloadError, fileAddress, linkInfo, NET_FAIL, type LinkInfo } from "./api";
import { WA_NUMBER } from "./config";
import { DOWNLOAD_SITE, normalizeDownloadCode, PLATFORMS, sizeText, type Platform } from "./download-rules";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const WA_TEXT: Record<string, string> = {
  help: "أهلاً، محتاج مساعدة في تحميل برنامج صيدليتي.",
  ask: "أهلاً، عايز لينك تحميل برنامج صيدليتي.",
  activate: "أهلاً، سطّبت برنامج صيدليتي وعايز كود التفعيل.\nكود الجهاز: ",
};
const NAMES: Record<Platform, string> = { windows: "ويندوز", android: "أندرويد" };

let code: string | null = null;
/** each opening of a link gets a number: an older answer that comes late is dropped */
let turn = 0;

function show(which: "loading" | "gate" | "ready"): void {
  for (const id of ["loading", "gate", "ready"]) $(id).hidden = id !== which;
}

function gate(title: string, text: string, typed = ""): void {
  $("gate-title").textContent = title;
  $("gate-text").textContent = text;
  $("gate-text").hidden = !text;
  $<HTMLInputElement>("code").value = typed;
  show("gate");
}

function say(text: string, bad = false): void {
  $("msg").textContent = text;
  $("msg").className = bad ? "msg bad" : "msg";
}

function metaLine(info: Pick<LinkInfo, "version" | "expires" | "left">): string {
  const parts: string[] = [];
  if (info.version) parts.push(`الإصدار ${info.version}`);
  const end = new Date(info.expires);
  if (!Number.isNaN(end.getTime())) parts.push(`اللينك شغّال لحد ${new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: "Africa/Cairo", dateStyle: "long" }).format(end)}`);
  parts.push(`التحميلات الباقية: ${info.left}`);
  return parts.join(" · ");
}

function ready(info: LinkInfo): void {
  $("hello").textContent = info.holder ? `أهلاً ${info.holder}، حمّل صيدليتي` : "حمّل صيدليتي";
  $("meta").textContent = metaLine(info);

  const device = deviceOf(navigator.userAgent);
  const files = $("files");
  // the box of the device in hand comes first (in the page's order too, so the keyboard and a screen reader agree)
  files.prepend($(device === "android" ? "box-android" : "box-windows"));
  for (const p of PLATFORMS) $(`box-${p}`).classList.toggle("mine", p === device);
  const hint = $("hint");
  hint.hidden = device === "windows";
  if (device === "android") hint.textContent = `عايز نسخة الكمبيوتر؟ افتح ${DOWNLOAD_SITE.replace("https://", "")} من الكمبيوتر واكتب الكود ${code}`;
  else if (device === "other") hint.textContent = `البرنامج بيشتغل على ويندوز وأندرويد. افتح ${DOWNLOAD_SITE.replace("https://", "")} من الجهاز اللي هتسطّب عليه واكتب الكود ${code}`;

  const sums = $("sums");
  sums.replaceChildren();
  for (const p of PLATFORMS) {
    const f = info[p];
    const btn = document.querySelector<HTMLButtonElement>(`[data-get="${p}"]`)!;
    btn.disabled = !f;
    document.querySelector<HTMLElement>(`[data-size="${p}"]`)!.textContent = f ? `حجم الملف ${sizeText(f.size)}` : "الملف مش جاهز دلوقتي. كلّمنا وهنبعتهولك.";
    if (f?.sha256) {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = f.name;
      dd.textContent = f.sha256;
      dt.dir = dd.dir = "ltr";
      sums.append(dt, dd);
    }
  }
  $("check").hidden = !sums.childElementCount;
  say("");
  show("ready");
}

async function open(raw: string): Promise<void> {
  const mine = ++turn;
  code = normalizeDownloadCode(raw);
  if (!code) return gate("اكتب كود التحميل", raw.trim() ? "الكود ده ناقص أو فيه حرف غلط. راجعه من رسالة الواتساب." : "", raw.trim());
  show("loading");
  try {
    const info = await linkInfo(code);
    if (mine === turn) ready(info);
  } catch (e) {
    if (mine !== turn) return;
    const err = e instanceof DownloadError ? e : new DownloadError("NET", NET_FAIL);
    const ended = ["EXPIRED", "USED_UP", "REVOKED"].includes(err.code);
    gate(ended ? "اللينك ده مش شغّال" : err.code === "BAD_CODE" ? "اكتب كود التحميل" : "مقدرناش نفتح اللينك", err.message, ended ? "" : code ?? "");
  }
}

/** one download at a time: a second press while the first is being prepared asks for nothing */
let busy = false;
async function get(platform: Platform, btn: HTMLButtonElement): Promise<void> {
  if (busy || !code) return;
  busy = true;
  const mine = turn; // another link may be opened meanwhile: its page must not get this one's count or message
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "بنجهّز الملف…";
  say("");
  try {
    const { url, left } = await fileAddress(code, platform);
    // the address answers with a file to save, so the page stays where it is
    location.assign(url);
    if (mine !== turn) return;
    const meta = $("meta");
    meta.textContent = (meta.textContent ?? "").replace(/التحميلات الباقية: \d+/, `التحميلات الباقية: ${left}`);
    say(`نسخة ${NAMES[platform]} بدأت تنزل. تابعها من تنزيلات المتصفح، والخطوات مكتوبة تحت الزرار.`);
  } catch (e) {
    const err = e instanceof DownloadError ? e : new DownloadError("NET", NET_FAIL);
    if (mine !== turn) return;
    if (["EXPIRED", "USED_UP", "REVOKED", "BAD_CODE"].includes(err.code)) gate("اللينك ده مش شغّال", err.message);
    else say(err.message, true);
  } finally {
    busy = false;
    btn.textContent = label;
    btn.disabled = false;
  }
}

function start(): void {
  for (const a of document.querySelectorAll<HTMLAnchorElement>("a[data-wa]")) a.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(WA_TEXT[a.dataset.wa ?? "help"] ?? WA_TEXT.help)}`;
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-get]")) b.addEventListener("click", () => void get(b.dataset.get as Platform, b));
  $<HTMLFormElement>("code-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const typed = $<HTMLInputElement>("code").value;
    const good = normalizeDownloadCode(typed);
    // the code goes into the address too, so a refresh keeps the page open
    if (good) history.replaceState(null, "", `#${good}`);
    void open(typed).then(() => {
      if (!$("gate").hidden) $("code").focus();
    });
  });
  window.addEventListener("hashchange", () => void open(location.hash.slice(1)));
  void open(location.hash.slice(1));
}

start();
