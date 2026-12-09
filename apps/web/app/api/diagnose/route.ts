import { diagnose, type DiagnoseRequest } from "@/lib/diagnose";

export const dynamic = "force-dynamic";

/** POST { mode, error?, tx?, code? }: Doctor's answer for an ME error, a transaction or code. */
export async function POST(req: Request) {
  let body: DiagnoseRequest;
  try {
    body = (await req.json()) as DiagnoseRequest;
  } catch {
    return Response.json({ state: "invalid", message: "Send JSON: { mode, error, tx, code }." }, { status: 400 });
  }
  if (!["error", "tx", "code"].includes(body?.mode)) return Response.json({ state: "invalid", message: "mode must be error, tx or code." }, { status: 400 });
  try {
    const answer = await diagnose(body);
    return Response.json(answer, { status: answer.state === "invalid" ? 400 : 200 });
  } catch {
    return Response.json({ state: "invalid", message: "The ME testnet did not answer. Try again in a minute." }, { status: 503 });
  }
}
