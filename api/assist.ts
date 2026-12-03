// Vercel serves this at /api/assist. Locally, vite.config.ts serves the same handler.
import { handle } from "../server/assist.js";

export const GET = (request: Request) => handle(request, process.env);
export const POST = (request: Request) => handle(request, process.env);
