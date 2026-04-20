import { GlobalRole } from "../generated/prisma/enums.js";
import { prisma } from "./prisma.js";

export const isAdmin = (user: Express.UserPayload) => user.role === GlobalRole.ADMIN;

export const getAccessibleTeamIds = async (user: Express.UserPayload) => {
  if (isAdmin(user)) {
    const teams = await prisma.team.findMany({ select: { id: true } });
    return teams.map((team) => team.id);
  }

  const memberships = await prisma.teamMember.findMany({
    where: { userId: user.id },
    select: { teamId: true },
  });

  return memberships.map((membership) => membership.teamId);
};

export const ensureTeamAccess = async (user: Express.UserPayload, teamId: string) => {
  if (isAdmin(user)) {
    return true;
  }

  const membership = await prisma.teamMember.findUnique({
    where: {
      userId_teamId: {
        userId: user.id,
        teamId,
      },
    },
  });

  return Boolean(membership);
};

export const ensureTaskAccess = async (user: Express.UserPayload, taskId: string) => {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      assignedTo: true,
      teamId: true,
    },
  });

  if (!task) {
    return null;
  }

  if (isAdmin(user)) {
    return task;
  }

  const hasTeamAccess = await ensureTeamAccess(user, task.teamId);

  if (!hasTeamAccess) {
    return null;
  }

  return task;
};
