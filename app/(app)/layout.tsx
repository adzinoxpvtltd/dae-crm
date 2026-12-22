import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { logoutAction } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <AppShell name={user.name} role={user.role} logout={logoutAction}>
      {children}
    </AppShell>
  );
}
