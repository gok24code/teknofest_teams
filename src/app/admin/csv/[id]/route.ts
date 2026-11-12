import { getAdminSessionId } from "@/lib/auth";
import { teamCsvResponse } from "@/lib/csv";
import { readDb } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSessionId())) return new Response("Yetkisiz", { status: 401 });
  const { id } = await params;
  const db = await readDb();
  const team = db.teams.find((w) => w.id === id);
  if (!team) return new Response("Bulunamadı", { status: 404 });
  return teamCsvResponse(db, team);
}
