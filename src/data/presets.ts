import type {
  AppLanguage,
  GiftConfig,
  GiftOccasion,
  GiftTheme,
  PresetMelodyId,
  ReplyReaction,
} from '../types/gift';

export const ASSET_IMAGES = {
  coupleOne: '/src/assets/images/demo_couple_portrait_one_1796594380689.jpg',
  coupleTwo: '/src/assets/images/demo_couple_portrait_two_1796594381058.jpg',
  kittenBouquet: '/src/assets/images/kawaii_kitten_bouquet_1796594381356.jpg',
  musicCat: '/src/assets/images/kawaii_music_cat_1796594380711.jpg',
  letterBear: '/src/assets/images/kawaii_letter_bear_1796594382042.jpg',
  giftMint: '/src/assets/images/kawaii_gift_box_mint_1796595089038.jpg',
  giftButter: '/src/assets/images/kawaii_gift_box_butter_1796595089805.jpg',
  giftBlush: '/src/assets/images/kawaii_gift_box_blush_1796595088591.jpg',
  giftLavender: '/src/assets/images/kawaii_gift_box_lavender_1796596054535.jpg',
  pinkTulip: '/src/assets/images/watercolor_pink_tulip_1796595090269.jpg',
} as const;

export interface ThemePalette {
  id: GiftTheme;
  labelEn: string;
  labelBn: string;
  ginghamClass: string;
  accentHex: string;
  accentDarkHex: string;
  softBgHex: string;
  borderHex: string;
  qrPrimaryHex: string;
  qrSecondaryHex: string;
  vinylLabelHex: string;
}

export const THEME_PALETTES: Record<GiftTheme, ThemePalette> = {
  rose: {
    id: 'rose',
    labelEn: 'Blush Rose',
    labelBn: 'গোলাপি রোজ',
    ginghamClass: 'gingham-rose',
    accentHex: '#be185d',
    accentDarkHex: '#9f1239',
    softBgHex: '#fdf2f5',
    borderHex: '#f1dce2',
    qrPrimaryHex: '#be185d',
    qrSecondaryHex: '#db2777',
    vinylLabelHex: '#f4b6c6',
  },
  lavender: {
    id: 'lavender',
    labelEn: 'Lavender Mist',
    labelBn: 'ল্যাভেন্ডার',
    ginghamClass: 'gingham-lavender',
    accentHex: '#6d28d9',
    accentDarkHex: '#5b21b6',
    softBgHex: '#f6f3fd',
    borderHex: '#e4dcf8',
    qrPrimaryHex: '#6d28d9',
    qrSecondaryHex: '#8b5cf6',
    vinylLabelHex: '#ddd6fe',
  },
  sage: {
    id: 'sage',
    labelEn: 'Sage Garden',
    labelBn: 'সেজ গ্রিন',
    ginghamClass: 'gingham-sage',
    accentHex: '#256c47',
    accentDarkHex: '#1b5336',
    softBgHex: '#f2f7f3',
    borderHex: '#d5e6da',
    qrPrimaryHex: '#256c47',
    qrSecondaryHex: '#3c8d62',
    vinylLabelHex: '#cbe7d4',
  },
  gold: {
    id: 'gold',
    labelEn: 'Champagne Gold',
    labelBn: 'গোল্ডেন ক্রিম',
    ginghamClass: 'gingham-gold',
    accentHex: '#b45309',
    accentDarkHex: '#92400e',
    softBgHex: '#fdf8ee',
    borderHex: '#efe2c6',
    qrPrimaryHex: '#b45309',
    qrSecondaryHex: '#d97706',
    vinylLabelHex: '#fde68a',
  },
};

export interface OccasionOption {
  id: GiftOccasion;
  labelEn: string;
  labelBn: string;
}

export const OCCASION_OPTIONS: OccasionOption[] = [
  { id: 'birthday', labelEn: 'Birthday', labelBn: 'জন্মদিন' },
  { id: 'anniversary', labelEn: 'Marriage Anniversary', labelBn: 'বিবাহবার্ষিকী' },
  { id: 'love', labelEn: 'Just Because', labelBn: 'ভালোবাসার উপহার' },
  { id: 'wedding', labelEn: 'Wedding', labelBn: 'বিয়ে ও এনগেজমেন্ট' },
  { id: 'custom', labelEn: 'Custom', labelBn: 'কাস্টম' },
];

export const REACTION_OPTIONS: Array<{
  id: ReplyReaction;
  labelEn: string;
  labelBn: string;
}> = [
  { id: 'loved', labelEn: 'Loved it', labelBn: 'খুব ভালো লেগেছে' },
  { id: 'teary', labelEn: 'Happy tears', labelBn: 'চোখ ভিজে গেল' },
  { id: 'best', labelEn: 'Best gift ever', labelBn: 'সেরা উপহার' },
  { id: 'hug', labelEn: 'Sending a hug', labelBn: 'একটা বড় হাগ' },
];

export interface MelodyPresetInfo {
  id: PresetMelodyId;
  name: string;
  mood: string;
  durationSec: number;
}

export const MELODY_PRESETS: MelodyPresetInfo[] = [
  {
    id: 'birthday-chime',
    name: 'Birthday Music Box',
    mood: 'Warm celesta & bell chords',
    durationSec: 36,
  },
  {
    id: 'warm-lullaby',
    name: 'Candlelight Reverie',
    mood: 'Soft acoustic piano & shimmer',
    durationSec: 40,
  },
  {
    id: 'starlight-waltz',
    name: 'Starlight Waltz',
    mood: 'Gentle 3/4 romantic harp',
    durationSec: 42,
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour Slow Dance',
    mood: 'Lo-fi Rhodes & warm bass',
    durationSec: 38,
  },
];

export const UI_COPY = {
  en: {
    brandName: 'Chirkut',
    navOccasions: 'Occasions',
    navDemos: 'Demo Gifts',
    navCustomize: 'Customize',
    navQr: 'Heart QR',
    previewGift: 'Preview Gift',
    heroKicker: 'Birthday · Marriage Anniversary · Wedding · Special Moments',
    heroTitle: 'Send a secret-code digital gift wrapped in a heart QR.',
    heroDesc:
      'Pick an occasion, upload 2 photos, set a 4-digit code, and share your heart QR card—everything else is ready to go or customize.',
    chooseOccasion: '1. Pick an occasion',
    chooseTheme: '2. Pick a color theme',
    testFlow: 'Preview Gift Experience',
    demosTitle: 'Try Demo Gifts First',
    demosDesc: 'See how the secret lock, 4 gift boxes, music, and letter feel.',
    stepLock: '1. Basics & Lock',
    stepFlowers: '2. Flowers',
    stepVinyl: '3. Music',
    stepMemories: '4. Polaroids',
    stepLetter: '5. Letter',
    reset: 'Reset',
    prev: 'Back',
    next: 'Next',
    generateQr: 'Get Heart QR',
    createQrBtn: 'Create & Get Heart QR',
    creating: 'Wrapping Gift...',
    livePreview: 'Live Preview',
    editGift: 'Edit Gift',
    openLiveGift: 'Open Live Gift',
    qrReadyTitle: 'Your Heart QR Gift is Ready',
    backToSurprises: 'Back to Surprises',
    backToEditor: 'Back to Editor',
    createYourOwn: 'Create Your Own',
    lockBtn: 'Lock',
    needHint: 'Need a hint?',
    hideHint: 'Hide hint',
    unlockedTitle: 'You Unlocked Surprises',
    unlockedSub: 'Tap any gift box to open a surprise',
    unwrappedCount: 'opened',
    opened: 'Opened',
    tapUnwrap: 'Tap to open',
    bloomingNotes: 'Blooming Notes',
    vinylMemories: 'Vinyl Memories',
    memoryAlbum: 'Memory Polaroids',
    sealedLetter: 'Sealed Letter',
    nextFlower: 'Next Flower',
    nowSpinning: 'Now spinning on vinyl',
    pressPlay: 'Press play to spin',
    countdownTitle: 'This Gift Unlocks Soon',
    countdownSub: 'Come back when the timer reaches zero',
    days: 'Days',
    hours: 'Hours',
    mins: 'Mins',
    secs: 'Secs',
    skipPreviewCountdown: 'Skip Countdown (Preview)',
    voiceMessageLabel: 'Voice Message',
    sendReplyPrompt: 'Send a Thank-You Note',
    replyHeading: 'Send a Sweet Reply',
    replyPlaceholder: 'Write a quick thank-you or how this made you feel...',
    replySubmit: 'Send Reply',
    replySent: 'Your reply has been sent!',
    checkReplies: 'Check Recipient Replies',
    moreOptions: 'Optional Lock & Hint Settings',
    hideOptions: 'Hide Optional Settings',
    nextUp: 'Next up',
    allOpened: 'All surprises opened! Send a thank-you note below ♥',
    nextSurprise: 'Next Surprise',
    viewQr: 'View QR',
    createForSomeone: 'Create one for someone →',
    wantToCreateQuestion: 'Want to create a Chirkut like this for someone special?',
    wantToCreateCta: 'Yes, Create a New Chirkut',
    saveDraft: 'Save Draft',
    updateDraft: 'Update Draft',
    savingDraft: 'Saving...',
    updateQrBtn: 'Update & View QR',
    myIdPortal: 'My ID (Draft & Replies)',
  },
  bn: {
    brandName: 'চিরকুট',
    navOccasions: 'উপলক্ষ',
    navDemos: 'ডেমো গিফট',
    navCustomize: 'তৈরি করুন',
    navQr: 'হার্ট QR',
    previewGift: 'প্রিভিউ দেখুন',
    heroKicker: 'জন্মদিন · বিবাহবার্ষিকী · বিয়ে · বিশেষ মুহূর্ত',
    heroTitle: 'প্রিয় মানুষকে দিন সিক্রেট কোড ও হার্ট QR-এ মোড়ানো ডিজিটাল উপহার।',
    heroDesc:
      'উপলক্ষ বেছে নিন, ২টি ছবি দিন, ৪-ডিজিটের কোড সেট করুন আর হার্ট QR কার্ড শেয়ার করুন—বাকি সবকিছু সহজ ও সাজানো আছে।',
    chooseOccasion: '১. উপলক্ষ বেছে নিন',
    chooseTheme: '২. কালার থিম বেছে নিন',
    testFlow: 'গিফট প্রিভিউ দেখুন',
    demosTitle: 'আগে ডেমো গিফট দেখে নিন',
    demosDesc: 'সিক্রেট লক, ৪টি সারপ্রাইজ বক্স, গান ও চিঠি কেমন কাজ করে দেখুন।',
    stepLock: '১. সাধারণ ও লক',
    stepFlowers: '২. ফুল ও ভয়েস',
    stepVinyl: '৩. গান',
    stepMemories: '৪. ছবি অ্যালবাম',
    stepLetter: '৫. চিঠি',
    reset: 'রিসেট',
    prev: 'আগের ধাপ',
    next: 'পরের ধাপ',
    generateQr: 'হার্ট QR তৈরি করুন',
    createQrBtn: 'গিফট ও হার্ট QR তৈরি করুন',
    creating: 'তৈরি হচ্ছে...',
    livePreview: 'লাইভ প্রিভিউ',
    editGift: 'এডিট করুন',
    openLiveGift: 'লাইভ গিফট খুলুন',
    qrReadyTitle: 'আপনার হার্ট QR গিফট প্রস্তুত',
    backToSurprises: 'সারপ্রাইজ বক্সে ফিরুন',
    backToEditor: 'এডিটরে ফিরুন',
    createYourOwn: 'নিজে তৈরি করুন',
    lockBtn: 'লক করুন',
    needHint: 'হিন্ট দেখবেন?',
    hideHint: 'হিন্ট লুকান',
    unlockedTitle: 'সারপ্রাইজগুলো খুলে গেছে',
    unlockedSub: 'যেকোনো গিফট বক্সে ট্যাপ করে খুলুন',
    unwrappedCount: 'খোলা হয়েছে',
    opened: 'দেখা হয়েছে',
    tapUnwrap: 'খুলতে ট্যাপ করুন',
    bloomingNotes: 'ফুলের শুভেচ্ছা',
    vinylMemories: 'আমাদের গান',
    memoryAlbum: 'স্মৃতির পোলারয়েড',
    sealedLetter: 'গোপন চিঠি',
    nextFlower: 'পরের ফুল',
    nowSpinning: 'ভিনাইল রেকর্ড বাজছে',
    pressPlay: 'শুনতে প্লে বাটনে চাপ দিন',
    countdownTitle: 'গিফটটি খোলার সময় এখনো হয়নি',
    countdownSub: 'নির্ধারিত সময় হলেই সিক্রেট কোড দিয়ে খুলতে পারবেন',
    days: 'দিন',
    hours: 'ঘণ্টা',
    mins: 'মিনিট',
    secs: 'সেকেন্ড',
    skipPreviewCountdown: 'কাউন্টডাউন স্কিপ (প্রিভিউ)',
    voiceMessageLabel: 'ভয়েস মেসেজ শুনুন',
    sendReplyPrompt: 'থ্যাংক ইউ রিপ্লাই পাঠান',
    replyHeading: 'প্রিয়জনকে একটি ছোট উত্তর পাঠান',
    replyPlaceholder: 'গিফটটি কেমন লাগলো তা লিখে পাঠান...',
    replySubmit: 'রিপ্লাই পাঠান',
    replySent: 'আপনার উত্তর পাঠানো হয়েছে!',
    checkReplies: 'প্রাপকের রিপ্লাই দেখুন',
    moreOptions: 'অতিরিক্ত সেটিংস (হিন্ট ও টাইম-লক)',
    hideOptions: 'অতিরিক্ত সেটিংস লুকান',
    nextUp: 'পরেরটি খুলুন',
    allOpened: 'সবগুলো সারপ্রাইজ দেখা শেষ! নিচে একটি উত্তর পাঠান ♥',
    nextSurprise: 'পরের সারপ্রাইজ',
    viewQr: 'QR দেখুন',
    createForSomeone: 'কারো জন্য তৈরি করতে চান? →',
    wantToCreateQuestion: 'আপনিও কি প্রিয়জনের জন্য এমন একটি চিরকুট তৈরি করতে চান?',
    wantToCreateCta: 'নতুন একটি তৈরি করুন',
    saveDraft: 'ড্রাফট সেভ করুন',
    updateDraft: 'ড্রাফট আপডেট করুন',
    savingDraft: 'সেভ হচ্ছে...',
    updateQrBtn: 'আপডেট ও QR তৈরি করুন',
    myIdPortal: 'আমার আইডি (ড্রাফট ও রিপ্লাই)',
  },
} as const;

export function createOccasionTemplate(
  occasion: GiftOccasion,
  language: AppLanguage = 'en'
): GiftConfig {
  const isBn = language === 'bn';

  const defaultMemories = [
    {
      id: 'm1',
      imageUrl: ASSET_IMAGES.coupleOne,
      caption: isBn ? 'আমাদের সবচেয়ে প্রিয় বিকেল' : 'Golden hour laughter together',
      dateLabel: isBn ? 'প্রিয় স্মৃতি' : 'Favorite Day',
    },
    {
      id: 'm2',
      imageUrl: ASSET_IMAGES.coupleTwo,
      caption: isBn ? 'একসাথে কফির টেবিলে গল্প' : 'Warm coffee & quiet talks',
      dateLabel: isBn ? 'কফি ডেট' : 'Coffee Date',
    },
  ];

  switch (occasion) {
    case 'anniversary':
      return {
        occasion: 'anniversary',
        theme: 'rose',
        language,
        recipientName: isBn ? 'আমার প্রিয়জন' : 'My Forever',
        senderName: isBn ? 'চিরদিন তোমার' : 'Always Yours',
        lockTitle: isBn ? 'আমাদের সিক্রেট কোড দাও' : 'Enter our secret code',
        lockSubtitle: isBn
          ? 'তোমার সাথে কাটানো প্রতিটি দিন আমার প্রিয়'
          : 'Every chapter with you is my favorite',
        passcodeHint: isBn ? 'আমাদের বিয়ের তারিখ ও মাস (যেমন ২৫১২)' : 'Our wedding day & month (e.g. 2512)',
        passcode: '2512',
        unlockScheduleEnabled: false,
        unlockAt: '',
        unlockScheduleNote: isBn ? 'বিশেষ সময়ের অপেক্ষায়...' : 'Counting down to our anniversary moment',
        photoOneUrl: ASSET_IMAGES.coupleOne,
        photoTwoUrl: ASSET_IMAGES.coupleTwo,
        flowerTitle: isBn ? 'প্রতিটি বছরের জন্য ফুল' : 'Blooms for Every Year',
        flowerSubtitle: isBn
          ? 'প্রতিটি ফুলে ক্লিক করে ভালোবাসার নোট পড়ো'
          : 'Click each flower to reveal a sweet memory',
        flowerNotes: [
          {
            id: 'f1',
            message: isBn
              ? 'এত বছর পরও তোমাকে দেখলে মন ভালো হয়ে যায়।'
              : 'You still make my heart skip a beat.',
            subtext: isBn ? 'আমাদের প্রতিটি সকাল সুন্দর' : 'Even after all our mornings together',
            sticker: 'kitten',
          },
          {
            id: 'f2',
            message: isBn
              ? 'আমার সবচেয়ে নিরাপদ আশ্রয় হয়ে থাকার জন্য ধন্যবাদ।'
              : 'Thank you for being my safest home.',
            subtext: isBn ? 'সব ভালো ও কঠিন সময়ে পাশে থাকার জন্য' : 'In every quiet moment and every storm',
            sticker: 'bear',
          },
          {
            id: 'f3',
            message: isBn ? 'প্রতিদিন আমি তোমাকেই বেছে নিই।' : 'I choose you every single day.',
            subtext: isBn ? 'কোনো দ্বিধা ছাড়াই' : 'Over and over, without a second thought',
            sticker: 'heart',
          },
          {
            id: 'f4',
            message: isBn
              ? 'একসাথে চা-কফি খাওয়ার সময়গুলো এখনো আমার প্রিয়।'
              : 'Our coffee dates are still my favorite ritual.',
            subtext: isBn ? 'গল্পে গল্পে সময় কেটে যায়' : 'Just talking about everything and nothing',
            sticker: 'music',
          },
          {
            id: 'f5',
            message: isBn
              ? 'তোমার সাথে জীবনটা অনেক বেশি মধুর।'
              : 'Life feels infinitely sweeter with you.',
            subtext: isBn ? 'সাধারণ দিনও অসাধারণ হয়ে ওঠে' : 'You turn ordinary Tuesdays into magic',
            sticker: 'kitten',
          },
          {
            id: 'f6',
            message: isBn
              ? 'এভাবেই আরও শত বছর একসাথে কাটাতে চাই।'
              : 'Here is to a hundred more anniversaries.',
            subtext: isBn ? 'হাতে হাত রেখে সবসময়' : 'Hand in hand, growing wiser and softer',
            sticker: 'bear',
          },
        ],
        playlistTitle: isBn ? 'যে গানগুলো তোমার কথা মনে করায়' : 'Songs that remind me of us',
        tracks: [
          {
            id: 't1',
            title: 'Candlelight Slow Dance',
            artist: 'Our Anniversary Mix',
            coverUrl: ASSET_IMAGES.coupleTwo,
            presetMelodyId: 'starlight-waltz',
            lyrics: [
              'Stars will rise under the quiet sky',
              'Stay with me here in the gentle light',
              'Every year writes a sweeter refrain',
              'Holding your hand through sunshine and rain',
            ],
          },
          {
            id: 't2',
            title: 'Golden Hour Coffee',
            artist: 'Sunday Morning Tapes',
            coverUrl: ASSET_IMAGES.coupleOne,
            presetMelodyId: 'golden-hour',
            lyrics: [
              'Warm sunlight across the kitchen floor',
              'Your laughter is the sound I adore',
              'Time slows down whenever you are near',
              'Happy anniversary, my love, my dear',
            ],
          },
        ],
        albumTitle: isBn ? 'আমাদের স্মৃতির পোলারয়েড' : 'Our Memory Polaroids',
        memoryPhotos: defaultMemories,
        envelopeLabel: isBn ? 'চিঠি খুলতে এখানে ক্লিক করো' : 'Click to open our anniversary letter',
        letterSalutation: isBn ? 'আমার প্রিয়তম,' : 'My Dearest Partner,',
        letterBody: isBn
          ? 'শুভ বিবাহবার্ষিকী! পেছনে ফিরে আমাদের একসাথে গড়া প্রতিটি স্মৃতি দেখলে মনে হয়, এই পৃথিবীতে আমার সবচেয়ে প্রিয় জায়গা হলো তোমার পাশেই।\n\nতোমার ধৈর্য, মমতা আর ছোট ছোট মুহূর্তগুলোকে বিশেষ করে তোলার জন্য অনেক ধন্যবাদ। যতই সময় যাক না কেন, তোমাকে ভালোবাসা আমার জীবনের সবচেয়ে সহজ আর সুন্দর অনুভূতি।'
          : 'Happy Anniversary! Looking back at everything we have built together, I realize that my favorite place in the entire world is right beside you.\n\nThank you for your patience, your kindness, and the way you make even the smallest moments feel worth celebrating. No matter how many seasons pass, falling in love with you remains the easiest thing I have ever done.',
        letterSignature: isBn ? 'চিরদিন তোমারই' : 'Forever & Always',
        qrCaption: isBn ? 'শুভ বিবাহবার্ষিকী!!' : 'Happy anniversary!!',
        qrSubNote: isBn ? 'একা বসে খুলো' : 'Open when alone',
      };

    case 'love':
      return {
        occasion: 'love',
        theme: 'lavender',
        language,
        recipientName: isBn ? 'আমার প্রিয় মানুষ' : 'My Favorite Person',
        senderName: isBn ? 'তোমারই' : 'Yours Truly',
        lockTitle: isBn ? 'আমাদের সিক্রেট কোড দাও' : 'Enter our secret code',
        lockSubtitle: isBn
          ? 'শুধু আমাদের দুজনের জন্য ছোট্ট একটি পৃথিবী'
          : 'A little world created just for us',
        passcodeHint: isBn ? '১৪০২ দিয়ে চেষ্টা করো' : 'Try 1402 (Valentine code)',
        passcode: '1402',
        unlockScheduleEnabled: false,
        unlockAt: '',
        unlockScheduleNote: isBn ? 'ভালোবাসার মুহূর্তের জন্য অপেক্ষা' : 'Opening soon just for you',
        photoOneUrl: ASSET_IMAGES.coupleOne,
        photoTwoUrl: ASSET_IMAGES.coupleTwo,
        flowerTitle: isBn ? 'তোমার প্রিয় টিউলিপ ফুল' : 'Your Favorite Tulips',
        flowerSubtitle: isBn
          ? 'প্রতিটি ফুলে ট্যাপ করে গোপন মেসেজ দেখো'
          : 'Click each flower to reveal a sweet message',
        flowerNotes: [
          {
            id: 'f1',
            message: isBn ? 'তুমি আমার মনটাকে ফুলের মতো ফুটিয়ে তোলো।' : 'You make my heart bloom.',
            subtext: isBn ? 'প্রতিবার তোমার মেসেজ দেখলেই' : 'Every single time your name lights up my screen',
            sticker: 'kitten',
          },
          {
            id: 'f2',
            message: isBn ? 'প্রতিদিন আমি তোমাকেই চাই।' : 'I choose you every day.',
            subtext: isBn ? 'বৃষ্টির দিনে তো আরও বেশি' : 'And twice on the rainy ones',
            sticker: 'bear',
          },
          {
            id: 'f3',
            message: isBn ? 'তোমার সাথে সবকিছুই সুন্দর লাগে।' : 'Life feels sweeter with you.',
            subtext: isBn ? 'একসাথে হাঁটলেও উৎসব মনে হয়' : 'Even grocery runs feel like little adventures',
            sticker: 'heart',
          },
          {
            id: 'f4',
            message: isBn ? 'তোমার হাসিটাই আমার সবচেয়ে প্রিয়।' : 'Your smile is my favorite view.',
            subtext: isBn ? 'মন খারাপ মুহূর্তেই ঠিক হয়ে যায়' : 'It fixes any rough day in seconds',
            sticker: 'kitten',
          },
          {
            id: 'f5',
            message: isBn ? 'তুমি যেমন আছো, তেমনই অসাধারণ।' : 'Thank you for being wonderfully you.',
            subtext: isBn ? 'নরম মনের আর ভীষণ মায়াময়' : 'Gentle, funny, and endlessly kind',
            sticker: 'music',
          },
          {
            id: 'f6',
            message: isBn ? 'আজ সন্ধ্যায় তোমার জন্য সারপ্রাইজ আছে।' : 'I saved a thousand hugs for tonight.',
            subtext: isBn ? 'সাথে তোমার প্রিয় মিষ্টি খাবার' : 'Plus your favorite dessert on the way',
            sticker: 'bear',
          },
        ],
        playlistTitle: isBn ? 'যে গানগুলো তোমার কথা মনে করায়' : 'Songs that remind me of you',
        tracks: [
          {
            id: 't1',
            title: 'Give Me Your Forever',
            artist: 'Late Night Vinyl',
            coverUrl: ASSET_IMAGES.coupleOne,
            presetMelodyId: 'warm-lullaby',
            lyrics: [
              'Stars will rise under the diamonds',
              'Stay with me here in the silence',
              'You are the calm inside my busy mind',
              'A sweeter love I know I’ll never find',
            ],
          },
          {
            id: 't2',
            title: 'Moonlit Porch',
            artist: 'Pastel Echoes',
            coverUrl: ASSET_IMAGES.coupleTwo,
            presetMelodyId: 'golden-hour',
            lyrics: [
              'Two cups of tea cooling by the door',
              'Tell me the stories I’ve heard before',
              'Your hand in mine feels just like home',
              'Wherever we go, we are never alone',
            ],
          },
        ],
        albumTitle: isBn ? 'আমাদের স্মৃতির পোলারয়েড' : 'Our Memory Polaroids',
        memoryPhotos: defaultMemories,
        envelopeLabel: isBn ? 'চিঠি খুলতে ক্লিক করো' : 'Click to open letter',
        letterSalutation: isBn ? 'আমার প্রিয় ভালোবাসা,' : 'My Dearest Love,',
        letterBody: isBn
          ? 'তুমি আমার জীবনে অদ্ভুত এক প্রশান্তি ও আলো নিয়ে এসেছো। তোমার পাশে থাকলে প্রতিটি দিনই অনেক উজ্জ্বল আর উষ্ণ মনে হয়। প্রতিটি হাসি, ছোট ছোট খুনসুটি আর সুন্দর স্মৃতির জন্য তোমাকে অসংখ্য ধন্যবাদ।'
          : 'You bring so much light into my life. Every day feels brighter and warmer with you by my side. Thank you for every smile, every quiet laugh, and every little memory we keep creating together.',
        letterSignature: isBn ? 'ইতি, তোমারই' : 'Yours Truly',
        qrCaption: isBn ? 'শুধু তোমার জন্য!!' : 'Just for you!!',
        qrSubNote: isBn ? 'একা বসে খুলো' : 'Open when alone',
      };

    case 'wedding':
      return {
        occasion: 'wedding',
        theme: 'gold',
        language,
        recipientName: isBn ? 'আমার জীবনসঙ্গী' : 'My Bride / Groom',
        senderName: isBn ? 'তোমার অর্ধাঙ্গ' : 'Your Better Half',
        lockTitle: isBn ? 'আমাদের বিয়ের কোড দাও' : 'Enter our wedding code',
        lockSubtitle: isBn ? 'আজ থেকে আমাদের চিরদিনের গল্প শুরু' : 'Today begins our forever story',
        passcodeHint: isBn ? 'বিয়ের তারিখ ও মাস (যেমন ১৮০৮)' : 'Our wedding date (e.g. 1808)',
        passcode: '1808',
        unlockScheduleEnabled: false,
        unlockAt: '',
        unlockScheduleNote: isBn ? 'শুভ মুহূর্তের অপেক্ষায়' : 'Opening on our wedding morning',
        photoOneUrl: ASSET_IMAGES.coupleOne,
        photoTwoUrl: ASSET_IMAGES.coupleTwo,
        flowerTitle: isBn ? 'বিয়ের দিনের ফুলের শুভেচ্ছা' : 'Your Bridal Bouquet Notes',
        flowerSubtitle: isBn
          ? 'প্রতিটি ফুলে ক্লিক করে ভালোবাসার বার্তা দেখো'
          : 'Tap each petal for a wedding morning wish',
        flowerNotes: [
          {
            id: 'f1',
            message: isBn
              ? 'আজ আমি আমার সবচেয়ে ভালো বন্ধুকে বিয়ে করতে যাচ্ছি।'
              : 'Today I get to marry my best friend.',
            subtext: isBn ? 'আনন্দে আমার মন ভরে আছে' : 'My hands are shaking in the happiest way',
            sticker: 'kitten',
          },
          {
            id: 'f2',
            message: isBn
              ? 'সবসময় তোমার কথা মন দিয়ে শোনার প্রতিশ্রুতি দিচ্ছি।'
              : 'I promise to always listen with an open heart.',
            subtext: isBn ? 'আর না চাইতেই চা বানিয়ে দেব' : 'And bring you tea before you even ask',
            sticker: 'bear',
          },
          {
            id: 'f3',
            message: isBn
              ? 'সব পথ ঘুরে আমি তোমার কাছেই এসে পৌঁছেছি।'
              : 'Every road we walked led me right to you.',
            subtext: isBn ? 'এই পথচলা আমার ভীষণ প্রিয়' : 'And I would walk every mile again',
            sticker: 'heart',
          },
          {
            id: 'f4',
            message: isBn
              ? 'এই দিনটি চিরদিন আমাদের স্মৃতিতে উজ্জ্বল থাকবে।'
              : 'This moment belongs to us forever.',
            subtext: isBn ? 'হাতে হাত রেখে নতুন শুরু' : 'Cannot wait to see you today',
            sticker: 'music',
          },
          {
            id: 'f5',
            message: isBn
              ? 'আমাদের ঘর সবসময় হাসি আর আনন্দে ভরে থাকবে।'
              : 'Our home will always be filled with laughter.',
            subtext: isBn ? 'আর ছোট ছোট আনন্দের মুহূর্তে' : 'And kitchen dancing together',
            sticker: 'kitten',
          },
          {
            id: 'f6',
            message: isBn ? 'আজ থেকেই আমাদের চিরদিনের শুরু।' : 'Forever starts right now.',
            subtext: isBn ? 'সবটুকু ভালোবাসা দিয়ে' : 'With all my love and all my heart',
            sticker: 'bear',
          },
        ],
        playlistTitle: isBn ? 'আমাদের বিয়ের বিশেষ গান' : 'Our Wedding Day Soundtrack',
        tracks: [
          {
            id: 't1',
            title: 'First Dance Under Fairy Lights',
            artist: 'Wedding Strings',
            coverUrl: ASSET_IMAGES.coupleTwo,
            presetMelodyId: 'starlight-waltz',
            lyrics: [
              'Every promise spoken soft and clear',
              'All of our tomorrows start right here',
              'Spinning slowly in the evening glow',
              'You are the greatest joy I’ll ever know',
            ],
          },
        ],
        albumTitle: isBn ? 'আমাদের স্মৃতির অ্যালবাম' : 'Our Journey in Photos',
        memoryPhotos: defaultMemories,
        envelopeLabel: isBn ? 'বিয়ের চিঠি খুলতে ক্লিক করো' : 'Click to open wedding morning letter',
        letterSalutation: isBn ? 'আমার প্রিয় জীবনসঙ্গী,' : 'To My Soon-to-Be Spouse,',
        letterBody: isBn
          ? 'আর কিছুক্ষণ পরেই আমরা একসাথে সারাজীবন কাটানোর প্রতিশ্রুতি নেবো। অনুষ্ঠানের ব্যস্ততা শুরু হওয়ার আগে শুধু আমাদের দুজনের জন্য এই ছোট্ট চিঠিটা লিখে রাখলাম।'
          : 'In just a few hours we will stand together and promise our lives to each other. Before the music starts and everyone gathers around, I wanted you to have one quiet moment that is only ours.',
        letterSignature: isBn ? 'সবটুকু ভালোবাসা সহ' : 'With All My Love',
        qrCaption: isBn ? 'আমাদের বিয়ের উপহার' : 'For our wedding day',
        qrSubNote: isBn ? 'অনুষ্ঠানের আগে খুলো' : 'Open before the ceremony',
      };

    case 'custom':
      return {
        occasion: 'custom',
        theme: 'sage',
        language,
        recipientName: isBn ? 'বিশেষ একজন' : 'Someone Special',
        senderName: isBn ? 'ভালোবাসা সহ' : 'With Love',
        lockTitle: isBn ? 'গোপন কোডটি দাও' : 'Enter your secret code',
        lockSubtitle: isBn ? 'তোমার জন্য যত্ন করে তৈরি একটি উপহার' : 'A keepsake made thoughtfully for you',
        passcodeHint: isBn ? '২০২৬ দিয়ে চেষ্টা করো' : 'Try 2026',
        passcode: '2026',
        unlockScheduleEnabled: false,
        unlockAt: '',
        unlockScheduleNote: isBn ? 'নির্ধারিত সময়ের অপেক্ষায়' : 'Unlocking at your special moment',
        photoOneUrl: ASSET_IMAGES.coupleOne,
        photoTwoUrl: ASSET_IMAGES.coupleTwo,
        flowerTitle: isBn ? 'শুভেচ্ছার ফুলের তোড়া' : 'A Bouquet of Wishes',
        flowerSubtitle: isBn
          ? 'প্রতিটি ফুলে ক্লিক করে শুভেচ্ছা পড়ো'
          : 'Click each flower to reveal a heartfelt note',
        flowerNotes: [
          {
            id: 'f1',
            message: isBn
              ? 'তোমার সাফল্যে আমি ভীষণ গর্বিত!'
              : 'So proud of everything you have achieved!',
            subtext: isBn ? 'তোমার পরিশ্রম সার্থক হয়েছে' : 'Your hard work shines brighter every day',
            sticker: 'kitten',
          },
          {
            id: 'f2',
            message: isBn
              ? 'সবার মাঝে ভালোবাসা ও উষ্ণতা ছড়িয়ে দেওয়ার জন্য ধন্যবাদ।'
              : 'Thank you for bringing warmth wherever you go.',
            subtext: isBn ? 'তোমাকে কাছে পাওয়া ভাগ্যের ব্যাপার' : 'Everyone around you feels lucky to know you',
            sticker: 'bear',
          },
          {
            id: 'f3',
            message: isBn
              ? 'আগামী দিনগুলো আনন্দে ভরে উঠুক।'
              : 'May this next chapter bring endless joy.',
            subtext: isBn ? 'শান্ত ও সুন্দর সকাল কাটুক' : 'And peaceful mornings with good coffee',
            sticker: 'heart',
          },
          {
            id: 'f4',
            message: isBn
              ? 'তুমি আমাদের কাছে কতটা প্রিয় তা কখনো ভুলো না।'
              : 'Never forget how deeply you are appreciated.',
            subtext: isBn ? 'আজ ও প্রতিদিন' : 'Today and every single day after',
            sticker: 'music',
          },
          {
            id: 'f5',
            message: isBn
              ? 'প্রতিটি বড় স্বপ্নের পথে সাহসী হও।'
              : 'Wishing you courage for every big dream.',
            subtext: isBn ? 'আমি সবসময় তোমার পাশে আছি' : 'I will always be cheering in your corner',
            sticker: 'kitten',
          },
          {
            id: 'f6',
            message: isBn ? 'আজকের দিনটা মন ভরে উদযাপন করো!' : 'Celebrate yourself today—you earned it!',
            subtext: isBn ? 'অনেক ভালোবাসা ও শুভেচ্ছা' : 'Sending the biggest hug through this screen',
            sticker: 'bear',
          },
        ],
        playlistTitle: isBn ? 'বিশেষ দিনের সুর' : 'Melodies for your milestone',
        tracks: [
          {
            id: 't1',
            title: 'Golden Afternoon',
            artist: 'Keepsake Studio',
            coverUrl: ASSET_IMAGES.coupleOne,
            presetMelodyId: 'golden-hour',
            lyrics: [
              'Look how far you have come today',
              'Let the gentle music lead the way',
              'Every step was worth the climb',
              'Celebrate this shining moment in time',
            ],
          },
        ],
        albumTitle: isBn ? 'প্রিয় মুহূর্তগুলো' : 'Milestone Moments',
        memoryPhotos: defaultMemories,
        envelopeLabel: isBn ? 'চিঠি খুলতে ক্লিক করো' : 'Click to open your letter',
        letterSalutation: isBn ? 'প্রিয় মানুষ,' : 'Dear Friend,',
        letterBody: isBn
          ? 'তোমাকে কতটা ভালোবাসি আর সম্মান করি তা মনে করিয়ে দিতেই এই ছোট্ট ডিজিটাল গিফট বক্সটা বানালাম।'
          : 'I put together this tiny digital gift box so you can always revisit how celebrated and loved you are.',
        letterSignature: isBn ? 'অনেক শুভেচ্ছা সহ' : 'Warmest Wishes',
        qrCaption: isBn ? 'তোমার জন্য সারপ্রাইজ!' : 'A special surprise!',
        qrSubNote: isBn ? 'একা বসে খুলো' : 'Open when alone',
      };

    case 'birthday':
    default:
      return {
        occasion: 'birthday',
        theme: 'rose',
        language,
        recipientName: isBn ? 'জন্মদিনের তারা' : 'Birthday Star',
        senderName: isBn ? 'তোমারই' : 'Yours Truly',
        lockTitle: isBn ? 'আমাদের সিক্রেট কোড দাও' : 'Enter our secret code',
        lockSubtitle: isBn
          ? 'শুধু আমাদের জন্য তৈরি ছোট্ট একটি পৃথিবী'
          : 'A little world created just for us',
        passcodeHint: isBn ? '১৪০২ দিয়ে দেখো (অথবা বিশেষ তারিখ)' : 'Try 1402 (or your special date)',
        passcode: '1402',
        unlockScheduleEnabled: false,
        unlockAt: '',
        unlockScheduleNote: isBn ? 'রাত ১২টায় জন্মদিনের সারপ্রাইজ খুলবে!' : 'Opens right on your birthday moment!',
        photoOneUrl: ASSET_IMAGES.coupleOne,
        photoTwoUrl: ASSET_IMAGES.coupleTwo,
        flowerTitle: isBn ? 'তোমার প্রিয় টিউলিপ ফুল' : 'Your Favorite Tulips',
        flowerSubtitle: isBn
          ? 'প্রতিটি ফুলে ক্লিক করে মজার নোট পড়ো'
          : 'Click each flower to reveal a sweet message',
        flowerNotes: [
          {
            id: 'f1',
            message: isBn ? 'তুমি আমার মনটাকে ফুলের মতো ফুটিয়ে তোলো।' : 'You make my heart bloom.',
            subtext: isBn ? 'নতুন বছরটা অনেক সুন্দর কাটুক' : 'Wishing you the brightest year around the sun',
            sticker: 'kitten',
          },
          {
            id: 'f2',
            message: isBn ? 'প্রতিদিন আমি তোমাকেই বেছে নিই।' : 'I choose you every day.',
            subtext: isBn ? 'তোমার হাসির জন্য কৃতজ্ঞ' : 'Grateful for another year of your smile',
            sticker: 'bear',
          },
          {
            id: 'f3',
            message: isBn ? 'তোমার সাথে জীবনটা অনেক সুন্দর।' : 'Life feels sweeter with you.',
            subtext: isBn ? 'তোমার সব জন্মদিনের ইচ্ছা পূরণ হোক' : 'May every birthday wish come true gently',
            sticker: 'heart',
          },
          {
            id: 'f4',
            message: isBn ? 'তুমি আমার সবচেয়ে প্রিয় অ্যাডভেঞ্চার।' : 'You are my favorite adventure.',
            subtext: isBn ? 'একসাথে আরও অনেক ঘুরতে চাই' : 'Cannot wait for all our upcoming trips',
            sticker: 'kitten',
          },
          {
            id: 'f5',
            message: isBn ? 'এত ভালো মানুষ হওয়ার জন্য ধন্যবাদ।' : 'Thank you for being wonderfully kind.',
            subtext: isBn ? 'তোমার জন্যই পৃথিবীটা সুন্দর' : 'The world is softer with you in it',
            sticker: 'music',
          },
          {
            id: 'f6',
            message: isBn ? 'শুভ জন্মদিন, আমার প্রিয় মানুষ!' : 'Happy Birthday, my favorite person!',
            subtext: isBn ? 'চোখ বন্ধ করে সুন্দর একটি উইশ করো' : 'Make a wish and blow out the candles',
            sticker: 'bear',
          },
        ],
        playlistTitle: isBn ? 'যে গানগুলো তোমার কথা মনে করায়' : 'Songs that remind me of you',
        tracks: [
          {
            id: 't1',
            title: 'Birthday Music Box',
            artist: 'Written for You',
            coverUrl: ASSET_IMAGES.coupleOne,
            presetMelodyId: 'birthday-chime',
            lyrics: [
              'Stars will rise under the diamonds',
              'Stay with me here in the silence',
              'Another year of laughter and light',
              'Happy birthday to the one who makes life bright',
            ],
          },
          {
            id: 't2',
            title: 'Give Me Your Forever',
            artist: 'Acoustic Memories',
            coverUrl: ASSET_IMAGES.coupleTwo,
            presetMelodyId: 'warm-lullaby',
            lyrics: [
              'Every photograph tells our story',
              'Golden afternoons and late-night talks',
              'Save a dance for tonight under the lights',
              'May this year be your sweetest yet',
            ],
          },
        ],
        albumTitle: isBn ? 'আমাদের স্মৃতির পোলারয়েড' : 'Our Memory Polaroids',
        memoryPhotos: defaultMemories,
        envelopeLabel: isBn ? 'চিঠি খুলতে ক্লিক করো' : 'Click to open letter',
        letterSalutation: isBn ? 'আমার প্রিয়তম,' : 'My Dearest Love,',
        letterBody: isBn
          ? 'শুভ জন্মদিন!! তুমি আমার সূর্যের আলো, আমার সবচেয়ে প্রিয় হাসি আর আমার শান্তির জায়গা। আজ এবং প্রতিদিন তুমি অনুভব করো যে তোমাকে কতটা ভালোবাসা হয়।\n\nআমার দিনগুলোকে উষ্ণতা, মজার গল্প আর অসাধারণ স্মৃতি দিয়ে ভরিয়ে দেওয়ার জন্য ধন্যবাদ। তোমার আগামী বছরটা আনন্দ, স্বপ্ন আর ভালোবাসায় ভরে উঠুক।'
          : 'Happy Birthday!! You are my sunshine, my favorite laugh, and my most peaceful place. Today and every day, I hope you feel how deeply cherished you are.\n\nThank you for filling my days with warmth, silly jokes, and unforgettable memories. Wishing you a year overflowing with gentle joy and everything that makes your eyes light up.',
        letterSignature: isBn ? 'তোমারই' : 'Yours Truly',
        qrCaption: isBn ? 'শুভ জন্মদিন!!' : 'Happy birthday!!',
        qrSubNote: isBn ? 'একা বসে খুলো' : 'Open when alone',
      };
  }
}

export const DEMO_GIFTS: Record<string, GiftConfig> = {
  'demo-welcome': {
    ...createOccasionTemplate('custom', 'bn'),
    id: 'demo-welcome',
    theme: 'gold',
    lockTitle: 'গোপন কোডটি দাও',
    lockSubtitle: 'তোমার জন্য যত্ন করে তৈরি একটি চিরকুট',
    passcodeHint: '১৪০২ দিয়ে দেখো',
    passcode: '1402',
  },
  'demo-birthday': {
    ...createOccasionTemplate('birthday', 'en'),
    id: 'demo-birthday',
  },
  'demo-anniversary': {
    ...createOccasionTemplate('anniversary', 'en'),
    id: 'demo-anniversary',
  },
  'demo-love': {
    ...createOccasionTemplate('love', 'en'),
    id: 'demo-love',
  },
};
