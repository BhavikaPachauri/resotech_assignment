import { TeamRole } from "../generated/prisma/enums.js";
import { prisma } from "../lib/prisma.js";
export const listTeams = async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ message: "Authentication token is required" });
    }
    const teams = await prisma.team.findMany({
        where: req.user.role === "ADMIN"
            ? undefined
            : {
                members: {
                    some: {
                        userId: req.user.id,
                    },
                },
            },
        include: {
            members: {
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            role: true,
                        },
                    },
                },
            },
            tasks: {
                select: {
                    id: true,
                    status: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });
    return res.json({
        teams: teams.map((team) => ({
            id: team.id,
            name: team.name,
            createdAt: team.createdAt,
            members: team.members,
            stats: {
                totalTasks: team.tasks.length,
                todo: team.tasks.filter((task) => task.status === "TODO").length,
                inProgress: team.tasks.filter((task) => task.status === "IN_PROGRESS").length,
                done: team.tasks.filter((task) => task.status === "DONE").length,
            },
        })),
    });
};
export const createTeam = async (req, res) => {
    const { name } = req.body;
    if (!name?.trim()) {
        return res.status(400).json({ message: "Team name is required" });
    }
    const team = await prisma.team.create({
        data: {
            name: name.trim(),
        },
        select: {
            id: true,
            name: true,
            createdAt: true,
        },
    });
    return res.status(201).json({ team });
};
export const addTeamMember = async (req, res) => {
    const teamId = Array.isArray(req.params.teamId) ? req.params.teamId[0] : req.params.teamId;
    const { userId, role } = req.body;
    if (!teamId || !userId) {
        return res.status(400).json({ message: "Team id and user id are required" });
    }
    const [team, user] = await Promise.all([
        prisma.team.findUnique({ where: { id: teamId }, select: { id: true } }),
        prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, name: true, email: true, role: true },
        }),
    ]);
    if (!team) {
        return res.status(404).json({ message: "Team not found" });
    }
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }
    const membership = await prisma.teamMember.upsert({
        where: {
            userId_teamId: {
                userId,
                teamId,
            },
        },
        update: {
            role: role === TeamRole.ADMIN ? TeamRole.ADMIN : TeamRole.MEMBER,
        },
        create: {
            userId,
            teamId,
            role: role === TeamRole.ADMIN ? TeamRole.ADMIN : TeamRole.MEMBER,
        },
        include: {
            user: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                },
            },
        },
    });
    return res.status(201).json({ membership });
};
