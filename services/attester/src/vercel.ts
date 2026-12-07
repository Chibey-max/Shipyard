// Vercel function entry: re-export from api/[[...route]].ts with `export { default } from "../src/vercel.ts"`.
import { handle } from "hono/vercel";
import { createAppFromEnv } from "./app.ts";

export default handle(createAppFromEnv(process.env));
