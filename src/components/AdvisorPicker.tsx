"use client";

import { useState } from "react";

type Mode = "existing" | "new" | "none";

/**
 * Danışman seçimi: kayıtlı danışman, yeni danışman hesabı veya danışmansız.
 * Yeni takım formunda ve takım ayarlarında kullanılır.
 */
export function AdvisorPicker({
  advisors,
  defaultAdvisorId,
  defaultNewName,
  noneLabel = "Şimdilik yok",
  noneHint = "Danışmanı daha sonra takım ayarlarından veya Danışmanlar sayfasından atayabilirsiniz.",
}: {
  advisors: { id: string; label: string }[];
  /** Takımın mevcut danışmanı (ayarlarda önceden seçili gelir). */
  defaultAdvisorId?: string;
  /** Verilirse "Yeni danışman" modu bu adla dolu açılır (ör. eski kayıttaki danışman adı). */
  defaultNewName?: string;
  noneLabel?: string;
  noneHint?: string;
}) {
  const [mode, setMode] = useState<Mode>(defaultNewName || !advisors.length ? "new" : "existing");
  const option = (value: Mode, label: string) => (
    <label
      className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-sm font-semibold whitespace-nowrap ${
        mode === value ? "border-accent-500 bg-accent-300/20 text-navy-900" : "border-navy-100 text-navy-700/70 hover:border-accent-400"
      }`}
    >
      <input type="radio" name="advisorMode" value={value} checked={mode === value} onChange={() => setMode(value)} className="sr-only" />
      {label}
    </label>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {advisors.length > 0 && option("existing", "Kayıtlı danışman")}
        {option("new", "Yeni danışman")}
        {option("none", noneLabel)}
      </div>
      {mode === "existing" && (
        <div>
          <label className="label" htmlFor="advisorId">Danışman *</label>
          <select id="advisorId" name="advisorId" className="input" required defaultValue={defaultAdvisorId ?? ""}>
            <option value="" disabled>Seçin</option>
            {advisors.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>
        </div>
      )}
      {mode === "new" && (
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="label" htmlFor="newAdvisorTitle">Unvan</label>
            <input id="newAdvisorTitle" name="newAdvisorTitle" className="input" placeholder="ör. Dr. Öğr. Üyesi" maxLength={60} />
          </div>
          <div>
            <label className="label" htmlFor="newAdvisorName">Ad soyad *</label>
            <input id="newAdvisorName" name="newAdvisorName" defaultValue={defaultNewName} className="input" required maxLength={100} />
          </div>
          <div>
            <label className="label" htmlFor="advisorPassword">Danışman şifresi</label>
            <input id="advisorPassword" name="advisorPassword" type="text" className="input" placeholder="Boş → otomatik üret" autoComplete="off" maxLength={200} />
          </div>
        </div>
      )}
      {mode === "none" && <p className="text-sm text-navy-700/60">{noneHint}</p>}
    </div>
  );
}
