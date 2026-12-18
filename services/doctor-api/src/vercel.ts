// Vercel function entry: the Doctor API without sleeping (DOC-07). The bundle ships the knowledge index
// next to it; the deploy disk is read-only, so the index is copied to /tmp, where the answer cache can write.
import { copyFileSync, existsSync } from "node:fs";
import { getRequestListener } from "@hono/node-server";
import { createAppFromEnv } from "./app.ts";

const TMP = "/tmp/doctor-index.sqlite";
if (!existsSync(TMP)) copyFileSync(new URL("./index.sqlite", import.meta.url), TMP);

export default getRequestListener(createAppFromEnv({ ...process.env, DOCTOR_INDEX: TMP }).fetch);
