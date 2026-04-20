import { isAdmin } from "../lib/access.js";
import { prisma } from "../lib/prisma.js";
export const listUsers = async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ message: "Authentication token is required" });
    }
    const users = await prisma.user.findMany({
        where: isAdmin(req.user)
            ? undefined
            : {
                teams: {
                    some: {
                        team: {
                            members: {
                                some: {
                                    userId: req.user.id,
                                },
                            },
                        },
                    },
                },
            },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            teams: {
                include: {
                    team: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                },
            },
        },
        orderBy: {
            createdAt: "asc",
        },
    });
    return res.json({ users });
};
