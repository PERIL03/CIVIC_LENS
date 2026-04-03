import { useEffect, useState } from 'react';
import Head from 'next/head';

type Issue = {
  id: string;
  lat: number;
  lng: number;
  ai: { caption: string; hashtags: string[]; civic_issue: string; department: string; real_fake: string };
  createdAt: string;
  upvotes: number;
};

export default function Admin() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('http://127.0.0.1:4000/admin/top')
      .then((r) => r.json())
      .then((d) => {
        setIssues(d.items || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <>
      <Head>
        <title>Civic Lens - Municipal Dashboard</title>
      </Head>
      <main style={{ maxWidth: 1200, margin: '0 auto', padding: 16 }}>
        <h1>Municipal Dashboard</h1>
        <p>Highest upvoted issues city-wide requiring immediate attention</p>
        
        {loading ? (
          <p>Loading top issues...</p>
        ) : issues.length === 0 ? (
          <p>No issues reported yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {issues.map((it) => (
              <div key={it.id} style={{ 
                border: '1px solid #ddd', 
                borderRadius: 12, 
                padding: 20, 
                backgroundColor: '#fff',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <h3 style={{ margin: '0 0 8px 0', color: '#333' }}>
                      {it.ai.civic_issue.charAt(0).toUpperCase() + it.ai.civic_issue.slice(1)} Issue
                    </h3>
                    <p style={{ margin: 0, color: '#666', fontSize: '0.9em' }}>
                      Department: <strong>{it.ai.department}</strong>
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ 
                      backgroundColor: '#007bff', 
                      color: 'white', 
                      padding: '4px 12px', 
                      borderRadius: 20, 
                      fontSize: '0.9em',
                      fontWeight: 'bold'
                    }}>
                      ▲ {it.upvotes} upvotes
                    </div>
                    <div style={{ 
                      marginTop: 4,
                      color: it.ai.real_fake === 'real' ? '#28a745' : '#dc3545', 
                      fontSize: '0.8em',
                      fontWeight: 'bold'
                    }}>
                      {it.ai.real_fake === 'real' ? '✓ VERIFIED' : '⚠ POTENTIALLY FAKE'}
                    </div>
                  </div>
                </div>
                
                <div style={{ marginBottom: 12 }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '1.1em' }}>{it.ai.caption}</p>
                  <div style={{ color: '#666', fontSize: '0.9em' }}>
                    {it.ai.hashtags.join(' ')}
                  </div>
                </div>
                
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  paddingTop: 12,
                  borderTop: '1px solid #eee',
                  fontSize: '0.9em',
                  color: '#666'
                }}>
                  <span>Location: {it.lat.toFixed(4)}, {it.lng.toFixed(4)}</span>
                  <span>Reported: {new Date(it.createdAt).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        
        <div style={{ marginTop: 32, textAlign: 'center' }}>
          <a href="/" style={{ color: '#007bff', textDecoration: 'none' }}>← Back to Nearby Issues</a>
        </div>
      </main>
    </>
  );
}

