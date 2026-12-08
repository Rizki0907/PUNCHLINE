# PunchLine RAG knowledge base

Files: documents.jsonl (71 chunks), fighters.jsonl, smalltalk.json, rag_config.json.
Each JSONL line has id, category, title, text, keywords. Embed title plus text, retrieve top 5, and answer only from them.
Check smalltalk.json first for greetings, thanks, and similar messages, and use its fallback when retrieval finds nothing relevant.
Mode of the source run: FULL.
