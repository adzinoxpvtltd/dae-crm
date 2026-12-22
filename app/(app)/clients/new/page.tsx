import { requireUser } from "@/lib/auth";
import { listUsers } from "@/lib/db";
import { isManager } from "@/lib/permissions";
import { ClientForm } from "@/components/ClientForm";
import { PageHeader } from "@/components/ui";
import { createClientAction } from "../actions";

export const metadata = { title: "Add client" };

export default async function NewClientPage() {
  const user = await requireUser();
  const staffList = isManager(user) ? (await listUsers()).filter((u) => u.status === "active") : undefined;
  return (
    <>
      <PageHeader title="Add client" subtitle="Client details, setup date and payment due date" />
      <ClientForm action={createClientAction} staffList={staffList} canEditAmount submitLabel="Save client" />
    </>
  );
}
