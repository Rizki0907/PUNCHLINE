import { NextResponse } from "next/server";
import { predictMatchup } from "@/lib/predictEngine";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      uA?: unknown;
      uB?: unknown;
      divId?: unknown;
      isMainEvent?: unknown;
      isApex?: unknown;
      isPpv?: unknown;
      isHighAltitude?: unknown;
    };

    const uA = Number(body.uA);
    const uB = Number(body.uB);
    if (!Number.isInteger(uA) || !Number.isInteger(uB) || uA < 0 || uB < 0) {
      return NextResponse.json(
        { error: "Provide valid integer fighter indices uA and uB." },
        { status: 400 }
      );
    }
    if (uA === uB) {
      return NextResponse.json(
        { error: "Select two different fighters to forecast a matchup." },
        { status: 400 }
      );
    }

    const result = predictMatchup(uA, uB, {
      divId: typeof body.divId === "number" && Number.isInteger(body.divId) ? body.divId : undefined,
      isMainEvent: typeof body.isMainEvent === "boolean" ? body.isMainEvent : true,
      isApex: typeof body.isApex === "boolean" ? body.isApex : false,
      isPpv: typeof body.isPpv === "boolean" ? body.isPpv : true,
      isHighAltitude: typeof body.isHighAltitude === "boolean" ? body.isHighAltitude : false,
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Prediction request failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
