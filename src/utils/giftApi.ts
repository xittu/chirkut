import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ActiveServerGiftSession,
  CreatorAccessResponse,
  GiftConfig,
  GiftReply,
  GiftStatus,
  PublicGiftLockMetadata,
  ReplyReaction,
  UnlockedGiftData,
} from '../types/gift';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

let supabaseClient: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return supabaseClient;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

interface SupabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

function isSchemaMissingError(err: SupabaseErrorLike | null | undefined): boolean {
  if (!err) return false;
  const code = (err.code || '').toUpperCase();
  const msg = (err.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    code === '42883' ||
    code === '42P01' ||
    msg.includes('could not find the function') ||
    msg.includes('schema cache')
  );
}

function mapRpcError(err: SupabaseErrorLike | null | undefined, fallbackMsg: string): Error {
  const raw = (err?.message || '').trim();
  if (raw.includes('GIFT_EXPIRED')) {
    return new Error('This gift link expired after 3 days and was automatically deleted.');
  }
  if (raw.includes('GIFT_DRAFT')) {
    return new Error('This Chirkut is still saved as a draft and has not been published yet.');
  }
  if (raw.includes('GIFT_NOT_FOUND')) {
    return new Error('Gift not found.');
  }
  if (raw.includes('GIFT_TIME_LOCKED')) {
    return new Error('This gift is time-locked until its scheduled moment.');
  }
  if (raw.includes('WRONG_PIN')) {
    return new Error('Wrong secret code. Check the hint and try again.');
  }
  if (raw.includes('INVALID_PIN')) {
    return new Error('Secret PIN must be exactly 4 digits.');
  }
  if (raw.includes('UNLOCK_AFTER_EXPIRY')) {
    return new Error('Gifts auto-delete after 3 days, so please pick a time within 72 hours.');
  }
  if (raw.includes('INVALID_UNLOCK_TIME')) {
    return new Error('Please pick a valid unlock date and time.');
  }
  if (raw.includes('UNAUTHORIZED_REPLY')) {
    return new Error('Please unlock the gift before sending a reply.');
  }
  if (raw.includes('EMPTY_MESSAGE')) {
    return new Error('Please write a short message before sending.');
  }
  if (raw.includes('UNAUTHORIZED')) {
    return new Error('Invalid temporary ID or 4-digit PIN.');
  }
  if (isSchemaMissingError(err)) {
    return new Error(
      'Supabase database setup is incomplete. Please run supabase_setup.sql in your Supabase SQL Editor.'
    );
  }
  return new Error(raw || fallbackMsg);
}

async function fetchLocalJson<T>(urlPath: string, options?: RequestInit): Promise<T> {
  const res = await fetch(urlPath, options);
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      isSupabaseConfigured()
        ? 'Supabase database setup is pending. Please run supabase_setup.sql in your Supabase SQL Editor.'
        : 'Gift service is currently unavailable.'
    );
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

export async function getPublicGiftLockMeta(giftId: string): Promise<PublicGiftLockMetadata> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.rpc('get_chirkut_lock_meta', { p_id: giftId });
    if (!error && data) {
      return data as PublicGiftLockMetadata;
    }
    if (!isSchemaMissingError(error)) {
      throw mapRpcError(error, 'This gift link could not be found.');
    }
  }

  return fetchLocalJson<PublicGiftLockMetadata>(`/api/gifts/${encodeURIComponent(giftId)}`);
}

export async function unlockGiftWithPin(
  giftId: string,
  passcode: string
): Promise<UnlockedGiftData> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.rpc('unlock_chirkut_gift', {
      p_id: giftId,
      p_passcode: passcode,
    });
    if (!error && data) {
      return data as UnlockedGiftData;
    }
    if (!isSchemaMissingError(error)) {
      throw mapRpcError(error, 'Wrong secret code. Try again.');
    }
  }

  return fetchLocalJson<UnlockedGiftData>(`/api/gifts/${encodeURIComponent(giftId)}/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
}

export async function submitGiftReply(
  giftId: string,
  replyToken: string,
  reaction: ReplyReaction,
  message: string
): Promise<GiftReply> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.rpc('submit_chirkut_reply', {
      p_id: giftId,
      p_reply_token: replyToken,
      p_reaction: reaction,
      p_message: message,
    });
    if (!error && data) {
      return data as GiftReply;
    }
    if (!isSchemaMissingError(error)) {
      throw mapRpcError(error, 'Could not send reply.');
    }
  }

  return fetchLocalJson<GiftReply>(`/api/gifts/${encodeURIComponent(giftId)}/reply`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${replyToken}`,
    },
    body: JSON.stringify({ reaction, message }),
  });
}

export async function saveOrPublishGift(params: {
  id?: string;
  creatorToken?: string;
  gift: GiftConfig;
  status: GiftStatus;
}): Promise<ActiveServerGiftSession> {
  const { id, creatorToken, gift, status } = params;
  const trimmedPasscode = gift.passcode.trim();
  const payload: Record<string, unknown> = {
    ...gift,
    passcode: trimmedPasscode,
    status,
  };

  const sb = getSupabase();
  if (sb) {
    if (id) {
      const { data, error } = await sb.rpc('update_chirkut_gift', {
        p_id: id,
        p_creator_token: creatorToken || null,
        p_passcode: trimmedPasscode || null,
        p_status: status,
        p_payload: payload,
      });
      if (!error && data) {
        const res = data as ActiveServerGiftSession;
        return {
          ...res,
          hasExistingPasscode: true,
        };
      }
      if (!isSchemaMissingError(error)) {
        throw mapRpcError(error, 'Could not update your Chirkut right now.');
      }
    } else {
      const { data, error } = await sb.rpc('create_chirkut_gift', {
        p_status: status,
        p_passcode: trimmedPasscode,
        p_payload: payload,
      });
      if (!error && data) {
        const res = data as ActiveServerGiftSession;
        return {
          ...res,
          hasExistingPasscode: true,
        };
      }
      if (!isSchemaMissingError(error)) {
        throw mapRpcError(error, 'Could not save your Chirkut right now.');
      }
    }
  }

  const endpoint = id ? `/api/gifts/${encodeURIComponent(id)}` : '/api/gifts';
  const method = id ? 'PUT' : 'POST';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (id && creatorToken) {
    headers.Authorization = `Bearer ${creatorToken}`;
  }

  const res = await fetchLocalJson<ActiveServerGiftSession>(endpoint, {
    method,
    headers,
    body: JSON.stringify(payload),
  });
  return {
    ...res,
    hasExistingPasscode: true,
  };
}

export async function accessCreatorPortal(
  id: string,
  auth: { creatorToken?: string; passcode?: string }
): Promise<CreatorAccessResponse> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.rpc('creator_access_chirkut', {
      p_id: id,
      p_creator_token: auth.creatorToken || null,
      p_passcode: auth.passcode || null,
    });
    if (!error && data) {
      return data as CreatorAccessResponse;
    }
    if (!isSchemaMissingError(error)) {
      throw mapRpcError(error, 'Invalid temporary ID or 4-digit PIN.');
    }
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth.creatorToken) {
    headers.Authorization = `Bearer ${auth.creatorToken}`;
  }

  return fetchLocalJson<CreatorAccessResponse>(
    `/api/gifts/${encodeURIComponent(id)}/creator-access`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ passcode: auth.passcode || '' }),
    }
  );
}

function parseLyricsLines(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '')
        .replace(/^\[(?:verse|chorus|bridge|intro|outro|pre-chorus|hook)[^\]]*\]$/i, '')
        .trim()
    )
    .filter((line) => line.length >= 2)
    .map((line) => line.slice(0, 140))
    .slice(0, 16);
}

export async function lookupLyrics(
  title: string,
  artist = ''
): Promise<{
  found: boolean;
  trackName?: string;
  artistName?: string;
  lyrics?: string[];
}> {
  const qs = new URLSearchParams({ title });
  if (artist) qs.set('artist', artist);

  // 1. Try local API proxy when available
  try {
    const localRes = await fetch(`/api/lyrics/lookup?${qs.toString()}`);
    const ct = localRes.headers.get('content-type') || '';
    if (localRes.ok && ct.includes('application/json')) {
      const localData = (await localRes.json()) as {
        found?: boolean;
        trackName?: string;
        artistName?: string;
        lyrics?: string[];
      };
      if (Array.isArray(localData.lyrics) && localData.lyrics.length > 0) {
        return {
          found: true,
          trackName: localData.trackName || title,
          artistName: localData.artistName || artist,
          lyrics: localData.lyrics,
        };
      }
    }
  } catch {
    // Fall through to CORS-enabled public lookup
  }

  // 2. Direct browser-safe lookup via LRCLIB (works on static Vercel hosting)
  const searchParams = new URLSearchParams();
  if (artist) {
    searchParams.set('track_name', title);
    searchParams.set('artist_name', artist);
  } else {
    searchParams.set('q', title);
  }

  const fetchLrcSearch = async (params: URLSearchParams) => {
    const resp = await fetch(`https://lrclib.net/api/search?${params.toString()}`).catch(
      () => null
    );
    if (!resp || !resp.ok) return [];
    const data = await resp.json().catch(() => []);
    return Array.isArray(data) ? data : [];
  };

  let candidates = await fetchLrcSearch(searchParams);
  if (candidates.length === 0 && artist) {
    candidates = await fetchLrcSearch(new URLSearchParams({ q: title }));
  }

  for (const item of candidates) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const raw =
      typeof rec.plainLyrics === 'string' && rec.plainLyrics.trim()
        ? rec.plainLyrics
        : typeof rec.syncedLyrics === 'string'
          ? rec.syncedLyrics
          : '';
    const lines = parseLyricsLines(raw);
    if (lines.length > 0) {
      return {
        found: true,
        trackName: typeof rec.trackName === 'string' ? rec.trackName : title,
        artistName: typeof rec.artistName === 'string' ? rec.artistName : artist,
        lyrics: lines,
      };
    }
  }

  if (artist) {
    const ovhResp = await fetch(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`
    ).catch(() => null);
    if (ovhResp && ovhResp.ok) {
      const ovhData = (await ovhResp.json().catch(() => ({}))) as { lyrics?: unknown };
      if (typeof ovhData.lyrics === 'string') {
        const lines = parseLyricsLines(ovhData.lyrics);
        if (lines.length > 0) {
          return {
            found: true,
            trackName: title,
            artistName: artist,
            lyrics: lines,
          };
        }
      }
    }
  }

  return { found: false };
}
