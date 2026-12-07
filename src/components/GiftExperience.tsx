import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Delete,
  Disc3,
  Heart,
  HelpCircle,
  Lock,
  MessageCircleHeart,
  Mic,
  Pause,
  Play,
  Send,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  FlowerNote,
  PublicGiftLockMetadata,
  ReplyReaction,
  UnlockedGiftData,
} from '../types/gift';
import {
  ASSET_IMAGES,
  REACTION_OPTIONS,
  THEME_PALETTES,
  UI_COPY,
} from '../data/presets';
import { MelodySynthEngine, playSoftChime } from '../utils/musicPlayer';
import { HeartEnvelopeSvg } from './GiftIllustrations';

export type ExperienceStage = 'lock' | 'hub' | 'flowers' | 'vinyl' | 'memories' | 'letter';

interface GiftExperienceProps {
  giftId: string;
  previewGift?: UnlockedGiftData & { passcode: string };
  initialStage?: ExperienceStage;
  isDraftPreview?: boolean;
  onExitToStudio?: () => void;
  onStartNewCreator?: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getStickerAsset(sticker: FlowerNote['sticker']): string {
  switch (sticker) {
    case 'bear':
      return ASSET_IMAGES.letterBear;
    case 'music':
      return ASSET_IMAGES.musicCat;
    case 'kitten':
    case 'heart':
    default:
      return ASSET_IMAGES.kittenBouquet;
  }
}

function computeRemainingParts(targetIso?: string) {
  if (!targetIso) return { totalMs: 0, days: 0, hours: 0, mins: 0, secs: 0 };
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) return { totalMs: 0, days: 0, hours: 0, mins: 0, secs: 0 };
  const diff = Math.max(0, targetMs - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return { totalMs: diff, days, hours, mins, secs };
}

const FALLBACK_BACKEND_ORIGIN =
  'https://ais-dev-xxl2md7f6z7yhxucgsahfm-562416474564.europe-west2.run.app';

async function fetchGiftApi(urlPath: string, options?: RequestInit): Promise<Response> {
  try {
    const res = await fetch(urlPath, options);
    if (res.status === 404 || res.status === 502 || res.status === 503) {
      if (typeof window !== 'undefined' && !window.location.hostname.includes('run.app')) {
        const fallbackUrl = `${FALLBACK_BACKEND_ORIGIN}${urlPath.startsWith('/') ? '' : '/'}${urlPath}`;
        const fallbackRes = await fetch(fallbackUrl, options).catch(() => null);
        if (
          fallbackRes &&
          (fallbackRes.ok || fallbackRes.status === 401 || fallbackRes.status === 429)
        ) {
          return fallbackRes;
        }
      }
    }
    return res;
  } catch (err) {
    if (typeof window !== 'undefined' && !window.location.hostname.includes('run.app')) {
      const fallbackUrl = `${FALLBACK_BACKEND_ORIGIN}${urlPath.startsWith('/') ? '' : '/'}${urlPath}`;
      return await fetch(fallbackUrl, options);
    }
    throw err;
  }
}

export function GiftExperience({
  giftId,
  previewGift,
  initialStage = 'lock',
  isDraftPreview = false,
  onExitToStudio,
  onStartNewCreator,
}: GiftExperienceProps) {
  const [stage, setStage] = useState<ExperienceStage>(
    previewGift ? initialStage : 'lock'
  );
  const [lockMeta, setLockMeta] = useState<PublicGiftLockMetadata | null>(null);
  const [unlockedGift, setUnlockedGift] = useState<UnlockedGiftData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lang, setLang] = useState<AppLanguage>('en');

  // Scheduled unlock countdown state
  const [remaining, setRemaining] = useState(() => computeRemainingParts(undefined));
  const [skipPreviewCountdown, setSkipPreviewCountdown] = useState(false);

  // Lock screen state
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [shakePin, setShakePin] = useState(false);

  // Gift hub tracking
  const [openedGifts, setOpenedGifts] = useState<{
    flowers: boolean;
    vinyl: boolean;
    memories: boolean;
    letter: boolean;
  }>({ flowers: false, vinyl: false, memories: false, letter: false });

  // Surprise 1: Flowers & Voice Notes
  const [selectedFlowerIdx, setSelectedFlowerIdx] = useState<number | null>(null);
  const [openedFlowerIds, setOpenedFlowerIds] = useState<Set<string>>(new Set());
  const [playingVoice, setPlayingVoice] = useState(false);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);

  // Surprise 2: Vinyl player
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(36);
  const synthRef = useRef<MelodySynthEngine | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Surprise 3: Polaroid Memory Album
  const [selectedMemoryIdx, setSelectedMemoryIdx] = useState<number | null>(null);

  // Surprise 4: Envelope -> Letter
  const [letterOpened, setLetterOpened] = useState(false);

  // Recipient Thank-You Reply Modal
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyReaction, setReplyReaction] = useState<ReplyReaction>('loved');
  const [replyMessage, setReplyMessage] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [replySent, setReplySent] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    const startStage: ExperienceStage = previewGift ? initialStage : 'lock';
    const startUnlocked = Boolean(previewGift && startStage !== 'lock');
    setStage(startStage);
    setPin('');
    setPinError(null);
    setUnlockedGift(startUnlocked && previewGift ? previewGift : null);
    setLetterOpened(startStage === 'letter');
    setSelectedFlowerIdx(null);
    setSelectedMemoryIdx(null);
    setSkipPreviewCountdown(false);
    setReplyOpen(false);
    setReplySent(false);
    setReplyMessage('');
    setOpenedGifts({
      flowers: startStage === 'flowers',
      vinyl: startStage === 'vinyl',
      memories: startStage === 'memories',
      letter: startStage === 'letter',
    });
    setOpenedFlowerIds(new Set());

    if (previewGift) {
      setLockMeta({
        id: previewGift.id || 'preview',
        occasion: previewGift.occasion,
        theme: previewGift.theme || 'rose',
        language: previewGift.language || 'en',
        recipientName: previewGift.recipientName,
        senderName: previewGift.senderName,
        lockTitle: previewGift.lockTitle,
        lockSubtitle: previewGift.lockSubtitle,
        passcodeHint: previewGift.passcodeHint,
        unlockScheduleEnabled: Boolean(previewGift.unlockScheduleEnabled && previewGift.unlockAt),
        unlockAt: previewGift.unlockAt,
        unlockScheduleNote: previewGift.unlockScheduleNote || '',
        photoOneUrl: previewGift.photoOneUrl,
        photoTwoUrl: previewGift.photoTwoUrl,
        passcodeLength: 4,
        isDemo: true,
      });
      setLang(previewGift.language || 'en');
      setLoading(false);
      return;
    }

    fetchGiftApi(`/api/gifts/${encodeURIComponent(giftId)}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'This gift link could not be found.');
        }
        return (await res.json()) as PublicGiftLockMetadata;
      })
      .then((meta) => {
        if (active) {
          setLockMeta(meta);
          setLang(meta.language || 'en');
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setLoadError(err.message);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [giftId, previewGift, initialStage]);

  useEffect(() => {
    if (!lockMeta?.unlockScheduleEnabled || !lockMeta.unlockAt) {
      setRemaining({ totalMs: 0, days: 0, hours: 0, mins: 0, secs: 0 });
      return;
    }
    setRemaining(computeRemainingParts(lockMeta.unlockAt));
    const timer = window.setInterval(() => {
      setRemaining(computeRemainingParts(lockMeta.unlockAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockMeta?.unlockScheduleEnabled, lockMeta?.unlockAt]);

  const isTimeLocked = Boolean(
    lockMeta?.unlockScheduleEnabled &&
      lockMeta?.unlockAt &&
      remaining.totalMs > 0 &&
      !(previewGift && skipPreviewCountdown)
  );

  const stopVoiceNote = () => {
    if (voiceAudioRef.current) {
      voiceAudioRef.current.pause();
      voiceAudioRef.current = null;
    }
    setPlayingVoice(false);
  };

  const stopAllAudio = () => {
    synthRef.current?.stop();
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    setIsPlaying(false);
    stopVoiceNote();
  };

  useEffect(() => {
    if (stage !== 'vinyl') {
      synthRef.current?.stop();
      if (audioElRef.current) audioElRef.current.pause();
      setIsPlaying(false);
    }
    if (stage !== 'flowers') {
      stopVoiceNote();
    }
    return () => {
      stopAllAudio();
    };
  }, [stage]);

  useEffect(() => {
    stopVoiceNote();
  }, [selectedFlowerIdx]);

  const verifyPin = async (codeToCheck: string) => {
    if (codeToCheck.length !== 4 || unlocking || isTimeLocked) return;
    setUnlocking(true);
    setPinError(null);

    await new Promise((r) => setTimeout(r, 170));

    try {
      if (previewGift) {
        if (!previewGift.passcode || codeToCheck === previewGift.passcode) {
          playSoftChime('unlock');
          setUnlockedGift(previewGift);
          setStage('hub');
        } else {
          triggerWrongPin(
            lang === 'bn'
              ? 'কোডটি সঠিক নয়। হিন্ট দেখে আবার চেষ্টা করুন।'
              : 'Wrong secret code. Check the hint and try again.'
          );
        }
        return;
      }

      const res = await fetchGiftApi(`/api/gifts/${encodeURIComponent(giftId)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: codeToCheck }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        triggerWrongPin(
          data.error ||
            (lang === 'bn'
              ? 'কোডটি সঠিক নয়। আবার চেষ্টা করুন।'
              : 'Wrong secret code. Try again.')
        );
        return;
      }

      const data = (await res.json()) as UnlockedGiftData;
      playSoftChime('unlock');
      setUnlockedGift(data);
      setStage('hub');
    } catch {
      triggerWrongPin('Could not verify code right now. Please try again.');
    } finally {
      setUnlocking(false);
    }
  };

  const triggerWrongPin = (msg: string) => {
    setPinError(msg);
    setShakePin(true);
    setTimeout(() => {
      setShakePin(false);
      setPin('');
    }, 450);
  };

  const handleDigitPress = (digit: string) => {
    if (unlocking || pin.length >= 4 || isTimeLocked) return;
    playSoftChime('tap');
    const next = pin + digit;
    setPin(next);
    setPinError(null);
    if (next.length === 4) {
      void verifyPin(next);
    }
  };

  const handleBackspace = () => {
    if (unlocking || pin.length === 0 || isTimeLocked) return;
    setPin((prev) => prev.slice(0, -1));
    setPinError(null);
  };

  useEffect(() => {
    if (stage !== 'lock' || isTimeLocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter' && pin.length === 4) {
        void verifyPin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const currentTrack = useMemo(() => {
    if (!unlockedGift || unlockedGift.tracks.length === 0) return null;
    return unlockedGift.tracks[trackIndex % unlockedGift.tracks.length];
  }, [unlockedGift, trackIndex]);

  useEffect(() => {
    if (!currentTrack) return;
    synthRef.current?.stop();
    if (audioElRef.current) audioElRef.current.pause();
    setIsPlaying(false);
    setCurrentSec(0);
    if (!currentTrack.customAudioDataUrl) {
      const engine = new MelodySynthEngine((cur, dur) => {
        setCurrentSec(cur);
        setDurationSec(dur);
      });
      synthRef.current = engine;
      setDurationSec(engine.getDurationSec(currentTrack.presetMelodyId));
    }
    return () => {
      synthRef.current?.stop();
    };
  }, [currentTrack]);

  const togglePlay = async () => {
    if (!currentTrack) return;
    if (isPlaying) {
      synthRef.current?.stop();
      if (audioElRef.current) audioElRef.current.pause();
      setIsPlaying(false);
      return;
    }

    if (currentTrack.customAudioDataUrl) {
      if (!audioElRef.current) {
        audioElRef.current = new Audio(currentTrack.customAudioDataUrl);
      } else if (audioElRef.current.src !== currentTrack.customAudioDataUrl) {
        audioElRef.current.src = currentTrack.customAudioDataUrl;
      }
      const el = audioElRef.current;
      el.ontimeupdate = () => {
        setCurrentSec(el.currentTime || 0);
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setDurationSec(el.duration);
        }
      };
      el.onended = () => setIsPlaying(false);
      await el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      if (!synthRef.current) {
        synthRef.current = new MelodySynthEngine((cur, dur) => {
          setCurrentSec(cur);
          setDurationSec(dur);
        });
      }
      synthRef.current.start(currentTrack.presetMelodyId, currentSec);
      setIsPlaying(true);
    }
  };

  const handleSeekBar = (e: MouseEvent<HTMLDivElement>) => {
    if (!currentTrack || durationSec <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * durationSec;
    setCurrentSec(targetSec);

    if (currentTrack.customAudioDataUrl && audioElRef.current) {
      audioElRef.current.currentTime = targetSec;
    } else if (isPlaying && synthRef.current) {
      synthRef.current.start(currentTrack.presetMelodyId, targetSec);
    }
  };

  const handleTrackSwitch = (nextIndex: number) => {
    if (!unlockedGift || unlockedGift.tracks.length === 0) return;
    synthRef.current?.stop();
    if (audioElRef.current) audioElRef.current.pause();
    setIsPlaying(false);
    setCurrentSec(0);
    const len = unlockedGift.tracks.length;
    setTrackIndex(((nextIndex % len) + len) % len);
  };

  const toggleVoiceNote = async (dataUrl: string) => {
    if (playingVoice && voiceAudioRef.current) {
      voiceAudioRef.current.pause();
      setPlayingVoice(false);
      return;
    }
    stopVoiceNote();
    const audio = new Audio(dataUrl);
    voiceAudioRef.current = audio;
    audio.onended = () => setPlayingVoice(false);
    await audio.play().catch(() => {});
    setPlayingVoice(true);
  };

  const handleSendReply = async () => {
    if (!unlockedGift || sendingReply) return;
    const trimmed = replyMessage.trim();
    if (!trimmed) {
      setReplyError(
        lang === 'bn' ? 'পাঠানোর আগে ছোট একটি মেসেজ লিখুন।' : 'Please write a short note first.'
      );
      return;
    }

    setReplyError(null);
    setSendingReply(true);
    try {
      if (unlockedGift.isDemo || !unlockedGift.replyToken) {
        await new Promise((r) => setTimeout(r, 300));
        setReplySent(true);
        return;
      }

      const res = await fetchGiftApi(`/api/gifts/${encodeURIComponent(unlockedGift.id)}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${unlockedGift.replyToken}`,
        },
        body: JSON.stringify({
          reaction: replyReaction,
          message: trimmed,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not send reply.');
      }
      playSoftChime('unlock');
      setReplySent(true);
    } catch (err: unknown) {
      setReplyError(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const activeLyric = useMemo(() => {
    const lines = Array.isArray(currentTrack?.lyrics) ? currentTrack.lyrics : [];
    if (!currentTrack || lines.length === 0) {
      return 'Stars will rise under the diamonds';
    }
    const progressRatio = durationSec > 0 ? (currentSec % durationSec) / durationSec : 0;
    const idx = Math.min(
      lines.length - 1,
      Math.floor(progressRatio * lines.length)
    );
    return lines[idx];
  }, [currentTrack, currentSec, durationSec]);

  const palette = THEME_PALETTES[lockMeta?.theme || 'rose'] || THEME_PALETTES.rose;
  const copy = UI_COPY[lang] || UI_COPY.bn;

  if (loading) {
    return (
      <div className="min-h-screen gingham-canvas flex items-center justify-center p-6">
        <div className="bg-white/95 border border-[#f1dce2] rounded-3xl px-8 py-10 text-center max-w-sm w-full shadow-sm">
          <Heart className="w-8 h-8 text-[#be185d] mx-auto animate-pulse" />
          <p className="font-display text-lg font-semibold text-[#2b1d22] mt-4">
            Unwrapping your gift...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !lockMeta) {
    return (
      <div className="min-h-screen gingham-canvas flex items-center justify-center p-6">
        <div className="bg-white border border-[#f1dce2] rounded-3xl px-8 py-10 text-center max-w-md w-full shadow-sm">
          <Lock className="w-8 h-8 text-[#be185d] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#2b1d22] mt-4">
            Gift Not Found
          </h1>
          <p className="text-sm text-[#6b4d57] mt-2">
            {loadError || 'This gift link may have expired or been mistyped.'}
          </p>
          {onExitToStudio && (
            <button
              type="button"
              onClick={onExitToStudio}
              className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#be185d] text-white text-sm font-medium hover:bg-[#9f1239] transition-colors cursor-pointer"
            >
              Create a New Gift
            </button>
          )}
        </div>
      </div>
    );
  }

  const hasMemories = Boolean(unlockedGift?.memoryPhotos && unlockedGift.memoryPhotos.length > 0);
  const totalBoxes = hasMemories ? 4 : 3;
  const boxSequence: Array<'flowers' | 'vinyl' | 'memories' | 'letter'> = hasMemories
    ? ['flowers', 'vinyl', 'memories', 'letter']
    : ['flowers', 'vinyl', 'letter'];
  const openedGiftCount = boxSequence.filter((key) => openedGifts[key]).length;
  const nextBoxStage = boxSequence.find((key) => !openedGifts[key]) || null;
  const boxProgressPct = Math.round((openedGiftCount / totalBoxes) * 100);

  const openSurpriseStage = (nextStage: 'flowers' | 'vinyl' | 'memories' | 'letter') => {
    playSoftChime('bloom');
    setOpenedGifts((prev) => ({ ...prev, [nextStage]: true }));
    setStage(nextStage);
  };

  const selectedFlower =
    unlockedGift && selectedFlowerIdx !== null
      ? unlockedGift.flowerNotes[selectedFlowerIdx] ?? null
      : null;

  const leftFlowers = unlockedGift
    ? unlockedGift.flowerNotes.slice(0, Math.ceil(unlockedGift.flowerNotes.length / 2))
    : [];
  const rightFlowers = unlockedGift
    ? unlockedGift.flowerNotes.slice(Math.ceil(unlockedGift.flowerNotes.length / 2))
    : [];

  const selectedMemory =
    unlockedGift && selectedMemoryIdx !== null
      ? unlockedGift.memoryPhotos[selectedMemoryIdx] ?? null
      : null;

  return (
    <div className={`min-h-screen ${palette.ginghamClass} flex flex-col`}>
      {/* Clean Top Bar */}
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 flex flex-wrap items-center justify-between gap-3">
        {stage !== 'lock' && stage !== 'hub' ? (
          <button
            type="button"
            onClick={() => {
              playSoftChime('tap');
              setStage('hub');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/95 border border-[#e9dce0] text-sm font-medium text-[#2b1d22] hover:bg-white transition-colors cursor-pointer min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" style={{ color: palette.accentHex }} />
            {copy.backToSurprises}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#6b4d57] font-medium">
            <span className="font-display font-semibold text-[#2b1d22]">{copy.brandName}</span>
            {!isDraftPreview && (onStartNewCreator || onExitToStudio) && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    stopAllAudio();
                    (onStartNewCreator || onExitToStudio)?.();
                  }}
                  style={{ color: palette.accentHex }}
                  className="underline decoration-dotted underline-offset-4 hover:opacity-80 cursor-pointer font-medium"
                >
                  {copy.createForSomeone}
                </button>
              </>
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-xl bg-white/90 border border-[#e9dce0]">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                lang === 'en' ? 'text-white' : 'text-[#6b4d57]'
              }`}
              style={lang === 'en' ? { backgroundColor: palette.accentHex } : undefined}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                lang === 'bn' ? 'text-white' : 'text-[#6b4d57]'
              }`}
              style={lang === 'bn' ? { backgroundColor: palette.accentHex } : undefined}
            >
              বাংলা
            </button>
          </div>

          {stage !== 'lock' && (
            <button
              type="button"
              onClick={() => {
                stopAllAudio();
                setPin('');
                setStage('lock');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/90 border border-[#e9dce0] text-xs font-medium text-[#6b4d57] hover:text-[#2b1d22] transition-colors cursor-pointer min-h-[44px]"
            >
              <Lock className="w-3.5 h-3.5" />
              {copy.lockBtn}
            </button>
          )}

          {onExitToStudio && (
            <button
              type="button"
              onClick={() => {
                stopAllAudio();
                onExitToStudio();
              }}
              style={{ color: palette.accentHex }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/95 border border-[#e9dce0] text-xs sm:text-sm font-medium hover:bg-white transition-colors cursor-pointer min-h-[44px] whitespace-nowrap"
            >
              {isDraftPreview ? copy.backToEditor : copy.createYourOwn}
            </button>
          )}
        </div>
      </div>

      {/* Main Centered Gift Stage */}
      <main className="flex-1 flex items-center justify-center p-3 sm:p-8">
        <AnimatePresence mode="wait">
          {/* STAGE 0: SECRET CODE LOCK SCREEN OR COUNTDOWN SCREEN */}
          {stage === 'lock' && (
            <motion.div
              key="stage-lock"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-3xl bg-[#fffdfb] rounded-3xl shadow-sm p-6 sm:p-10 border"
              style={{ borderColor: palette.borderHex }}
            >
              <div className="grid md:grid-cols-2 gap-8 md:gap-10 items-center">
                <div className="flex flex-col items-center text-center">
                  <div className="relative w-60 h-60 sm:w-64 sm:h-64 flex items-center justify-center">
                    <div
                      className="absolute top-2 left-2 w-36 h-36 sm:w-40 sm:h-40 rounded-3xl overflow-hidden bg-white p-1.5 border shadow-sm -rotate-6 transition-transform duration-300 hover:rotate-0"
                      style={{ borderColor: palette.borderHex }}
                    >
                      <img
                        src={lockMeta.photoOneUrl}
                        alt="First shared memory"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-2xl"
                      />
                    </div>
                    <div
                      className="absolute bottom-2 right-2 w-36 h-36 sm:w-40 sm:h-40 rounded-3xl overflow-hidden bg-white p-1.5 border shadow-sm rotate-6 transition-transform duration-300 hover:rotate-0"
                      style={{ borderColor: palette.borderHex }}
                    >
                      <img
                        src={lockMeta.photoTwoUrl}
                        alt="Second shared memory"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-2xl"
                      />
                    </div>
                  </div>
                  {lockMeta.occasion === 'custom' && lockMeta.customOccasionName?.trim() && (
                    <p
                      className="text-xs font-semibold tracking-wide uppercase mt-2"
                      style={{ color: palette.accentHex }}
                    >
                      {lockMeta.customOccasionName.trim()}
                    </p>
                  )}
                  <p className="font-display italic text-sm sm:text-base text-[#6b4d57] mt-2 max-w-xs">
                    {lockMeta.lockSubtitle}
                  </p>
                </div>

                {isTimeLocked ? (
                  <div className="flex flex-col items-center text-center space-y-5">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center"
                      style={{ backgroundColor: palette.softBgHex, color: palette.accentHex }}
                    >
                      <Clock className="w-6 h-6" />
                    </div>

                    <div>
                      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2b1d22] text-balance">
                        {copy.countdownTitle}
                      </h1>
                      <p className="text-sm text-[#6b4d57] mt-1.5">
                        {lockMeta.unlockScheduleNote || copy.countdownSub}
                      </p>
                    </div>

                    <div className="grid grid-cols-4 gap-2.5 w-full max-w-[300px]">
                      {[
                        { val: remaining.days, label: copy.days },
                        { val: remaining.hours, label: copy.hours },
                        { val: remaining.mins, label: copy.mins },
                        { val: remaining.secs, label: copy.secs },
                      ].map((unit) => (
                        <div
                          key={unit.label}
                          className="rounded-2xl p-3 border"
                          style={{
                            backgroundColor: palette.softBgHex,
                            borderColor: palette.borderHex,
                          }}
                        >
                          <span className="block font-mono text-xl sm:text-2xl font-semibold text-[#2b1d22] tabular-nums">
                            {unit.val.toString().padStart(2, '0')}
                          </span>
                          <span className="block text-[11px] text-[#6b4d57] mt-0.5">
                            {unit.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    {lockMeta.unlockAt && (
                      <p className="text-xs text-[#8b5e6b]">
                        {new Date(lockMeta.unlockAt).toLocaleString()}
                      </p>
                    )}

                    {previewGift && (
                      <button
                        type="button"
                        onClick={() => setSkipPreviewCountdown(true)}
                        style={{ backgroundColor: palette.accentHex }}
                        className="px-4 py-2.5 rounded-xl text-white text-xs font-medium hover:opacity-90 cursor-pointer min-h-[40px]"
                      >
                        {copy.skipPreviewCountdown}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2b1d22] text-center text-balance">
                      {lockMeta.lockTitle}
                    </h1>

                    <div
                      className={`flex items-center gap-3.5 my-5 ${shakePin ? 'animate-soft-shake' : ''}`}
                      aria-label="Entered passcode digits"
                    >
                      {[0, 1, 2, 3].map((idx) => {
                        const filled = idx < pin.length;
                        return (
                          <span
                            key={idx}
                            style={{
                              backgroundColor: filled ? palette.accentHex : palette.softBgHex,
                              borderColor: filled ? palette.accentHex : palette.borderHex,
                            }}
                            className={`w-4 h-4 rounded-full border transition-all duration-150 ${
                              filled ? 'scale-115' : ''
                            }`}
                          />
                        );
                      })}
                    </div>

                    {pinError && (
                      <p
                        className="text-xs font-medium mb-3 text-center"
                        style={{ color: palette.accentHex }}
                      >
                        {pinError}
                      </p>
                    )}

                    <div className="grid grid-cols-3 gap-3 w-full max-w-[260px]">
                      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                        <button
                          key={digit}
                          type="button"
                          onClick={() => handleDigitPress(digit)}
                          style={{
                            backgroundColor: palette.softBgHex,
                            borderColor: palette.borderHex,
                          }}
                          className="h-13 rounded-2xl border text-lg font-medium text-[#2b1d22] hover:opacity-85 active:scale-95 transition-all cursor-pointer tabular-nums"
                        >
                          {digit}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={handleBackspace}
                        aria-label="Delete last digit"
                        style={{
                          backgroundColor: palette.softBgHex,
                          borderColor: palette.borderHex,
                        }}
                        className="h-13 rounded-2xl border text-[#6b4d57] hover:opacity-85 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                      >
                        <Delete className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDigitPress('0')}
                        style={{
                          backgroundColor: palette.softBgHex,
                          borderColor: palette.borderHex,
                        }}
                        className="h-13 rounded-2xl border text-lg font-medium text-[#2b1d22] hover:opacity-85 active:scale-95 transition-all cursor-pointer tabular-nums"
                      >
                        0
                      </button>

                      <button
                        type="button"
                        onClick={() => void verifyPin(pin)}
                        disabled={pin.length !== 4 || unlocking}
                        aria-label="Unlock gift"
                        style={{ backgroundColor: palette.accentHex }}
                        className="h-13 rounded-2xl text-white hover:opacity-90 disabled:opacity-45 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                      >
                        <Heart className="w-5 h-5 fill-current" />
                      </button>
                    </div>

                    <div className="mt-5 text-center">
                      <button
                        type="button"
                        onClick={() => setShowHint((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs text-[#6b4d57] hover:text-[#2b1d22] transition-colors cursor-pointer py-1 px-2"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        {showHint ? copy.hideHint : copy.needHint}
                      </button>
                      {showHint && (
                        <p className="text-xs text-[#6b4d57] mt-1 font-medium">
                          {lockMeta.passcodeHint}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* STAGE 1: KAWAII GIFT BOXES HUB */}
          {stage === 'hub' && unlockedGift && (
            <motion.div
              key="stage-hub"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.24 }}
              className="w-full max-w-4xl bg-white border rounded-3xl shadow-sm px-6 py-10 sm:px-10 sm:py-12 text-center"
              style={{ borderColor: palette.borderHex }}
            >
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2b1d22] text-balance">
                {copy.unlockedTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#6b4d57] mt-2">
                {openedGiftCount === totalBoxes
                  ? copy.allOpened
                  : `${copy.unlockedSub} · ${openedGiftCount} / ${totalBoxes} ${copy.unwrappedCount}`}
              </p>

              {/* Guided Gift Progress Bar */}
              <div className="max-w-md mx-auto mt-4">
                <div
                  className="h-2 w-full rounded-full overflow-hidden border"
                  style={{
                    backgroundColor: palette.softBgHex,
                    borderColor: palette.borderHex,
                  }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${boxProgressPct}%`,
                      backgroundColor: palette.accentHex,
                    }}
                  />
                </div>
              </div>

              <div
                className={`grid grid-cols-2 ${
                  hasMemories ? 'md:grid-cols-4' : 'md:grid-cols-3'
                } gap-4 sm:gap-6 mt-8 items-stretch`}
              >
                {[
                  {
                    key: 'flowers' as const,
                    image: ASSET_IMAGES.giftMint,
                    alt: 'Mint gift box with coral bow',
                    title: copy.bloomingNotes,
                  },
                  {
                    key: 'vinyl' as const,
                    image: ASSET_IMAGES.giftButter,
                    alt: 'Buttercream gift box with pink bow',
                    title: copy.vinylMemories,
                  },
                  ...(hasMemories
                    ? [
                        {
                          key: 'memories' as const,
                          image: ASSET_IMAGES.giftLavender,
                          alt: 'Lavender gift box with cream ribbon',
                          title: copy.memoryAlbum,
                        },
                      ]
                    : []),
                  {
                    key: 'letter' as const,
                    image: ASSET_IMAGES.giftBlush,
                    alt: 'Blush pink gift box with crimson bow',
                    title: copy.sealedLetter,
                  },
                ].map((box, idx) => {
                  const isOpened = openedGifts[box.key];
                  const isNextUp = nextBoxStage === box.key;
                  return (
                    <motion.button
                      key={box.key}
                      type="button"
                      whileHover={{ y: -5, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => openSurpriseStage(box.key)}
                      style={{
                        borderColor: isNextUp || isOpened ? palette.borderHex : '#f4e5ea',
                        backgroundColor: isOpened ? '#fffdfd' : isNextUp ? palette.softBgHex : '#ffffff',
                      }}
                      className="group relative flex flex-col items-center justify-between cursor-pointer rounded-2xl border p-3.5 sm:p-4 transition-colors"
                    >
                      <div className="w-full flex items-center justify-between text-[11px] font-semibold mb-1">
                        <span className="text-[#8b5e6b] tabular-nums">0{idx + 1}</span>
                        {isOpened && (
                          <span
                            className="w-5 h-5 rounded-full flex items-center justify-center text-white"
                            style={{ backgroundColor: palette.accentHex }}
                            aria-label={copy.opened}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>

                      <div className="w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
                        <img
                          src={box.image}
                          alt={box.alt}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-contain mix-blend-multiply transition-opacity ${
                            isOpened ? 'opacity-85' : 'opacity-100'
                          }`}
                        />
                      </div>

                      <div className="mt-2 text-center">
                        <span className="block font-display text-base sm:text-lg font-semibold text-[#2b1d22] leading-snug">
                          {box.title}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 text-xs mt-1 font-medium"
                          style={{
                            color: isOpened || isNextUp ? palette.accentHex : '#6b4d57',
                          }}
                        >
                          {isOpened
                            ? copy.opened
                            : isNextUp
                              ? copy.nextUp
                              : copy.tapUnwrap}
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Recipient Thank-You Reply Trigger */}
              <div className="mt-8 pt-6 border-t border-[#f4e5ea] flex flex-col items-center gap-4">
                <button
                  type="button"
                  onClick={() => setReplyOpen(true)}
                  style={{
                    backgroundColor: palette.softBgHex,
                    color: palette.accentHex,
                    borderColor: palette.borderHex,
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer min-h-[44px]"
                >
                  <MessageCircleHeart className="w-4 h-4" />
                  {replySent ? copy.replySent : copy.sendReplyPrompt}
                </button>

                {openedGiftCount === totalBoxes && (onStartNewCreator || onExitToStudio) && (
                  <div
                    className="w-full max-w-lg rounded-2xl border p-4 sm:p-5 text-center space-y-3"
                    style={{
                      backgroundColor: palette.softBgHex,
                      borderColor: palette.borderHex,
                    }}
                  >
                    <p className="font-display text-base sm:text-lg font-semibold text-[#2b1d22]">
                      {copy.wantToCreateQuestion}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        stopAllAudio();
                        (onStartNewCreator || onExitToStudio)?.();
                      }}
                      style={{ backgroundColor: palette.accentHex }}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-medium hover:opacity-90 cursor-pointer min-h-[44px]"
                    >
                      <Heart className="w-4 h-4" />
                      {copy.wantToCreateCta}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* STAGE 2A: SURPRISE 1 - INTERACTIVE FLOWER BOUQUET + VOICE NOTES */}
          {stage === 'flowers' && unlockedGift && (
            <motion.div
              key="stage-flowers"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
              className="w-full max-w-4xl bg-white border rounded-3xl shadow-sm p-6 sm:p-10 text-center relative"
              style={{ borderColor: palette.borderHex }}
            >
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2b1d22]">
                {unlockedGift.flowerTitle}
              </h1>
              <p className="text-sm text-[#6b4d57] mt-1.5">
                {unlockedGift.flowerSubtitle} · {openedFlowerIds.size} /{' '}
                {unlockedGift.flowerNotes.length}
              </p>

              <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-4 items-center max-w-3xl mx-auto py-2">
                <div className="md:col-span-4 flex md:flex-col items-center justify-center gap-4 sm:gap-6">
                  {leftFlowers.map((flower, idx) => {
                    const isOpened = openedFlowerIds.has(flower.id);
                    const tilts = ['-rotate-12', 'rotate-6 md:-translate-x-5', '-rotate-6'];
                    return (
                      <motion.button
                        key={flower.id}
                        type="button"
                        whileHover={{ scale: 1.12 }}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => {
                          playSoftChime('bloom');
                          setSelectedFlowerIdx(idx);
                          setOpenedFlowerIds((prev) => new Set(prev).add(flower.id));
                        }}
                        className={`relative p-2 rounded-2xl cursor-pointer min-h-[64px] min-w-[64px] ${tilts[idx % tilts.length]}`}
                        aria-label={`Reveal sweet message ${idx + 1}`}
                      >
                        <img
                          src={ASSET_IMAGES.pinkTulip}
                          alt="Pink watercolor tulip"
                          referrerPolicy="no-referrer"
                          className={`w-20 h-20 sm:w-24 sm:h-24 object-contain mix-blend-multiply transition-opacity ${
                            isOpened ? 'opacity-65' : 'opacity-100'
                          }`}
                        />
                        {flower.voiceNoteDataUrl && (
                          <Mic
                            className="w-4 h-4 absolute bottom-2 left-2"
                            style={{ color: palette.accentHex }}
                          />
                        )}
                        {isOpened && (
                          <Heart
                            className="w-4 h-4 absolute top-2 right-2"
                            style={{ color: palette.accentHex, fill: palette.accentHex }}
                          />
                        )}
                      </motion.button>
                    );
                  })}
                </div>

                <div className="md:col-span-4 flex justify-center py-2">
                  <img
                    src={ASSET_IMAGES.kittenBouquet}
                    alt="Kitten holding pink tulips"
                    referrerPolicy="no-referrer"
                    className="w-52 h-52 sm:w-64 sm:h-64 object-contain mix-blend-multiply animate-gentle-float"
                  />
                </div>

                <div className="md:col-span-4 flex md:flex-col items-center justify-center gap-4 sm:gap-6">
                  {rightFlowers.map((flower, idx) => {
                    const globalIdx = leftFlowers.length + idx;
                    const isOpened = openedFlowerIds.has(flower.id);
                    const tilts = ['rotate-12', '-rotate-6 md:translate-x-5', 'rotate-6'];
                    return (
                      <motion.button
                        key={flower.id}
                        type="button"
                        whileHover={{ scale: 1.12 }}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => {
                          playSoftChime('bloom');
                          setSelectedFlowerIdx(globalIdx);
                          setOpenedFlowerIds((prev) => new Set(prev).add(flower.id));
                        }}
                        className={`relative p-2 rounded-2xl cursor-pointer min-h-[64px] min-w-[64px] ${tilts[idx % tilts.length]}`}
                        aria-label={`Reveal sweet message ${globalIdx + 1}`}
                      >
                        <img
                          src={ASSET_IMAGES.pinkTulip}
                          alt="Pink watercolor tulip"
                          referrerPolicy="no-referrer"
                          className={`w-20 h-20 sm:w-24 sm:h-24 object-contain mix-blend-multiply transition-opacity ${
                            isOpened ? 'opacity-65' : 'opacity-100'
                          }`}
                        />
                        {flower.voiceNoteDataUrl && (
                          <Mic
                            className="w-4 h-4 absolute bottom-2 left-2"
                            style={{ color: palette.accentHex }}
                          />
                        )}
                        {isOpened && (
                          <Heart
                            className="w-4 h-4 absolute top-2 right-2"
                            style={{ color: palette.accentHex, fill: palette.accentHex }}
                          />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence>
                {selectedFlower && selectedFlowerIdx !== null && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setSelectedFlowerIdx(null)}
                    className="fixed inset-0 z-50 bg-[#2b1d22]/35 backdrop-blur-xs flex items-center justify-center p-4"
                    role="dialog"
                    aria-modal="true"
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.92, y: 12 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.94, y: 8 }}
                      transition={{ duration: 0.2 }}
                      onClick={(e) => e.stopPropagation()}
                      className="bg-white border rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center shadow-lg relative"
                      style={{ borderColor: palette.borderHex }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedFlowerIdx(null)}
                        aria-label="Close note"
                        className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center text-[#8b5e6b] hover:bg-[#fdf2f5] cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>

                      <div className="w-28 h-28 mx-auto flex items-center justify-center">
                        <img
                          src={getStickerAsset(selectedFlower.sticker)}
                          alt="Sweet keepsake sticker"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain mix-blend-multiply"
                        />
                      </div>

                      <p className="font-display text-xl font-semibold text-[#2b1d22] mt-4 text-balance">
                        “{selectedFlower.message}”
                      </p>
                      {selectedFlower.subtext && (
                        <p className="text-sm text-[#6b4d57] mt-2">{selectedFlower.subtext}</p>
                      )}

                      {selectedFlower.voiceNoteDataUrl ? (
                        <div className="mt-5">
                          <button
                            type="button"
                            onClick={() =>
                              void toggleVoiceNote(selectedFlower.voiceNoteDataUrl!)
                            }
                            style={{ backgroundColor: palette.accentHex }}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-medium hover:opacity-90 cursor-pointer min-h-[40px]"
                          >
                            {playingVoice ? (
                              <Pause className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current" />
                            )}
                            {copy.voiceMessageLabel}
                          </button>
                        </div>
                      ) : (
                        <div
                          className="flex items-center justify-center gap-1 mt-5 h-5"
                          aria-hidden="true"
                        >
                          {[10, 18, 12, 20, 14, 17, 9, 15, 11].map((h, i) => (
                            <span
                              key={i}
                              style={{ height: `${h}px`, backgroundColor: `${palette.accentHex}88` }}
                              className="w-1 rounded-full"
                            />
                          ))}
                        </div>
                      )}

                      {unlockedGift.flowerNotes.length > 1 && (
                        <div className="mt-5 flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => {
                              const nextIdx =
                                (selectedFlowerIdx + 1) % unlockedGift.flowerNotes.length;
                              const nextFlower = unlockedGift.flowerNotes[nextIdx];
                              playSoftChime('bloom');
                              setSelectedFlowerIdx(nextIdx);
                              setOpenedFlowerIds((prev) =>
                                new Set(prev).add(nextFlower.id)
                              );
                            }}
                            style={{
                              backgroundColor: palette.softBgHex,
                              color: palette.accentHex,
                              borderColor: palette.borderHex,
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer min-h-[40px]"
                          >
                            {copy.nextFlower}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-8 pt-5 border-t border-[#f4e5ea] flex justify-end">
                <button
                  type="button"
                  onClick={() => openSurpriseStage('vinyl')}
                  style={{
                    backgroundColor: palette.softBgHex,
                    color: palette.accentHex,
                    borderColor: palette.borderHex,
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium hover:opacity-90 cursor-pointer min-h-[40px]"
                >
                  {copy.nextSurprise}: {copy.vinylMemories}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STAGE 2B: SURPRISE 2 - VINYL RECORD PLAYER */}
          {stage === 'vinyl' && unlockedGift && currentTrack && (
            <motion.div
              key="stage-vinyl"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
              className="w-full max-w-4xl bg-white border rounded-3xl shadow-sm p-4 sm:p-8 overflow-hidden"
              style={{ borderColor: palette.borderHex }}
            >
              {/* Mobile Compact Header */}
              <div className="flex md:hidden items-center gap-3 mb-4 pb-3 border-b border-[#f4e5ea]">
                <img
                  src={ASSET_IMAGES.musicCat}
                  alt="Cat wearing pastel headphones"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 object-contain mix-blend-multiply shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-lg font-semibold text-[#2b1d22] leading-tight truncate">
                    {unlockedGift.playlistTitle}
                  </h1>
                  <p className="text-[11px] text-[#6b4d57] mt-0.5 inline-flex items-center gap-1">
                    <Volume2 className="w-3 h-3 shrink-0" style={{ color: palette.accentHex }} />
                    {isPlaying ? copy.nowSpinning : copy.pressPlay}
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4 md:gap-8 items-center">
                <div className="min-w-0 flex flex-col gap-4">
                  <div
                    className="border rounded-2xl p-3.5 sm:p-5"
                    style={{
                      backgroundColor: palette.softBgHex,
                      borderColor: palette.borderHex,
                    }}
                  >
                    <div className="flex items-center gap-3 sm:gap-4">
                      <img
                        src={currentTrack.coverUrl}
                        alt={currentTrack.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 sm:w-20 sm:h-20 rounded-xl object-cover border border-white shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-base sm:text-xl font-semibold text-[#2b1d22] truncate">
                          {currentTrack.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#6b4d57] truncate">
                          {currentTrack.artist}
                        </p>
                        <p className="text-[11px] text-[#8b5e6b] mt-0.5">
                          Track {(trackIndex % unlockedGift.tracks.length) + 1} /{' '}
                          {unlockedGift.tracks.length}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 sm:mt-5">
                      <div
                        onClick={handleSeekBar}
                        role="slider"
                        aria-label="Audio playback progress"
                        aria-valuemin={0}
                        aria-valuemax={Math.round(durationSec)}
                        aria-valuenow={Math.round(currentSec)}
                        tabIndex={0}
                        className="h-2.5 w-full rounded-full bg-white overflow-hidden cursor-pointer border"
                        style={{ borderColor: palette.borderHex }}
                      >
                        <div
                          className="h-full transition-all duration-150 rounded-full"
                          style={{
                            backgroundColor: palette.accentHex,
                            width: `${
                              durationSec > 0 ? Math.min(100, (currentSec / durationSec) * 100) : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] sm:text-xs text-[#6b4d57] font-mono tabular-nums mt-1">
                        <span>{formatTime(currentSec)}</span>
                        <span>{formatTime(durationSec)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-3.5 sm:gap-4 mt-3 sm:mt-4">
                      <button
                        type="button"
                        onClick={() => handleTrackSwitch(trackIndex - 1)}
                        aria-label="Previous track"
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border bg-white text-[#2b1d22] hover:opacity-85 flex items-center justify-center cursor-pointer"
                        style={{ borderColor: palette.borderHex }}
                      >
                        <SkipBack className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void togglePlay()}
                        aria-label={isPlaying ? 'Pause music' : 'Play music'}
                        style={{ backgroundColor: palette.accentHex }}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full text-white hover:opacity-90 flex items-center justify-center shadow-sm cursor-pointer transition-transform active:scale-95"
                      >
                        {isPlaying ? (
                          <Pause className="w-5 h-5 sm:w-6 sm:h-6" />
                        ) : (
                          <Play className="w-5 h-5 sm:w-6 sm:h-6 ml-0.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTrackSwitch(trackIndex + 1)}
                        aria-label="Next track"
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border bg-white text-[#2b1d22] hover:opacity-85 flex items-center justify-center cursor-pointer"
                        style={{ borderColor: palette.borderHex }}
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    </div>

                    {unlockedGift.tracks.length > 1 && (
                      <div
                        className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t flex flex-wrap gap-1.5 justify-center"
                        style={{ borderColor: palette.borderHex }}
                      >
                        {unlockedGift.tracks.map((tr, idx) => {
                          const active = idx === trackIndex % unlockedGift.tracks.length;
                          return (
                            <button
                              key={tr.id}
                              type="button"
                              onClick={() => handleTrackSwitch(idx)}
                              style={
                                active
                                  ? { backgroundColor: palette.accentHex, color: '#ffffff' }
                                  : { borderColor: palette.borderHex }
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-medium transition-colors cursor-pointer truncate max-w-[135px] sm:max-w-[160px] ${
                                active ? '' : 'bg-white border text-[#6b4d57]'
                              }`}
                            >
                              {idx + 1}. {tr.title}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="hidden md:flex items-center gap-4 px-1">
                    <img
                      src={ASSET_IMAGES.musicCat}
                      alt="Cat wearing pastel headphones"
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 object-contain mix-blend-multiply shrink-0"
                    />
                    <div className="min-w-0">
                      <h1 className="font-display text-2xl font-semibold text-[#2b1d22] leading-snug text-balance">
                        {unlockedGift.playlistTitle}
                      </h1>
                      <p className="text-xs text-[#6b4d57] mt-1 inline-flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: palette.accentHex }} />
                        {isPlaying ? copy.nowSpinning : copy.pressPlay}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="order-first md:order-last min-w-0 flex flex-col items-center text-center">
                  <div
                    className="border rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3 mb-3 sm:mb-5 min-h-[48px] sm:min-h-[56px] flex items-center justify-center w-full max-w-[300px]"
                    style={{
                      backgroundColor: palette.softBgHex,
                      borderColor: palette.borderHex,
                    }}
                  >
                    <p className="font-display italic text-xs sm:text-base text-[#2b1d22] leading-snug">
                      “{activeLyric}”
                    </p>
                  </div>

                  <div className="relative w-44 h-44 sm:w-64 sm:h-64 flex items-center justify-center">
                    <div
                      className={`absolute -top-1 right-2 sm:-top-2 sm:right-3 z-20 origin-top-right transition-transform duration-500 ${
                        isPlaying ? 'rotate-[22deg]' : 'rotate-0'
                      }`}
                      aria-hidden="true"
                    >
                      <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#e2d4d8] border-2 border-[#7a5c61] ml-auto" />
                      <div className="w-1 sm:w-1.5 h-16 sm:h-24 bg-[#7a5c61] rounded-full mx-auto -mt-1 rotate-[14deg] origin-top" />
                    </div>

                    <div
                      onClick={() => void togglePlay()}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void togglePlay();
                        }
                      }}
                      aria-label={isPlaying ? 'Pause vinyl record' : 'Play vinyl record'}
                      className={`w-40 h-40 sm:w-60 sm:h-60 rounded-full bg-[#1a1618] shadow-md flex items-center justify-center relative cursor-pointer animate-vinyl-spin ${
                        isPlaying ? '' : 'vinyl-paused'
                      }`}
                      style={{
                        backgroundImage:
                          'repeating-radial-gradient(circle at center, #1a1618 0px, #1a1618 4px, #2b2327 5px, #1a1618 6px)',
                      }}
                    >
                      <div
                        className="w-16 h-16 sm:w-24 sm:h-24 rounded-full border-3 sm:border-4 border-[#fff9fa] flex flex-col items-center justify-center p-1.5 sm:p-2"
                        style={{
                          backgroundColor: palette.vinylLabelHex,
                          color: palette.accentDarkHex,
                        }}
                      >
                        <Disc3 className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5" />
                        <span className="text-[9px] sm:text-[10px] font-semibold tracking-tight truncate max-w-[54px] sm:max-w-[70px]">
                          {currentTrack.title}
                        </span>
                        <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#1a1618] mt-0.5 sm:mt-1" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 sm:mt-7 pt-4 sm:pt-5 border-t border-[#f4e5ea] flex justify-end">
                <button
                  type="button"
                  onClick={() => openSurpriseStage(hasMemories ? 'memories' : 'letter')}
                  style={{
                    backgroundColor: palette.softBgHex,
                    color: palette.accentHex,
                    borderColor: palette.borderHex,
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium hover:opacity-90 cursor-pointer min-h-[40px]"
                >
                  {copy.nextSurprise}: {hasMemories ? copy.memoryAlbum : copy.sealedLetter}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STAGE 2C: SURPRISE 3 - POLAROID MEMORY ALBUM */}
          {stage === 'memories' && unlockedGift && (
            <motion.div
              key="stage-memories"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
              className="w-full max-w-4xl bg-white border rounded-3xl shadow-sm p-6 sm:p-10 text-center"
              style={{ borderColor: palette.borderHex }}
            >
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2b1d22]">
                {unlockedGift.albumTitle}
              </h1>
              <p className="text-sm text-[#6b4d57] mt-1">
                {lang === 'bn'
                  ? 'বড় করে দেখতে যেকোনো ছবিতে ট্যাপ করুন'
                  : 'Tap any Polaroid to view it up close'}
              </p>

              {unlockedGift.memoryPhotos.length === 0 ? (
                <p className="mt-8 text-sm text-[#8b5e6b] py-8 border border-dashed border-[#e8cfd6] rounded-2xl">
                  {lang === 'bn'
                    ? 'এখনো কোনো স্মৃতির ছবি যোগ করা হয়নি।'
                    : 'No Polaroid photos added yet.'}
                </p>
              ) : (
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {unlockedGift.memoryPhotos.map((mem, idx) => {
                  const tilts = ['-rotate-2', 'rotate-1', 'rotate-2', '-rotate-1'];
                  return (
                    <motion.button
                      key={mem.id}
                      type="button"
                      whileHover={{ scale: 1.03, rotate: 0 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        playSoftChime('tap');
                        setSelectedMemoryIdx(idx);
                      }}
                      className={`bg-[#fffdfb] border rounded-2xl p-3 pb-4 shadow-sm text-left cursor-pointer transition-shadow hover:shadow-md ${tilts[idx % tilts.length]}`}
                      style={{ borderColor: palette.borderHex }}
                    >
                      <div className="aspect-square rounded-xl overflow-hidden bg-[#fdf4f6]">
                        <img
                          src={mem.imageUrl}
                          alt={mem.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="font-display text-base font-semibold text-[#2b1d22] mt-3 truncate">
                        {mem.caption}
                      </p>
                      <p className="text-xs text-[#8b5e6b] mt-0.5">{mem.dateLabel}</p>
                    </motion.button>
                  );
                })}
              </div>
              )}

              <AnimatePresence>
                {selectedMemory && selectedMemoryIdx !== null && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setSelectedMemoryIdx(null)}
                    className="fixed inset-0 z-50 bg-[#2b1d22]/55 backdrop-blur-xs flex items-center justify-center p-4"
                    role="dialog"
                    aria-modal="true"
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      onClick={(e) => e.stopPropagation()}
                      className="bg-white rounded-3xl p-4 sm:p-6 max-w-md w-full shadow-xl relative text-center"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedMemoryIdx(null)}
                        aria-label="Close photo"
                        className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center text-[#6b4d57] hover:text-[#2b1d22] cursor-pointer z-10"
                      >
                        <X className="w-5 h-5" />
                      </button>

                      <div className="aspect-square rounded-2xl overflow-hidden bg-[#fdf4f6]">
                        <img
                          src={selectedMemory.imageUrl}
                          alt={selectedMemory.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <p className="font-display text-xl font-semibold text-[#2b1d22] mt-4">
                        {selectedMemory.caption}
                      </p>
                      <p className="text-xs text-[#8b5e6b] mt-1">{selectedMemory.dateLabel}</p>

                      {unlockedGift.memoryPhotos.length > 1 && (
                        <div className="flex items-center justify-between gap-3 mt-5">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedMemoryIdx(
                                (selectedMemoryIdx - 1 + unlockedGift.memoryPhotos.length) %
                                  unlockedGift.memoryPhotos.length
                              )
                            }
                            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-[#e8cfd6] text-xs font-medium text-[#2b1d22] cursor-pointer min-h-[40px]"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            {copy.prev}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedMemoryIdx(
                                (selectedMemoryIdx + 1) % unlockedGift.memoryPhotos.length
                              )
                            }
                            style={{ backgroundColor: palette.accentHex }}
                            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-white text-xs font-medium cursor-pointer min-h-[40px]"
                          >
                            {copy.next}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-8 pt-5 border-t border-[#f4e5ea] flex justify-end">
                <button
                  type="button"
                  onClick={() => openSurpriseStage('letter')}
                  style={{
                    backgroundColor: palette.softBgHex,
                    color: palette.accentHex,
                    borderColor: palette.borderHex,
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium hover:opacity-90 cursor-pointer min-h-[40px]"
                >
                  {copy.nextSurprise}: {copy.sealedLetter}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STAGE 2D: SURPRISE 4 - SEALED ENVELOPE & LOVE LETTER */}
          {stage === 'letter' && unlockedGift && (
            <motion.div
              key="stage-letter"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
              className="w-full max-w-3xl"
            >
              {!letterOpened ? (
                <div
                  className="bg-white border rounded-3xl shadow-sm p-8 sm:p-14 text-center flex flex-col items-center"
                  style={{ borderColor: palette.borderHex }}
                >
                  <div className="relative flex flex-col items-center">
                    <img
                      src={ASSET_IMAGES.letterBear}
                      alt="Teddy bear holding a red heart"
                      referrerPolicy="no-referrer"
                      className="w-28 h-28 object-contain mix-blend-multiply -mb-6 z-10 animate-gentle-float"
                    />
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        playSoftChime('unlock');
                        setLetterOpened(true);
                      }}
                      className="relative cursor-pointer rounded-3xl"
                      aria-label={unlockedGift.envelopeLabel}
                    >
                      <HeartEnvelopeSvg />
                      <span
                        className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium"
                        style={{ color: palette.accentHex }}
                      >
                        {unlockedGift.envelopeLabel}
                      </span>
                    </motion.button>
                  </div>
                </div>
              ) : (
                <motion.article
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.28 }}
                  className="stationery-lines border rounded-3xl shadow-sm p-7 sm:p-12 relative overflow-hidden"
                  style={{ borderColor: palette.borderHex }}
                >
                  <div className="max-w-xl mx-auto">
                    {isDraftPreview && (
                      <div className="flex justify-end mb-2">
                        <button
                          type="button"
                          onClick={() => setLetterOpened(false)}
                          className="text-xs font-medium underline decoration-dotted underline-offset-4 cursor-pointer"
                          style={{ color: palette.accentHex }}
                        >
                          {lang === 'bn' ? 'খামটি দেখুন' : 'View Sealed Envelope'}
                        </button>
                      </div>
                    )}
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2b1d22] mb-6">
                      {unlockedGift.letterSalutation}
                    </h1>

                    <div className="space-y-5 text-[#3b282f] text-base sm:text-[17px] leading-[32px] whitespace-pre-line">
                      {unlockedGift.letterBody}
                    </div>

                    <div className="mt-10 flex items-end justify-between gap-4">
                      <img
                        src={ASSET_IMAGES.kittenBouquet}
                        alt="Kitten sticker"
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 sm:w-24 sm:h-24 object-contain mix-blend-multiply shrink-0"
                      />

                      <div className="text-center flex-1 pb-2">
                        <p
                          className="font-display italic text-xl font-semibold"
                          style={{ color: palette.accentHex }}
                        >
                          {unlockedGift.letterSignature} ♥
                        </p>
                        <p className="text-sm text-[#6b4d57] mt-1">{unlockedGift.senderName}</p>
                      </div>

                      <img
                        src={ASSET_IMAGES.letterBear}
                        alt="Teddy bear sticker"
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 sm:w-24 sm:h-24 object-contain mix-blend-multiply shrink-0"
                      />
                    </div>

                    <div className="mt-8 pt-6 border-t border-[#ead4db]/70 flex flex-col items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setReplyOpen(true)}
                        style={{ backgroundColor: palette.accentHex }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-medium hover:opacity-90 cursor-pointer min-h-[44px]"
                      >
                        <MessageCircleHeart className="w-4 h-4" />
                        {replySent ? copy.replySent : copy.sendReplyPrompt}
                      </button>

                      {openedGiftCount === totalBoxes && (onStartNewCreator || onExitToStudio) && (
                        <div
                          className="w-full rounded-2xl border p-4 text-center space-y-2.5"
                          style={{
                            backgroundColor: '#ffffff',
                            borderColor: palette.borderHex,
                          }}
                        >
                          <p className="font-display text-base font-semibold text-[#2b1d22]">
                            {copy.wantToCreateQuestion}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              stopAllAudio();
                              (onStartNewCreator || onExitToStudio)?.();
                            }}
                            style={{
                              color: palette.accentHex,
                              borderColor: palette.borderHex,
                              backgroundColor: palette.softBgHex,
                            }}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border text-xs sm:text-sm font-medium hover:opacity-90 cursor-pointer min-h-[42px]"
                          >
                            <Heart className="w-3.5 h-3.5" />
                            {copy.wantToCreateCta}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.article>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Recipient Thank-You Reply Modal */}
        <AnimatePresence>
          {replyOpen && unlockedGift && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setReplyOpen(false)}
              className="fixed inset-0 z-50 bg-[#2b1d22]/40 backdrop-blur-xs flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 8 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white border rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-xl relative"
                style={{ borderColor: palette.borderHex }}
              >
                <button
                  type="button"
                  onClick={() => setReplyOpen(false)}
                  aria-label="Close reply dialog"
                  className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center text-[#8b5e6b] hover:bg-[#fdf2f5] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                {!replySent ? (
                  <div className="space-y-4">
                    <h2 className="font-display text-2xl font-semibold text-[#2b1d22]">
                      {copy.replyHeading}
                    </h2>
                    <p className="text-xs text-[#6b4d57]">
                      {lang === 'bn'
                        ? `আপনার উত্তরটি ${unlockedGift.senderName} দেখতে পাবেন।`
                        : `Your note will be saved for ${unlockedGift.senderName}.`}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {REACTION_OPTIONS.map((opt) => {
                        const active = replyReaction === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setReplyReaction(opt.id)}
                            style={
                              active
                                ? { backgroundColor: palette.accentHex, color: '#fff' }
                                : { borderColor: palette.borderHex }
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                              active ? '' : 'border bg-[#fff9fa] text-[#4a323b]'
                            }`}
                          >
                            {lang === 'bn' ? opt.labelBn : opt.labelEn}
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      rows={4}
                      value={replyMessage}
                      onChange={(e) => setReplyMessage(e.target.value)}
                      maxLength={500}
                      placeholder={copy.replyPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#e8cfd6] bg-[#fffdfd] text-sm focus:outline-none focus:border-[#be185d]"
                    />

                    {replyError && <p className="text-xs text-rose-700">{replyError}</p>}

                    <button
                      type="button"
                      onClick={() => void handleSendReply()}
                      disabled={sendingReply}
                      style={{ backgroundColor: palette.accentHex }}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer min-h-[44px]"
                    >
                      <Send className="w-4 h-4" />
                      {copy.replySubmit}
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-4 space-y-3">
                    <Heart
                      className="w-10 h-10 mx-auto"
                      style={{ color: palette.accentHex, fill: palette.accentHex }}
                    />
                    <h2 className="font-display text-2xl font-semibold text-[#2b1d22]">
                      {copy.replySent}
                    </h2>
                    <p className="text-sm text-[#6b4d57]">
                      {lang === 'bn'
                        ? `${unlockedGift.senderName} আপনার ভালোবাসার উত্তরটি দেখতে পাবেন।`
                        : `${unlockedGift.senderName} can read your reply anytime.`}
                    </p>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
