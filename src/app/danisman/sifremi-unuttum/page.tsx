import { redirect } from "next/navigation";
import { LogoMark, OrgFooter } from "@/components/Logo";
import { PasswordResetFlow } from "@/components/PasswordResetFlow";
import { getAdvisor } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { advisorLabel } from "@/lib/types";
import { getAdminWhatsAppPhone } from "@/lib/whatsapp";

export const metadata = { title: "Danışman Şifre Sıfırlama" };

export default async function AdvisorForgotPasswordPage() {
  if (await getAdvisor()) redirect("/danisman");
  const advisors = (await readDb()).advisors
    .map((a) => ({ id: a.id, label: advisorLabel(a), name: a.fullName }))
    .sort((a, b) => a.name.localeCompare(b.name, "tr"))
    .map(({ id, label }) => ({ id, label }));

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
              role="advisor"
              options={advisors}
              adminWhatsAppPhone={getAdminWhatsAppPhone()}
              loginHref="/danisman/giris"
              title="Danışman Şifre Sıfırlama"
            />
          </div>
        </div>
      </main>
      <div className="bg-accent-gradient h-1 w-full" />
      <OrgFooter />
    </div>
  );
}
