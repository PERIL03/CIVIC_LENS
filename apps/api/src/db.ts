import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { haversineKm } from './util.js';

export type DbIssue = {
  id: string;
  lat: number;
  lng: number;
  note?: string | null;
  ai: any;
  created_at: string;
};

let supabase: SupabaseClient | null = null;

export function dbEnabled(): boolean {
  return !!process.env.SUPABASE_URL && !!process.env.SUPABASE_ANON_KEY;
}

export function getDb(): SupabaseClient {
  if (!supabase) {
    const url = process.env.SUPABASE_URL as string;
    const key = process.env.SUPABASE_ANON_KEY as string;
    supabase = createClient(url, key);
  }
  return supabase!;
}

export async function mergeOrInsertIssue(params: {
  lat: number;
  lng: number;
  note?: string;
  ai: any;
}): Promise<DbIssue> {
  const db = getDb();
  const civic = params.ai?.civic_issue;
  // Fetch candidates with same civic_issue to dedup by 300m
  const { data: candidates, error } = await db
    .from('issues')
    .select('id, lat, lng, note, ai, created_at')
    .contains('ai', { civic_issue: civic });
  if (error) throw error;
  const existing = (candidates || []).find((i) => haversineKm(i.lat, i.lng, params.lat, params.lng) <= 0.3);
  if (existing) {
    // Optionally update note
    if (params.note && params.note !== existing.note) {
      await db.from('issues').update({ note: params.note }).eq('id', existing.id);
      existing.note = params.note;
    }
    return existing as DbIssue;
  }
  // Insert new
  const { data, error: insErr } = await db
    .from('issues')
    .insert({ lat: params.lat, lng: params.lng, note: params.note ?? null, ai: params.ai })
    .select()
    .single();
  if (insErr) throw insErr;
  return data as DbIssue;
}

export async function listNearbyIssues(lat: number, lng: number, radiusKm: number): Promise<Array<DbIssue & { upvotes: number }>> {
  const db = getDb();
  const { data: issues, error } = await db.from('issues').select('id, lat, lng, note, ai, created_at');
  if (error) throw error;
  const filtered = (issues || []).filter((i) => haversineKm(lat, lng, i.lat, i.lng) <= radiusKm);
  // fetch upvotes and aggregate
  const { data: votes, error: vErr } = await db.from('upvotes').select('issue_id');
  if (vErr) throw vErr;
  const counts = new Map<string, number>();
  (votes || []).forEach((v) => counts.set(v.issue_id, (counts.get(v.issue_id) || 0) + 1));
  return filtered
    .map((i) => ({ ...i, upvotes: counts.get(i.id) || 0 }))
    .sort((a, b) => b.upvotes - a.upvotes);
}

export async function upvoteIssue(id: string, userKey: string, voterLat: number, voterLng: number): Promise<number> {
  const db = getDb();
  const { data: issue, error } = await db.from('issues').select('id, lat, lng').eq('id', id).single();
  if (error || !issue) throw error || new Error('Not found');
  const d = haversineKm(voterLat, voterLng, issue.lat, issue.lng);
  if (d > 7) throw Object.assign(new Error('Outside geofence'), { status: 403 });
  const { error: insErr } = await db.from('upvotes').insert({ issue_id: id, user_key: userKey }).select().single();
  if (insErr) {
    if ((insErr as any).code === '23505') {
      // unique violation, already upvoted
      throw Object.assign(new Error('Already upvoted'), { status: 409 });
    }
    throw insErr;
  }
  const { count } = await db.from('upvotes').select('*', { count: 'exact', head: true }).eq('issue_id', id);
  return count || 0;
}

