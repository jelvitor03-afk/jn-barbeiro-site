import { NextRequest, NextResponse } from "next/server";

import { deleteBooking, updateBookingStatus } from "@/lib/bookings";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as { status?: string };
    const booking = await updateBookingStatus(id, body.status ?? "");

    if (!booking) {
      return NextResponse.json({ error: "Marcação não encontrada." }, { status: 404 });
    }

    return NextResponse.json({ booking });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível atualizar a marcação.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await deleteBooking(id);

  if (!deleted) {
    return NextResponse.json({ error: "Marcação não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
