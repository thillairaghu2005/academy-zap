import type { Metadata } from "next";

import { UserImportClient } from "@/components/admin/user-import";

export const metadata: Metadata = { title: "Admin · Import users" };

export default function AdminUserImportPage() {
  return <UserImportClient />;
}
