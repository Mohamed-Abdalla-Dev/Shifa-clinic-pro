import { config } from "dotenv";

// Load .env.local first (Next.js convention), then fallback to .env
config({ path: ".env.local" });
config();
