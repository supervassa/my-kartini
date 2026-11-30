import { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../config/supabase.js";
import { decodeRow, nowIso } from "../lib/db/index.js";
import { getRow, insertRow, updateRow } from "../lib/db/crud.js";
import { buildPengajarLoginEmail, buildWbLoginEmail } from "../utils/wbLogin.js";

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

const ROLE_BY_CODE = {
  99: "superadmin",
  11: "admin",
  33: "pengajar",
  22: "wb",
  21: "calon_wb",
};

const normalizeRole = (role, roleCode) => {
  if (typeof role === "string" && role.trim()) {
    return role.trim().toLowerCase();
  }

  return ROLE_BY_CODE[Number(roleCode)] ?? null;
};

// Baca profil users untuk akun yang sedang login. Baris users dicari lewat auth_id,
// karena id di tabel bisa berupa UID Firebase lama.
const fetchProfileByAuthId = async (authId) => {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("auth_id", authId)
    .maybeSingle();
  if (error) throw error;
  return data ? decodeRow("users", data) : null;
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Pesan kenapa sesi ditolak (mis. akun nonaktif / masa pembayaran habis),
  // supaya LoginPage bisa menampilkannya alih-alih diam saja.
  const [authError, setAuthError] = useState("");

  // Membaca profil, memeriksa status akun, mencatat last login dan audit.
  const processUserDocument = async (authUser) => {
    if (!authUser) return null;

    try {
      const profile = await fetchProfileByAuthId(authUser.id);
      if (!profile) {
        throw new Error("Data pengguna tidak ditemukan di sistem.");
      }

      const uid = profile.id;
      const role = normalizeRole(profile.role, profile.kd_role);

      // Calon WB: akses hanya ke halaman pembayaran & lengkapi profil.
      // Kredensial "kedaluwarsa" setelah 48 jam bila belum mengunggah bukti bayar.
      if (role === "calon_wb") {
        const registration = await getRow("registrations", uid);

        const deadlineMs = registration?.deadlineAt?.toMillis?.() ?? 0;
        const expired =
          !registration ||
          registration.status === "KEDALUWARSA" ||
          (registration.status === "MENUNGGU_PEMBAYARAN" &&
            deadlineMs > 0 &&
            Date.now() > deadlineMs);

        if (expired) {
          if (registration && registration.status === "MENUNGGU_PEMBAYARAN") {
            updateRow("registrations", uid, { status: "KEDALUWARSA" }).catch(() => {});
          }
          throw new Error(
            "Masa pembayaran pendaftaran Anda (48 jam) telah berakhir. Silakan hubungi admin PKBM KARTINI.",
          );
        }

        updateRow("users", uid, { lastLogin: nowIso() }).catch(() => {});
        return {
          uid,
          authId: authUser.id,
          email: authUser.email,
          ...profile,
          role,
          registration,
        };
      }

      // Cek apakah akun aktif. Admin/Pengajar pakai status boolean;
      // WB pakai status 3-state (AKTIF/NONAKTIF/LULUS).
      if (profile.status === false || profile.status === "NONAKTIF") {
        throw new Error("Akun Anda dinonaktifkan. Silakan hubungi Admin.");
      }
      if (profile.status === "LULUS") {
        throw new Error(
          "Akun Anda berstatus Lulus dan tidak lagi memiliki akses ke portal ini.",
        );
      }

      await updateRow("users", uid, { lastLogin: nowIso() });

      // Audit login. Kegagalan mencatat audit tidak membatalkan sesi.
      try {
        await insertRow("audit_logs", {
          action: "LOGIN",
          module: "AUTH",
          targetId: uid,
          targetType: role || "user",
          performedBy: uid,
          performedByName: profile.nama || authUser.email || "Pengguna",
          performedByEmail: authUser.email || "",
          timestamp: nowIso(),
          metadata: { source: "web" },
        });
      } catch (error) {
        console.warn("Audit login belum dapat dicatat:", error);
      }

      return {
        uid,
        authId: authUser.id,
        email: authUser.email,
        ...profile,
        role,
      };
    } catch (error) {
      console.error("Error fetching user data:", error);
      // Logout otomatis jika data tidak valid/tidak ditemukan
      await supabase.auth.signOut();
      throw error;
    }
  };

  useEffect(() => {
    let active = true;

    const applySession = async (session) => {
      if (!session?.user) {
        if (active) setCurrentUser(null);
        return;
      }
      try {
        const fullUserData = await processUserDocument(session.user);
        if (!active) return;
        setCurrentUser(fullUserData);
        setAuthError("");
      } catch (err) {
        if (!active) return;
        setCurrentUser(null);
        setAuthError(err?.message || "Sesi Anda tidak dapat divalidasi.");
      }
    };

    // Dijalankan lewat setTimeout: query di dalam callback auth bisa macet
    // kalau dipanggil langsung di dalam onAuthStateChange.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(async () => {
        await applySession(session);
        if (active) {
          setLoading(false); // Selesai memuat sesi
          // Sesi siap -> lepas splash awal (dari index.html) dengan transisi halus.
          window.__hideAppSplash?.();
        }
      }, 0);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Login Google memakai redirect (Supabase tidak punya popup seperti Firebase).
  const loginWithGoogle = async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/login` },
    });
    if (error) throw error;
    return data;
  };

  const signInWithEmail = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const loginWithEmail = (email, password) => signInWithEmail(email, password);

  // Login Pengajar & Staf: isian berisi "@" dianggap email (staf/admin, akun pengajar lama);
  // selain itu dianggap username pengajar dan dipetakan ke synthetic email (seperti WB).
  const loginWithIdentifier = (identifier, password) => {
    const id = String(identifier || "").trim().toLowerCase();
    const email = id.includes("@") ? id : buildPengajarLoginEmail(id);
    return signInWithEmail(email, password);
  };

  // Login Warga Belajar: Nomor Induk (angka) dipetakan ke synthetic email di balik layar.
  const loginWithNomorInduk = (nomorInduk, password) =>
    signInWithEmail(buildWbLoginEmail(nomorInduk), password);

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const value = {
    currentUser,
    // Alias agar route guard dan halaman lain memakai satu sumber data.
    user: currentUser,
    role: currentUser?.role ?? null,
    loading,
    authError,
    clearAuthError: () => setAuthError(""),
    loginWithGoogle,
    loginWithEmail,
    loginWithIdentifier,
    loginWithNomorInduk,
    logout,
  };

  // Jangan render anak-anak komponen jika status Auth masih loading diproses
  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
