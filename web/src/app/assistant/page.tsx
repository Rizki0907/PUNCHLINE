import { Suspense } from "react";
import { RagAssistantClient } from "@/components/RagAssistantClient";

export const metadata = {
  title: "RAG Assistant | PUNCHLINE",
  description:
    "Bilingual Indonesian and English Graph-RAG assistant grounded in verified PUNCHLINE evaluation tables and 2,615 fighter profiles.",
};

export default function AssistantPage() {
  return (
    <>
      <section className="page-head">
        <div className="container stack-sm">
          <h1 className="page-title">RAG Assistant</h1>
          <p className="section-intro">
            Bilingual Indonesian and English tactical assistant grounded in 62 curated metric chunks, 2,615 fighter records, and live symmetric GNN inference with betting and out-of-domain guardrails.
          </p>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <Suspense fallback={null}>
            <RagAssistantClient />
          </Suspense>
        </div>
      </section>
    </>
  );
}
