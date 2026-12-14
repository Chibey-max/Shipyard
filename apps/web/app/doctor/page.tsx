import type { Metadata } from "next";
import { DoctorRoom } from "@/components/deck/doctor-room";
import "../doctor-room.css";

export const metadata: Metadata = {
  title: "Doctor | Shipyard",
  description: "Shipyard Doctor reads ME Network errors and code, names the trap, and gives the cause, the fix and the source. 21 rules, run in your browser.",
};

export default function DoctorPage() {
  return <DoctorRoom />;
}
