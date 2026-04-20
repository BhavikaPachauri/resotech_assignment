import { TaskStatus } from "../generated/prisma/enums.js";
import { ensureTaskAccess, isAdmin } from "../lib/access.js";
import { broadcastEvent } from "../lib/realtime.js";
import { prisma } from "../lib/prisma.js";
const validStatuses = new Set(Object.values(TaskStatus));
export const listTasks = async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ message: "Authentication token is required" });
    }
    const tasks = await prisma.task.findMany({
        where: isAdmin(req.user)
            ? undefined
            : {
                team: {
                    members: {
                        some: {
                            userId: req.user.id,
                        },
                    },
                },
            },
        include: {
            team: {
                select: {
                    id: true,
                    name: true,
                },
            },
            assignee: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                },
            },
            activities: {
                include: {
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
                take: 5,
            },
        },
        orderBy: [
            { updatedAt: "desc" },
            { createdAt: "desc" },
        ],
    });
    return res.json({ tasks });
};
export const createTask = async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ message: "Authentication token is required" });
    }
    const { title, description, teamId, assignedTo, status } = req.body;
    if (!title?.trim() || !teamId) {
        return res.status(400).json({ message: "Title and team are required" });
    }
    const team = await prisma.team.findUnique({
        where: { id: teamId },
        select: { id: true, name: true },
    });
    if (!team) {
        return res.status(404).json({ message: "Team not found" });
    }
    if (assignedTo) {
        const membership = await prisma.teamMember.findUnique({
            where: {
                userId_teamId: {
                    userId: assignedTo,
                    teamId,
                },
            },
        });
        if (!membership) {
            return res.status(400).json({ message: "Assignee must belong to the selected team" });
        }
    }
    const nextStatus = status && validStatuses.has(status) ? status : TaskStatus.TODO;
    const task = await prisma.task.create({
        data: {
            title: title.trim(),
            description: description?.trim() || null,
            teamId,
            assignedTo: assignedTo || null,
            status: nextStatus,
            activities: {
                create: {
                    userId: req.user.id,
                    action: "TASK_CREATED",
                    newValue: nextStatus,
                },
            },
        },
        include: {
            team: {
                select: {
                    id: true,
                    name: true,
                },
            },
            assignee: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                },
            },
            activities: {
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                },
            },
        },
    });
    broadcastEvent({
        type: "task.created",
        payload: {
            taskId: task.id,
            title: task.title,
            status: task.status,
            teamId: task.teamId,
        },
    });
    return res.status(201).json({ task });
};
export const updateTask = async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ message: "Authentication token is required" });
    }
    const taskId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
    const { title, description, assignedTo, status } = req.body;
    if (!taskId) {
        return res.status(400).json({ message: "Task id is required" });
    }
    const existingTask = await ensureTaskAccess(req.user, taskId);
    if (!existingTask) {
        return res.status(404).json({ message: "Task not found or inaccessible" });
    }
    if (!isAdmin(req.user) && existingTask.assignedTo !== req.user.id) {
        return res.status(403).json({ message: "Only admins or the assignee can update this task" });
    }
    const updates = {};
    if (typeof status === "string") {
        if (!validStatuses.has(status)) {
            return res.status(400).json({ message: "Invalid task status" });
        }
        updates.status = status;
    }
    if (typeof title === "string") {
        if (!isAdmin(req.user)) {
            return res.status(403).json({ message: "Only admins can edit task details" });
        }
        updates.title = title.trim();
    }
    if (typeof description === "string" || description === null) {
        if (!isAdmin(req.user)) {
            return res.status(403).json({ message: "Only admins can edit task details" });
        }
        updates.description = description?.trim() || null;
    }
    if (assignedTo !== undefined) {
        if (!isAdmin(req.user)) {
            return res.status(403).json({ message: "Only admins can reassign tasks" });
        }
        if (assignedTo) {
            const membership = await prisma.teamMember.findUnique({
                where: {
                    userId_teamId: {
                        userId: assignedTo,
                        teamId: existingTask.teamId,
                    },
                },
            });
            if (!membership) {
                return res.status(400).json({ message: "Assignee must belong to the selected team" });
            }
        }
        updates.assignedTo = assignedTo || null;
    }
    if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No valid task updates were provided" });
    }
    const activityEntries = [];
    const currentTask = await prisma.task.findUnique({
        where: { id: taskId },
        select: {
            id: true,
            title: true,
            status: true,
            assignedTo: true,
        },
    });
    if (!currentTask) {
        return res.status(404).json({ message: "Task not found" });
    }
    if (updates.status && updates.status !== currentTask.status) {
        activityEntries.push({
            userId: req.user.id,
            action: "STATUS_CHANGED",
            oldValue: currentTask.status,
            newValue: updates.status,
        });
    }
    if (updates.assignedTo !== undefined && updates.assignedTo !== currentTask.assignedTo) {
        activityEntries.push({
            userId: req.user.id,
            action: "ASSIGNED",
            oldValue: currentTask.assignedTo,
            newValue: updates.assignedTo,
        });
    }
    const task = await prisma.task.update({
        where: { id: taskId },
        data: {
            ...updates,
            activities: activityEntries.length
                ? {
                    create: activityEntries,
                }
                : undefined,
        },
        include: {
            team: {
                select: {
                    id: true,
                    name: true,
                },
            },
            assignee: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                },
            },
            activities: {
                include: {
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
                take: 5,
            },
        },
    });
    if (updates.status && updates.status !== currentTask.status) {
        broadcastEvent({
            type: "task.status-changed",
            payload: {
                taskId: task.id,
                title: task.title,
                previousStatus: currentTask.status,
                nextStatus: task.status,
                updatedBy: req.user.name,
            },
        });
    }
    else {
        broadcastEvent({
            type: "task.updated",
            payload: {
                taskId: task.id,
                title: task.title,
            },
        });
    }
    return res.json({ task });
};
