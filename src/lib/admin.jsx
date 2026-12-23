import { createContext, useContext, useState } from "react";
import { decryptToken, encryptToken } from "./crypto.js";
import { replaceAdminBlob } from "./github.js";

const AdminContext = createContext(null);
const KEY = "yanai3d_admin_token";

// הקובץ נוצר ע"י make-admin.mjs. אם הוא עדיין לא קיים, האתר ממשיך לעבוד כרגיל.
const mods = import.meta.glob("../../content/admin.json", { eager: true });
const BLOB = mods["../../content/admin.json"]?.default;
export const ADMIN_CONFIGURED = !!BLOB?.data;

export function AdminProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(KEY) || "";
    } catch {
      return "";
    }
  });

  // מחזיר "ok" | "wrong" | "missing"
  const login = async (email, password) => {
    if (!ADMIN_CONFIGURED) return "missing";
    try {
      const t = await decryptToken(BLOB, email, password);
      try {
        localStorage.setItem(KEY, t);
      } catch {}
      setToken(t);
      return "ok";
    } catch {
      return "wrong";
    }
  };

  // החלפת טוקן שפג: מצפין את הטוקן החדש עם האימייל+סיסמה וכותב אותו ל-GitHub
  // עם הטוקן החדש עצמו. מצליח רק אם לטוקן החדש יש הרשאת כתיבה. מחזיר "ok" או זורק שגיאה.
  const rotateToken = async (email, password, newToken) => {
    const t = newToken.trim();
    if (password.length < 12) throw new Error("הסיסמה קצרה מדי (לפחות 12 תווים). הקובץ המוצפן גלוי באינטרנט.");
    const blob = await encryptToken(t, email, password);
    await replaceAdminBlob(t, blob);
    try {
      localStorage.setItem(KEY, t);
    } catch {}
    setToken(t);
    return "ok";
  };

  const logout = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    setToken("");
  };

  return (
    <AdminContext.Provider value={{ isAdmin: !!token, token, login, logout, rotateToken }}>
      {children}
    </AdminContext.Provider>
  );
}

export const useAdmin = () => useContext(AdminContext);
