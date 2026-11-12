import type { TeamScope } from "@/lib/team-scope";
import type { Team } from "@/lib/types";
import { ActionForm, SubmitButton } from "../forms";

/** Kaptan ve üye şifresi kartları (admin ayarlarında ve danışmanın Şifreler sekmesinde ortak). */
export function TeamPasswords({ team, scope }: { team: Team; scope: TeamScope }) {
  return (
    <>
      <div className="card p-5">
        <h2 className="mb-1 text-lg font-bold">Kaptan şifresi</h2>
        <p className="mb-4 text-sm text-navy-700/60">
          Kaptan, takım adını seçip bu şifreyle giriş yapar. Şifreler geri okunamaz; yeni şifre belirlendiğinde kaptanın açık oturumları kapanır.
        </p>
        <ActionForm action={scope.actions.resetCaptainPassword} resetOnSuccess className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={team.id} />
          <input name="password" type="text" className="input min-w-0 flex-1" placeholder="Boş → otomatik üret" autoComplete="off" maxLength={200} />
          <SubmitButton className="btn-navy">Yeni şifre</SubmitButton>
        </ActionForm>
      </div>

      <div className="card p-5">
        <h2 className="mb-1 text-lg font-bold">Üye şifresi</h2>
        <p className="mb-4 text-sm text-navy-700/60">
          Takımın tüm üyelerinin ortak şifresidir (okul numarasıyla birlikte girilir); kaptan şifresinden bağımsızdır.
          {team.memberPasswordHash ? " Yeni şifre belirlendiğinde üyelerin açık oturumları kapanır." : " Henüz belirlenmedi; belirlenene kadar üyeler giriş yapamaz."}
        </p>
        <ActionForm action={scope.actions.resetMemberPassword} resetOnSuccess className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={team.id} />
          <input name="password" type="text" className="input min-w-0 flex-1" placeholder="Boş → otomatik üret" autoComplete="off" maxLength={200} />
          <SubmitButton className="btn-navy">{team.memberPasswordHash ? "Yeni şifre" : "Şifre belirle"}</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
