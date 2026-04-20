import "dotenv/config";
export const env = {
    port: Number(process.env.PORT ?? 4000),
    jwtSecret: process.env.JWT_SECRET ?? "resotech-dev-secret",
    frontendOrigin: process.env.FRONTEND_ORIGIN ?? "http://localhost:3000",
};
