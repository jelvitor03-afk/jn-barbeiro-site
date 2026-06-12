import { NextRequest, NextResponse } from "next/server";

import { isAdminAuthenticated } from "@/lib/admin-auth";
import { deleteGalleryItem, reorderGalleryItem, updateGalleryItem } from "@/lib/site-config";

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

  const { id } = await context.params;
  const body = await request.json();
  const item =
    body.direction === "up" || body.direction === "down"
      ? await reorderGalleryItem(id, body.direction)
      : await updateGalleryItem(id, body);

  if (!item) {
    return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ item });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await deleteGalleryItem(id);

  if (!deleted) {
    return NextResponse.json({ error: "Imagem não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
