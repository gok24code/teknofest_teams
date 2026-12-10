import Link from "next/link";
import { redirect } from "next/navigation";
import { memberLogin } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { LogoMark, OrgFooter } from "@/components/Logo";
import { getMember } from "@/lib/auth";

export const metadata = { title: "Üye Girişi" };

export default async function MemberLoginPage() {
  if (await getMember()) redirect("/uye");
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
            <h2 className="text-lg font-bold">Üye Girişi</h2>
            <p className="mt-1 mb-5 text-sm text-navy-700/70">Okul numaranızı ve şifrenizi girin. İlk girişte takımınızın ortak üye şifresini kullanın.</p>
            <ActionForm action={memberLogin} className="space-y-4">
              <div>
                <label className="label" htmlFor="studentNo">Okul numarası</label>
                <input id="studentNo" name="studentNo" inputMode="numeric" className="input py-3 text-base" autoComplete="username" autoFocus required maxLength={30} />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="label mb-0" htmlFor="password">Şifre</label>
                  <Link href="/uye/sifremi-unuttum" className="text-xs font-semibold text-accent-700 hover:underline">
                    Şifremi unuttum
                  </Link>
                </div>
                <input id="password" name="password" type="password" className="input py-3 text-base" autoComplete="current-password" required maxLength={200} />
              </div>
              <SubmitButton className="btn-accent w-full py-3 text-base" pendingText="Giriş yapılıyor…">Giriş yap</SubmitButton>
            </ActionForm>
            <p className="mt-4 text-center text-sm text-navy-700/70">
              <Link href="/" className="font-semibold text-accent-700 hover:underline">Kaptan girişi</Link>
              <span className="mx-2 text-navy-700/30">·</span>
              <Link href="/danisman/giris" className="font-semibold text-accent-700 hover:underline">Danışman girişi</Link>
            </p>
          </div>
        </div>
      </main>
      <div className="bg-accent-gradient h-1 w-full" />
      <OrgFooter />
    </div>
  );
}
