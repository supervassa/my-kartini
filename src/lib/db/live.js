// Pengganti onSnapshot. Setiap perubahan di tabel yang diawasi memicu pemuatan ulang
// lewat `load`. Realtime Supabase tetap memfilter baris dengan RLS, jadi klien hanya
// dapat pemberitahuan untuk data yang boleh dibacanya.
//
// Pemakaian:
//   const stop = liveQuery({
//     tables: ["presensi"],
//     load: () => listRows("presensi", (q) => q.eq("tanggal", hari)),
//     onData: (rows) => setRows(rows),
//     onError: (err) => console.error(err),
//   });
//   ...
//   stop();
import { supabase } from "../../config/supabase.js";

const DEBOUNCE_MS = 150;

export function liveQuery({ tables, load, onData, onError }) {
  let closed = false;
  let timer = null;
  let running = false;
  let again = false;

  const run = async () => {
    if (closed) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      const data = await load();
      if (!closed) onData(data);
    } catch (err) {
      if (!closed) onError?.(err);
    } finally {
      running = false;
      if (again && !closed) {
        again = false;
        run();
      }
    }
  };

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(run, DEBOUNCE_MS);
  };

  const channel = supabase.channel(`live-${crypto.randomUUID()}`);
  for (const table of tables) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, schedule);
  }
  channel.subscribe();

  run();

  return () => {
    closed = true;
    clearTimeout(timer);
    supabase.removeChannel(channel);
  };
}
