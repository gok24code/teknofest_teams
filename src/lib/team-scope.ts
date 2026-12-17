import type { FormState } from "./forms";
import type { ReviewViewer, SaveSessionInput } from "./types";

export type FormAction = (state: FormState, fd: FormData) => Promise<FormState>;
export type VoidAction = (fd: FormData) => Promise<void>;

/**
 * Takım içi işlemler. Admin ve danışman panelleri aynı takım bileşenlerini
 * kullanır; yalnızca bu aksiyonlar (ve yetki kontrolleri) farklıdır.
 */
export interface TeamActions {
  /** fd: teamId, members (JSON) */
  addMembers: FormAction;
  /** fd: id + üye alanları */
  updateMember: FormAction;
  /** fd: id, redirect="1" ise üyeler sekmesine döner */
  deleteMember: VoidAction;
  /** fd: target ("team:<id>" | "member:<id>"), title, description */
  assignTasks: FormAction;
  /** fd: id, title, description */
  updateTask: FormAction;
  /** fd: id */
  deleteTask: VoidAction;
  /** fd: taskId, comment — tamamlanmış görev için gizli değerlendirme yorumu ekler/günceller */
  saveTaskReview: FormAction;
  /** fd: taskId — yetkilinin kendi yazdığı değerlendirme yorumunu siler */
  deleteTaskReview: VoidAction;
  saveSession: (input: SaveSessionInput) => Promise<FormState>;
  /** fd: id, teamId */
  deleteSession: VoidAction;
  /** fd: id (takım), password */
  resetCaptainPassword: FormAction;
  /** fd: id (takım), password */
  resetMemberPassword: FormAction;
  /** fd: id (üye) — üyenin kişisel şifresini takımın ortak üye şifresine sıfırlar */
  resetSingleMemberPassword: FormAction;
  /** fd: teamId, title, body, pinned? */
  createAnnouncement: FormAction;
  /** fd: id, title, body, pinned? */
  updateAnnouncement: FormAction;
  /** fd: id */
  deleteAnnouncement: VoidAction;
}

export interface TeamScope {
  role: "admin" | "advisor";
  /** Gizli değerlendirme yorumlarını filtrelemek için oturum sahibi yetkili kimliği. */
  viewer: ReviewViewer;
  /** Takım sayfasının URL kökü (ör. /admin/takimlar/<id>). */
  base: string;
  csvHref: string;
  actions: TeamActions;
}
