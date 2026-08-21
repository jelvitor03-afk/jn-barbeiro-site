import { NextRequest, NextResponse } from "next/server";

import { bookingsToCsv, filterBookings, listBookings } from "@/lib/bookings";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const bookings = await listBookings();
  const filtered = filterBookings(bookings, {
    status: request.nextUrl.searchParams.get("status"),
    date: request.nextUrl.searchParams.get("date"),
    search: request.nextUrl.searchParams.get("search"),
  });
  const csv = `\uFEFF${bookingsToCsv(filtered)}`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jr-barbearia-marcacoes.csv"',
    },
  });
}
