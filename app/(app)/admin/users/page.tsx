import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminUsersClient } from "@/components/admin/users-client";

export const metadata: Metadata = {
  title: "Admin · Users",
  description: "User directory and role management.",
};

export default function AdminUsersPage() {
  return (
    // The client reads segment filters from the query string.
    <Suspense>
      <AdminUsersClient />
    </Suspense>
  );
}
