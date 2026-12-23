// פענוח/הצפנת הטוקן של GitHub באמצעות אימייל + סיסמה (AES-GCM + PBKDF2).
// הקובץ המוצפן הוא content/admin.json. אפשר ליצור אותו עם make-admin.mjs
// או ממסך המנהל עצמו (החלפת טוקן), באותו פורמט בדיוק.
const b64d = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64e = (u8) => btoa(String.fromCharCode(...u8));

const ITER = 600000;

async function deriveKey(email, password, salt, iterations, usages) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(`${email.trim().toLowerCase()}\n${password}`),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    usages
  );
}

export async function decryptToken(blob, email, password) {
  const key = await deriveKey(email, password, b64d(blob.salt), blob.iter, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(blob.iv) }, key, b64d(blob.data));
  return new TextDecoder().decode(plain);
}

// מחזיר blob באותו פורמט ש-make-admin.mjs יוצר, כדי שהכניסה הרגילה תעבוד איתו.
export async function encryptToken(token, email, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(email, password, salt, ITER, ["encrypt"]);
  const data = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token))
  );
  return { v: 1, iter: ITER, salt: b64e(salt), iv: b64e(iv), data: b64e(data) };
}
