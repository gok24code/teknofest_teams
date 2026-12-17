import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import {
  addMembersToTeam,
  adminDeleteSession,
  adminSaveSession,
  assignTasks,
  createAnnouncement,
  deleteAnnouncement,
  deleteMember,
  deleteTask,
  deleteTaskReview,
  resetMemberPassword,
  resetSingleMemberPassword,
  resetTeamPassword,
  saveTaskReview,
  updateAnnouncement,
  updateMember,
  updateTask,
} from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { readDb } from "@/lib/db";
import type { TeamScope } from "@/lib/team-scope";

export const adminTeamScope = (teamId: string): TeamScope => ({
  role: "admin",
  viewer: { role: "admin" },
  base: `/admin/takimlar/${teamId}`,
  csvHref: `/admin/csv/${teamId}`,
  actions: {
    addMembers: addMembersToTeam,
    updateMember,
    deleteMember,
    assignTasks,
    updateTask,
    deleteTask,
    saveTaskReview,
    deleteTaskReview,
    saveSession: adminSaveSession,
    deleteSession: adminDeleteSession,
    resetCaptainPassword: resetTeamPassword,
    resetMemberPassword,
    resetSingleMemberPassword,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
  },
});

/** Admin takım sayfaları için takımı yükler (layout ve sayfa aynı istekte tek okuma yapar). */
export const loadAdminTeam = cache(async (teamId: string) => {
  await requireAdmin();
  const db = await readDb();
  const team = db.teams.find((t) => t.id === teamId);
  if (!team) notFound();
  return { db, team, scope: adminTeamScope(team.id) };
});
