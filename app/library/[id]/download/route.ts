import { NextRequest, NextResponse } from "next/server";
import { database } from "../../../../lib/supabase";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = await database();
  const { data } = await db
    .from("publications")
    .select("file_path,file_name")
    .eq("id", id)
    .eq("published", true)
    .eq("kind", "resource")
    .maybeSingle();
  if (!data?.file_path || !data.file_name)
    return new NextResponse(null, { status: 404 });
  const { data: file, error } = await db.storage
    .from("publications")
    .download(data.file_path);
  if (error || !file) return new NextResponse(null, { status: 404 });
  return new NextResponse(file, {
    headers: {
      "Content-Type": file.type || "application/octet-stream",
      "Content-Disposition":
        "attachment; filename*=UTF-8''" + encodeURIComponent(data.file_name),
      "Cache-Control": "no-store",
    },
  });
}
