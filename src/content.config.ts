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
  /** Shown on the start screen and above the doorway. */
  title: "The Museum of Us",
  startSubtitle: "The Museum of Us",
  enterLabel: "Enter",

  /**
   * The photos, in the order they hang down the hall. Left and right walls
   * alternate; the hero photo hangs last, on the wall beside the doorway.
   * Empty until his photos arrive: the hall then shows empty frames, which is
   * the greybox, and never ships.
   */
  photos: [] as Photo[],

  /** Shown above the doorway to the second room. */
  doorwaySign: {
    kicker: "THE NEXT ROOM",
    title: "Our little forever",
  },

  /** Shown above the envelope in the second room. */
  letterSign: {
    kicker: "OPEN YOUR HEART",
    title: "A letter for you",
  },

  /** The "do you love me?" ladder. Measured from the reference, do not round. */
  question: {
    steps: [
      { text: "Do you love me? \u2764\uFE0F", yesW: 16.8, yesH: 16.9, noW: 16.8, noH: 16.5 },
      { text: "Wait\u2026 are you sure? \u{1F97A}", yesW: 24.1, yesH: 21.0, noW: 12.4, noH: 14.2 },
      { text: "nah that's not right\u2026", yesW: 32.0, yesH: 25.4, noW: 9.3, noH: 11.6 },
      { text: "try again \u{1F62D}", yesW: 40.5, yesH: 29.9, noW: 7.2, noH: 9.2 },
      { text: "be serious\u2026", yesW: 48.4, yesH: 32.1, noW: 6.2, noH: 8.0 },
      { text: "okay now you're just playing\u2026", yesW: 56.2, yesH: 35.1, noW: 5.0, noH: 7.0 },
      { text: "okay last chance\u2026", yesW: 72.2, yesH: 36.7, noW: 4.1, noH: 6.0 },
    ] as QuestionStep[],
    yesLabel: "YES",
    noLabel: "NO",
    afterTitle: "I love you more! \u2661",
    afterSubtitle: "Every little moment, every lifetime.",
    continueLabel: "CONTINUE",
  },

  /** The letter. His own words replace this if he sends them. */
  letter: {
    kicker: "A LITTLE PIECE OF FOREVER",
    title: "To my favorite person.",
    salutation: "My love,",
    paragraphs: [
      "If I could keep one thing from this world, it would be the feeling of being with you. The little laughs, the quiet moments, the way even an ordinary day becomes a memory when you are there.",
      "This museum is not just a collection of pictures. It is a reminder of everything I treasure about us, and everything I still hope we get to experience together.",
      "No matter where life takes us, I hope we never stop choosing each other.",
      "In every lifetime, I would find my way back to you.",
    ],
    /** Filled at GATE 1. Empty means no signature line is drawn. */
    signature: "",
    backLabel: "Back to our museum",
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

  /** Password gate, asked at GATE 1. Empty means the site opens on the button. */
  password: "",
} as const;

export type Content = typeof content;
