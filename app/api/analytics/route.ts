import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase';

export async function GET() {
  const supabase = createServerSupabaseClient();

  const [docResult, chunkResult] = await Promise.all([
    supabase.from('documents').select('*', { count: 'exact', head: true }),
    supabase.from('chunks').select('*', { count: 'exact', head: true }),
  ]);

  const { count: total_documents } = docResult;
  const { count: total_chunks } = chunkResult;

  const { data: recentQuestions } = await supabase
    .from('query_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  const { count: total_questions } = await supabase
    .from('query_logs')
    .select('*', { count: 'exact', head: true });

  const { data: docTypes } = await supabase
    .from('documents')
    .select('file_type');

  const { data: usageLogs } = await supabase
    .from('query_logs')
    .select('doc_names');

  const typeMap: Record<string, number> = {};
  docTypes?.forEach((d: any) => {
    typeMap[d.file_type] = (typeMap[d.file_type] || 0) + 1;
  });
  const documents_by_type = Object.entries(typeMap).map(([file_type, count]) => ({ file_type, count }));

  const nameMap: Record<string, number> = {};
  usageLogs?.forEach((log: any) => {
    (log.doc_names ?? []).forEach((name: string) => {
      nameMap[name] = (nameMap[name] || 0) + 1;
    });
  });
  const most_used_docs = Object.entries(nameMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return NextResponse.json({
    total_documents: total_documents ?? 0,
    total_chunks: total_chunks ?? 0,
    total_questions: total_questions ?? 0,
    documents_by_type,
    recentQuestions: (recentQuestions ?? []).map((r: any) => ({
      question: r.question,
      doc_names: r.doc_names ?? [],
      created_at: r.created_at,
    })),
    most_used_docs,
  });
}
