import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Disc3,
  Eye,
  EyeOff,
  Flower2,
  Heart,
  ImagePlus,
  Inbox,
  KeyRound,
  Lock,
  Mail,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ActiveServerGiftSession,
  AppLanguage,
  CreatorAccessResponse,
  FlowerSticker,
  GiftConfig,
  GiftOccasion,
  GiftReply,
  GiftTheme,
  GiftTrack,
  PresetMelodyId,
} from '../types/gift';
import {
  ASSET_IMAGES,
  MELODY_PRESETS,
  OCCASION_OPTIONS,
  REACTION_OPTIONS,
  THEME_PALETTES,
  UI_COPY,
  createOccasionTemplate,
} from '../data/presets';
import { compressImageFile, readAudioFileAsDataUrl } from '../utils/imageCompress';
import { HeartQRCode } from './HeartQRCode';
import { VoiceRecorderButton } from './VoiceRecorderButton';

export type EditorTab = 'lock' | 'flowers' | 'vinyl' | 'memories' | 'letter';
const TAB_ORDER: EditorTab[] = ['lock', 'flowers', 'vinyl', 'memories', 'letter'];

interface GiftCreatorProps {
  gift: GiftConfig;
  onChange: (next: GiftConfig) => void;
  onResetDraft: (occasion: GiftOccasion, language: AppLanguage) => void;
  activeTab?: EditorTab;
  onTabChange?: (tab: EditorTab) => void;
  serverSession?: ActiveServerGiftSession | null;
  onServerSessionChange?: (next: ActiveServerGiftSession | null) => void;
  creatorPassword?: string;
  onCreatorPasswordChange?: (next: string) => void;
  onPreviewCurrent: (targetStage?: EditorTab) => void;
  onOpenDemo: (demoId: string) => void;
  onOpenGiftById: (giftId: string) => void;
  onBackToShowcase?: () => void;
}

function toLocalDateTimeInputValue(isoString?: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getQuickDatePresetIso(
  preset: 'tonight-midnight' | 'tomorrow-midnight' | 'in-1h' | 'in-5m'
): string {
  const now = new Date();
  if (preset === 'in-5m') return new Date(now.getTime() + 5 * 60 * 1000).toISOString();
  if (preset === 'in-1h') return new Date(now.getTime() + 60 * 60 * 1000).toISOString();
  const target = new Date(now);
  if (preset === 'tonight-midnight') {
    target.setDate(target.getDate() + 1);
    target.setHours(0, 0, 0, 0);
  } else {
    target.setDate(target.getDate() + 2);
    target.setHours(0, 0, 0, 0);
  }
  return target.toISOString();
}

const GENERIC_TITLES = new Set([
  'Birthday Music Box',
  'Give Me Your Forever',
  'Golden Afternoon',
  'Our Favorite Song',
  'Written for You',
]);

const GENERIC_ARTISTS = new Set([
  'Written for You',
  'Acoustic Memories',
  'Late Night Vinyl',
  'Keepsake Studio',
  'Made for You',
  'Chirkut Vinyl',
]);

function parseAudioFileName(fileName: string): { title: string; artist: string } {
  const withoutExt = fileName.replace(/\.[a-z0-9]{2,5}$/i, '');
  const cleaned = withoutExt
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const dashParts = cleaned.split(/\s+-\s+/);
  if (dashParts.length >= 2) {
    return {
      artist: dashParts[0].trim().slice(0, 80),
      title: dashParts.slice(1).join(' - ').trim().slice(0, 80),
    };
  }
  return { title: cleaned.slice(0, 80), artist: '' };
}

function formatRemainingTtl(expiresAt?: string, lang: AppLanguage = 'bn'): string {
  if (!expiresAt) return lang === 'bn' ? '৩ দিন (৭২ ঘণ্টা)' : '3 days (72h)';
  const diffMs = Math.max(0, Date.parse(expiresAt) - Date.now());
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return lang === 'bn' ? 'মেয়াদ শেষ' : 'Expired';
  }
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (lang === 'bn') {
    if (days > 0) return `${days} দিন ${hours} ঘণ্টা বাকি`;
    return `${Math.max(1, hours)} ঘণ্টা বাকি`;
  }
  if (days > 0) return `${days}d ${hours}h left`;
  return `${Math.max(1, hours)}h left`;
}

export function GiftCreator({
  gift,
  onChange,
  onResetDraft,
  activeTab: controlledTab,
  onTabChange,
  serverSession = null,
  onServerSessionChange,
  creatorPassword = '',
  onCreatorPasswordChange,
  onPreviewCurrent,
  onOpenDemo,
  onOpenGiftById,
  onBackToShowcase,
}: GiftCreatorProps) {
  const [internalTab, setInternalTab] = useState<EditorTab>('lock');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: EditorTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [showOptionalLockSettings, setShowOptionalLockSettings] = useState(false);
  const [showCreatorPassword, setShowCreatorPassword] = useState(false);
  const [expandedFlowerId, setExpandedFlowerId] = useState<string | null>(
    gift.flowerNotes[0]?.id || null
  );

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fetchingLyricsId, setFetchingLyricsId] = useState<string | null>(null);
  const [lyricsStatus, setLyricsStatus] = useState<Record<string, string>>({});
  const [publishing, setPublishing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [showQrView, setShowQrView] = useState(
    Boolean(serverSession && serverSession.status === 'published')
  );
  const [copiedId, setCopiedId] = useState(false);

  // Save Draft Password & Confirmation Modal
  const [saveDraftModalOpen, setSaveDraftModalOpen] = useState(false);
  const [modalDraftPassword, setModalDraftPassword] = useState('');
  const [modalDraftError, setModalDraftError] = useState<string | null>(null);
  const [draftSavedNoticeOpen, setDraftSavedNoticeOpen] = useState(false);

  // Quick post-publish password setter when user published without setting a creator password
  const [quickPasswordInput, setQuickPasswordInput] = useState('');
  const [quickPasswordStatus, setQuickPasswordStatus] = useState<string | null>(null);

  // Creator Portal Modal (Temporary ID + Password -> View Replies & Edit Draft)
  const [portalModalOpen, setPortalModalOpen] = useState(false);
  const [lookupInput, setLookupInput] = useState('');
  const [lookupPassword, setLookupPassword] = useState('');
  const [showLookupPassword, setShowLookupPassword] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [portalResult, setPortalResult] = useState<CreatorAccessResponse | null>(null);
  const [repliesOnlyResult, setRepliesOnlyResult] = useState<{
    recipientName: string;
    replies: GiftReply[];
    expiresAt?: string;
  } | null>(null);

  const giftRef = useRef(gift);
  giftRef.current = gift;

  const publishedId =
    showQrView && serverSession && serverSession.status === 'published'
      ? serverSession.id
      : null;

  const lang = gift.language || 'en';
  const copy = UI_COPY[lang];
  const palette = THEME_PALETTES[gift.theme || 'rose'] || THEME_PALETTES.rose;

  const handleLanguageChange = (nextLang: AppLanguage) => {
    const nextTemplate = createOccasionTemplate(gift.occasion, nextLang);
    onChange({
      ...nextTemplate,
      theme: gift.theme,
      photoOneUrl: gift.photoOneUrl.startsWith('data:')
        ? gift.photoOneUrl
        : nextTemplate.photoOneUrl,
      photoTwoUrl: gift.photoTwoUrl.startsWith('data:')
        ? gift.photoTwoUrl
        : nextTemplate.photoTwoUrl,
      unlockScheduleEnabled: gift.unlockScheduleEnabled,
      unlockAt: gift.unlockAt,
    });
    setShowQrView(false);
  };

  const handleOccasionChange = (occasion: GiftOccasion) => {
    const template = createOccasionTemplate(occasion, lang);
    onChange({
      ...template,
      photoOneUrl: gift.photoOneUrl.startsWith('data:')
        ? gift.photoOneUrl
        : template.photoOneUrl,
      photoTwoUrl: gift.photoTwoUrl.startsWith('data:')
        ? gift.photoTwoUrl
        : template.photoTwoUrl,
    });
    setShowQrView(false);
  };

  const handleThemeChange = (theme: GiftTheme) => {
    onChange({ ...gift, theme });
    setShowQrView(false);
  };

  const handlePhotoUpload = async (
    field: 'photoOneUrl' | 'photoTwoUrl',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file);
      onChange({ ...gift, [field]: compressed });
      setShowQrView(false);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleMemoryPhotoUpload = async (
    memoryId: string | null,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file, 900, 0.84);
      if (memoryId) {
        onChange({
          ...gift,
          memoryPhotos: gift.memoryPhotos.map((m) =>
            m.id === memoryId ? { ...m, imageUrl: compressed } : m
          ),
        });
      } else if (gift.memoryPhotos.length < 6) {
        onChange({
          ...gift,
          memoryPhotos: [
            ...gift.memoryPhotos,
            {
              id: `m${Date.now()}`,
              imageUrl: compressed,
              caption: lang === 'bn' ? 'সুন্দর একটি মুহূর্ত' : 'A special moment together',
              dateLabel: lang === 'bn' ? 'স্মৃতি' : 'Memory',
            },
          ],
        });
      }
      setShowQrView(false);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleTrackCoverUpload = async (
    trackId: string,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file, 640, 0.84);
      onChange({
        ...gift,
        tracks: gift.tracks.map((t) =>
          t.id === trackId ? { ...t, coverUrl: compressed } : t
        ),
      });
      setShowQrView(false);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load album art.');
    } finally {
      e.target.value = '';
    }
  };

  const fetchAutoLyrics = async (
    trackId: string,
    titleOverride?: string,
    artistOverride?: string
  ) => {
    const currentTrack = giftRef.current.tracks.find((t) => t.id === trackId);
    const title = (titleOverride ?? currentTrack?.title ?? '').trim();
    const rawArtist = (artistOverride ?? currentTrack?.artist ?? '').trim();
    const artist = GENERIC_ARTISTS.has(rawArtist) ? '' : rawArtist;

    if (title.length < 2) {
      setLyricsStatus((prev) => ({
        ...prev,
        [trackId]:
          lang === 'bn'
            ? 'আগে গানের নাম লিখুন, তারপর লিরিক্স আনুন।'
            : 'Enter a song title first to fetch lyrics.',
      }));
      return;
    }

    setFetchingLyricsId(trackId);
    setLyricsStatus((prev) => ({
      ...prev,
      [trackId]: lang === 'bn' ? 'লিরিক্স খোঁজা হচ্ছে...' : 'Searching free lyrics...',
    }));

    try {
      const qs = new URLSearchParams({ title });
      if (artist) qs.set('artist', artist);

      const res = await fetch(`/api/lyrics/lookup?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.lyrics) || data.lyrics.length === 0) {
        setLyricsStatus((prev) => ({
          ...prev,
          [trackId]:
            lang === 'bn'
              ? 'এই গানের অটো-লিরিক্স পাওয়া যায়নি, নিচে নিজে লিখতে পারেন।'
              : 'No lyrics matched automatically—you can type your own below.',
        }));
        return;
      }

      const latest = giftRef.current;
      const updatedTracks = latest.tracks.map((t) => {
        if (t.id !== trackId) return t;
        const shouldFillArtist =
          (!t.artist.trim() || GENERIC_ARTISTS.has(t.artist.trim())) &&
          typeof data.artistName === 'string' &&
          data.artistName.trim().length > 0;
        return {
          ...t,
          artist: shouldFillArtist ? data.artistName.trim().slice(0, 80) : t.artist,
          lyrics: (data.lyrics as string[]).slice(0, 16),
        };
      });

      const nextGift = { ...latest, tracks: updatedTracks };
      giftRef.current = nextGift;
      onChange(nextGift);
      setShowQrView(false);
      setLyricsStatus((prev) => ({
        ...prev,
        [trackId]:
          lang === 'bn'
            ? `${data.lyrics.length} লাইনের লিরিক্স যুক্ত হয়েছে ✓`
            : `Added ${data.lyrics.length} lyric lines ✓`,
      }));
    } catch {
      setLyricsStatus((prev) => ({
        ...prev,
        [trackId]:
          lang === 'bn'
            ? 'লিরিক্স আনতে সমস্যা হয়েছে, আবার চেষ্টা করুন।'
            : 'Could not reach lyrics service right now.',
      }));
    } finally {
      setFetchingLyricsId((cur) => (cur === trackId ? null : cur));
    }
  };

  const handleAudioUpload = async (
    trackId: string,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const audioDataUrl = await readAudioFileAsDataUrl(file);
      const parsed = parseAudioFileName(file.name);
      const latest = giftRef.current;
      let resolvedTitle = '';
      let resolvedArtist = '';

      const nextTracks = latest.tracks.map((t) => {
        if (t.id !== trackId) return t;
        const useParsedTitle =
          parsed.title.length >= 2 &&
          (!t.title.trim() || GENERIC_TITLES.has(t.title.trim()));
        const useParsedArtist =
          parsed.artist.length >= 2 &&
          (!t.artist.trim() || GENERIC_ARTISTS.has(t.artist.trim()));
        const nextTitle = useParsedTitle ? parsed.title : t.title;
        const nextArtist = useParsedArtist ? parsed.artist : t.artist;
        resolvedTitle = nextTitle;
        resolvedArtist = nextArtist;
        return {
          ...t,
          title: nextTitle,
          artist: nextArtist,
          customAudioDataUrl: audioDataUrl,
        };
      });

      const nextGift = { ...latest, tracks: nextTracks };
      giftRef.current = nextGift;
      onChange(nextGift);
      setShowQrView(false);

      if (resolvedTitle.trim().length >= 2 && !GENERIC_TITLES.has(resolvedTitle.trim())) {
        void fetchAutoLyrics(trackId, resolvedTitle, resolvedArtist);
      }
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Failed to read audio file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleFlowerChange = (
    flowerId: string,
    patch: Partial<{
      message: string;
      subtext: string;
      sticker: FlowerSticker;
      voiceNoteDataUrl?: string;
    }>
  ) => {
    onChange({
      ...gift,
      flowerNotes: gift.flowerNotes.map((f) =>
        f.id === flowerId ? { ...f, ...patch } : f
      ),
    });
    setShowQrView(false);
  };

  const handleAddFlower = () => {
    if (gift.flowerNotes.length >= 8) return;
    const newId = `f${Date.now()}`;
    onChange({
      ...gift,
      flowerNotes: [
        ...gift.flowerNotes,
        {
          id: newId,
          message:
            lang === 'bn'
              ? 'তোমার সাথে প্রতিটি মুহূর্তই বিশেষ।'
              : 'Every moment with you is a gift.',
          subtext: lang === 'bn' ? 'চিরকৃতজ্ঞ' : 'Forever grateful for you',
          sticker: 'kitten',
        },
      ],
    });
    setExpandedFlowerId(newId);
    setShowQrView(false);
  };

  const handleRemoveFlower = (flowerId: string) => {
    if (gift.flowerNotes.length <= 2) return;
    onChange({
      ...gift,
      flowerNotes: gift.flowerNotes.filter((f) => f.id !== flowerId),
    });
    setShowQrView(false);
  };

  const handleAddTrack = () => {
    if (gift.tracks.length >= 5) return;
    const newTrack: GiftTrack = {
      id: `t${Date.now()}`,
      title: lang === 'bn' ? 'আমাদের বিশেষ গান' : 'Our Special Song',
      artist: gift.senderName || 'Made for You',
      coverUrl: gift.photoOneUrl,
      presetMelodyId: 'warm-lullaby',
      lyrics: [
        'Every note brings this moment back to me',
        'Thank you for being my favorite memory',
      ],
    };
    onChange({ ...gift, tracks: [...gift.tracks, newTrack] });
    setShowQrView(false);
  };

  const handleRemoveTrack = (trackId: string) => {
    if (gift.tracks.length <= 1) return;
    onChange({
      ...gift,
      tracks: gift.tracks.filter((t) => t.id !== trackId),
    });
    setShowQrView(false);
  };

  const handleCopyTemporaryId = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const validateGiftBasics = (): boolean => {
    const isUpdatingExisting = Boolean(serverSession?.hasExistingPasscode);
    if (!isUpdatingExisting && !/^\d{4}$/.test(gift.passcode)) {
      setPublishError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ৪-ডিজিটের সিক্রেট কোড লিখুন (যেমন ১৪০২)।'
          : 'Please enter a 4-digit numeric secret code (e.g. 1402).'
      );
      setActiveTab('lock');
      return false;
    }

    if (gift.passcode.trim().length > 0 && !/^\d{4}$/.test(gift.passcode.trim())) {
      setPublishError(
        lang === 'bn'
          ? 'গিফট খোলার কোড অবশ্যই ৪ সংখ্যার হতে হবে।'
          : 'Secret code must be exactly 4 digits.'
      );
      setActiveTab('lock');
      return false;
    }

    if (gift.unlockScheduleEnabled && !gift.unlockAt) {
      setPublishError(
        lang === 'bn'
          ? 'সময়-লক চালু থাকলে তারিখ ও সময় নির্বাচন করুন অথবা অপশনটি বন্ধ রাখুন।'
          : 'Pick a custom unlock date & time, or turn off the optional time-lock.'
      );
      setActiveTab('lock');
      setShowOptionalLockSettings(true);
      return false;
    }
    return true;
  };

  const executeSaveOrPublish = async (
    targetStatus: 'draft' | 'published',
    explicitPassword?: string
  ) => {
    setPublishError(null);
    if (!validateGiftBasics()) return;

    const effectivePass = (explicitPassword ?? creatorPassword).trim();
    if (effectivePass.length > 0 && (effectivePass.length < 4 || effectivePass.length > 64)) {
      setPublishError(
        lang === 'bn'
          ? 'পাসওয়ার্ডটি কমপক্ষে ৪ অক্ষরের হতে হবে।'
          : 'Password must be between 4 and 64 characters.'
      );
      setActiveTab('lock');
      return;
    }

    if (targetStatus === 'draft') {
      setSavingDraft(true);
    } else {
      setPublishing(true);
    }

    try {
      const isExisting = Boolean(serverSession?.id && serverSession?.creatorToken);
      const endpoint = isExisting
        ? `/api/gifts/${encodeURIComponent(serverSession!.id)}`
        : '/api/gifts';
      const method = isExisting ? 'PUT' : 'POST';

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isExisting && serverSession?.creatorToken) {
        headers.Authorization = `Bearer ${serverSession.creatorToken}`;
      }

      const payload: Record<string, unknown> = {
        ...gift,
        status: targetStatus,
      };
      if (!isExisting) {
        if (effectivePass) payload.creatorPassword = effectivePass;
      } else if (effectivePass) {
        payload.newCreatorPassword = effectivePass;
      }

      const res = await fetch(endpoint, {
        method,
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) {
        throw new Error(data.error || 'Could not save your Chirkut right now.');
      }

      const nextSession: ActiveServerGiftSession = {
        id: data.id,
        status: data.status || targetStatus,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt || data.createdAt,
        expiresAt: data.expiresAt,
        creatorToken: data.creatorToken || serverSession?.creatorToken || '',
        hasCreatorPassword: Boolean(data.hasCreatorPassword),
        hasExistingPasscode: true,
      };
      onServerSessionChange?.(nextSession);

      if (targetStatus === 'draft') {
        setSaveDraftModalOpen(false);
        setModalDraftPassword('');
        setShowQrView(false);
        setDraftSavedNoticeOpen(true);
      } else {
        setShowQrView(true);
        if (window.innerWidth < 1024) {
          window.setTimeout(() => {
            document.getElementById('share-qr')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save Chirkut.';
      setPublishError(msg);
      if (saveDraftModalOpen) {
        setModalDraftError(msg);
      } else if (window.innerWidth < 1024) {
        document.getElementById('customize')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } finally {
      setSavingDraft(false);
      setPublishing(false);
    }
  };

  const handleSaveDraftClick = () => {
    setPublishError(null);
    setModalDraftError(null);
    if (!validateGiftBasics()) return;

    const hasSessionOrPassword =
      Boolean(serverSession?.hasCreatorPassword && serverSession?.creatorToken) ||
      creatorPassword.trim().length >= 4;

    if (!hasSessionOrPassword) {
      setModalDraftPassword(creatorPassword);
      setSaveDraftModalOpen(true);
      return;
    }

    void executeSaveOrPublish('draft');
  };

  const handlePublishGift = () => {
    void executeSaveOrPublish('published');
  };

  const handleQuickSetCreatorPassword = async () => {
    if (!serverSession?.id || !serverSession?.creatorToken) return;
    const trimmed = quickPasswordInput.trim();
    if (trimmed.length < 4 || trimmed.length > 64) {
      setQuickPasswordStatus(
        lang === 'bn' ? 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।' : 'Enter at least 4 characters.'
      );
      return;
    }
    setQuickPasswordStatus(lang === 'bn' ? 'সেভ হচ্ছে...' : 'Saving...');
    try {
      const res = await fetch(`/api/gifts/${encodeURIComponent(serverSession.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverSession.creatorToken}`,
        },
        body: JSON.stringify({
          ...gift,
          status: serverSession.status,
          newCreatorPassword: trimmed,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save password.');
      }
      onCreatorPasswordChange?.(trimmed);
      onServerSessionChange?.({
        ...serverSession,
        creatorToken: data.creatorToken || serverSession.creatorToken,
        hasCreatorPassword: true,
        updatedAt: data.updatedAt || serverSession.updatedAt,
      });
      setQuickPasswordInput('');
      setQuickPasswordStatus(
        lang === 'bn' ? 'পাসওয়ার্ড সেভ হয়েছে ✓' : 'Password saved ✓'
      );
    } catch (err: unknown) {
      setQuickPasswordStatus(
        err instanceof Error ? err.message : 'Could not save password.'
      );
    }
  };

  const handleCreatorPortalAccess = async (overrideId?: string, useBearer?: boolean) => {
    setLookupError(null);
    let targetId = (overrideId || lookupInput).trim();
    if (targetId.includes('gift=')) {
      try {
        const parsed = new URL(targetId);
        targetId = parsed.searchParams.get('gift') || targetId;
      } catch {
        const match = targetId.match(/gift=([a-z0-9-]+)/i);
        if (match) targetId = match[1];
      }
    }

    if (!targetId) {
      setLookupError(
        lang === 'bn'
          ? 'আপনার টেম্পোরারি আইডি বা গিফট লিংক লিখুন।'
          : 'Enter your Temporary ID or Gift Link.'
      );
      return;
    }

    const secret = lookupPassword.trim();
    if (!useBearer && secret.length < 4) {
      setLookupError(
        lang === 'bn'
          ? 'আপনার পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর) লিখুন।'
          : 'Please enter your password (at least 4 characters).'
      );
      return;
    }

    setLookupLoading(true);
    setPortalResult(null);
    setRepliesOnlyResult(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (useBearer && serverSession?.creatorToken) {
        headers.Authorization = `Bearer ${serverSession.creatorToken}`;
      }

      const res = await fetch(`/api/gifts/${encodeURIComponent(targetId)}/creator-access`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ password: secret }),
      });

      if (res.ok) {
        const data = (await res.json()) as CreatorAccessResponse;
        setPortalResult(data);
        return;
      }

      // Legacy 4-digit PIN fallback for reading replies if gift was published without creator password
      if (/^\d{4}$/.test(secret) && res.status === 401) {
        const legacyRes = await fetch(`/api/gifts/${encodeURIComponent(targetId)}/replies`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ passcode: secret }),
        });
        const legacyData = await legacyRes.json().catch(() => ({}));
        if (legacyRes.ok) {
          setRepliesOnlyResult(legacyData);
          return;
        }
      }

      const errData = await res.json().catch(() => ({}));
      throw new Error(
        errData.error ||
          (lang === 'bn'
            ? 'টেম্পোরারি আইডি বা পাসওয়ার্ড সঠিক নয়।'
            : 'Invalid temporary ID or password.')
      );
    } catch (err: unknown) {
      setLookupError(err instanceof Error ? err.message : 'Failed to unlock ID.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleLoadPortalDraftIntoEditor = () => {
    if (!portalResult) return;
    const loaded = portalResult.gift;
    const base = createOccasionTemplate(loaded.occasion || 'birthday', loaded.language || 'bn');
    onChange({
      ...base,
      ...loaded,
      passcode: '',
    });
    if (lookupPassword.trim().length >= 4) {
      onCreatorPasswordChange?.(lookupPassword.trim());
    }
    onServerSessionChange?.({
      id: loaded.id,
      status: portalResult.status,
      createdAt: portalResult.createdAt,
      updatedAt: portalResult.updatedAt,
      expiresAt: portalResult.expiresAt,
      creatorToken: portalResult.creatorToken,
      hasCreatorPassword: portalResult.hasCreatorPassword,
      hasExistingPasscode: true,
    });
    setShowQrView(false);
    setPortalModalOpen(false);
    setActiveTab('lock');
    window.setTimeout(() => {
      document.getElementById('customize')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const shareUrl = publishedId
    ? `${window.location.origin}/?gift=${encodeURIComponent(publishedId)}`
    : '';

  const currentTabIndex = TAB_ORDER.indexOf(activeTab);

  const handleMobileStepChange = (nextTab: EditorTab) => {
    setActiveTab(nextTab);
    document.getElementById('customize')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#fff9fa] text-[#2b1d22] pb-24 lg:pb-0">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#fff9fa]/95 backdrop-blur-sm border-b border-[#f1dce2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              if (onBackToShowcase) {
                onBackToShowcase();
              } else {
                window.location.assign('/');
              }
            }}
            className="font-display text-xl font-bold tracking-tight text-[#2b1d22] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80"
          >
            {copy.brandName}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#6b4d57]">
            <a
              href="#occasions"
              className="hover:text-[#be185d] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navOccasions}
            </a>
            <a
              href="#demos"
              className="hover:text-[#be185d] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navDemos}
            </a>
            <a
              href="#customize"
              className="hover:text-[#be185d] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navCustomize}
            </a>
            <a
              href="#share-qr"
              className="hover:text-[#be185d] transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navQr}
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onPreviewCurrent()}
              style={{ backgroundColor: palette.accentHex }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {copy.previewGift}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
        {/* Clean Hero + Language Switch + Occasion & Theme */}
        <section id="occasions" className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-medium" style={{ color: palette.accentHex }}>
                {copy.heroKicker}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPortalResult(null);
                    setRepliesOnlyResult(null);
                    setLookupError(null);
                    if (serverSession?.id) setLookupInput(serverSession.id);
                    setPortalModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#ead4db] text-xs font-medium text-[#6b4d57] hover:text-[#2b1d22] cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" style={{ color: palette.accentHex }} />
                  {copy.myIdPortal}
                </button>

                <div className="inline-flex items-center p-0.5 rounded-xl bg-white border border-[#ead4db]">
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('en')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      lang === 'en' ? 'bg-[#2b1d22] text-white' : 'text-[#6b4d57]'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('bn')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      lang === 'bn' ? 'bg-[#2b1d22] text-white' : 'text-[#6b4d57]'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#2b1d22] leading-[1.12] text-balance">
              {copy.heroTitle}
            </h1>
            <p className="text-base text-[#6b4d57] max-w-xl leading-relaxed">
              {copy.heroDesc}
            </p>

            <div className="pt-1">
              <p className="text-xs font-semibold text-[#8b5e6b] mb-2">
                {copy.chooseOccasion}
              </p>
              <div className="flex flex-wrap gap-2">
                {OCCASION_OPTIONS.map((opt) => {
                  const active = gift.occasion === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleOccasionChange(opt.id)}
                      style={active ? { backgroundColor: palette.accentHex } : undefined}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[42px] ${
                        active
                          ? 'text-white'
                          : 'bg-white border border-[#ead4db] text-[#4a323b] hover:bg-[#fdf2f5]'
                      }`}
                    >
                      {lang === 'bn' ? opt.labelBn : opt.labelEn}
                    </button>
                  );
                })}
              </div>

              {gift.occasion === 'custom' && (
                <div className="mt-3 max-w-md">
                  <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                    {lang === 'bn' ? 'আপনার ইভেন্টের নাম লিখুন' : 'Your Event Name'}
                  </label>
                  <input
                    type="text"
                    value={gift.customOccasionName || ''}
                    onChange={(e) => {
                      onChange({ ...gift, customOccasionName: e.target.value });
                      setShowQrView(false);
                    }}
                    maxLength={60}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: বন্ধুত্ব দিবস, বিদায় সংবর্ধনা, মায়ের দিন...'
                        : 'e.g. Graduation, Farewell, Friendship Day...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-white text-sm text-[#2b1d22] focus:outline-none focus:border-[#be185d]"
                  />
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-[#8b5e6b] mb-2">
                {copy.chooseTheme}
              </p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(THEME_PALETTES) as GiftTheme[]).map((themeKey) => {
                  const t = THEME_PALETTES[themeKey];
                  const active = gift.theme === themeKey;
                  return (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => handleThemeChange(themeKey)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer min-h-[40px] ${
                        active
                          ? 'bg-[#2b1d22] text-white'
                          : 'bg-white border border-[#ead4db] text-[#4a323b] hover:bg-[#fdf2f5]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/80 shrink-0"
                        style={{ backgroundColor: t.accentHex }}
                      />
                      {lang === 'bn' ? t.labelBn : t.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div
              className={`${palette.ginghamClass} border rounded-3xl p-6 sm:p-8 flex flex-col items-center text-center`}
              style={{ borderColor: palette.borderHex }}
            >
              <div className="relative w-52 h-44 flex items-center justify-center">
                <div className="absolute left-2 top-1 w-28 h-28 rounded-2xl overflow-hidden bg-white p-1 border border-white shadow-sm -rotate-6">
                  <img
                    src={gift.photoOneUrl}
                    alt="Couple preview 1"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-xl"
                  />
                </div>
                <div className="absolute right-2 bottom-1 w-28 h-28 rounded-2xl overflow-hidden bg-white p-1 border border-white shadow-sm rotate-6">
                  <img
                    src={gift.photoTwoUrl}
                    alt="Couple preview 2"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-xl"
                  />
                </div>
              </div>
              {gift.occasion === 'custom' && gift.customOccasionName?.trim() && (
                <p
                  className="text-xs font-semibold mt-3"
                  style={{ color: palette.accentHex }}
                >
                  {gift.customOccasionName.trim()}
                </p>
              )}
              <p className="font-display text-lg font-semibold text-[#2b1d22] mt-2">
                {gift.lockTitle}
              </p>
              <p className="text-xs text-[#6b4d57] mt-1">
                PIN: <span className="font-mono font-semibold">{gift.passcode}</span> · 4{' '}
                {lang === 'bn' ? 'টি সারপ্রাইজ বক্স' : 'surprise boxes'}
              </p>
              <button
                type="button"
                onClick={() => onPreviewCurrent()}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[#e8cfd6] text-sm font-medium text-[#2b1d22] hover:opacity-90 transition-opacity cursor-pointer min-h-[44px]"
              >
                <Play className="w-4 h-4" style={{ color: palette.accentHex }} />
                {copy.testFlow}
              </button>
            </div>
          </div>
        </section>

        {/* Demo Strip */}
        <section
          id="demos"
          className="bg-white border border-[#f1dce2] rounded-3xl p-5 sm:p-7"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#2b1d22]">
                {copy.demosTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#6b4d57]">{copy.demosDesc}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => onOpenDemo('demo-birthday')}
              className="group flex items-center gap-3.5 text-left p-3.5 rounded-2xl bg-[#fff9fa] border border-[#f1dce2] hover:border-[#be185d]/50 transition-all cursor-pointer"
            >
              <img
                src={ASSET_IMAGES.giftMint}
                alt="Birthday demo box"
                referrerPolicy="no-referrer"
                className="w-14 h-14 object-contain mix-blend-multiply shrink-0 group-hover:scale-105 transition-transform"
              />
              <div>
                <p className="font-display text-base font-semibold text-[#2b1d22]">
                  {lang === 'bn' ? 'জন্মদিনের গিফট' : 'Birthday Gift'}
                </p>
                <p className="text-xs text-[#6b4d57]">
                  PIN: <span className="font-mono font-semibold text-[#be185d]">1402</span>
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenDemo('demo-anniversary')}
              className="group flex items-center gap-3.5 text-left p-3.5 rounded-2xl bg-[#fff9fa] border border-[#f1dce2] hover:border-[#be185d]/50 transition-all cursor-pointer"
            >
              <img
                src={ASSET_IMAGES.giftButter}
                alt="Anniversary demo box"
                referrerPolicy="no-referrer"
                className="w-14 h-14 object-contain mix-blend-multiply shrink-0 group-hover:scale-105 transition-transform"
              />
              <div>
                <p className="font-display text-base font-semibold text-[#2b1d22]">
                  {lang === 'bn' ? 'বিবাহবার্ষিকী' : 'Marriage Anniversary'}
                </p>
                <p className="text-xs text-[#6b4d57]">
                  PIN: <span className="font-mono font-semibold text-[#be185d]">2512</span>
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenDemo('demo-love')}
              className="group flex items-center gap-3.5 text-left p-3.5 rounded-2xl bg-[#fff9fa] border border-[#f1dce2] hover:border-[#be185d]/50 transition-all cursor-pointer"
            >
              <img
                src={ASSET_IMAGES.giftBlush}
                alt="Love demo box"
                referrerPolicy="no-referrer"
                className="w-14 h-14 object-contain mix-blend-multiply shrink-0 group-hover:scale-105 transition-transform"
              />
              <div>
                <p className="font-display text-base font-semibold text-[#2b1d22]">
                  {lang === 'bn' ? 'ভালোবাসার সারপ্রাইজ' : 'Just Because / Love'}
                </p>
                <p className="text-xs text-[#6b4d57]">
                  PIN: <span className="font-mono font-semibold text-[#be185d]">1402</span>
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Simplified 2-Column Customizer Studio */}
        <section id="customize" className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 Columns: Clean Step-by-Step Editor */}
          <div className="lg:col-span-7 bg-white border border-[#f1dce2] rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-[#f4e5ea]">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'lock', label: copy.stepLock, icon: Lock },
                    { id: 'flowers', label: copy.stepFlowers, icon: Flower2 },
                    { id: 'vinyl', label: copy.stepVinyl, icon: Disc3 },
                    { id: 'memories', label: copy.stepMemories, icon: Camera },
                    { id: 'letter', label: copy.stepLetter, icon: Mail },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                        active
                          ? 'bg-[#2b1d22] text-white'
                          : 'bg-[#fdf4f6] text-[#5e414b] hover:bg-[#fae8ed]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  onResetDraft(gift.occasion, lang);
                  setShowQrView(false);
                }}
                className="inline-flex items-center gap-1 text-xs text-[#8b5e6b] hover:text-[#be185d] cursor-pointer py-1.5 px-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {copy.reset}
              </button>
            </div>

            {uploadError && (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
                {uploadError}
              </div>
            )}

            {serverSession && (
              <div className="mt-4 p-3.5 rounded-2xl bg-[#fff9fa] border border-[#ead4db] flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold text-white"
                      style={{ backgroundColor: palette.accentHex }}
                    >
                      {serverSession.status === 'draft'
                        ? lang === 'bn'
                          ? 'ড্রাফট সেভ করা'
                          : 'Saved Draft'
                        : lang === 'bn'
                          ? 'পাবলিশড'
                          : 'Published'}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#2b1d22]">
                      {serverSession.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyTemporaryId(serverSession.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6b4d57] hover:text-[#2b1d22] cursor-pointer"
                    >
                      {copiedId ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedId
                        ? lang === 'bn'
                          ? 'কপি হয়েছে'
                          : 'Copied'
                        : lang === 'bn'
                          ? 'আইডি কপি'
                          : 'Copy ID'}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#6b4d57] mt-1">
                    {formatRemainingTtl(serverSession.expiresAt, lang)} ·{' '}
                    {lang === 'bn'
                      ? '৩ দিন পর অটো-ডিলিট হবে'
                      : 'Auto-deletes after 3 days'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPortalResult(null);
                    setRepliesOnlyResult(null);
                    setLookupError(null);
                    setLookupInput(serverSession.id);
                    setPortalModalOpen(true);
                    void handleCreatorPortalAccess(serverSession.id, true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#ead4db] text-xs font-medium text-[#4a323b] hover:text-[#2b1d22] cursor-pointer shrink-0"
                >
                  <Inbox className="w-3.5 h-3.5" style={{ color: palette.accentHex }} />
                  {lang === 'bn' ? 'রিপ্লাই দেখুন' : 'Replies'}
                </button>
              </div>
            )}

            {/* TAB 1: BASICS & LOCK (Essential fields visible, optional settings tucked away cleanly) */}
            {activeTab === 'lock' && (
              <div className="pt-6 space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                      {lang === 'bn' ? 'যার জন্য উপহার' : 'Recipient Name'}
                    </label>
                    <input
                      type="text"
                      value={gift.recipientName}
                      onChange={(e) => {
                        onChange({ ...gift, recipientName: e.target.value });
                        setShowQrView(false);
                      }}
                      maxLength={60}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                      {lang === 'bn' ? 'আপনার নাম' : 'Your Name'}
                    </label>
                    <input
                      type="text"
                      value={gift.senderName}
                      onChange={(e) => {
                        onChange({ ...gift, senderName: e.target.value });
                        setShowQrView(false);
                      }}
                      maxLength={60}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                      {lang === 'bn' ? 'গিফট খোলার ৪-ডিজিট কোড' : '4-Digit Gift Unlock Code'}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={gift.passcode}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                        onChange({ ...gift, passcode: digits });
                        setShowQrView(false);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm font-mono tracking-widest focus:outline-none focus:border-[#be185d]"
                      placeholder={
                        serverSession?.hasExistingPasscode
                          ? lang === 'bn'
                            ? 'আগেরটিই থাকবে (বদলাতে ৪ সংখ্যা)'
                            : 'Keep current (or type 4 digits)'
                          : '1402'
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                      {lang === 'bn'
                        ? 'আপনার পাসওয়ার্ড (ড্রাফট এডিট ও রিপ্লাইয়ের জন্য)'
                        : 'Your Password (To Edit Draft & See Replies)'}
                    </label>
                    <div className="relative">
                      <input
                        type={showCreatorPassword ? 'text' : 'password'}
                        maxLength={64}
                        value={creatorPassword}
                        onChange={(e) => onCreatorPasswordChange?.(e.target.value)}
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                        placeholder={
                          serverSession?.hasCreatorPassword
                            ? lang === 'bn'
                              ? 'আগের পাসওয়ার্ড থাকবে (বদলাতে লিখুন)'
                              : 'Keep current password (optional)'
                            : lang === 'bn'
                              ? 'কমপক্ষে ৪ অক্ষর লিখুন'
                              : 'Min 4 characters'
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setShowCreatorPassword((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8b5e6b] hover:text-[#2b1d22] cursor-pointer p-1"
                      >
                        {showCreatorPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Upload 2 Lock Screen Photos */}
                <div>
                  <p className="text-xs font-semibold text-[#6b4d57] mb-2">
                    {lang === 'bn'
                      ? 'লক স্ক্রিনের ২টি ছবি দিন'
                      : 'Lock Screen Photos (2 portraits or couple photos)'}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {(
                      [
                        { field: 'photoOneUrl', label: lang === 'bn' ? 'ছবি ১' : 'Photo 1' },
                        { field: 'photoTwoUrl', label: lang === 'bn' ? 'ছবি ২' : 'Photo 2' },
                      ] as const
                    ).map(({ field, label }) => (
                      <label
                        key={field}
                        className="flex items-center gap-3.5 p-3 rounded-2xl border border-[#ead4db] bg-[#fff9fa] hover:border-[#be185d] transition-colors cursor-pointer"
                      >
                        <img
                          src={gift[field]}
                          alt={label}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-xl object-cover border border-[#f1dce2] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-[#2b1d22]">
                            {label}
                          </span>
                          <span
                            className="inline-flex items-center gap-1 text-xs mt-0.5"
                            style={{ color: palette.accentHex }}
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                            {lang === 'bn' ? 'ছবি পরিবর্তন' : 'Upload photo'}
                          </span>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handlePhotoUpload(field, e)}
                          className="sr-only"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* Clean Collapsible Optional Settings */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowOptionalLockSettings((v) => !v)}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#6b4d57] hover:text-[#2b1d22] cursor-pointer py-1.5"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        showOptionalLockSettings ? 'rotate-180' : ''
                      }`}
                    />
                    {showOptionalLockSettings ? copy.hideOptions : copy.moreOptions}
                  </button>

                  {showOptionalLockSettings && (
                    <div className="mt-3 space-y-4 p-4 rounded-2xl bg-[#fff9fa] border border-[#f1dce2]">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#6b4d57] mb-1">
                            {lang === 'bn' ? 'কোডের হিন্ট' : 'Passcode Hint'}
                          </label>
                          <input
                            type="text"
                            value={gift.passcodeHint}
                            onChange={(e) => {
                              onChange({ ...gift, passcodeHint: e.target.value });
                              setShowQrView(false);
                            }}
                            maxLength={100}
                            className="w-full px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs focus:outline-none focus:border-[#be185d]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#6b4d57] mb-1">
                            {lang === 'bn' ? 'ছবির নিচের ক্যাপশন' : 'Subtitle under photos'}
                          </label>
                          <input
                            type="text"
                            value={gift.lockSubtitle}
                            onChange={(e) => {
                              onChange({ ...gift, lockSubtitle: e.target.value });
                              setShowQrView(false);
                            }}
                            maxLength={120}
                            className="w-full px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs focus:outline-none focus:border-[#be185d]"
                          />
                        </div>
                      </div>

                      {/* Optional Custom Time-Lock */}
                      <div className="pt-3 border-t border-[#f1dce2] space-y-3">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-start gap-2">
                            <Clock
                              className="w-4 h-4 mt-0.5 shrink-0"
                              style={{ color: palette.accentHex }}
                            />
                            <div>
                              <p className="text-xs font-semibold text-[#2b1d22]">
                                {lang === 'bn'
                                  ? 'কাস্টম টাইম-লক ও কাউন্টডাউন'
                                  : 'Scheduled Unlock Time (Optional)'}
                              </p>
                              <p className="text-[11px] text-[#6b4d57]">
                                {lang === 'bn'
                                  ? 'নির্ধারিত সময়ের আগে গিফট আনলক হবে না (সর্বোচ্চ ৩ দিনের মধ্যে)।'
                                  : 'Lock with a live countdown until any date & time within 3 days.'}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={gift.unlockScheduleEnabled}
                            onClick={() => {
                              const nextEnabled = !gift.unlockScheduleEnabled;
                              onChange({
                                ...gift,
                                unlockScheduleEnabled: nextEnabled,
                                unlockAt:
                                  nextEnabled && !gift.unlockAt
                                    ? getQuickDatePresetIso('tonight-midnight')
                                    : gift.unlockAt,
                              });
                              setShowQrView(false);
                            }}
                            style={{
                              backgroundColor: gift.unlockScheduleEnabled
                                ? palette.accentHex
                                : '#e2d4d8',
                            }}
                            className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer"
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                gift.unlockScheduleEnabled ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>

                        {gift.unlockScheduleEnabled && (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                {
                                  id: 'tonight-midnight',
                                  label: lang === 'bn' ? 'আজ রাত ১২টা' : 'Tonight 12 AM',
                                },
                                {
                                  id: 'tomorrow-midnight',
                                  label: lang === 'bn' ? 'কাল রাত ১২টা' : 'Tomorrow 12 AM',
                                },
                                {
                                  id: 'in-1h',
                                  label: lang === 'bn' ? '১ ঘণ্টা পর' : 'In 1 Hour',
                                },
                                {
                                  id: 'in-5m',
                                  label: lang === 'bn' ? '৫ মিনিট পর' : 'In 5 Mins',
                                },
                              ].map((preset) => (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => {
                                    onChange({
                                      ...gift,
                                      unlockAt: getQuickDatePresetIso(
                                        preset.id as
                                          | 'tonight-midnight'
                                          | 'tomorrow-midnight'
                                          | 'in-1h'
                                          | 'in-5m'
                                      ),
                                    });
                                    setShowQrView(false);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-white border border-[#e8cfd6] text-[11px] font-medium text-[#2b1d22] cursor-pointer"
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>

                            <div className="grid sm:grid-cols-2 gap-2.5">
                              <input
                                type="datetime-local"
                                value={toLocalDateTimeInputValue(gift.unlockAt)}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const iso = val ? new Date(val).toISOString() : '';
                                  onChange({ ...gift, unlockAt: iso });
                                  setShowQrView(false);
                                }}
                                className="w-full px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs text-[#2b1d22]"
                              />
                              <input
                                type="text"
                                value={gift.unlockScheduleNote}
                                onChange={(e) => {
                                  onChange({ ...gift, unlockScheduleNote: e.target.value });
                                  setShowQrView(false);
                                }}
                                maxLength={140}
                                placeholder={
                                  lang === 'bn' ? 'কাউন্টডাউন বার্তা' : 'Countdown message'
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs text-[#2b1d22]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: COMPACT ACCORDION FLOWER NOTES + VOICE RECORDER */}
            {activeTab === 'flowers' && (
              <div className="pt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                    {lang === 'bn' ? 'ফুলের তোড়ার শিরোনাম' : 'Bouquet Title'}
                  </label>
                  <input
                    type="text"
                    value={gift.flowerTitle}
                    onChange={(e) => {
                      onChange({ ...gift, flowerTitle: e.target.value });
                      setShowQrView(false);
                    }}
                    maxLength={80}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                  />
                </div>

                <div className="space-y-2.5">
                  {gift.flowerNotes.map((flower, idx) => {
                    const isOpen = expandedFlowerId === flower.id;
                    return (
                      <div
                        key={flower.id}
                        className="rounded-2xl bg-[#fff9fa] border border-[#f1dce2] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedFlowerId(isOpen ? null : flower.id)
                          }
                          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#fdf2f5]/60 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-[#8b5e6b]">
                              {lang === 'bn' ? `ফুল ${idx + 1}` : `Tulip ${idx + 1}`}
                              {flower.voiceNoteDataUrl ? ' · Voice ready' : ''}
                            </span>
                            <p className="text-sm font-medium text-[#2b1d22] truncate">
                              {flower.message}
                            </p>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-[#8b5e6b] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-4 pb-4 pt-2 border-t border-[#f4e5ea] space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <select
                                value={flower.sticker}
                                onChange={(e) =>
                                  handleFlowerChange(flower.id, {
                                    sticker: e.target.value as FlowerSticker,
                                  })
                                }
                                aria-label={`Sticker for flower ${idx + 1}`}
                                className="text-xs px-2.5 py-1.5 rounded-lg border border-[#e8cfd6] bg-white text-[#2b1d22]"
                              >
                                <option value="kitten">Kitten Bouquet</option>
                                <option value="bear">Heart Bear</option>
                                <option value="music">Music Cat</option>
                                <option value="heart">Sweetheart</option>
                              </select>
                              {gift.flowerNotes.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFlower(flower.id)}
                                  className="inline-flex items-center gap-1 text-xs text-rose-700 hover:text-rose-900 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  {lang === 'bn' ? 'মুছুন' : 'Remove'}
                                </button>
                              )}
                            </div>

                            <input
                              type="text"
                              value={flower.message}
                              onChange={(e) =>
                                handleFlowerChange(flower.id, { message: e.target.value })
                              }
                              maxLength={180}
                              placeholder="Sweet message"
                              className="w-full px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-sm focus:outline-none focus:border-[#be185d]"
                            />
                            <input
                              type="text"
                              value={flower.subtext}
                              onChange={(e) =>
                                handleFlowerChange(flower.id, { subtext: e.target.value })
                              }
                              maxLength={180}
                              placeholder="Optional second line"
                              className="w-full px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs text-[#6b4d57] focus:outline-none focus:border-[#be185d]"
                            />

                            <VoiceRecorderButton
                              value={flower.voiceNoteDataUrl}
                              language={lang}
                              onChange={(dataUrl) =>
                                handleFlowerChange(flower.id, { voiceNoteDataUrl: dataUrl })
                              }
                              onError={(msg) => setUploadError(msg)}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {gift.flowerNotes.length < 8 && (
                  <button
                    type="button"
                    onClick={handleAddFlower}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#e8cfd6] bg-white text-sm font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[42px]"
                  >
                    <Plus className="w-4 h-4" style={{ color: palette.accentHex }} />
                    {lang === 'bn' ? 'আরেকটি ফুল যোগ করুন' : 'Add Tulip Note'}
                  </button>
                )}
              </div>
            )}

            {/* TAB 3: VINYL PLAYLIST */}
            {activeTab === 'vinyl' && (
              <div className="pt-6 space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                    {lang === 'bn' ? 'প্লেলিস্টের শিরোনাম' : 'Playlist Title'}
                  </label>
                  <input
                    type="text"
                    value={gift.playlistTitle}
                    onChange={(e) => {
                      onChange({ ...gift, playlistTitle: e.target.value });
                      setShowQrView(false);
                    }}
                    maxLength={80}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                  />
                </div>

                <div className="space-y-4">
                  {gift.tracks.map((track, idx) => (
                    <div
                      key={track.id}
                      className="p-4 rounded-2xl bg-[#fff9fa] border border-[#f1dce2] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#8b5e6b]">
                          {lang === 'bn' ? `গান ${idx + 1}` : `Track ${idx + 1}`}
                        </span>
                        {gift.tracks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTrack(track.id)}
                            className="inline-flex items-center gap-1 text-xs text-rose-700 hover:text-rose-900 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {lang === 'bn' ? 'মুছুন' : 'Remove'}
                          </button>
                        )}
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={track.title}
                          onChange={(e) => {
                            onChange({
                              ...gift,
                              tracks: gift.tracks.map((t) =>
                                t.id === track.id ? { ...t, title: e.target.value } : t
                              ),
                            });
                            setShowQrView(false);
                          }}
                          placeholder="Song title"
                          maxLength={80}
                          className="px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-sm focus:outline-none focus:border-[#be185d]"
                        />
                        <input
                          type="text"
                          value={track.artist}
                          onChange={(e) => {
                            onChange({
                              ...gift,
                              tracks: gift.tracks.map((t) =>
                                t.id === track.id ? { ...t, artist: e.target.value } : t
                              ),
                            });
                            setShowQrView(false);
                          }}
                          placeholder="Artist or dedication"
                          maxLength={80}
                          className="px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-sm focus:outline-none focus:border-[#be185d]"
                        />
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3 items-center">
                        <select
                          value={track.presetMelodyId}
                          onChange={(e) => {
                            onChange({
                              ...gift,
                              tracks: gift.tracks.map((t) =>
                                t.id === track.id
                                  ? {
                                      ...t,
                                      presetMelodyId: e.target.value as PresetMelodyId,
                                    }
                                  : t
                              ),
                            });
                            setShowQrView(false);
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs text-[#2b1d22]"
                        >
                          {MELODY_PRESETS.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} — {m.mood}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2">
                          <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[40px]">
                            <Upload className="w-3.5 h-3.5" style={{ color: palette.accentHex }} />
                            {track.customAudioDataUrl
                              ? lang === 'bn'
                                ? 'অডিও যুক্ত'
                                : 'Audio Ready'
                              : lang === 'bn'
                                ? 'MP3 আপলোড'
                                : 'Upload MP3'}
                            <input
                              type="file"
                              accept="audio/*"
                              onChange={(e) => void handleAudioUpload(track.id, e)}
                              className="sr-only"
                            />
                          </label>

                          <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[40px]">
                            <ImagePlus className="w-3.5 h-3.5" style={{ color: palette.accentHex }} />
                            {lang === 'bn' ? 'কভার' : 'Cover'}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleTrackCoverUpload(track.id, e)}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#6b4d57]">
                            {lang === 'bn' ? 'গানের লিরিক্স' : 'Song Lyrics'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void fetchAutoLyrics(track.id)}
                            disabled={fetchingLyricsId === track.id}
                            style={{
                              color: palette.accentHex,
                              borderColor: palette.borderHex,
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border text-xs font-medium hover:opacity-85 disabled:opacity-60 cursor-pointer min-h-[34px]"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {fetchingLyricsId === track.id
                              ? lang === 'bn'
                                ? 'খোঁজা হচ্ছে...'
                                : 'Searching...'
                              : lang === 'bn'
                                ? 'অটো লিরিক্স আনুন (ফ্রি)'
                                : 'Auto-Fetch Lyrics'}
                          </button>
                        </div>

                        {lyricsStatus[track.id] && (
                          <p className="text-[11px] font-medium" style={{ color: palette.accentHex }}>
                            {lyricsStatus[track.id]}
                          </p>
                        )}

                        <textarea
                          rows={3}
                          value={track.lyrics.join('\n')}
                          onChange={(e) => {
                            const lines = e.target.value.split('\n').slice(0, 16);
                            onChange({
                              ...gift,
                              tracks: gift.tracks.map((t) =>
                                t.id === track.id ? { ...t, lyrics: lines } : t
                              ),
                            });
                            setShowQrView(false);
                          }}
                          placeholder={
                            lang === 'bn'
                              ? 'গানের নাম লিখে "অটো লিরিক্স আনুন" চাপুন অথবা নিজে লিখুন...'
                              : 'Enter song title and click Auto-Fetch Lyrics, or type lines...'
                          }
                          className="w-full px-3 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs leading-relaxed focus:outline-none focus:border-[#be185d]"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {gift.tracks.length < 5 && (
                  <button
                    type="button"
                    onClick={handleAddTrack}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e8cfd6] bg-white text-sm font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[44px]"
                  >
                    <Plus className="w-4 h-4" style={{ color: palette.accentHex }} />
                    {lang === 'bn' ? 'আরেকটি গান যোগ করুন' : 'Add Another Song'}
                  </button>
                )}
              </div>
            )}

            {/* TAB 4: POLAROID MEMORY ALBUM */}
            {activeTab === 'memories' && (
              <div className="pt-6 space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                    {lang === 'bn' ? 'পোলারয়েড অ্যালবামের শিরোনাম' : 'Polaroid Album Title'}
                  </label>
                  <input
                    type="text"
                    value={gift.albumTitle}
                    onChange={(e) => {
                      onChange({ ...gift, albumTitle: e.target.value });
                      setShowQrView(false);
                    }}
                    maxLength={80}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  {gift.memoryPhotos.map((mem, idx) => (
                    <div
                      key={mem.id}
                      className="p-3.5 rounded-2xl bg-[#fff9fa] border border-[#f1dce2] space-y-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <label className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#e8cfd6] shrink-0 cursor-pointer group">
                          <img
                            src={mem.imageUrl}
                            alt={`Memory ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px]">
                            Change
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleMemoryPhotoUpload(mem.id, e)}
                            className="sr-only"
                          />
                        </label>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <input
                            type="text"
                            value={mem.caption}
                            onChange={(e) => {
                              onChange({
                                ...gift,
                                memoryPhotos: gift.memoryPhotos.map((m) =>
                                  m.id === mem.id ? { ...m, caption: e.target.value } : m
                                ),
                              });
                              setShowQrView(false);
                            }}
                            maxLength={120}
                            placeholder={lang === 'bn' ? 'ছবির ক্যাপশন' : 'Photo caption'}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#e8cfd6] bg-white text-xs"
                          />
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={mem.dateLabel}
                              onChange={(e) => {
                                onChange({
                                  ...gift,
                                  memoryPhotos: gift.memoryPhotos.map((m) =>
                                    m.id === mem.id ? { ...m, dateLabel: e.target.value } : m
                                  ),
                                });
                                setShowQrView(false);
                              }}
                              maxLength={40}
                              placeholder={lang === 'bn' ? 'তারিখ / স্থান' : 'Date or place'}
                              className="flex-1 px-2.5 py-1 rounded-lg border border-[#e8cfd6] bg-white text-[11px] text-[#6b4d57]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onChange({
                                  ...gift,
                                  memoryPhotos: gift.memoryPhotos.filter((m) => m.id !== mem.id),
                                });
                                setShowQrView(false);
                              }}
                              aria-label="Delete memory photo"
                              className="p-1 text-rose-700 hover:text-rose-900 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {gift.memoryPhotos.length < 6 && (
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#e8cfd6] bg-white text-sm font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[44px]">
                    <Plus className="w-4 h-4" style={{ color: palette.accentHex }} />
                    {lang === 'bn' ? 'পোলারয়েড ছবি যোগ করুন' : 'Add Memory Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleMemoryPhotoUpload(null, e)}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
            )}

            {/* TAB 5: LOVE LETTER */}
            {activeTab === 'letter' && (
              <div className="pt-6 space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                      {lang === 'bn' ? 'চিঠির সম্বোধন' : 'Letter Salutation'}
                    </label>
                    <input
                      type="text"
                      value={gift.letterSalutation}
                      onChange={(e) => {
                        onChange({ ...gift, letterSalutation: e.target.value });
                        setShowQrView(false);
                      }}
                      maxLength={80}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                      {lang === 'bn' ? 'ইতি স্বাক্ষর' : 'Sign-off Signature'}
                    </label>
                    <input
                      type="text"
                      value={gift.letterSignature}
                      onChange={(e) => {
                        onChange({ ...gift, letterSignature: e.target.value });
                        setShowQrView(false);
                      }}
                      maxLength={80}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                    {lang === 'bn' ? 'মনের কথা (চিঠি)' : 'Heartfelt Letter Message'}
                  </label>
                  <textarea
                    rows={6}
                    value={gift.letterBody}
                    onChange={(e) => {
                      onChange({ ...gift, letterBody: e.target.value });
                      setShowQrView(false);
                    }}
                    maxLength={4000}
                    className="w-full px-3.5 py-3 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm leading-relaxed focus:outline-none focus:border-[#be185d]"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#f4e5ea]">
                  <div>
                    <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                      {lang === 'bn' ? 'হার্ট QR কার্ডের ক্যাপশন' : 'Heart QR Card Caption'}
                    </label>
                    <input
                      type="text"
                      value={gift.qrCaption}
                      onChange={(e) => {
                        onChange({ ...gift, qrCaption: e.target.value });
                        setShowQrView(false);
                      }}
                      maxLength={60}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#6b4d57] mb-1.5">
                      {lang === 'bn' ? 'কার্ডের নিচের নোট' : 'Heart QR Sub-note'}
                    </label>
                    <input
                      type="text"
                      value={gift.qrSubNote}
                      onChange={(e) => {
                        onChange({ ...gift, qrSubNote: e.target.value });
                        setShowQrView(false);
                      }}
                      maxLength={60}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Guided Stepper Footer */}
            <div className="mt-8 pt-5 border-t border-[#f4e5ea] flex flex-wrap items-center justify-between gap-3">
              {currentTabIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveTab(TAB_ORDER[currentTabIndex - 1])}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#e8cfd6] bg-white text-sm font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {copy.prev}
                </button>
              ) : (
                <span className="text-xs text-[#8b5e6b]">
                  {lang === 'bn' ? 'ধাপ ১ / ৫' : 'Step 1 of 5'}
                </span>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveDraftClick}
                  disabled={savingDraft}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fff9fa] text-sm font-medium text-[#2b1d22] hover:bg-[#fdf2f5] disabled:opacity-60 cursor-pointer min-h-[44px]"
                >
                  <Save className="w-4 h-4" style={{ color: palette.accentHex }} />
                  {savingDraft
                    ? copy.savingDraft
                    : serverSession
                      ? copy.updateDraft
                      : copy.saveDraft}
                </button>

                {currentTabIndex < TAB_ORDER.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab(TAB_ORDER[currentTabIndex + 1])}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2b1d22] text-white text-sm font-medium hover:bg-[#422c34] cursor-pointer min-h-[44px]"
                  >
                    {copy.next}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePublishGift}
                    disabled={publishing}
                    style={{ backgroundColor: palette.accentHex }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer min-h-[44px]"
                  >
                    <QrCode className="w-4 h-4" />
                    {publishing
                      ? copy.creating
                      : serverSession
                        ? copy.updateQrBtn
                        : copy.generateQr}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right 5 Columns: Live Stage Preview + Heart QR Generator */}
          <aside
            id="share-qr"
            className="lg:col-span-5 bg-white border border-[#f1dce2] rounded-3xl p-6 sm:p-8 lg:sticky lg:top-24"
          >
            {!publishedId ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold text-[#2b1d22]">
                    {copy.livePreview}
                  </h2>
                  <span className="text-xs text-[#8b5e6b]">
                    {lang === 'bn' ? palette.labelBn : palette.labelEn}
                  </span>
                </div>

                <div
                  className={`${palette.ginghamClass} border rounded-2xl p-5 min-h-[250px] flex flex-col items-center justify-center text-center`}
                  style={{ borderColor: palette.borderHex }}
                >
                  {activeTab === 'lock' && (
                    <div className="space-y-3 w-full">
                      <div className="flex items-center justify-center -space-x-4">
                        <img
                          src={gift.photoOneUrl}
                          alt="Lock preview 1"
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 rounded-2xl object-cover border-2 border-white shadow-sm -rotate-6"
                        />
                        <img
                          src={gift.photoTwoUrl}
                          alt="Lock preview 2"
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 rounded-2xl object-cover border-2 border-white shadow-sm rotate-6"
                        />
                      </div>
                      <p className="font-display text-base font-semibold text-[#2b1d22]">
                        {gift.lockTitle}
                      </p>
                      <div className="flex justify-center gap-2">
                        {[0, 1, 2, 3].map((i) => (
                          <span
                            key={i}
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: palette.accentHex }}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-[#6b4d57] italic">{gift.lockSubtitle}</p>
                    </div>
                  )}

                  {activeTab === 'flowers' && (
                    <div className="space-y-3 w-full">
                      <div className="flex items-center justify-center gap-2">
                        <img
                          src={ASSET_IMAGES.pinkTulip}
                          alt="Tulip preview"
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 object-contain mix-blend-multiply -rotate-12"
                        />
                        <img
                          src={ASSET_IMAGES.kittenBouquet}
                          alt="Kitten bouquet preview"
                          referrerPolicy="no-referrer"
                          className="w-24 h-24 object-contain mix-blend-multiply"
                        />
                        <img
                          src={ASSET_IMAGES.pinkTulip}
                          alt="Tulip preview"
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 object-contain mix-blend-multiply rotate-12"
                        />
                      </div>
                      <p className="font-display text-base font-semibold text-[#2b1d22]">
                        {gift.flowerTitle}
                      </p>
                      <p className="text-xs text-[#6b4d57] bg-white/90 border border-[#f1dce2] rounded-xl px-3 py-2 max-w-xs mx-auto">
                        “{gift.flowerNotes[0]?.message || 'You make my heart bloom.'}”
                      </p>
                    </div>
                  )}

                  {activeTab === 'vinyl' && (
                    <div className="space-y-3 w-full">
                      <div className="flex items-center justify-center gap-4">
                        <img
                          src={ASSET_IMAGES.musicCat}
                          alt="Music cat preview"
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 object-contain mix-blend-multiply"
                        />
                        <div className="w-24 h-24 rounded-full bg-[#1a1618] flex items-center justify-center shadow-sm animate-vinyl-spin">
                          <div
                            className="w-9 h-9 rounded-full border-2 border-white flex items-center justify-center"
                            style={{ backgroundColor: palette.vinylLabelHex }}
                          >
                            <span className="w-2 h-2 rounded-full bg-[#1a1618]" />
                          </div>
                        </div>
                      </div>
                      <p className="font-display text-base font-semibold text-[#2b1d22]">
                        {gift.tracks[0]?.title || 'Our Favorite Song'}
                      </p>
                      <p className="text-xs italic text-[#6b4d57]">
                        “{gift.tracks[0]?.lyrics[0] || 'Stars will rise under the diamonds'}”
                      </p>
                    </div>
                  )}

                  {activeTab === 'memories' && (
                    <div className="space-y-3 w-full">
                      <div className="flex items-center justify-center gap-3">
                        {gift.memoryPhotos.slice(0, 2).map((mem, i) => (
                          <div
                            key={mem.id}
                            className={`bg-white p-1.5 pb-3 rounded-xl border border-[#e8cfd6] shadow-xs w-24 ${
                              i === 0 ? '-rotate-3' : 'rotate-3'
                            }`}
                          >
                            <img
                              src={mem.imageUrl}
                              alt={mem.caption}
                              referrerPolicy="no-referrer"
                              className="w-full h-20 object-cover rounded-lg"
                            />
                            <p className="text-[10px] text-[#2b1d22] truncate mt-1">
                              {mem.caption}
                            </p>
                          </div>
                        ))}
                      </div>
                      <p className="font-display text-base font-semibold text-[#2b1d22]">
                        {gift.albumTitle}
                      </p>
                    </div>
                  )}

                  {activeTab === 'letter' && (
                    <div className="w-full stationery-lines border border-[#ead4db] rounded-xl p-4 text-left">
                      <p className="font-display text-sm font-semibold text-[#2b1d22]">
                        {gift.letterSalutation}
                      </p>
                      <p className="text-xs text-[#4a323b] mt-2 line-clamp-3 leading-relaxed">
                        {gift.letterBody}
                      </p>
                      <div className="flex items-end justify-between mt-3">
                        <span
                          className="font-display italic text-xs font-semibold"
                          style={{ color: palette.accentHex }}
                        >
                          {gift.letterSignature} ♥
                        </span>
                        <img
                          src={ASSET_IMAGES.letterBear}
                          alt="Bear sticker preview"
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 object-contain mix-blend-multiply"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {publishError && (
                  <p className="text-xs text-rose-700 font-medium text-center">
                    {publishError}
                  </p>
                )}

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handlePublishGift}
                    disabled={publishing}
                    style={{ backgroundColor: palette.accentHex }}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer min-h-[48px]"
                  >
                    <QrCode className="w-4 h-4" />
                    {publishing
                      ? copy.creating
                      : serverSession
                        ? copy.updateQrBtn
                        : copy.createQrBtn}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleSaveDraftClick}
                      disabled={savingDraft}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#fff9fa] border border-[#e8cfd6] text-[#2b1d22] text-xs sm:text-sm font-medium hover:bg-[#fdf2f5] disabled:opacity-60 transition-colors cursor-pointer min-h-[44px]"
                    >
                      <Save className="w-4 h-4 shrink-0" style={{ color: palette.accentHex }} />
                      {savingDraft
                        ? copy.savingDraft
                        : serverSession
                          ? copy.updateDraft
                          : copy.saveDraft}
                    </button>

                    <button
                      type="button"
                      onClick={() => onPreviewCurrent()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-[#e8cfd6] text-[#2b1d22] text-xs sm:text-sm font-medium hover:bg-[#fdf2f5] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <Play className="w-4 h-4 shrink-0" style={{ color: palette.accentHex }} />
                      {copy.testFlow}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-center">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#2b1d22]">
                    {copy.qrReadyTitle}
                  </h2>
                  <div className="mt-1.5 flex items-center justify-center gap-2 text-xs text-[#6b4d57]">
                    <span>
                      ID: <span className="font-mono font-bold text-[#2b1d22]">{publishedId}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyTemporaryId(publishedId)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#fdf2f5] border border-[#f1dce2] text-[11px] font-medium hover:opacity-80 cursor-pointer"
                    >
                      {copiedId ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedId ? (lang === 'bn' ? 'কপিড' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#8b5e6b] mt-1">
                    {lang === 'bn'
                      ? 'এই টেম্পোরারি আইডিটি ৩ দিন (৭২ ঘণ্টা) পর স্বয়ংক্রিয়ভাবে মুছে যাবে'
                      : 'This temporary ID auto-deletes after 3 days (72 hours)'}
                  </p>
                </div>

                <HeartQRCode
                  url={shareUrl}
                  caption={gift.qrCaption}
                  subNote={gift.qrSubNote}
                  theme={gift.theme}
                  language={lang}
                />

                {serverSession && !serverSession.hasCreatorPassword && (
                  <div className="p-3 rounded-2xl bg-[#fff9fa] border border-[#f1dce2] text-left space-y-2">
                    <p className="text-xs font-semibold text-[#2b1d22]">
                      {lang === 'bn'
                        ? 'পরে এডিট ও রিপ্লাই দেখতে একটি পাসওয়ার্ড সেট করুন:'
                        : 'Set a password to edit or check replies from anywhere:'}
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={quickPasswordInput}
                        onChange={(e) => setQuickPasswordInput(e.target.value)}
                        maxLength={64}
                        placeholder={lang === 'bn' ? 'কমপক্ষে ৪ অক্ষর' : 'Min 4 characters'}
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[#e8cfd6] bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleQuickSetCreatorPassword()}
                        style={{ backgroundColor: palette.accentHex }}
                        className="px-3 py-1.5 rounded-lg text-white text-xs font-medium cursor-pointer shrink-0"
                      >
                        {lang === 'bn' ? 'সেভ' : 'Save'}
                      </button>
                    </div>
                    {quickPasswordStatus && (
                      <p className="text-[11px] font-medium" style={{ color: palette.accentHex }}>
                        {quickPasswordStatus}
                      </p>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-[#f4e5ea] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQrView(false)}
                    className="text-xs font-medium text-[#6b4d57] hover:text-[#2b1d22] cursor-pointer py-1.5 px-2"
                  >
                    ← {copy.editGift}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLookupInput(publishedId);
                      setPortalResult(null);
                      setRepliesOnlyResult(null);
                      setPortalModalOpen(true);
                      if (serverSession?.creatorToken) {
                        void handleCreatorPortalAccess(publishedId, true);
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6b4d57] hover:text-[#2b1d22] cursor-pointer py-1.5 px-2"
                  >
                    <Inbox className="w-3.5 h-3.5" style={{ color: palette.accentHex }} />
                    {copy.checkReplies}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenGiftById(publishedId)}
                    style={{ color: palette.accentHex }}
                    className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer py-1.5 px-2"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    {copy.openLiveGift}
                  </button>
                </div>
              </div>
            )}
          </aside>
        </section>
      </main>

      {/* Save Draft Password Prompt Modal */}
      {saveDraftModalOpen && (
        <div
          onClick={() => setSaveDraftModalOpen(false)}
          className="fixed inset-0 z-50 bg-[#2b1d22]/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#f1dce2] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-xl relative space-y-4"
          >
            <button
              type="button"
              onClick={() => setSaveDraftModalOpen(false)}
              aria-label="Close save draft modal"
              className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center text-[#8b5e6b] hover:bg-[#fdf2f5] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h2 className="font-display text-2xl font-semibold text-[#2b1d22]">
                {lang === 'bn' ? 'ড্রাফট সেভ করুন' : 'Save Your Draft'}
              </h2>
              <p className="text-xs text-[#6b4d57] mt-1 leading-relaxed">
                {lang === 'bn'
                  ? 'একটি পাসওয়ার্ড দিন। আমরা আপনাকে একটি টেম্পোরারি ইউনিক আইডি দেবো যা দিয়ে ৩ দিনের মধ্যে যেকোনো সময় ড্রাফটটি এডিট ও রিপ্লাই দেখতে পারবেন।'
                  : 'Choose a password to protect your draft. You will get a Temporary Unique ID valid for 3 days to edit your draft and view replies anytime.'}
              </p>
            </div>

            <div className="space-y-3">
              <input
                type="password"
                value={modalDraftPassword}
                onChange={(e) => {
                  setModalDraftPassword(e.target.value);
                  setModalDraftError(null);
                }}
                maxLength={64}
                placeholder={
                  lang === 'bn' ? 'পাসওয়ার্ড লিখুন (কমপক্ষে ৪ অক্ষর)' : 'Password (min 4 characters)'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
              />

              {modalDraftError && <p className="text-xs text-rose-700">{modalDraftError}</p>}

              <button
                type="button"
                disabled={savingDraft}
                onClick={() => {
                  const trimmed = modalDraftPassword.trim();
                  if (trimmed.length < 4 || trimmed.length > 64) {
                    setModalDraftError(
                      lang === 'bn'
                        ? 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।'
                        : 'Password must be at least 4 characters.'
                    );
                    return;
                  }
                  onCreatorPasswordChange?.(trimmed);
                  void executeSaveOrPublish('draft', trimmed);
                }}
                style={{ backgroundColor: palette.accentHex }}
                className="w-full py-2.5 rounded-xl text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer min-h-[44px]"
              >
                {savingDraft
                  ? copy.savingDraft
                  : lang === 'bn'
                    ? 'সেভ করুন ও টেম্পোরারি আইডি নিন'
                    : 'Save Draft & Get Temporary ID'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Draft Saved Temporary ID Confirmation Modal */}
      {draftSavedNoticeOpen && serverSession && (
        <div
          onClick={() => setDraftSavedNoticeOpen(false)}
          className="fixed inset-0 z-50 bg-[#2b1d22]/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#f1dce2] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-xl relative space-y-4 text-center"
          >
            <button
              type="button"
              onClick={() => setDraftSavedNoticeOpen(false)}
              aria-label="Close draft saved notice"
              className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center text-[#8b5e6b] hover:bg-[#fdf2f5] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-white"
              style={{ backgroundColor: palette.accentHex }}
            >
              <Save className="w-6 h-6" />
            </div>

            <div>
              <h2 className="font-display text-2xl font-semibold text-[#2b1d22]">
                {lang === 'bn' ? 'ড্রাফট সেভ হয়েছে!' : 'Draft Saved!'}
              </h2>
              <p className="text-xs text-[#6b4d57] mt-1">
                {lang === 'bn'
                  ? 'আপনার টেম্পোরারি ইউনিক আইডি ও পাসওয়ার্ড দিয়ে যেকোনো সময় এটি এডিট করতে পারবেন।'
                  : 'Use this Temporary Unique ID and your password anytime to edit your draft or view replies.'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#fff9fa] border border-[#ead4db] space-y-2">
              <p className="text-[11px] font-semibold text-[#8b5e6b]">
                {lang === 'bn' ? 'আপনার টেম্পোরারি ইউনিক আইডি' : 'Your Temporary Unique ID'}
              </p>
              <div className="flex items-center justify-center gap-2">
                <span className="font-mono text-xl font-bold text-[#2b1d22] tracking-wide">
                  {serverSession.id}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyTemporaryId(serverSession.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#e8cfd6] text-xs font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer"
                >
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}
                </button>
              </div>
              <p className="text-[11px] text-[#6b4d57]">
                {lang === 'bn'
                  ? 'নিরাপত্তার জন্য ৩ দিন (৭২ ঘণ্টা) পর স্বয়ংক্রিয়ভাবে মুছে যাবে'
                  : 'Automatically deletes after 3 days (72 hours)'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDraftSavedNoticeOpen(false)}
                className="py-2.5 rounded-xl border border-[#e8cfd6] bg-white text-xs sm:text-sm font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[44px]"
              >
                {lang === 'bn' ? 'এডিট চালিয়ে যান' : 'Keep Editing'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftSavedNoticeOpen(false);
                  handlePublishGift();
                }}
                style={{ backgroundColor: palette.accentHex }}
                className="py-2.5 rounded-xl text-white text-xs sm:text-sm font-medium hover:opacity-90 cursor-pointer min-h-[44px]"
              >
                {lang === 'bn' ? 'এখনই QR তৈরি করুন' : 'Publish Heart QR'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Creator Portal Modal (Temporary ID + Password -> Edit Drafts & View Replies) */}
      {portalModalOpen && (
        <div
          onClick={() => setPortalModalOpen(false)}
          className="fixed inset-0 z-50 bg-[#2b1d22]/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#f1dce2] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-xl relative space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setPortalModalOpen(false)}
              aria-label="Close portal modal"
              className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center text-[#8b5e6b] hover:bg-[#fdf2f5] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h2 className="font-display text-2xl font-semibold text-[#2b1d22]">
                {copy.myIdPortal}
              </h2>
              <p className="text-xs text-[#6b4d57] mt-1">
                {lang === 'bn'
                  ? 'আপনার টেম্পোরারি ইউনিক আইডি ও পাসওয়ার্ড দিয়ে সেভ করা ড্রাফট এডিট করুন এবং প্রাপকের রিপ্লাই দেখুন।'
                  : 'Enter your Temporary ID and password to edit your saved draft or view recipient replies.'}
              </p>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'টেম্পোরারি আইডি (যেমন: chk-a1b2c3d4)'
                    : 'Temporary ID (e.g. chk-a1b2c3d4)'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm font-mono"
              />

              {!(serverSession?.creatorToken && lookupInput.trim() === serverSession.id) && (
                <div className="relative">
                  <input
                    type={showLookupPassword ? 'text' : 'password'}
                    maxLength={64}
                    value={lookupPassword}
                    onChange={(e) => setLookupPassword(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'আপনার পাসওয়ার্ড লিখুন' : 'Enter your password'
                    }
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLookupPassword((v) => !v)}
                    aria-label="Toggle password"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8b5e6b] hover:text-[#2b1d22] cursor-pointer p-1"
                  >
                    {showLookupPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              )}

              {lookupError && <p className="text-xs text-rose-700">{lookupError}</p>}

              <button
                type="button"
                onClick={() =>
                  void handleCreatorPortalAccess(
                    undefined,
                    Boolean(serverSession?.creatorToken && lookupInput.trim() === serverSession.id)
                  )
                }
                disabled={lookupLoading}
                style={{ backgroundColor: palette.accentHex }}
                className="w-full py-2.5 rounded-xl text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer min-h-[44px]"
              >
                {lookupLoading
                  ? lang === 'bn'
                    ? 'যাচাই হচ্ছে...'
                    : 'Loading...'
                  : lang === 'bn'
                    ? 'ড্রাফট ও রিপ্লাই খুলুন'
                    : 'Open Draft & Replies'}
              </button>
            </div>

            {portalResult && (
              <div className="pt-4 border-t border-[#f4e5ea] space-y-4">
                <div className="p-3.5 rounded-2xl bg-[#fff9fa] border border-[#ead4db] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#2b1d22]">
                      {portalResult.gift.id}
                    </span>
                    <span className="text-[#6b4d57]">
                      {portalResult.status === 'draft'
                        ? lang === 'bn'
                          ? 'ড্রাফট'
                          : 'Draft'
                        : lang === 'bn'
                          ? 'পাবলিশড'
                          : 'Published'}{' '}
                      · {formatRemainingTtl(portalResult.expiresAt, lang)}
                    </span>
                  </div>
                  <p className="text-xs text-[#4a323b]">
                    {lang === 'bn' ? 'প্রাপক:' : 'For:'}{' '}
                    <span className="font-semibold">{portalResult.recipientName}</span>
                  </p>
                  <button
                    type="button"
                    onClick={handleLoadPortalDraftIntoEditor}
                    style={{ backgroundColor: palette.accentHex }}
                    className="w-full py-2 rounded-xl text-white text-xs font-medium hover:opacity-90 cursor-pointer min-h-[40px]"
                  >
                    {lang === 'bn'
                      ? 'এই ড্রাফট / চিরকুট এডিট করুন'
                      : 'Load & Edit This Draft'}
                  </button>
                </div>

                <div className="space-y-2.5 max-h-52 overflow-y-auto">
                  <p className="text-xs font-semibold text-[#6b4d57]">
                    {lang === 'bn' ? 'প্রাপকের রিপ্লাই' : 'Recipient Replies'}
                  </p>
                  {portalResult.replies.length === 0 ? (
                    <p className="text-xs text-[#8b5e6b] py-1">
                      {lang === 'bn'
                        ? `${portalResult.recipientName} এখনো কোনো রিপ্লাই পাঠাননি।`
                        : `No replies from ${portalResult.recipientName} yet.`}
                    </p>
                  ) : (
                    portalResult.replies.map((rep) => {
                      const reactionInfo = REACTION_OPTIONS.find((r) => r.id === rep.reaction);
                      return (
                        <div
                          key={rep.id}
                          className="p-3 rounded-2xl bg-[#fff9fa] border border-[#f1dce2] space-y-1"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold" style={{ color: palette.accentHex }}>
                              {reactionInfo
                                ? lang === 'bn'
                                  ? reactionInfo.labelBn
                                  : reactionInfo.labelEn
                                : 'Loved it'}
                            </span>
                            <span className="text-[#8b5e6b]">
                              {new Date(rep.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-[#2b1d22]">{rep.message}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {repliesOnlyResult && (
              <div className="pt-4 border-t border-[#f4e5ea] space-y-3 max-h-60 overflow-y-auto">
                {repliesOnlyResult.replies.length === 0 ? (
                  <p className="text-xs text-[#6b4d57] text-center py-2">
                    {lang === 'bn'
                      ? `${repliesOnlyResult.recipientName} এখনো কোনো রিপ্লাই পাঠাননি।`
                      : `No replies from ${repliesOnlyResult.recipientName} yet.`}
                  </p>
                ) : (
                  repliesOnlyResult.replies.map((rep) => {
                    const reactionInfo = REACTION_OPTIONS.find((r) => r.id === rep.reaction);
                    return (
                      <div
                        key={rep.id}
                        className="p-3 rounded-2xl bg-[#fff9fa] border border-[#f1dce2] space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold" style={{ color: palette.accentHex }}>
                            {reactionInfo
                              ? lang === 'bn'
                                ? reactionInfo.labelBn
                                : reactionInfo.labelEn
                              : 'Loved it'}
                          </span>
                          <span className="text-[#8b5e6b]">
                            {new Date(rep.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-[#2b1d22]">{rep.message}</p>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Action Bar */}
      <div
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#f1dce2] px-3 py-2.5 shadow-[0_-4px_20px_rgba(43,29,34,0.06)]"
        style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
      >
        <div className="max-w-xl mx-auto flex items-center justify-between gap-1.5">
          {currentTabIndex > 0 ? (
            <button
              type="button"
              onClick={() => handleMobileStepChange(TAB_ORDER[currentTabIndex - 1])}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-[#e8cfd6] bg-white text-xs font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[44px] shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {copy.prev}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveDraftClick}
              disabled={savingDraft}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-[#e8cfd6] bg-[#fff9fa] text-xs font-medium text-[#2b1d22] hover:bg-[#fdf2f5] disabled:opacity-60 cursor-pointer min-h-[44px] shrink-0"
            >
              <Save className="w-3.5 h-3.5" style={{ color: palette.accentHex }} />
              {savingDraft ? '...' : lang === 'bn' ? 'ড্রাফট' : 'Draft'}
            </button>
          )}

          <button
            type="button"
            onClick={() => onPreviewCurrent()}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[#e8cfd6] bg-[#fff9fa] text-xs font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer min-h-[44px]"
          >
            <Play className="w-3.5 h-3.5 fill-current" style={{ color: palette.accentHex }} />
            {copy.previewGift}
          </button>

          {publishedId ? (
            <button
              type="button"
              onClick={() =>
                document.getElementById('share-qr')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              style={{ backgroundColor: palette.accentHex }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-medium hover:opacity-90 cursor-pointer min-h-[44px] shrink-0"
            >
              <QrCode className="w-3.5 h-3.5" />
              {copy.viewQr}
            </button>
          ) : currentTabIndex < TAB_ORDER.length - 1 ? (
            <button
              type="button"
              onClick={() => handleMobileStepChange(TAB_ORDER[currentTabIndex + 1])}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2b1d22] text-white text-xs font-medium hover:bg-[#422c34] cursor-pointer min-h-[44px] shrink-0"
            >
              {copy.next}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePublishGift}
              disabled={publishing}
              style={{ backgroundColor: palette.accentHex }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer min-h-[44px] shrink-0"
            >
              <QrCode className="w-3.5 h-3.5" />
              {publishing ? copy.creating : copy.generateQr}
            </button>
          )}
        </div>
      </div>

      {/* Permanent Floating Page-Preview Ball (Previews the exact active page being edited) */}
      <button
        type="button"
        onClick={() => onPreviewCurrent(activeTab)}
        style={{ backgroundColor: palette.accentHex }}
        title={
          lang === 'bn'
            ? 'এই পেজটির সরাসরি প্রিভিউ দেখুন'
            : 'Preview the exact page you are editing'
        }
        aria-label={
          lang === 'bn'
            ? 'এই পেজটির প্রিভিউ দেখুন'
            : 'Preview current editing page'
        }
        className="fixed right-4 bottom-20 lg:right-6 lg:bottom-6 z-40 w-[62px] h-[62px] rounded-full text-white flex flex-col items-center justify-center gap-0.5 shadow-[0_10px_28px_rgba(43,29,34,0.26)] border-2 border-white hover:scale-105 active:scale-95 transition-transform cursor-pointer"
      >
        <Eye className="w-5 h-5" />
        <span className="text-[10px] font-semibold leading-none">
          {lang === 'bn' ? 'প্রিভিউ' : 'Page'}
        </span>
      </button>
    </div>
  );
}
