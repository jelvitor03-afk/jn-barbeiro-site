import { NextRequest, NextResponse } from "next/server";

import { isAdminPasswordConfigured, setAdminSessionCookie, verifyAdminPassword } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { password?: string };

  if (!isAdminPasswordConfigured()) {
    return NextResponse.json(
      { error: "ADMIN_PASSWORD não está configurado no ambiente." },
      { status: 500 },
    );
  }

  if (!verifyAdminPassword(body.password ?? "")) {
    return NextResponse.json({ error: "Senha inválida." }, { status: 401 });
  }

  await setAdminSessionCookie();
  return NextResponse.json({ ok: true });
}
