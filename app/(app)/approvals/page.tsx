import { redirect } from "next/navigation";

export const instant = false;

export default async function ApprovalsPage() {
  redirect("/statements?tab=pending");
}
