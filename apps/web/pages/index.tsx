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

export default function Home() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((p) => {
        const coords = { lat: p.coords.latitude, lng: p.coords.longitude };
        setLoc(coords);
        fetch(`http://127.0.0.1:4000/issues/nearby?lat=${coords.lat}&lng=${coords.lng}`)
          .then((r) => r.json())
          .then((d) => {
            setIssues(d.items || []);
            setLoading(false);
          })
          .catch(() => setLoading(false));
      });
    } else {
      setLoading(false);
    }
  }, []);

  return (
    <>
      <Head>
        <title>Civic Lens - Nearby Issues</title>
      </Head>
      <main style={{ maxWidth: 960, margin: '0 auto', padding: 16 }}>
        <h1>Civic Lens Dashboard</h1>
        <p>Highest upvoted issues near you (within 7km)</p>
        {loc && <p>Your location: {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}</p>}
        {loading ? (
          <p>Loading nearby issues...</p>
        ) : issues.length === 0 ? (
          <p>No issues found nearby. Be the first to report one!</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {issues.map((it) => (
              <li key={it.id} style={{ border: '1px solid #eee', borderRadius: 8, padding: 16, marginBottom: 12, backgroundColor: '#fafafa' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: '1.1em' }}>{it.ai.civic_issue} • {it.ai.department}</strong>
                  <span style={{ color: '#666', fontSize: '0.9em' }}>{new Date(it.createdAt).toLocaleString()}</span>
                </div>
                <div style={{ marginBottom: 8 }}>{it.ai.caption}</div>
                <div style={{ color: '#666', fontSize: '0.9em', marginBottom: 8 }}>{it.ai.hashtags.join(' ')}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#007bff', fontWeight: 'bold' }}>▲ {it.upvotes} upvotes</span>
                  <span style={{ color: it.ai.real_fake === 'real' ? '#28a745' : '#dc3545', fontSize: '0.9em' }}>
                    {it.ai.real_fake === 'real' ? '✓ Verified' : '⚠ Fake'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <a href="/admin" style={{ color: '#007bff', textDecoration: 'none' }}>View Municipal Dashboard →</a>
        </div>
      </main>
    </>
  );
}

