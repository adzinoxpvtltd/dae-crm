import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getClient, listUsers } from "@/lib/db";
import { canViewClient, isManager } from "@/lib/permissions";
import { ClientForm } from "@/components/ClientForm";
import { PageHeader } from "@/components/ui";
import { updateClientAction } from "../../actions";

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [client, allUsers] = await Promise.all([getClient(id), listUsers()]);
  if (!client || !canViewClient(user, client)) notFound();
  const manager = isManager(user);
  const staffList = manager ? allUsers.filter((u) => u.status === "active") : undefined;
  return (
    <>
      <PageHeader title={`Edit ${client.name}`} subtitle={client.id} />
      <ClientForm
          action={updateClientAction.bind(null, id)}
          client={client}
          staffList={staffList}
          canEditAmount={manager}
          submitLabel="Save changes"
        />
    </>
  );
}
