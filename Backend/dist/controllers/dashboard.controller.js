import { getAccessibleTeamIds, isAdmin } from "../lib/access.js";
import { prisma } from "../lib/prisma.js";
export const getDashboard = async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ message: "Authentication token is required" });
    }
    const accessibleTeamIds = await getAccessibleTeamIds(req.user);
    const [tasks, users, recentActivity, teamCount] = await Promise.all([
        prisma.task.findMany({
            where: isAdmin(req.user) ? undefined : { teamId: { in: accessibleTeamIds } },
            select: {
                id: true,
                status: true,
                assignedTo: true,
            },
        }),
        prisma.user.findMany({
            where: isAdmin(req.user)
                ? undefined
                : {
                    teams: {
                        some: {
                            teamId: {
                                in: accessibleTeamIds,
                            },
                        },
                    },
                },
            select: {
                id: true,
                name: true,
            },
        }),
        prisma.taskActivity.findMany({
            where: isAdmin(req.user)
                ? undefined
                : {
                    task: {
                        teamId: {
                            in: accessibleTeamIds,
                        },
                    },
                },
            include: {
                task: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
                user: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
            take: 8,
        }),
        isAdmin(req.user)
            ? prisma.team.count()
            : prisma.teamMember.count({
                where: {
                    userId: req.user.id,
                },
            }),
    ]);
    const statusCounts = {
        TODO: tasks.filter((task) => task.status === "TODO").length,
        IN_PROGRESS: tasks.filter((task) => task.status === "IN_PROGRESS").length,
        DONE: tasks.filter((task) => task.status === "DONE").length,
    };
    const tasksPerUser = users.map((user) => ({
        userId: user.id,
        name: user.name,
        total: tasks.filter((task) => task.assignedTo === user.id).length,
        done: tasks.filter((task) => task.assignedTo === user.id && task.status === "DONE").length,
    }));
    return res.json({
        summary: {
            totalTasks: tasks.length,
            teamCount,
            userCount: users.length,
        },
        statusCounts,
        tasksPerUser,
        recentActivity,
    });
};
