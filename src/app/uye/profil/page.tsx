import Link from "next/link";
import { memberChangePassword, memberUpdateProfile } from "@/app/actions/member";
import { ActionForm, SubmitButton } from "@/components/forms";
import { MemberEditForm } from "@/components/MemberEditForm";
import { requireMember } from "@/lib/auth";
import { memberStats, pct, sessionsOf } from "@/lib/stats";
import { advisorLabel, UNIT_LABELS } from "@/lib/types";

export const metadata = { title: "Profilim" };

export default async function MemberProfilePage() {
  const { member, team, db } = await requireMember();
  const advisor = team.advisorId ? db.advisors.find((a) => a.id === team.advisorId) : undefined;
  const advisorText = advisor ? advisorLabel(advisor) : team.advisorName;
  const sessions = sessionsOf(db, team.id);
  const stats = memberStats(sessions, member.id);
  const remaining = Math.max(0, team.absenceLimit - stats.absent);
  const over = stats.absent > team.absenceLimit;

  const infoRows: { label: string; value: React.ReactNode }[] = [
    { label: "Takım", value: team.category ? `${team.title} (${team.category})` : team.title },
    ...(advisorText ? [{ label: "Danışman", value: advisorText }] : []),
    ...(team.captainName ? [{ label: "Takım kaptanı", value: team.captainName }] : []),
    { label: "Okul numarası", value: member.studentNo || <span className="italic text-navy-700/40">Belirtilmemiş</span> },
    { label: "Birim", value: <span className="font-semibold text-accent-700">{UNIT_LABELS[member.unit]}</span> },
    { label: "Bölüm", value: member.department || <span className="italic text-navy-700/40">Belirtilmemiş</span> },
    { label: "E-posta", value: member.email || <span className="italic text-navy-700/40">Belirtilmemiş</span> },
    { label: "Telefon", value: member.phone || <span className="italic text-navy-700/40">Belirtilmemiş</span> },
    {
      label: "Devam hakkı",
      value: (
        <Link href="/uye/devam" className="font-semibold text-navy-900 hover:text-accent-700 hover:underline">
          {over ? (
            <span className="text-red-600">Sınır aşıldı ({stats.absent}/{team.absenceLimit})</span>
          ) : (
            <span>{remaining}/{team.absenceLimit} kalan hak · {pct(stats.rate)} katılım</span>
          )}
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-navy-900">{member.fullName}</h1>
            <p className="text-sm text-navy-700/70">
              <span className="font-semibold text-accent-700">{UNIT_LABELS[member.unit]}</span>
              {member.studentNo ? ` · ${member.studentNo}` : ""}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              member.passwordHash ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-navy-100 text-navy-700"
            }`}
          >
            {member.passwordHash ? "Kişisel şifre aktif" : "Ortak şifre aktif"}
          </span>
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {infoRows.map((row) => (
            <div key={row.label} className="rounded-xl bg-navy-50/70 px-3.5 py-2.5">
              <dt className="text-xs font-semibold tracking-wide text-navy-700/60 uppercase">{row.label}</dt>
              <dd className="mt-0.5 text-navy-900">{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-3 rounded-xl bg-navy-50/70 px-3.5 py-2.5 text-sm">
          <div className="text-xs font-semibold tracking-wide text-navy-700/60 uppercase">Uygulama planındaki görevi</div>
          <div className="mt-0.5 whitespace-pre-line text-navy-900">
            {member.duty || <span className="italic text-navy-700/40">Görev alanı belirtilmemiş</span>}
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 text-lg font-bold text-navy-900">Profil bilgilerimi düzenle</h2>
        <p className="mb-4 text-sm text-navy-700/60">
          Okul numaranızı, biriminizi, görev alanınızı ve iletişim bilgilerinizi güncelleyebilirsiniz.
        </p>
        <MemberEditForm member={member} action={memberUpdateProfile} requireStudentNo omitId />
      </section>

      <section id="sifre" className="card scroll-mt-24 p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-navy-900">Şifre ayarları</h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              member.passwordHash ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-navy-100 text-navy-700"
            }`}
          >
            {member.passwordHash ? "Kişisel şifre" : "Ortak geçici şifre"}
          </span>
        </div>
        <p className="mb-4 text-sm text-navy-700/60">
          {member.passwordHash
            ? "Kişisel şifreniz aktif. Aşağıdan şifrenizi değiştirebilirsiniz. Şifrenizi unutursanız giriş ekranından kayıtlı telefonunuza SMS doğrulama kodu alarak sıfırlayabilir, ya da yöneticiniz veya danışmanınızdan takımın ortak geçici şifresine sıfırlamasını isteyebilirsiniz."
            : "Şu anda takımın ortak üye şifresini kullanıyorsunuz. Aşağıdan kendinize ait kişisel bir şifre belirleyebilirsiniz; belirledikten sonra girişlerde yalnızca kendi şifreniz geçerli olur."}
        </p>
        <ActionForm action={memberChangePassword} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="currentPassword">
              {member.passwordHash ? "Mevcut şifreniz *" : "Mevcut şifre (takım ortak şifresi) *"}
            </label>
            <input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              maxLength={200}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="newPassword">Yeni şifre *</label>
            <input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={200}
              placeholder="En az 8 karakter"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="confirmPassword">Yeni şifre (tekrar) *</label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={200}
              placeholder="Yeni şifreyi tekrar girin"
              className="input"
            />
          </div>
          <div className="sm:col-span-2">
            <SubmitButton>{member.passwordHash ? "Şifreyi güncelle" : "Kişisel şifre belirle"}</SubmitButton>
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
