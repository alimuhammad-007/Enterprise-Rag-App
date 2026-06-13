import { NextRequest } from 'next/server';
import { createGroq } from '@ai-sdk/groq';
import {
  streamText,
  createUIMessageStream,
  createUIMessageStreamResponse,
} from 'ai';
import { getEmbedding } from '@/lib/embeddings';
import { createServerSupabaseClient } from '@/lib/supabase';

const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

interface MatchedChunk {
  id: string;
  document_id: string;
  content: string;
  chunk_index: number;
  similarity: number;
}

interface Source {
  documentName: string;
  chunkIndex: number;
  content: string;
  similarity: number;
}

interface ChatRequestBody {
  question: string;
  documentIds?: string[];
}

export async function POST(request: NextRequest) {
  // ── 1. Parse & validate body ───────────────────────────────────────────────
  let body: ChatRequestBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const { question, documentIds } = body;

  if (!question?.trim()) {
    return Response.json({ error: 'question is required.' }, { status: 400 });
  }

  const supabase = createServerSupabaseClient();

  // ── 2. Embed the question ──────────────────────────────────────────────────
  let embedding: number[];
  try {
    embedding = await getEmbedding(question);
  } catch (err) {
    console.error('Embedding error:', err);
    return Response.json({ error: 'Failed to embed question.' }, { status: 500 });
  }

  // ── 3. Retrieve relevant chunks ────────────────────────────────────────────
  // Fetch extra when we plan to filter by documentIds afterwards.
  const fetchCount = documentIds?.length ? 15 : 5;

  const { data: rawChunks, error: rpcError } = await supabase.rpc('match_chunks', {
    query_embedding: embedding,
    match_count: fetchCount,
  });

  if (rpcError) {
    console.error('match_chunks RPC error:', rpcError);
    return Response.json({ error: 'Failed to retrieve relevant chunks.' }, { status: 500 });
  }

  // ── 4. Filter by documentIds (if provided), keep top 5 ────────────────────
  let filtered = (rawChunks ?? []) as MatchedChunk[];
  if (documentIds?.length) {
    filtered = filtered.filter((c) => documentIds.includes(c.document_id)).slice(0, 5);
  }

  if (!filtered.length) {
    return Response.json({
      answer: 'No relevant content found for your question in the selected documents.',
      sources: [],
    });
  }

  // ── 5. Fetch document names for citation labels ────────────────────────────
  const uniqueDocIds = Array.from(new Set(filtered.map((c) => c.document_id)));

  const { data: docs } = await supabase
    .from('documents')
    .select('id, name')
    .in('id', uniqueDocIds);

  const docNameMap = new Map<string, string>(
    (docs ?? []).map((d: { id: string; name: string }) => [d.id, d.name]),
  );

  // ── 6. Build labelled context string ──────────────────────────────────────
  const context = filtered
    .map((c) => {
      const name = docNameMap.get(c.document_id) ?? 'Unknown';
      return `[Doc: ${name}, Chunk: ${c.chunk_index}]\n${c.content}`;
    })
    .join('\n\n---\n\n');

  // ── 7. Build sources list ──────────────────────────────────────────────────
  const sources: Source[] = filtered.map((c) => ({
    documentName: docNameMap.get(c.document_id) ?? 'Unknown',
    chunkIndex: c.chunk_index,
    content: c.content,
    similarity: Math.round(c.similarity * 100),
  }));

  // ── 8. Stream response (AI SDK v6 UI Message Stream) ──────────────────────
  const stream = createUIMessageStream({
    async execute({ writer }) {
      writer.write({ type: 'message-metadata', messageMetadata: { sources } });

      const result = streamText({
        model: groq('llama-3.3-70b-versatile'),
        system:
          'You are a helpful assistant. Answer questions based ONLY on the provided ' +
          'document context. Give clean, natural answers without any inline citations ' +
          'or source references in the text. Do not include [Doc:...] or [Chunk:...] ' +
          'references inside your answer. Just answer naturally as if you know the ' +
          'information. The sources will be shown separately to the user.',
        messages: [
          {
            role: 'user',
            content: `Context:\n${context}\n\nQuestion: ${question}`,
          },
        ],
      });

      // Stream each text delta, stripping any residual citation patterns
      let answerText = '';
      for await (const part of result.fullStream) {
        if (part.type === 'text-delta') {
          const cleanDelta = part.text
            .replace(/\[Doc:[^\]]*\]/g, '')
            .replace(/\[Chunk:[^\]]*\]/g, '')
            .replace(/\s{2,}/g, ' ');
          if (cleanDelta) {
            answerText += cleanDelta;
            writer.write({ type: 'text-delta', id: part.id, delta: cleanDelta });
          }
        }
      }

      // Fire-and-forget — do not await so streaming latency is unaffected
      console.log('Inserting query_log:', { question, answer_length: answerText.length });
      supabase.from('query_logs').insert({
        question,
        answer_length: answerText.length,
        doc_ids: uniqueDocIds,
        doc_names: uniqueDocIds.map((id) => docNameMap.get(id) ?? 'Unknown'),
      }).then(({ error }) => {
        if (error) console.error('query_logs insert error:', error);
      });
    },
  });

  return createUIMessageStreamResponse({ stream });
}
