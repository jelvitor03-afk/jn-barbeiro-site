import { NextRequest, NextResponse } from "next/server";

import { isAdminAuthenticated } from "@/lib/admin-auth";
import type { BookingInput } from "@/lib/booking-types";
import { createBooking, filterBookings, getBookingAvailability, listBookings } from "@/lib/bookings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get("availability") === "1") {
    try {
      const date = request.nextUrl.searchParams.get("date") ?? "";
      const service = request.nextUrl.searchParams.get("service") ?? "";
      return NextResponse.json(await getBookingAvailability(date, service));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível consultar a disponibilidade.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const bookings = await listBookings();
  const filtered = filterBookings(bookings, {
    status: request.nextUrl.searchParams.get("status"),
    date: request.nextUrl.searchParams.get("date"),
    search: request.nextUrl.searchParams.get("search"),
  });

  return NextResponse.json({ bookings: filtered });
}

export async function POST(request: NextRequest) {
  try {
    const input = (await request.json()) as BookingInput;
    const booking = await createBooking(input);

    return NextResponse.json({ booking }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível criar a marcação.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
