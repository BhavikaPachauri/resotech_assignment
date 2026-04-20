import type { GlobalRole } from "../generated/prisma/enums.js";

declare global {
  namespace Express {
    interface UserPayload {
      id: string;
      name: string;
      email: string;
      role: GlobalRole;
    }

    interface Request {
      user?: UserPayload;
    }
  }
}

export {};
