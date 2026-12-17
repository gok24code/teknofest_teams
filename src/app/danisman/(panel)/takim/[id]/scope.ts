import "server-only";
import { cache } from "react";
import {
  advisorAddMembers,
  advisorAssignTasks,
  advisorCreateAnnouncement,
  advisorDeleteAnnouncement,
  advisorDeleteMember,
  advisorDeleteSession,
  advisorDeleteTask,
  advisorDeleteTaskReview,
  advisorResetCaptainPassword,
  advisorResetMemberPassword,
  advisorResetSingleMemberPassword,
  advisorSaveSession,
  advisorSaveTaskReview,
  advisorUpdateAnnouncement,
  advisorUpdateMember,
  advisorUpdateTask,
} from "@/app/actions/advisor";
import { requireAdvisorTeam } from "@/lib/auth";
import type { TeamScope } from "@/lib/team-scope";

export const advisorTeamScope = (teamId: string, advisorId: string): TeamScope => ({
  role: "advisor",
  viewer: { role: "advisor", advisorId },
  base: `/danisman/takim/${teamId}`,
  csvHref: `/danisman/csv/${teamId}`,
  actions: {
    addMembers: advisorAddMembers,
    updateMember: advisorUpdateMember,
    deleteMember: advisorDeleteMember,
    assignTasks: advisorAssignTasks,
    updateTask: advisorUpdateTask,
    deleteTask: advisorDeleteTask,
    saveTaskReview: advisorSaveTaskReview,
    deleteTaskReview: advisorDeleteTaskReview,
    saveSession: advisorSaveSession,
    deleteSession: advisorDeleteSession,
    resetCaptainPassword: advisorResetCaptainPassword,
    resetMemberPassword: advisorResetMemberPassword,
    resetSingleMemberPassword: advisorResetSingleMemberPassword,
    createAnnouncement: advisorCreateAnnouncement,
    updateAnnouncement: advisorUpdateAnnouncement,
    deleteAnnouncement: advisorDeleteAnnouncement,
  },
});

/** Danışmanın kendi takımını yükler; başka takımsa 404 (layout ve sayfa aynı istekte tek okuma yapar). */
export const loadAdvisorTeam = cache(async (teamId: string) => {
  const { db, team, teams, advisor } = await requireAdvisorTeam(teamId);
  return { db, team, teams, advisor, scope: advisorTeamScope(team.id, advisor.id) };
});
