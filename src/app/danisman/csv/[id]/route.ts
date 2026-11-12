import { getAdvisor } from "@/lib/auth";
import { teamCsvResponse } from "@/lib/csv";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdvisor();
  if (!session) return new Response("Yetkisiz", { status: 401 });
  const { id } = await params;
  // Yalnızca danışmanın kendi (arşivlenmemiş) takımları; diğerleri için varlık bilgisi sızdırılmaz.
  const team = session.teams.find((t) => t.id === id);
  if (!team) return new Response("Bulunamadı", { status: 404 });
  return teamCsvResponse(session.db, team);
}
