import { NextResponse } from "next/server";
import { runGraphRagChat, type ChatHistoryTurn } from "@/lib/ragEngine";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      query?: unknown;
      uA?: unknown;
      uB?: unknown;
      history?: unknown;
    };

    const query = typeof body.query === "string" ? body.query.trim() : "";
    if (!query) {
      return NextResponse.json({ error: "Enter a question for the Graph-RAG Scout." }, { status: 400 });
    }
    if (query.length > 600) {
      return NextResponse.json({ error: "Keep questions under 600 characters." }, { status: 400 });
    }

    const optMatchup =
      typeof body.uA === "number" &&
      typeof body.uB === "number" &&
      Number.isInteger(body.uA) &&
      Number.isInteger(body.uB) &&
      body.uA !== body.uB
        ? { uA: body.uA, uB: body.uB }
        : undefined;

    const history: ChatHistoryTurn[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is ChatHistoryTurn =>
              typeof h === "object" &&
              h !== null &&
              ((h as ChatHistoryTurn).role === "user" || (h as ChatHistoryTurn).role === "assistant") &&
              typeof (h as ChatHistoryTurn).text === "string"
          )
          .slice(-6)
      : [];

    const response = await runGraphRagChat(query, optMatchup, history);
    return NextResponse.json(response);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "RAG chat request failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
