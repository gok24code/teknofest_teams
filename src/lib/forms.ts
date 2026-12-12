export type FormState = {
  error?: string;
  ok?: string;
  /** Yalnızca bir kez gösterilecek gizli değer (ör. yeni takım şifresi). */
  secret?: string;
  /** Birden fazla gizli değer (ör. kaptan + danışman şifresi); her biri bir kez gösterilir. */
  secrets?: { label: string; value: string }[];
} | null;

/** Form alanını baş/son boşlukları kırpılmış şekilde okur (isteğe bağlı üst sınır verilebilir). */
export const str = (fd: FormData, key: string, max?: number) => {
  const value = String(fd.get(key) ?? "").trim();
  return max !== undefined ? value.slice(0, max) : value;
};

export function int(fd: FormData, key: string, fallback: number, max = 1000): number {
  const n = Number.parseInt(str(fd, key), 10);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
}
