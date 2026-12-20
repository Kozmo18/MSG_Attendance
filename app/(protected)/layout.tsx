import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireUser();
<<<<<<< HEAD
  return <AppShell role={role} email={user.email ?? "Signed-in user"} name={String(user.user_metadata?.full_name ?? "")}>{children}</AppShell>;
=======
  return <AppShell role={role} email={user.email ?? "Signed-in user"}>{children}</AppShell>;
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
}
