'use client';

import { useEffect, useState } from 'react';
import { BRANDING } from '@/lib/branding';

interface ByType { file_type: string; count: number }
interface RecentQ { question: string; doc_names: string[]; created_at: string }
interface TopDoc  { name: string; count: number }

interface Analytics {
  total_documents: number;
  total_chunks: number;
  total_questions: number;
  documents_by_type: ByType[];
  recentQuestions: RecentQ[];
  most_used_docs: TopDoc[];
}

const TYPE_COLOR: Record<string, string> = {
  pdf:     '#ef4444',
  docx:    '#3b82f6',
  txt:     '#10b981',
  md:      '#8b5cf6',
  csv:     '#f59e0b',
  pptx:    '#ec4899',
  xlsx:    '#22c55e',
  url:     BRANDING.primaryColor,
  unknown: '#555555',
};
const TYPE_ICON: Record<string, string> = {
  pdf: '📄', docx: '📝', txt: '📃', md: '📃',
  csv: '📊', pptx: '📑', xlsx: '📊', url: '🌐',
};

function timeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function StatCard({ icon, label, value }: { icon: string; label: string; value: number | string }) {
  return (
    <div style={{
      backgroundColor: '#2a2a2a', border: '1px solid #333333', borderRadius: 12,
      padding: 24, display: 'flex', flexDirection: 'column', gap: 8,
    }}>
      <span style={{ fontSize: 28 }}>{icon}</span>
      <span style={{ fontSize: 32, fontWeight: 700, color: '#f5f5f5', lineHeight: 1 }}>
        {value.toLocaleString()}
      </span>
      <span style={{ fontSize: 13, color: '#888888' }}>{label}</span>
    </div>
  );
}

function fetchAnalytics(setData: (d: Analytics) => void, setError?: (e: string) => void) {
  fetch('/api/analytics')
    .then((r) => r.json())
    .then(setData)
    .catch((e: Error) => setError?.(e.message));
}

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalytics(setData, setError);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchAnalytics(setData);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const S: Record<string, React.CSSProperties> = {
    root:    { minHeight: '100vh', backgroundColor: '#1a1a1a', color: '#f5f5f5', fontFamily: "'Inter',system-ui,sans-serif" },
    header:  { height: 56, display: 'flex', alignItems: 'center', gap: 12, padding: '0 24px', backgroundColor: '#111111', borderBottom: '1px solid #333333', position: 'sticky', top: 0, zIndex: 10 },
    content: { maxWidth: 1100, margin: '0 auto', padding: '32px 24px', display: 'flex', flexDirection: 'column', gap: 28 },
    card:    { backgroundColor: '#2a2a2a', border: '1px solid #333333', borderRadius: 12, padding: 24 },
    cardH:   { fontSize: 13, fontWeight: 600, textTransform: 'uppercase' as const, letterSpacing: '0.08em', color: '#888888', marginBottom: 20 },
    grid2:   { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 },
  };

  return (
    <div style={S.root}>
      <header style={S.header}>
        <a
          href="/"
          style={{
            display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#888888',
            textDecoration: 'none', padding: '4px 8px', borderRadius: 6,
            border: '1px solid #ffffff20', backgroundColor: '#ffffff08',
          }}
        >
          ← Back
        </a>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 6, backgroundColor: `${BRANDING.primaryColor}15`,
            border: `1px solid ${BRANDING.primaryColor}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14,
          }}>{BRANDING.logoEmoji}</div>
          <span style={{ fontWeight: 700, fontSize: 16, color: BRANDING.primaryColor }}>{BRANDING.appName}</span>
        </div>
        <span style={{ color: '#333333', fontSize: 14 }}>/</span>
        <span style={{ fontSize: 15, fontWeight: 600, color: '#f5f5f5' }}>Analytics</span>
        <button
          onClick={() => fetchAnalytics(setData)}
          style={{
            marginLeft: 'auto', backgroundColor: '#2a2a2a', border: '1px solid #333333',
            color: '#ffffff', borderRadius: 8, padding: '6px 14px', fontSize: 12,
            cursor: 'pointer',
          }}
        >
          ↻ Refresh
        </button>
      </header>

      <div style={S.content}>
        {error && (
          <div style={{ padding: 16, borderRadius: 10, backgroundColor: '#ef444422', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
            {error}
          </div>
        )}

        {!data && !error && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{ height: 120, borderRadius: 12, backgroundColor: '#2a2a2a', opacity: 0.4 }} />
            ))}
          </div>
        )}

        {data && (
          <>
            {/* Stat cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
              <StatCard icon="📄" label="Total Documents"    value={data.total_documents} />
              <StatCard icon="🧩" label="Total Chunks Indexed" value={data.total_chunks} />
              <StatCard icon="💬" label="Total Questions Asked" value={data.total_questions || data.recentQuestions.length} />
            </div>

            {/* Middle row */}
            <div style={S.grid2}>
              {/* Documents by type */}
              <div style={S.card}>
                <p style={S.cardH}>Documents by Type</p>
                {data.documents_by_type.length === 0 ? (
                  <p style={{ fontSize: 13, color: '#555555' }}>No documents yet</p>
                ) : (() => {
                  const maxCount = Math.max(...data.documents_by_type.map((d) => d.count));
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {data.documents_by_type.map(({ file_type, count }) => (
                        <div key={file_type}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontSize: 13, color: '#f5f5f5' }}>
                              {TYPE_ICON[file_type] ?? '📁'} {file_type.toUpperCase()}
                            </span>
                            <span style={{ fontSize: 13, color: '#888888' }}>{count}</span>
                          </div>
                          <div style={{ height: 6, borderRadius: 999, backgroundColor: '#333333', overflow: 'hidden' }}>
                            <div style={{
                              height: '100%', borderRadius: 999,
                              backgroundColor: TYPE_COLOR[file_type] ?? '#555555',
                              width: `${Math.round((count / maxCount) * 100)}%`,
                              transition: 'width 0.6s ease',
                            }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Most used docs */}
              <div style={S.card}>
                <p style={S.cardH}>Most Used Documents</p>
                {data.most_used_docs.length === 0 ? (
                  <p style={{ fontSize: 13, color: '#555555' }}>No queries yet</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {data.most_used_docs.map(({ name, count }, i) => {
                      const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : 'url';
                      return (
                        <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ fontSize: 13, color: '#555555', width: 16, textAlign: 'right', flexShrink: 0 }}>
                            {i + 1}
                          </span>
                          <span style={{ fontSize: 15, flexShrink: 0 }}>{TYPE_ICON[ext] ?? '📃'}</span>
                          <span style={{
                            flex: 1, fontSize: 13, color: '#f5f5f5',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}>
                            {name}
                          </span>
                          <span style={{
                            flexShrink: 0, fontSize: 11, fontWeight: 600,
                            backgroundColor: `${BRANDING.primaryColor}22`, color: BRANDING.primaryColor,
                            border: `1px solid ${BRANDING.primaryColor}44`, borderRadius: 999,
                            padding: '2px 8px',
                          }}>
                            {count}q
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Recent questions */}
            <div style={S.card}>
              <p style={S.cardH}>Recent Questions</p>
              {data.recentQuestions.length === 0 ? (
                <p style={{ fontSize: 13, color: '#555555' }}>No questions asked yet</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr>
                        {['Question', 'Document', 'Time'].map((h) => (
                          <th key={h} style={{
                            textAlign: 'left', padding: '0 12px 12px',
                            color: '#555555', fontWeight: 600, borderBottom: '1px solid #333333',
                            whiteSpace: 'nowrap',
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentQuestions.map((q, i) => (
                        <tr
                          key={i}
                          style={{ backgroundColor: i % 2 === 0 ? 'transparent' : '#1a1a1a11' }}
                        >
                          <td style={{
                            padding: '10px 12px', color: '#f5f5f5',
                            maxWidth: 380, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}>
                            {q.question.length > 80 ? q.question.slice(0, 80) + '…' : q.question}
                          </td>
                          <td style={{ padding: '10px 12px', color: '#888888', whiteSpace: 'nowrap', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {q.doc_names?.[0] ?? '—'}
                            {(q.doc_names?.length ?? 0) > 1 && (
                              <span style={{ color: '#555555', marginLeft: 4 }}>
                                +{q.doc_names.length - 1}
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '10px 12px', color: '#555555', whiteSpace: 'nowrap' }}>
                            {timeAgo(q.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
