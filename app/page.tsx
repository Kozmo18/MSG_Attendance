import { redirect } from "next/navigation";
import { getCurrentUserAndRole } from "@/lib/auth";

export default async function Home() {
  const { user, role } = await getCurrentUserAndRole();
  if (!user) redirect("/login");
  if (!role) redirect("/access-denied");
  redirect("/dashboard");
}
