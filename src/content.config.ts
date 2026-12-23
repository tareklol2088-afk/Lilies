/**
 * Everything that is content lives here: photos, order, wording, the letter,
 * the question, the colours and the music. Nothing else in the code needs
 * editing to change what the museum says.
 */

export type Photo = {
  /** File name stem, e.g. "p01". Files live in /photos/. */
  id: string;
  /** Long-side 2048 WebP. */
  src: string;
  /** Long-side 1024 WebP, used on phones. */
  srcSmall: string;
  /** Tiny blurred WebP shown while the photo streams in. */
  blur: string;
  /** Intrinsic size of the original, used to keep its own aspect ratio. */
  width: number;
  height: number;
  /** Small italic line above the sentence. */
  title: string;
  /** The sentence under the title. */
  caption: string;
  /** The one big photo at the end of the hall, in front of the bouquet scene. */
  hero?: boolean;
};

export type QuestionStep = {
  text: string;
  /** Percent of the screen's inner width. */
  yesW: number;
  /** Percent of the screen's inner height. */
  yesH: number;
  noW: number;
  noH: number;
};

export const colors = {
  wallSide: "#BEAEA3",
  floor: "#F7E7D8",
  endWallLit: "#7A2347",
  endWallDeep: "#631835",
  endWallShadow: "#390B1B",
  ceiling: "#130D12",
  gold: "#B8862F",
  goldHighlight: "#F9E7C0",
  carpet: "#E04766",
  carpetLight: "#EB4C72",
  room2Floor: "#874955",
  questionScreen: "#FCE6EE",
  yes: "#6FCC9F",
  no: "#D94A5A",
  continue: "#9B3558",
  questionText: "#6B1D3C",
  paper: "#FCF1E1",
  ink: "#1E1216",
  captionBg: "#241722",
  captionInk: "#F7EDE6",
  fade: "#1A0E16",
} as const;

export const hall = {
  /** Metres. 1 unit = 1 m. */
  width: 11,
  height: 5,
  bay: 5.5,
  endRun: 4,
  columnSize: 0.45,
  skirting: 0.18,
  doorwayWidth: 1.9,
  doorwayHeight: 2.7,
};

export const content = {
  /** Everything below is Arabic: the whole experience is in Arabic. */
  title: "متحفنا",
  startSubtitle: "متحفنا",
  enterLabel: "دخول",

  /**
   * The photos, in the order they hang down the hall. Left and right walls
   * alternate; the hero photo hangs last, on the wall beside the doorway.
   * Empty until his photos arrive: the hall then shows empty frames, which is
   * the greybox, and never ships.
   */
  photos: [] as Photo[],

  /**
   * The black card in the hero frame, in front of the bouquet scene. Drawn as
   * type, not an image, so it stays crisp at any size.
   */
  heroCard: {
    text: "فاضل أيام قليلة",
    /** ISO date the card counts down to. Empty means no live counter. */
    countTo: "",
    /** Shown after the count reaches zero, when countTo is set. */
    todayText: "النهارده اليوم",
  },

  /** Shown above the doorway to the second room. */
  doorwaySign: {
    kicker: "الغرفة اللي بعدها",
    title: "إلى الأبد بتاعنا",
  },

  /** Shown above the envelope in the second room. */
  letterSign: {
    kicker: "افتحي قلبك",
    title: "رسالة ليكي",
  },

  /** The "do you love me?" ladder. Measured from the reference, do not round. */
  question: {
    steps: [
      { text: "بتحبني؟ \u2764\uFE0F", yesW: 16.8, yesH: 16.9, noW: 16.8, noH: 16.5 },
      { text: "استني\u2026 متأكدة؟ \u{1F97A}", yesW: 24.1, yesH: 21.0, noW: 12.4, noH: 14.2 },
      { text: "لأ ده مش صح\u2026", yesW: 32.0, yesH: 25.4, noW: 9.3, noH: 11.6 },
      { text: "جرّبي تاني \u{1F62D}", yesW: 40.5, yesH: 29.9, noW: 7.2, noH: 9.2 },
      { text: "كوني جدّية\u2026", yesW: 48.4, yesH: 32.1, noW: 6.2, noH: 8.0 },
      { text: "خلاص بقى بتتمنّعي\u2026", yesW: 56.2, yesH: 35.1, noW: 5.0, noH: 7.0 },
      { text: "آخر فرصة\u2026", yesW: 72.2, yesH: 36.7, noW: 4.1, noH: 6.0 },
    ] as QuestionStep[],
    yesLabel: "أيوه",
    noLabel: "لأ",
    afterTitle: "أنا بحبك أكتر! \u2661",
    afterSubtitle: "كل لحظة صغيرة، كل عمر.",
    continueLabel: "كمّلي",
  },

  /** The letter. His own words replace this if he sends them. */
  letter: {
    kicker: "قطعة صغيرة من الأبد",
    title: "لأغلى واحدة عندي.",
    salutation: "حبيبتي،",
    /** The body arrives from him, in Arabic. Empty until then: nothing renders. */
    paragraphs: [] as string[],
    /** The line above the signature, e.g. "دائمًا لكِ". Empty draws no line. */
    signatureLead: "",
    /** His signature. Empty means no signature line is drawn. */
    signature: "",
    backLabel: "ارجعي لمتحفنا",
  },

  /** Nothing plays until a file is listed here. */
  music: { src: "", volume: 0.5 },

  /**
   * The two characters. `model` stays empty until the real rigged files exist;
   * the greybox stand-in is development-only and refuses to build for production.
   */
  actors: {
    him: { model: "", height: 1.75 },
    her: { model: "", height: 1.63 },
    /** Bouquet sits in his hand from the start of the gift scene. */
    bouquet: "",
  },

  /**
   * The gate in front of everything. Empty means the site opens on the button.
   * A browser-side check only keeps out a casual tap; it is not real protection.
   */
  password: "2026/1/1",
  /** Shown above the password field. */
  passwordLabel: "اكتبي التاريخ",
  passwordError: "مش ده، جرّبي تاني.",
} as const;

export type Content = typeof content;
