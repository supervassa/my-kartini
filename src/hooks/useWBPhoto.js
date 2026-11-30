import { useEffect, useState } from "react";
import { getRow } from "../lib/db/index.js";

// Foto WB (tabel wb_photos, base64). Mengembalikan data URL base64 atau null
// (belum ada foto / tidak berhak baca).
//
// wb_photos tidak ikut realtime Postgres (base64 besar), jadi foto dibaca per uid.
// Setelah WB mengunggah/menghapus fotonya, halaman memanggil notifyWBPhotoChanged()
// supaya semua pemakai hook di tab ini memuat ulang (perilaku "reaktif" seperti dulu).
const PHOTO_CHANGED = "wb-photo-changed";

export const notifyWBPhotoChanged = () => {
  window.dispatchEvent(new Event(PHOTO_CHANGED));
};

export const useWBPhoto = (uid) => {
  const [photo, setPhoto] = useState(null);

  useEffect(() => {
    if (!uid) return undefined;
    let active = true;
    const load = () => {
      getRow("wb_photos", uid)
        .then((row) => {
          if (active) setPhoto(row?.base64 || null);
        })
        .catch(() => {
          if (active) setPhoto(null);
        });
    };
    load();
    window.addEventListener(PHOTO_CHANGED, load);
    return () => {
      active = false;
      window.removeEventListener(PHOTO_CHANGED, load);
    };
  }, [uid]);

  return photo;
};
