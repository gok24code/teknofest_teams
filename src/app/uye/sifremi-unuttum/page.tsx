import { redirect } from "next/navigation";
import { LogoMark, OrgFooter } from "@/components/Logo";
import { PasswordResetFlow } from "@/components/PasswordResetFlow";
import { getMember } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { getAdminWhatsAppPhone } from "@/lib/whatsapp";

export const metadata = { title: "Üye Şifre Sıfırlama" };

export default async function MemberForgotPasswordPage() {
  if (await getMember()) redirect("/uye");
  const teams = (await readDb()).teams
    .filter((t) => !t.archived)
    .sort((a, b) => a.title.localeCompare(b.title, "tr"))
    .map((t) => ({ id: t.id, label: t.title }));

  return (
    <div className="bg-navy-gradient relative flex min-h-dvh flex-col overflow-hidden text-white">
      <div className="pointer-events-none absolute -top-40 -right-40 h-[420px] w-[420px] rounded-full bg-accent-500/10 blur-3xl" />
      <main className="relative mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <LogoMark className="h-24 w-32" priority />
          <h1 className="text-accent-gradient mt-4 text-5xl font-black tracking-[0.25em]">TTS</h1>
          <p className="mt-2 text-sm font-medium text-white/70">Teknofest Takım Takip Sistemi</p>
        </div>

        <div className="overflow-hidden rounded-2xl bg-white text-navy-900 shadow-2xl">
          <div className="bg-accent-gradient h-1" />
          <div className="p-6">
            <PasswordResetFlow
              role="member"
              options={teams}
              adminWhatsAppPhone={getAdminWhatsAppPhone()}
              loginHref="/uye/giris"
              title="Üye Şifre Sıfırlama"
            />
          </div>
        </div>
      </main>
      <div className="bg-accent-gradient h-1 w-full" />
      <OrgFooter />
    </div>
  );
}
