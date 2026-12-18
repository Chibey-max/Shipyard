import { redirect } from "next/navigation";

/** WEB-08 names the demo poll /demo/poll; it lives at /vote. */
export default function DemoPoll() {
  redirect("/vote");
}
