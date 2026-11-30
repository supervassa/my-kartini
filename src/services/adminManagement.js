// Manajemen akun admin oleh superadmin. Admin tersimpan di tabel users (role admin/superadmin).
import { updateRow, nowIso } from "../lib/db/index.js";
import { invokeEdge } from "../lib/edge.js";
import { createAuditLog } from "./adminServices";

// Superadmin membuat akun admin. Password dari form dipakai bila diisi; bila kosong, server
// membuat password acak dan mengirim tautan reset.
export const createAdmin = async ({ nama, username, email, password }, actor) => {
  const res = await invokeEdge("admin-users", {
    action: "createStaff",
    role: "admin",
    nama: nama.trim(),
    username: username.trim(),
    email: email.trim().toLowerCase(),
    ...(password ? { password } : {}),
  });
  void actor; // audit dicatat server
  return res.uid;
};

export const setAdminStatus = async (admin, actor) => {
  const nextStatus = !admin.status;
  await updateRow("users", admin.id, { status: nextStatus });
  await createAuditLog(
    actor,
    nextStatus ? "ACTIVATE" : "DEACTIVATE",
    "ADMIN_MANAGEMENT",
    admin.id,
    { nama: admin.nama },
  );
};

// Superadmin kirim tautan reset password ke admin. Dikirim server (admin-users).
export const resetAdminPassword = async (admin, actor) => {
  void actor;
  await invokeEdge("admin-users", { action: "sendResetEmail", userId: admin.id });
};

// Superadmin menaikkan admin -> superadmin atau menurunkan superadmin -> admin.
// Tidak boleh mengubah role akun sendiri (guard users_guard menolaknya juga).
export const setAdminRole = async (admin, nextRole, actor) => {
  if (nextRole !== "admin" && nextRole !== "superadmin")
    throw new Error("Role tidak valid.");
  if (admin.id === actor?.uid)
    throw new Error("Anda tidak dapat mengubah role akun Anda sendiri.");

  const kdRole = nextRole === "superadmin" ? 99 : 11;
  await updateRow("users", admin.id, { role: nextRole, kd_role: kdRole });
  await createAuditLog(actor, "UPDATE", "ADMIN_MANAGEMENT", admin.id, {
    role: nextRole,
    at: nowIso(),
  });
};
