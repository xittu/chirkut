/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  ActiveServerGiftSession,
  AppLanguage,
  GiftConfig,
  GiftOccasion,
  GiftTheme,
} from './types/gift';
import { DEMO_GIFTS, THEME_PALETTES, createOccasionTemplate } from './data/presets';
import { GiftCreator } from './components/GiftCreator';
import type { EditorTab } from './components/GiftCreator';
import { GiftExperience } from './components/GiftExperience';
import type { ExperienceStage } from './components/GiftExperience';

const DRAFT_STORAGE_KEY = 'chirkut_draft_v1';
const LEGACY_DRAFT_STORAGE_KEY = 'heartkeep_draft_v2';
const VALID_OCCASIONS = new Set<GiftOccasion>([
  'birthday',
  'anniversary',
  'love',
  'wedding',
  'custom',
]);

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen gingham-canvas flex items-center justify-center p-6">
          <div className="bg-white border border-[#f1dce2] rounded-3xl p-8 max-w-md w-full text-center space-y-4 shadow-sm">
            <h1 className="font-display text-2xl font-semibold text-[#2b1d22]">
              চিরকুট রিসেট প্রয়োজন
            </h1>
            <p className="text-sm text-[#6b4d57]">
              পুরোনো ড্রাফট ডেটার কারণে পেজ লোড হতে সমস্যা হয়েছে। নিচের বাটনে ক্লিক করে ঠিক করে নিন।
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.removeItem(DRAFT_STORAGE_KEY);
                  window.localStorage.removeItem(LEGACY_DRAFT_STORAGE_KEY);
                } catch {
                  // Ignore
                }
                window.location.href = '/';
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#be185d] text-white text-sm font-medium hover:opacity-90 cursor-pointer"
            >
              রিলোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

type AppRoute =
  | { mode: 'creator' }
  | { mode: 'preview'; stage: ExperienceStage }
  | { mode: 'gift'; giftId: string };

function parseInitialRoute(): AppRoute {
  const params = new URLSearchParams(window.location.search);
  const giftId = params.get('gift');
  if (giftId && giftId.trim().length > 0) {
    return { mode: 'gift', giftId: giftId.trim() };
  }
  if (params.get('create') === '1') {
    return { mode: 'creator' };
  }
  return { mode: 'gift', giftId: 'demo-welcome' };
}

function loadSavedDraft(): GiftConfig {
  try {
    const raw =
      window.localStorage.getItem(DRAFT_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GiftConfig>;
      if (parsed && typeof parsed.passcode === 'string' && Array.isArray(parsed.flowerNotes)) {
        const occasion: GiftOccasion =
          parsed.occasion && VALID_OCCASIONS.has(parsed.occasion)
            ? parsed.occasion
            : 'birthday';
        const language: AppLanguage = parsed.language === 'en' ? 'en' : 'bn';
        const base = createOccasionTemplate(occasion, language);
        const theme: GiftTheme =
          parsed.theme && parsed.theme in THEME_PALETTES ? parsed.theme : base.theme;
        const safeTracks =
          Array.isArray(parsed.tracks) && parsed.tracks.length > 0
            ? parsed.tracks.map((tr, i) => ({
                ...base.tracks[0],
                ...tr,
                id: tr?.id || `t${i + 1}`,
                title: typeof tr?.title === 'string' ? tr.title : base.tracks[0].title,
                artist: typeof tr?.artist === 'string' ? tr.artist : base.tracks[0].artist,
                coverUrl: typeof tr?.coverUrl === 'string' && tr.coverUrl ? tr.coverUrl : base.photoOneUrl,
                lyrics: Array.isArray(tr?.lyrics) ? tr.lyrics.filter((l) => typeof l === 'string') : [],
              }))
            : base.tracks;
        const safeFlowers = parsed.flowerNotes
          .filter((fl) => fl && typeof fl === 'object')
          .map((fl, i) => ({
            id: fl.id || `f${i + 1}`,
            message: typeof fl.message === 'string' ? fl.message : '',
            subtext: typeof fl.subtext === 'string' ? fl.subtext : '',
            sticker: fl.sticker || 'heart',
            voiceNoteDataUrl: fl.voiceNoteDataUrl,
          }));
        return {
          ...base,
          ...parsed,
          occasion,
          theme,
          language,
          flowerNotes: safeFlowers.length > 0 ? safeFlowers : base.flowerNotes,
          tracks: safeTracks,
          unlockScheduleEnabled: Boolean(parsed.unlockScheduleEnabled),
          unlockScheduleNote: parsed.unlockScheduleNote || base.unlockScheduleNote,
          albumTitle: parsed.albumTitle || base.albumTitle,
          memoryPhotos: Array.isArray(parsed.memoryPhotos) ? parsed.memoryPhotos : base.memoryPhotos,
        };
      }
    }
  } catch {
    // Ignore storage issues
  }
  return createOccasionTemplate('birthday', 'bn');
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppContent />
    </AppErrorBoundary>
  );
}

function AppContent() {
  const [route, setRoute] = useState<AppRoute>(parseInitialRoute);
  const [draftGift, setDraftGift] = useState<GiftConfig>(loadSavedDraft);
  const [creatorTab, setCreatorTab] = useState<EditorTab>('lock');
  const [serverSession, setServerSession] = useState<ActiveServerGiftSession | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftGift));
    } catch {
      // Ignore quota exceeded
    }
  }, [draftGift]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseInitialRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToGift = (giftId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.delete('create');
    url.searchParams.set('gift', giftId);
    window.history.pushState({}, '', url.toString());
    setRoute({ mode: 'gift', giftId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToStudio = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('gift');
    url.searchParams.set('create', '1');
    window.history.pushState({}, '', url.toString());
    setRoute({ mode: 'creator' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToShowcase = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('gift');
    url.searchParams.delete('create');
    window.history.pushState({}, '', url.toString());
    setRoute({ mode: 'gift', giftId: 'demo-welcome' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetDraft = (occasion: GiftOccasion, language: AppLanguage) => {
    const fresh = createOccasionTemplate(occasion, language);
    setDraftGift(fresh);
    setServerSession(null);
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
  };

  if (route.mode === 'preview') {
    return (
      <GiftExperience
        giftId="preview"
        previewGift={{
          ...draftGift,
          id: 'preview',
          isDemo: true,
        }}
        initialStage={route.stage}
        isDraftPreview={true}
        onExitToStudio={() => setRoute({ mode: 'creator' })}
        onStartNewCreator={navigateToStudio}
      />
    );
  }

  if (route.mode === 'gift') {
    const demo = DEMO_GIFTS[route.giftId];
    if (demo) {
      return (
        <GiftExperience
          giftId={route.giftId}
          previewGift={{
            ...demo,
            id: route.giftId,
            isDemo: true,
          }}
          isDraftPreview={false}
          onExitToStudio={navigateToStudio}
          onStartNewCreator={navigateToStudio}
        />
      );
    }

    return (
      <GiftExperience
        giftId={route.giftId}
        isDraftPreview={false}
        onExitToStudio={navigateToStudio}
        onStartNewCreator={navigateToStudio}
      />
    );
  }

  return (
    <GiftCreator
      gift={draftGift}
      onChange={setDraftGift}
      onResetDraft={handleResetDraft}
      activeTab={creatorTab}
      onTabChange={setCreatorTab}
      serverSession={serverSession}
      onServerSessionChange={setServerSession}
      onPreviewCurrent={(targetStage) => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setRoute({ mode: 'preview', stage: targetStage || 'lock' });
      }}
      onOpenDemo={(demoId) => navigateToGift(demoId)}
      onOpenGiftById={(giftId) => navigateToGift(giftId)}
      onBackToShowcase={navigateToShowcase}
    />
  );
}
