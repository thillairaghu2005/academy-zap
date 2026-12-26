import type { Metadata } from "next";

import { CustomerRecordClient } from "@/components/admin/customer-record";

export const metadata: Metadata = { title: "Admin · Customer" };

export default async function AdminCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerRecordClient userId={id} />;
}
