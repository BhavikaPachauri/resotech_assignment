import "dotenv/config";
import { GlobalRole, TaskStatus, TeamRole } from "./generated/prisma/enums.js";
import { hashPassword } from "./lib/auth.js";
import { prisma } from "./lib/prisma.js";
const main = async () => {
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
        console.log("Seed skipped because users already exist.");
        return;
    }
    const [adminPassword, userPassword] = await Promise.all([
        hashPassword("admin123"),
        hashPassword("user123"),
    ]);
    const admin = await prisma.user.create({
        data: {
            name: "Admin User",
            email: "admin@resotech.local",
            password: adminPassword,
            role: GlobalRole.ADMIN,
        },
    });
    const member = await prisma.user.create({
        data: {
            name: "Team Member",
            email: "user@resotech.local",
            password: userPassword,
            role: GlobalRole.USER,
        },
    });
    const team = await prisma.team.create({
        data: {
            name: "Platform Squad",
        },
    });
    await prisma.teamMember.createMany({
        data: [
            {
                userId: admin.id,
                teamId: team.id,
                role: TeamRole.ADMIN,
            },
            {
                userId: member.id,
                teamId: team.id,
                role: TeamRole.MEMBER,
            },
        ],
    });
    await prisma.task.createMany({
        data: [
            {
                title: "Design assignment dashboard",
                description: "Build the overview cards and live status board.",
                status: TaskStatus.IN_PROGRESS,
                teamId: team.id,
                assignedTo: admin.id,
            },
            {
                title: "Implement task status updates",
                description: "Allow assignees to move work between columns.",
                status: TaskStatus.TODO,
                teamId: team.id,
                assignedTo: member.id,
            },
            {
                title: "Write setup documentation",
                description: "Explain how to run frontend and backend locally.",
                status: TaskStatus.DONE,
                teamId: team.id,
                assignedTo: admin.id,
            },
        ],
    });
    console.log("Seed complete.");
    console.log("Admin: admin@resotech.local / admin123");
    console.log("User: user@resotech.local / user123");
};
main()
    .catch((error) => {
    console.error(error);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
