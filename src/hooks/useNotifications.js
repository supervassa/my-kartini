import { useCallback, useEffect, useMemo, useState } from "react";
import { getRow, liveQuery, listRows } from "../lib/db/index.js";
import {
  channelsForUser,
  markNotificationsSeen,
} from "../services/notificationServices";

const HARI_INDEX = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];
const REMINDER_LEAD_MS = 2 * 60 * 60 * 1000; // pengingat kelas muncul 2 jam sebelum mulai
const TICK_MS = 60_000;
const BATAS_NOTIFIKASI = 60; // dipakai untuk query server dan untuk daftar yang ditampilkan

const todayISO = () => new Date().toISOString().slice(0, 10);
const sameName = (a, b) =>
  (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();
const toMillis = (ts) =>
  ts?.toMillis?.() ?? (typeof ts?.seconds === "number" ? ts.seconds * 1000 : 0);
const hhmmToMs = (dayDate, hhmm) => {
  const [h, m] = String(hhmm || "")
    .split(":")
    .map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const d = new Date(dayDate);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};
const basePathForRole = (role) =>
  role === "wb" ? "/wb" : role === "pengajar" ? "/pengajar" : "/admin";

// Sumber tunggal untuk daftar & badge notifikasi. Menggabungkan:
//  - notifikasi tersimpan (tabel `notifications`): WB/Pengajar difilter per kanal
//    miliknya; Admin/Superadmin hanya broadcast (filter category).
//  - pengingat jadwal turunan untuk WB/Pengajar (dihitung dari `schedules`, tidak
//    disimpan) — muncul ~2 jam sebelum kelas hari ini sampai kelas selesai.
export const useNotifications = (user) => {
  const uid = user?.uid ?? null;
  const role = user?.role ?? null;
  const paket = user?.paket ?? null;
  const nama = user?.nama ?? null;
  const isStaff = role === "admin" || role === "superadmin";
  const wantsJadwalReminder = role === "wb" || role === "pengajar";

  const [persisted, setPersisted] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [lastSeenMs, setLastSeenMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // notifications (tersimpan) + penanda "sudah dilihat", dimuat bersama
  useEffect(() => {
    if (!uid) return undefined;

    const muatNotifikasi = () => {
      // Staf: hanya broadcast (riwayat pengumuman). WB/Pengajar: notifikasi di kanalnya.
      if (isStaff) {
        return listRows("notifications", (q) =>
          q
            .eq("category", "broadcast")
            .order("created_at", { ascending: false })
            .limit(BATAS_NOTIFIKASI),
        );
      }
      const channels = channelsForUser({ uid, role, paket });
      // overlaps dengan array kosong tidak boleh dikirim.
      if (channels.length === 0) return Promise.resolve([]);
      return listRows("notifications", (q) =>
        q
          .overlaps("audiences", channels)
          .order("created_at", { ascending: false })
          .limit(BATAS_NOTIFIKASI),
      );
    };

    return liveQuery({
      tables: ["notifications", "notification_reads"],
      load: async () => {
        const [rows, read] = await Promise.all([
          muatNotifikasi(),
          // Gagal baca penanda = dianggap belum pernah dilihat (seperti sebelumnya).
          getRow("notification_reads", uid).catch(() => null),
        ]);
        return { rows, lastSeenMs: toMillis(read?.lastSeenAt) };
      },
      onData: ({ rows, lastSeenMs: seen }) => {
        // createdAt selalu ada (kolom NOT NULL dengan default now()).
        setPersisted(rows);
        setLastSeenMs(seen);
        setLoading(false);
      },
      onError: (err) => {
        console.warn("Gagal memuat notifikasi:", err);
        setLoading(false);
      },
    });
  }, [uid, role, paket, isStaff]);

  // schedules untuk pengingat jadwal (hanya WB & Pengajar)
  useEffect(() => {
    if (!wantsJadwalReminder) return undefined;
    return liveQuery({
      tables: ["schedules"],
      load: () => listRows("schedules"),
      onData: (rows) => setSchedules(rows),
      onError: (err) => console.warn("Gagal memuat jadwal untuk pengingat:", err),
    });
  }, [wantsJadwalReminder]);

  // ticker: pengingat jadwal muncul/hilang tanpa reload
  useEffect(() => {
    if (!wantsJadwalReminder) return undefined;
    const id = setInterval(() => setNowTick(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [wantsJadwalReminder]);

  const jadwalReminders = useMemo(() => {
    if (!wantsJadwalReminder) return [];
    const now = nowTick;
    const today = new Date(now);
    const hariIni = HARI_INDEX[today.getDay()];
    const iso = todayISO();
    const base = basePathForRole(role);
    const out = [];
    for (const s of schedules) {
      if (s.hari !== hariIni) continue;
      if (role === "wb" && s.paket !== paket) continue;
      if (role === "pengajar" && !sameName(s.pengajar, nama)) continue;
      const startMs = hhmmToMs(today, s.jamMulai);
      if (startMs == null) continue;
      const endMs = hhmmToMs(today, s.jamSelesai) ?? startMs + 60 * 60 * 1000;
      const showFrom = startMs - REMINDER_LEAD_MS;
      if (now < showFrom || now >= endMs) continue;
      out.push({
        id: `jadwal_${s.id}_${iso}`,
        category: "jadwal",
        title: `Kelas ${s.namaMapel} hari ini`,
        body: `${s.jamMulai}${s.jamSelesai ? `–${s.jamSelesai}` : ""} · ${s.paket}`,
        link: `${base}/jadwal`,
        ts: showFrom,
      });
    }
    return out;
  }, [wantsJadwalReminder, role, paket, nama, schedules, nowTick]);

  const items = useMemo(() => {
    const mapped = persisted.map((n) => ({
      id: n.id,
      category: n.category,
      title: n.title,
      body: n.body,
      link: n.link || null,
      createdBy: n.createdBy || "",
      createdByName: n.createdByName || "",
      // createdAt selalu ada; nowTick hanya jaga-jaga.
      ts: toMillis(n.createdAt) || nowTick,
    }));
    const merged = [
      ...mapped,
      ...jadwalReminders.map((r) => ({
        ...r,
        createdBy: "",
        createdByName: "",
      })),
    ];
    merged.sort((a, b) => b.ts - a.ts);
    // Notifikasi buatan sendiri (broadcast yang saya kirim) tidak dihitung "belum dibaca".
    return merged.slice(0, BATAS_NOTIFIKASI).map((it) => ({
      ...it,
      unread: it.ts > lastSeenMs && it.createdBy !== uid,
    }));
  }, [persisted, jadwalReminders, lastSeenMs, nowTick, uid]);

  const unreadCount = useMemo(
    () => items.reduce((n, it) => n + (it.unread ? 1 : 0), 0),
    [items],
  );

  const markAllSeen = useCallback(() => {
    if (!uid) return;
    setLastSeenMs(Date.now()); // optimistis; listener menyusul
    markNotificationsSeen(uid);
  }, [uid]);

  return { items, unreadCount, markAllSeen, loading };
};
