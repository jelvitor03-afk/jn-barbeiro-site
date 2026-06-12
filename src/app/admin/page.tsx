import { redirect } from "next/navigation";

import { AdminDashboard } from "@/components/AdminDashboard";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { listBookings } from "@/lib/bookings";
import { getSiteConfig } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }

  const [bookings, config] = await Promise.all([listBookings(), getSiteConfig()]);

  return <AdminDashboard initialBookings={bookings} initialConfig={config} />;
}
