import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

interface FlowerNoteRecord {
  id: string;
  message: string;
  subtext: string;
  sticker: 'kitten' | 'bear' | 'music' | 'heart';
  voiceNoteDataUrl?: string;
}

interface GiftTrackRecord {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
  presetMelodyId: 'birthday-chime' | 'warm-lullaby' | 'starlight-waltz' | 'golden-hour';
  customAudioDataUrl?: string;
  lyrics: string[];
}

interface MemoryPhotoRecord {
  id: string;
  imageUrl: string;
  caption: string;
  dateLabel: string;
}

interface GiftReplyRecord {
  id: string;
  reaction: 'loved' | 'teary' | 'best' | 'hug';
  message: string;
  createdAt: string;
}

type GiftStatus = 'draft' | 'published';

interface StoredGiftRecord {
  id: string;
  status: GiftStatus;
  occasion: 'birthday' | 'anniversary' | 'love' | 'wedding' | 'custom';
  customOccasionName?: string;
  theme: 'rose' | 'lavender' | 'sage' | 'gold';
  language: 'en' | 'bn';
  recipientName: string;
  senderName: string;
  lockTitle: string;
  lockSubtitle: string;
  passcodeHint: string;
  passcodeSalt: string;
  passcodeHash: string;
  creatorPasswordSalt?: string;
  creatorPasswordHash?: string;
  creatorTokenHash: string;
  unlockScheduleEnabled: boolean;
  unlockAt?: string;
  unlockScheduleNote: string;
  photoOneUrl: string;
  photoTwoUrl: string;
  flowerTitle: string;
  flowerSubtitle: string;
  flowerNotes: FlowerNoteRecord[];
  playlistTitle: string;
  tracks: GiftTrackRecord[];
  albumTitle: string;
  memoryPhotos: MemoryPhotoRecord[];
  envelopeLabel: string;
  letterSalutation: string;
  letterBody: string;
  letterSignature: string;
  qrCaption: string;
  qrSubNote: string;
  replies: GiftReplyRecord[];
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'gifts.json');
const MAX_STORED_GIFTS = 400;
const GIFT_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days (72 hours)
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000; // Sweep every 10 minutes
const SESSION_SIGNING_KEY = crypto.randomBytes(32);

const ALLOWED_OCCASIONS = new Set(['birthday', 'anniversary', 'love', 'wedding', 'custom']);
const ALLOWED_THEMES = new Set(['rose', 'lavender', 'sage', 'gold']);
const ALLOWED_LANGUAGES = new Set(['en', 'bn']);
const ALLOWED_STICKERS = new Set(['kitten', 'bear', 'music', 'heart']);
const ALLOWED_REACTIONS = new Set(['loved', 'teary', 'best', 'hug']);
const ALLOWED_MELODIES = new Set([
  'birthday-chime',
  'warm-lullaby',
  'starlight-waltz',
  'golden-hour',
]);

const giftStore = new Map<string, StoredGiftRecord>();
const unlockAttempts = new Map<string, { count: number; resetAt: number }>();

function assertSafeStorePath(): void {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Unsafe data store path');
  }
}

function getGiftExpiresMs(record: StoredGiftRecord): number {
  if (record.expiresAt) {
    const exp = Date.parse(record.expiresAt);
    if (Number.isFinite(exp)) return exp;
  }
  const created = Date.parse(record.createdAt);
  if (Number.isFinite(created)) return created + GIFT_TTL_MS;
  return 0;
}

function isGiftExpired(record: StoredGiftRecord, now = Date.now()): boolean {
  const expMs = getGiftExpiresMs(record);
  return !Number.isFinite(expMs) || now >= expMs;
}

async function persistGiftsToDisk(): Promise<void> {
  assertSafeStorePath();
  await fs.mkdir(DATA_DIR, { recursive: true });
  const now = Date.now();
  const records = Array.from(giftStore.values())
    .filter((rec) => !isGiftExpired(rec, now))
    .slice(-MAX_STORED_GIFTS);
  const tempPath = `${STORE_PATH}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(records), 'utf8');
  await fs.rename(tempPath, STORE_PATH);
}

async function purgeExpiredGifts(): Promise<number> {
  const now = Date.now();
  let removed = 0;
  for (const [id, record] of giftStore.entries()) {
    if (isGiftExpired(record, now)) {
      giftStore.delete(id);
      removed += 1;
    }
  }
  if (removed > 0) {
    await persistGiftsToDisk();
  }
  return removed;
}

function getActiveGiftOrExpire(
  id: string
): { status: 'ok'; record: StoredGiftRecord } | { status: 'missing' | 'expired' } {
  const record = giftStore.get(id);
  if (!record) return { status: 'missing' };
  if (isGiftExpired(record)) {
    giftStore.delete(id);
    void persistGiftsToDisk().catch((err) => console.error('Failed to persist purge:', err));
    return { status: 'expired' };
  }
  return { status: 'ok', record };
}

async function loadGiftsFromDisk(): Promise<void> {
  assertSafeStorePath();
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    let skippedExpired = 0;
    const now = Date.now();
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.id === 'string' && typeof item.passcodeHash === 'string') {
          const rec = item as StoredGiftRecord;
          if (!rec.status) rec.status = 'published';
          if (!rec.updatedAt) rec.updatedAt = rec.createdAt;
          if (isGiftExpired(rec, now)) {
            skippedExpired += 1;
          } else {
            giftStore.set(rec.id, rec);
          }
        }
      }
    }
    if (skippedExpired > 0) {
      await persistGiftsToDisk();
    }
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? (err as { code?: string }).code
        : undefined;
    if (code !== 'ENOENT') {
      console.error('Failed to read gift store:', err);
    }
  }
}

function hashSecret(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 32).toString('hex');
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function verifySecretHash(secret: string, salt: string, expectedHex: string): boolean {
  if (!salt || !expectedHex) return false;
  const actualBuf = Buffer.from(hashSecret(secret, salt), 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function signReplyToken(giftId: string): string {
  const payload = `${giftId}:${Date.now()}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('hex');
  return `${payload}:${sig}`;
}

function verifyReplyToken(giftId: string, token: string): boolean {
  const parts = token.split(':');
  if (parts.length !== 3) return false;
  const [tid, tsStr, sig] = parts;
  if (tid !== giftId) return false;
  const ts = Number(tsStr);
  if (!Number.isFinite(ts) || Date.now() - ts > 12 * 60 * 60 * 1000) return false;
  const expected = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(`${tid}:${tsStr}`)
    .digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getCreatorAnchor(record: StoredGiftRecord): string {
  return (record.creatorPasswordHash || record.creatorTokenHash).slice(0, 16);
}

function signCreatorSessionToken(giftId: string, anchor: string): string {
  const payload = `c:${giftId}:${Date.now()}:${anchor}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('hex');
  return `${payload}:${sig}`;
}

function verifyCreatorAuth(
  record: StoredGiftRecord,
  bearerToken: string,
  creatorPassword?: string
): boolean {
  if (bearerToken) {
    // Direct initial creator token check
    if (record.creatorTokenHash) {
      const a = Buffer.from(hashToken(bearerToken), 'hex');
      const b = Buffer.from(record.creatorTokenHash, 'hex');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return true;
      }
    }
    // Signed creator session token check
    const parts = bearerToken.split(':');
    if (parts.length === 5 && parts[0] === 'c') {
      const [, tid, tsStr, anchor, sig] = parts;
      const ts = Number(tsStr);
      if (
        tid === record.id &&
        Number.isFinite(ts) &&
        Date.now() - ts <= 24 * 60 * 60 * 1000 &&
        anchor === getCreatorAnchor(record)
      ) {
        const expected = crypto
          .createHmac('sha256', SESSION_SIGNING_KEY)
          .update(`c:${tid}:${tsStr}:${anchor}`)
          .digest('hex');
        const a = Buffer.from(sig, 'hex');
        const b = Buffer.from(expected, 'hex');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          return true;
        }
      }
    }
  }

  if (
    creatorPassword &&
    creatorPassword.length >= 4 &&
    creatorPassword.length <= 64 &&
    record.creatorPasswordSalt &&
    record.creatorPasswordHash
  ) {
    return verifySecretHash(creatorPassword, record.creatorPasswordSalt, record.creatorPasswordHash);
  }

  return false;
}

function cleanText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function isSafeImageAsset(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_-]+\.jpg$/.test(url)) {
    return true;
  }
  if (
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url) &&
    url.length <= 1_800_000
  ) {
    return true;
  }
  return false;
}

function isSafeAudioAsset(url: unknown, maxBytes = 4_500_000): url is string {
  if (typeof url !== 'string') return false;
  return (
    /^data:audio\/(mpeg|mp3|wav|ogg|mp4|x-m4a|aac|webm)(?:;[a-zA-Z0-9=._-]+)*;base64,[A-Za-z0-9+/=]+$/.test(
      url
    ) && url.length <= maxBytes
  );
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = unlockAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    unlockAttempts.set(key, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 30) {
    return false;
  }
  entry.count += 1;
  return true;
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

function buildSanitizedGiftFields(
  body: Record<string, unknown>,
  maxUnlockWindowMs: number
):
  | {
      ok: true;
      fields: Omit<
        StoredGiftRecord,
        | 'id'
        | 'status'
        | 'passcodeSalt'
        | 'passcodeHash'
        | 'creatorPasswordSalt'
        | 'creatorPasswordHash'
        | 'creatorTokenHash'
        | 'replies'
        | 'createdAt'
        | 'updatedAt'
        | 'expiresAt'
      >;
    }
  | { ok: false; error: string } {
  const occasionRaw = typeof body.occasion === 'string' ? body.occasion : 'birthday';
  const occasion = (
    ALLOWED_OCCASIONS.has(occasionRaw) ? occasionRaw : 'birthday'
  ) as StoredGiftRecord['occasion'];

  const themeRaw = typeof body.theme === 'string' ? body.theme : 'rose';
  const theme = (
    ALLOWED_THEMES.has(themeRaw) ? themeRaw : 'rose'
  ) as StoredGiftRecord['theme'];

  const langRaw = typeof body.language === 'string' ? body.language : 'en';
  const language = (
    ALLOWED_LANGUAGES.has(langRaw) ? langRaw : 'en'
  ) as StoredGiftRecord['language'];

  const unlockScheduleEnabled = Boolean(body.unlockScheduleEnabled);
  let unlockAt: string | undefined;
  if (unlockScheduleEnabled && typeof body.unlockAt === 'string' && body.unlockAt.trim()) {
    const parsedMs = Date.parse(body.unlockAt);
    if (!Number.isFinite(parsedMs)) {
      return { ok: false, error: 'Please pick a valid unlock date and time.' };
    }
    if (parsedMs > maxUnlockWindowMs) {
      return {
        ok: false,
        error: 'Gifts auto-delete after 3 days, so please pick a time within 72 hours.',
      };
    }
    unlockAt = new Date(parsedMs).toISOString();
  }

  const photoOneUrl = isSafeImageAsset(body.photoOneUrl)
    ? body.photoOneUrl
    : '/src/assets/images/demo_couple_portrait_one_1796594380689.jpg';
  const photoTwoUrl = isSafeImageAsset(body.photoTwoUrl)
    ? body.photoTwoUrl
    : '/src/assets/images/demo_couple_portrait_two_1796594381058.jpg';

  const rawFlowers = Array.isArray(body.flowerNotes) ? body.flowerNotes.slice(0, 8) : [];
  const flowerNotes: FlowerNoteRecord[] = rawFlowers
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: cleanText(item.id, `f${idx + 1}`, 24),
      message: cleanText(item.message, 'You make my heart bloom.', 180),
      subtext: cleanText(item.subtext, '', 180),
      sticker: (
        typeof item.sticker === 'string' && ALLOWED_STICKERS.has(item.sticker)
          ? item.sticker
          : 'kitten'
      ) as FlowerNoteRecord['sticker'],
      voiceNoteDataUrl: isSafeAudioAsset(item.voiceNoteDataUrl, 2_200_000)
        ? item.voiceNoteDataUrl
        : undefined,
    }));

  if (flowerNotes.length === 0) {
    flowerNotes.push({
      id: 'f1',
      message: 'You make my heart bloom.',
      subtext: 'Every single day',
      sticker: 'kitten',
    });
  }

  const rawTracks = Array.isArray(body.tracks) ? body.tracks.slice(0, 5) : [];
  const tracks: GiftTrackRecord[] = rawTracks
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const lyrics = Array.isArray(item.lyrics)
        ? item.lyrics
            .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
            .map((l) => l.trim().slice(0, 140))
            .slice(0, 16)
        : [];
      const preset =
        typeof item.presetMelodyId === 'string' && ALLOWED_MELODIES.has(item.presetMelodyId)
          ? (item.presetMelodyId as GiftTrackRecord['presetMelodyId'])
          : 'warm-lullaby';

      return {
        id: cleanText(item.id, `t${idx + 1}`, 24),
        title: cleanText(item.title, 'Our Favorite Song', 80),
        artist: cleanText(item.artist, 'Made for You', 80),
        coverUrl: isSafeImageAsset(item.coverUrl) ? item.coverUrl : photoOneUrl,
        presetMelodyId: preset,
        customAudioDataUrl: isSafeAudioAsset(item.customAudioDataUrl)
          ? item.customAudioDataUrl
          : undefined,
        lyrics:
          lyrics.length > 0
            ? lyrics
            : ['Every note reminds me of your smile', 'Hold this moment close to your heart'],
      };
    });

  if (tracks.length === 0) {
    tracks.push({
      id: 't1',
      title: 'Written for You',
      artist: 'Chirkut Vinyl',
      coverUrl: photoOneUrl,
      presetMelodyId: 'warm-lullaby',
      lyrics: ['Stars will rise under the diamonds', 'Stay with me here in the silence'],
    });
  }

  const rawMemories = Array.isArray(body.memoryPhotos) ? body.memoryPhotos.slice(0, 6) : [];
  const memoryPhotos: MemoryPhotoRecord[] = rawMemories
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: cleanText(item.id, `m${idx + 1}`, 24),
      imageUrl: isSafeImageAsset(item.imageUrl) ? item.imageUrl : photoOneUrl,
      caption: cleanText(item.caption, 'Favorite moment together', 120),
      dateLabel: cleanText(item.dateLabel, 'Sweet Memory', 40),
    }));

  return {
    ok: true,
    fields: {
      occasion,
      customOccasionName:
        occasion === 'custom'
          ? cleanText(body.customOccasionName, '', 60) || undefined
          : undefined,
      theme,
      language,
      recipientName: cleanText(body.recipientName, 'My Favorite Person', 60),
      senderName: cleanText(body.senderName, 'Yours Truly', 60),
      lockTitle: cleanText(body.lockTitle, 'Enter our secret code', 80),
      lockSubtitle: cleanText(body.lockSubtitle, 'A little world created just for us', 120),
      passcodeHint: cleanText(body.passcodeHint, 'Our special 4-digit date', 100),
      unlockScheduleEnabled: Boolean(unlockScheduleEnabled && unlockAt),
      unlockAt,
      unlockScheduleNote: cleanText(
        body.unlockScheduleNote,
        'Opens right on our special moment',
        140
      ),
      photoOneUrl,
      photoTwoUrl,
      flowerTitle: cleanText(body.flowerTitle, 'Your Favorite Tulips', 80),
      flowerSubtitle: cleanText(
        body.flowerSubtitle,
        'Click each flower to reveal a sweet message',
        120
      ),
      flowerNotes,
      playlistTitle: cleanText(body.playlistTitle, 'Songs that remind me of you', 80),
      tracks,
      albumTitle: cleanText(body.albumTitle, 'Our Memory Polaroids', 80),
      memoryPhotos,
      envelopeLabel: cleanText(body.envelopeLabel, 'Click to open letter', 80),
      letterSalutation: cleanText(body.letterSalutation, 'My Dearest Love,', 80),
      letterBody: cleanText(
        body.letterBody,
        'Thank you for every bright moment we share together.',
        4000
      ),
      letterSignature: cleanText(body.letterSignature, 'Yours Truly', 80),
      qrCaption: cleanText(body.qrCaption, 'A surprise for you!!', 60),
      qrSubNote: cleanText(body.qrSubNote, 'Open when alone', 60),
    },
  };
}

function toEditableCreatorGift(record: StoredGiftRecord) {
  const {
    passcodeHash: _ph,
    passcodeSalt: _ps,
    creatorPasswordHash: _cph,
    creatorPasswordSalt: _cps,
    creatorTokenHash: _ct,
    replies: _r,
    ...editable
  } = record;
  return {
    ...editable,
    passcode: '',
  };
}

async function startServer() {
  await loadGiftsFromDisk();
  const cleanupTimer = setInterval(() => {
    void purgeExpiredGifts().catch((err) => {
      console.error('Expired gift cleanup error:', err);
    });
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '18mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/lyrics/lookup', async (req: Request, res: Response) => {
    const title = cleanText(req.query.title, '', 120);
    const artist = cleanText(req.query.artist, '', 80);

    if (title.length < 2) {
      res.status(400).json({ error: 'Please enter a song name first.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`lyrics:${clientIp}`)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    try {
      const searchParams = new URLSearchParams();
      if (artist) {
        searchParams.set('track_name', title);
        searchParams.set('artist_name', artist);
      } else {
        searchParams.set('q', title);
      }

      const fetchLrcSearch = async (params: URLSearchParams) => {
        const resp = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
          headers: { 'User-Agent': 'ChirkutGiftApp/1.0' },
          signal: AbortSignal.timeout(6000),
        });
        if (!resp.ok) return [];
        const data = await resp.json().catch(() => []);
        return Array.isArray(data) ? data : [];
      };

      let candidates = await fetchLrcSearch(searchParams);
      if (candidates.length === 0 && artist) {
        const broadParams = new URLSearchParams({ q: title });
        candidates = await fetchLrcSearch(broadParams);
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
          res.json({
            found: true,
            trackName: typeof rec.trackName === 'string' ? rec.trackName : title,
            artistName: typeof rec.artistName === 'string' ? rec.artistName : artist,
            lyrics: lines,
          });
          return;
        }
      }

      if (artist) {
        const ovhResp = await fetch(
          `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
          { signal: AbortSignal.timeout(5000) }
        ).catch(() => null);
        if (ovhResp && ovhResp.ok) {
          const ovhData = (await ovhResp.json().catch(() => ({}))) as { lyrics?: unknown };
          if (typeof ovhData.lyrics === 'string') {
            const lines = parseLyricsLines(ovhData.lyrics);
            if (lines.length > 0) {
              res.json({
                found: true,
                trackName: title,
                artistName: artist,
                lyrics: lines,
              });
              return;
            }
          }
        }
      }

      res.status(404).json({
        found: false,
        error: 'Could not find lyrics automatically for this song.',
      });
    } catch {
      res.status(502).json({
        found: false,
        error: 'Lyrics service is temporarily unavailable.',
      });
    }
  });

  // Create a new Temporary ID (either saved as 'draft' or published immediately)
  app.post('/api/gifts', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid gift payload.' });
        return;
      }

      const status: GiftStatus = body.status === 'draft' ? 'draft' : 'published';
      const rawPasscode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!/^\d{4}$/.test(rawPasscode)) {
        res.status(400).json({ error: 'Secret code must be exactly 4 digits.' });
        return;
      }

      const rawCreatorPassword =
        typeof body.creatorPassword === 'string' ? body.creatorPassword.trim() : '';
      if (status === 'draft' && (rawCreatorPassword.length < 4 || rawCreatorPassword.length > 64)) {
        res.status(400).json({
          error: 'Please set a password (4–64 characters) to protect and edit your saved draft.',
        });
        return;
      }
      if (
        rawCreatorPassword.length > 0 &&
        (rawCreatorPassword.length < 4 || rawCreatorPassword.length > 64)
      ) {
        res.status(400).json({
          error: 'Creator password must be between 4 and 64 characters.',
        });
        return;
      }

      const nowMs = Date.now();
      const sanitized = buildSanitizedGiftFields(body, nowMs + GIFT_TTL_MS);
      if (sanitized.ok === false) {
        res.status(400).json({ error: sanitized.error });
        return;
      }

      const id = `chk-${crypto.randomBytes(4).toString('hex')}`;
      const passcodeSalt = crypto.randomBytes(16).toString('hex');
      const passcodeHash = hashSecret(rawPasscode, passcodeSalt);

      let creatorPasswordSalt: string | undefined;
      let creatorPasswordHash: string | undefined;
      if (rawCreatorPassword.length >= 4) {
        creatorPasswordSalt = crypto.randomBytes(16).toString('hex');
        creatorPasswordHash = hashSecret(rawCreatorPassword, creatorPasswordSalt);
      }

      const creatorToken = crypto.randomBytes(16).toString('hex');
      const creatorTokenHash = hashToken(creatorToken);
      const createdAt = new Date(nowMs).toISOString();
      const expiresAt = new Date(nowMs + GIFT_TTL_MS).toISOString();

      const record: StoredGiftRecord = {
        id,
        status,
        ...sanitized.fields,
        passcodeSalt,
        passcodeHash,
        creatorPasswordSalt,
        creatorPasswordHash,
        creatorTokenHash,
        replies: [],
        createdAt,
        updatedAt: createdAt,
        expiresAt,
      };

      giftStore.set(id, record);
      if (giftStore.size > MAX_STORED_GIFTS) {
        const oldestKey = giftStore.keys().next().value;
        if (oldestKey) giftStore.delete(oldestKey);
      }

      await persistGiftsToDisk();

      res.status(201).json({
        id,
        status,
        createdAt,
        updatedAt: createdAt,
        expiresAt,
        creatorToken,
        hasCreatorPassword: Boolean(creatorPasswordHash),
      });
    } catch (err) {
      console.error('Error creating gift:', err);
      res.status(500).json({ error: 'Unable to save gift right now.' });
    }
  });

  // Update an existing draft or published gift (authenticated via creatorToken OR creatorPassword)
  app.put('/api/gifts/:id', async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!id || !/^[a-z0-9-]{4,40}$/.test(id)) {
      res.status(404).json({ error: 'Temporary ID not found.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`update:${clientIp}:${id}`)) {
      res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
      return;
    }

    const lookup = getActiveGiftOrExpire(id);
    if (lookup.status !== 'ok') {
      if (lookup.status === 'expired') {
        res.status(410).json({
          error: 'This temporary ID expired after 3 days and was automatically deleted.',
        });
      } else {
        res.status(401).json({ error: 'Invalid temporary ID or password.' });
      }
      return;
    }
    const existing = lookup.record;

    const body = (req.body || {}) as Record<string, unknown>;
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const creatorPassword =
      typeof body.creatorPassword === 'string' ? body.creatorPassword.trim() : '';

    if (!verifyCreatorAuth(existing, bearer, creatorPassword)) {
      res.status(401).json({ error: 'Invalid temporary ID or password.' });
      return;
    }

    const rawPasscode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    if (rawPasscode.length > 0 && !/^\d{4}$/.test(rawPasscode)) {
      res.status(400).json({ error: 'Secret code must be exactly 4 digits.' });
      return;
    }

    const newCreatorPassword =
      typeof body.newCreatorPassword === 'string' ? body.newCreatorPassword.trim() : '';
    if (
      newCreatorPassword.length > 0 &&
      (newCreatorPassword.length < 4 || newCreatorPassword.length > 64)
    ) {
      res.status(400).json({ error: 'Password must be between 4 and 64 characters.' });
      return;
    }

    const expiresMs = getGiftExpiresMs(existing);
    const sanitized = buildSanitizedGiftFields(body, expiresMs);
    if (sanitized.ok === false) {
      res.status(400).json({ error: sanitized.error });
      return;
    }

    let passcodeSalt = existing.passcodeSalt;
    let passcodeHash = existing.passcodeHash;
    if (rawPasscode.length === 4) {
      passcodeSalt = crypto.randomBytes(16).toString('hex');
      passcodeHash = hashSecret(rawPasscode, passcodeSalt);
    }

    let creatorPasswordSalt = existing.creatorPasswordSalt;
    let creatorPasswordHash = existing.creatorPasswordHash;
    const passwordToSet =
      newCreatorPassword || (!existing.creatorPasswordHash ? creatorPassword : '');
    if (passwordToSet.length >= 4 && passwordToSet.length <= 64) {
      creatorPasswordSalt = crypto.randomBytes(16).toString('hex');
      creatorPasswordHash = hashSecret(passwordToSet, creatorPasswordSalt);
    }

    const nextStatus: GiftStatus =
      body.status === 'draft'
        ? 'draft'
        : body.status === 'published'
          ? 'published'
          : existing.status || 'published';

    const updatedAt = new Date().toISOString();
    const updatedRecord: StoredGiftRecord = {
      ...existing,
      ...sanitized.fields,
      status: nextStatus,
      passcodeSalt,
      passcodeHash,
      creatorPasswordSalt,
      creatorPasswordHash,
      updatedAt,
    };

    giftStore.set(id, updatedRecord);
    await persistGiftsToDisk();

    const sessionToken = signCreatorSessionToken(id, getCreatorAnchor(updatedRecord));

    res.json({
      id,
      status: updatedRecord.status,
      createdAt: updatedRecord.createdAt,
      updatedAt,
      expiresAt: updatedRecord.expiresAt,
      creatorToken: sessionToken,
      hasCreatorPassword: Boolean(updatedRecord.creatorPasswordHash),
    });
  });

  // Creator Portal: verify Temporary ID + Password to load Draft for editing AND view Replies
  app.post('/api/gifts/:id/creator-access', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!id || !/^[a-z0-9-]{4,40}$/.test(id)) {
      res.status(401).json({ error: 'Invalid temporary ID or password.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`access:${clientIp}:${id}`)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    const lookup = getActiveGiftOrExpire(id);
    if (lookup.status !== 'ok') {
      if (lookup.status === 'expired') {
        res.status(410).json({
          error: 'This temporary ID expired after 3 days and was automatically deleted.',
        });
      } else {
        res.status(401).json({ error: 'Invalid temporary ID or password.' });
      }
      return;
    }
    const record = lookup.record;

    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!verifyCreatorAuth(record, bearer, password)) {
      res.status(401).json({ error: 'Invalid temporary ID or password.' });
      return;
    }

    const sessionToken = signCreatorSessionToken(id, getCreatorAnchor(record));

    res.json({
      gift: toEditableCreatorGift(record),
      status: record.status || 'published',
      createdAt: record.createdAt,
      updatedAt: record.updatedAt || record.createdAt,
      expiresAt: record.expiresAt,
      recipientName: record.recipientName,
      replies: Array.isArray(record.replies) ? record.replies : [],
      creatorToken: sessionToken,
      hasCreatorPassword: Boolean(record.creatorPasswordHash),
    });
  });

  app.get('/api/gifts/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!id || !/^[a-z0-9-]{4,40}$/.test(id)) {
      res.status(404).json({ error: 'Gift not found.' });
      return;
    }

    const lookup = getActiveGiftOrExpire(id);
    if (lookup.status !== 'ok') {
      if (lookup.status === 'expired') {
        res.status(410).json({
          error: 'This gift link expired after 3 days and was automatically deleted.',
        });
      } else {
        res.status(404).json({ error: 'Gift not found.' });
      }
      return;
    }
    const record = lookup.record;

    if (record.status === 'draft') {
      res.status(404).json({
        error: 'This Chirkut is still saved as a draft and has not been published yet.',
      });
      return;
    }

    res.json({
      id: record.id,
      occasion: record.occasion,
      customOccasionName: record.customOccasionName,
      theme: record.theme || 'rose',
      language: record.language || 'en',
      recipientName: record.recipientName,
      senderName: record.senderName,
      lockTitle: record.lockTitle,
      lockSubtitle: record.lockSubtitle,
      passcodeHint: record.passcodeHint,
      unlockScheduleEnabled: Boolean(record.unlockScheduleEnabled && record.unlockAt),
      unlockAt: record.unlockAt,
      unlockScheduleNote: record.unlockScheduleNote || '',
      photoOneUrl: record.photoOneUrl,
      photoTwoUrl: record.photoTwoUrl,
      passcodeLength: 4,
    });
  });

  app.post('/api/gifts/:id/unlock', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!id || !/^[a-z0-9-]{4,40}$/.test(id)) {
      res.status(404).json({ error: 'Gift not found.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`${clientIp}:${id}`)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    const lookup = getActiveGiftOrExpire(id);
    if (lookup.status !== 'ok') {
      if (lookup.status === 'expired') {
        res.status(410).json({
          error: 'This gift link expired after 3 days and was automatically deleted.',
        });
      } else {
        res.status(404).json({ error: 'Gift not found.' });
      }
      return;
    }
    const record = lookup.record;

    if (record.status === 'draft') {
      res.status(404).json({
        error: 'This Chirkut is still saved as a draft and has not been published yet.',
      });
      return;
    }

    if (record.unlockScheduleEnabled && record.unlockAt) {
      const unlockMs = Date.parse(record.unlockAt);
      if (Number.isFinite(unlockMs) && Date.now() < unlockMs) {
        res.status(423).json({
          error: 'This gift is time-locked until its scheduled moment.',
          unlockAt: record.unlockAt,
        });
        return;
      }
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!/^\d{4}$/.test(passcode)) {
      res.status(401).json({ error: 'Please enter the 4-digit secret code.' });
      return;
    }

    if (!verifySecretHash(passcode, record.passcodeSalt, record.passcodeHash)) {
      res.status(401).json({ error: 'Wrong secret code. Check the hint and try again.' });
      return;
    }

    const {
      passcodeHash: _h,
      passcodeSalt: _s,
      creatorPasswordHash: _cph,
      creatorPasswordSalt: _cps,
      creatorTokenHash: _ct,
      replies: _rp,
      ...unlocked
    } = record;
    res.json({
      ...unlocked,
      replyToken: signReplyToken(record.id),
    });
  });

  // Recipient submits a Thank-You reply after unlocking
  app.post('/api/gifts/:id/reply', async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!id || !/^[a-z0-9-]{4,40}$/.test(id)) {
      res.status(404).json({ error: 'Gift not found.' });
      return;
    }

    const lookup = getActiveGiftOrExpire(id);
    if (lookup.status !== 'ok') {
      if (lookup.status === 'expired') {
        res.status(410).json({
          error: 'This gift link expired after 3 days and was automatically deleted.',
        });
      } else {
        res.status(404).json({ error: 'Gift not found.' });
      }
      return;
    }
    const record = lookup.record;

    if (record.status === 'draft') {
      res.status(404).json({ error: 'Gift not found.' });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!verifyReplyToken(id, bearer)) {
      res.status(401).json({ error: 'Please unlock the gift before sending a reply.' });
      return;
    }

    const reactionRaw = typeof req.body?.reaction === 'string' ? req.body.reaction : 'loved';
    const reaction = (
      ALLOWED_REACTIONS.has(reactionRaw) ? reactionRaw : 'loved'
    ) as GiftReplyRecord['reaction'];
    const message = cleanText(req.body?.message, '', 500);
    if (!message) {
      res.status(400).json({ error: 'Please write a short message before sending.' });
      return;
    }

    const reply: GiftReplyRecord = {
      id: crypto.randomBytes(4).toString('hex'),
      reaction,
      message,
      createdAt: new Date().toISOString(),
    };

    if (!Array.isArray(record.replies)) record.replies = [];
    record.replies = [...record.replies.slice(-9), reply];
    await persistGiftsToDisk();

    res.status(201).json(reply);
  });

  // Sender checks recipient replies (verified via creatorToken Bearer, creator password, or legacy passcode if no creator password was set)
  app.post('/api/gifts/:id/replies', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!id || !/^[a-z0-9-]{4,40}$/.test(id)) {
      res.status(401).json({ error: 'Invalid temporary ID or password.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`replies:${clientIp}:${id}`)) {
      res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
      return;
    }

    const lookup = getActiveGiftOrExpire(id);
    if (lookup.status !== 'ok') {
      if (lookup.status === 'expired') {
        res.status(410).json({
          error: 'This temporary ID expired after 3 days and was automatically deleted.',
        });
      } else {
        res.status(401).json({ error: 'Invalid temporary ID or password.' });
      }
      return;
    }
    const record = lookup.record;

    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

    let authorized = verifyCreatorAuth(record, bearer, password);
    if (!authorized && !record.creatorPasswordHash && /^\d{4}$/.test(passcode)) {
      authorized = verifySecretHash(passcode, record.passcodeSalt, record.passcodeHash);
    }

    if (!authorized) {
      res.status(401).json({ error: 'Invalid temporary ID or password.' });
      return;
    }

    res.json({
      recipientName: record.recipientName,
      status: record.status || 'published',
      expiresAt: record.expiresAt,
      replies: Array.isArray(record.replies) ? record.replies : [],
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chirkut server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
