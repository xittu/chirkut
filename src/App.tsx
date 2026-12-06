/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import type {
  ActiveServerGiftSession,
  AppLanguage,
  GiftConfig,
  GiftOccasion,
} from './types/gift';
import { DEMO_GIFTS, createOccasionTemplate } from './data/presets';
import { GiftCreator } from './components/GiftCreator';
import type { EditorTab } from './components/GiftCreator';
import { GiftExperience } from './components/GiftExperience';
import type { ExperienceStage } from './components/GiftExperience';

const DRAFT_STORAGE_KEY = 'chirkut_draft_v1';
const LEGACY_DRAFT_STORAGE_KEY = 'heartkeep_draft_v2';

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
        const base = createOccasionTemplate(parsed.occasion || 'birthday', parsed.language || 'bn');
        return {
          ...base,
          ...parsed,
          theme: parsed.theme || base.theme,
          language: parsed.language || base.language,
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
  const [route, setRoute] = useState<AppRoute>(parseInitialRoute);
  const [draftGift, setDraftGift] = useState<GiftConfig>(loadSavedDraft);
  const [creatorTab, setCreatorTab] = useState<EditorTab>('lock');
  const [serverSession, setServerSession] = useState<ActiveServerGiftSession | null>(null);
  const [creatorPassword, setCreatorPassword] = useState('');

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
    setCreatorPassword('');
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
      creatorPassword={creatorPassword}
      onCreatorPasswordChange={setCreatorPassword}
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
