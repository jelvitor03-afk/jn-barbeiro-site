import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";

import { isAdminAuthenticated } from "@/lib/admin-auth";
import { createGalleryItem } from "@/lib/site-config";
import { GALLERY_CATEGORIES, type GalleryCategory } from "@/lib/site-config-types";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET_NAME = "site-images";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const allowedImageTypes = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

function cleanText(value: FormDataEntryValue | null, fallback: string, maxLength = 120) {
  const text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);

  return text || fallback;
}

function cleanCategory(value: FormDataEntryValue | null): GalleryCategory {
  const category = String(value ?? "corte");
  return GALLERY_CATEGORIES.includes(category as GalleryCategory) ? (category as GalleryCategory) : "corte";
}

function isTruthy(value: FormDataEntryValue | null) {
  return value === "true" || value === "on" || value === "1";
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();

  if (!supabase) {
    return NextResponse.json(
      { error: "Upload de imagens requer Supabase Storage configurado no servidor." },
      { status: 503 },
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Escolha uma imagem para enviar." }, { status: 400 });
  }

  const extension = allowedImageTypes[file.type as keyof typeof allowedImageTypes];

  if (!extension) {
    return NextResponse.json({ error: "Formato inválido. Envie JPEG, PNG ou WebP." }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Imagem muito grande. O limite é 5MB." }, { status: 400 });
  }

  const today = new Date().toISOString().slice(0, 10);
  const filePath = `gallery/${today}/${randomUUID()}.${extension}`;
  const uploadBody = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage.from(BUCKET_NAME).upload(filePath, uploadBody, {
    cacheControl: "31536000",
    contentType: file.type,
    upsert: false,
  });

  if (uploadError) {
    return NextResponse.json(
      { error: `Erro ao enviar imagem para o Supabase Storage: ${uploadError.message}` },
      { status: 500 },
    );
  }

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);
  const publicUrl = data.publicUrl;

  if (!publicUrl) {
    return NextResponse.json({ error: "Não foi possível obter a URL pública da imagem." }, { status: 500 });
  }

  const title = cleanText(formData.get("title"), "Imagem da barbearia");
  const category = cleanCategory(formData.get("category"));
  const item = await createGalleryItem({
    src: publicUrl,
    title,
    category,
    alt: cleanText(formData.get("alt"), title, 180),
    isActive: true,
    isHero: isTruthy(formData.get("isHero")),
  });

  return NextResponse.json({ item }, { status: 201 });
}
