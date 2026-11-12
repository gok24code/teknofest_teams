import { adminLogout } from "@/app/actions/auth";
import { PanelShell } from "@/components/PanelShell";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <PanelShell
      title="Yönetim Paneli"
      user="Yönetici"
      logout={adminLogout}
      links={[
        { href: "/admin", label: "Genel Bakış", exact: true },
        { href: "/admin/danismanlar", label: "Danışmanlar" },
        { href: "/admin/takimlar", label: "Takımlar" },
        { href: "/admin/gorevler", label: "Görevler" },
        { href: "/admin/oturumlar", label: "Oturumlar" },
      ]}
    >
      {children}
    </PanelShell>
  );
}
