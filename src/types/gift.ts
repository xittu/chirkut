export type GiftOccasion =
  | 'birthday'
  | 'anniversary'
  | 'love'
  | 'wedding'
  | 'custom';

export type GiftTheme = 'rose' | 'lavender' | 'sage' | 'gold';

export type AppLanguage = 'en' | 'bn';

export type FlowerSticker = 'kitten' | 'bear' | 'music' | 'heart';

export type ReplyReaction = 'loved' | 'teary' | 'best' | 'hug';

export type PresetMelodyId =
  | 'birthday-chime'
  | 'warm-lullaby'
  | 'starlight-waltz'
  | 'golden-hour';

export interface FlowerNote {
  id: string;
  message: string;
  subtext: string;
  sticker: FlowerSticker;
  voiceNoteDataUrl?: string;
}

export interface GiftTrack {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
  presetMelodyId: PresetMelodyId;
  customAudioDataUrl?: string;
  lyrics: string[];
}

export interface MemoryPhoto {
  id: string;
  imageUrl: string;
  caption: string;
  dateLabel: string;
}

export interface GiftReply {
  id: string;
  reaction: ReplyReaction;
  message: string;
  createdAt: string;
}

export interface GiftConfig {
  id?: string;
  occasion: GiftOccasion;
  customOccasionName?: string;
  theme: GiftTheme;
  language: AppLanguage;
  recipientName: string;
  senderName: string;
  lockTitle: string;
  lockSubtitle: string;
  passcodeHint: string;
  passcode: string;
  unlockScheduleEnabled: boolean;
  unlockAt?: string;
  unlockScheduleNote: string;
  photoOneUrl: string;
  photoTwoUrl: string;
  flowerTitle: string;
  flowerSubtitle: string;
  flowerNotes: FlowerNote[];
  playlistTitle: string;
  tracks: GiftTrack[];
  albumTitle: string;
  memoryPhotos: MemoryPhoto[];
  envelopeLabel: string;
  letterSalutation: string;
  letterBody: string;
  letterSignature: string;
  qrCaption: string;
  qrSubNote: string;
  createdAt?: string;
}

export interface PublicGiftLockMetadata {
  id: string;
  occasion: GiftOccasion;
  customOccasionName?: string;
  theme: GiftTheme;
  language: AppLanguage;
  recipientName: string;
  senderName: string;
  lockTitle: string;
  lockSubtitle: string;
  passcodeHint: string;
  unlockScheduleEnabled: boolean;
  unlockAt?: string;
  unlockScheduleNote: string;
  photoOneUrl: string;
  photoTwoUrl: string;
  passcodeLength: number;
  isDemo?: boolean;
}

export type UnlockedGiftData = Omit<GiftConfig, 'passcode'> & {
  id: string;
  isDemo?: boolean;
  replyToken?: string;
};

export type GiftStatus = 'draft' | 'published';

export interface ActiveServerGiftSession {
  id: string;
  status: GiftStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  creatorToken: string;
  hasCreatorPassword: boolean;
  hasExistingPasscode?: boolean;
}

export interface CreatorAccessResponse {
  gift: Omit<GiftConfig, 'passcode'> & { id: string; passcode: string };
  status: GiftStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  recipientName: string;
  replies: GiftReply[];
  creatorToken: string;
  hasCreatorPassword: boolean;
}
