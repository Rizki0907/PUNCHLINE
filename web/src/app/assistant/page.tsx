import { Suspense } from "react";
import { RagAssistantClient } from "@/components/RagAssistantClient";

export const metadata = {
  title: "RAG Assistant | PUNCHLINE",
  description:
    "Bilingual Indonesian and English streaming Graph-RAG assistant with context pinning, chunk citations, and guardrail protection.",
};

export default function AssistantPage() {
  return (
    <Suspense fallback={null}>
      <RagAssistantClient />
    </Suspense>
  );
}
