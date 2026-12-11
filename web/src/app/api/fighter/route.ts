import { NextRequest, NextResponse } from "next/server";
import { buildFighterDetail } from "@/lib/fighterDetail";

export async function GET(req: NextRequest) {
  const uParam = req.nextUrl.searchParams.get("u");
  const u = Number(uParam);
  if (uParam === null || !Number.isInteger(u) || u < 0) {
    return NextResponse.json(
      { error: "Query parameter 'u' must be a valid fighter index." },
      { status: 400 }
    );
  }
  const detail = buildFighterDetail(u);
  if (!detail) {
    return NextResponse.json({ error: `Fighter index ${u} not found.` }, { status: 404 });
  }
  return NextResponse.json(detail, {
    headers: {
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
    },
  });
}
