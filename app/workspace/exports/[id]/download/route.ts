import { NextRequest, NextResponse } from "next/server";
import { database } from "../../../../../lib/supabase";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) return new NextResponse(null, { status: 404 });
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const { data: file, error } = await db.from("export_files")
    .select("file_path,filename,target_kind,target_id")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error || !file || !file.target_id) return new NextResponse(null, { status: 404 });

  const draftTable = file.target_kind === "exam" ? "exam_drafts" : "lesson_drafts";
  const { data: sourceDraft, error: draftError } = await db.from(draftTable)
    .select("id")
    .eq("id", file.target_id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (draftError || !sourceDraft) return new NextResponse(null, { status: 404 });

  const { data, error: signError } = await db.storage.from("exported_files")
    .createSignedUrl(file.file_path, 60, { download: file.filename });
  if (signError || !data?.signedUrl) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(data.signedUrl, {
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
