// עדכון קבצי האתר ישירות ב-GitHub מתוך מסך המנהל.
// הטוקן מתקבל מפענוח הקובץ המוצפן (אימייל + סיסמה) ולא נמצא בקוד.
import { ensureIds } from "./merge.js";

export const REPO = { owner: "Yanai-lez", repo: "yanai-3d", branch: "main" };
// קבצי הנתונים יושבים בתיקייה content (ולא ב-src), כדי שעדכוני קוד לעולם לא ידרסו אותם
export const FILES = {
  products: "content/products.json",
  faq: "content/faq.json",
  colors: "content/colors.json",
  settings: "content/settings.json",
};

const API = "https://api.github.com";
const base = `${API}/repos/${REPO.owner}/${REPO.repo}/contents`;

const headers = (token) => ({
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${token}`,
  "X-GitHub-Api-Version": "2022-11-28",
});

// קידוד/פענוח UTF-8 (עברית) ל-base64
const enc = (s) => btoa(unescape(encodeURIComponent(s)));
const dec = (b) => decodeURIComponent(escape(atob(b.replace(/\n/g, ""))));

// הודעה מדויקת לפי קוד השגיאה, כדי לדעת מה באמת קרה לטוקן.
async function githubError(res, action) {
  let detail = "";
  try {
    detail = (await res.clone().json())?.message || "";
  } catch {}
  const suffix = detail ? ` (${res.status}: ${detail})` : ` (${res.status})`;
  if (res.status === 401)
    return new Error(`הטוקן של GitHub לא תקף או פג תוקפו. צריך ליצור טוקן חדש ולהחליף אותו במסך הכניסה.${suffix}`);
  if (res.status === 403)
    return new Error(`ל-GitHub אין הרשאה עם הטוקן הזה. בדוק שיש לו Contents: Read and write על הריפו yanai-3d.${suffix}`);
  if (res.status === 404)
    return new Error(`הריפו yanai-3d לא נגיש לטוקן הזה. בטוקן מסוג Fine-grained צריך לבחור את הריפו yanai-3d במפורש.${suffix}`);
  return new Error(`${action} נכשלה${suffix}`);
}

export async function getJson(token, path) {
  const res = await fetch(`${base}/${path}?ref=${REPO.branch}`, { headers: headers(token), cache: "no-store" });
  if (!res.ok) throw await githubError(res, "הטעינה");
  const json = await res.json();
  return { sha: json.sha, data: ensureIds(JSON.parse(dec(json.content))) };
}

// שמירה עם הגנה: אם הקובץ השתנה בינתיים GitHub דוחה (409/422) ואנחנו לא דורסים בשקט.
// מי שקורא (useRepoJson) טוען את הגרסה העדכנית, ממזג ומנסה שוב.
export async function saveJson(token, path, data, sha, message = "עדכון ממסך המנהל") {
  const res = await fetch(`${base}/${path}`, {
    method: "PUT",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      content: enc(JSON.stringify(data, null, 2) + "\n"),
      sha,
      branch: REPO.branch,
    }),
  });
  if (res.status === 409 || res.status === 422) {
    const err = new Error("הקובץ עודכן בינתיים ממקום אחר");
    err.code = "conflict";
    throw err;
  }
  if (!res.ok) throw await githubError(res, "השמירה");
  return (await res.json()).content.sha;
}

// החלפת טוקן: כותב את ה-blob המוצפן החדש ל-content/admin.json עם הטוקן החדש עצמו.
// אם הכתיבה מצליחה, זו גם הוכחה שלטוקן החדש יש Contents: Read and write.
export async function replaceAdminBlob(token, blob) {
  const path = "content/admin.json";
  const cur = await fetch(`${base}/${path}?ref=${REPO.branch}`, { headers: headers(token), cache: "no-store" });
  if (!cur.ok) throw await githubError(cur, "בדיקת הטוקן החדש");
  const { sha } = await cur.json();
  const res = await fetch(`${base}/${path}`, {
    method: "PUT",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "החלפת טוקן מנהל ממסך המנהל",
      content: enc(JSON.stringify(blob, null, 2) + "\n"),
      sha,
      branch: REPO.branch,
    }),
  });
  if (!res.ok) throw await githubError(res, "החלפת הטוקן");
}

// העלאת קובץ בינארי (תמונה) לנתיב חדש
export async function uploadBinary(token, path, base64, message = "העלאת תמונה ממסך המנהל") {
  const res = await fetch(`${base}/${path}`, {
    method: "PUT",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({ message, content: base64, branch: REPO.branch }),
  });
  if (!res.ok) throw await githubError(res, "העלאת התמונה");
}
