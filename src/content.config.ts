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
  /** Small italic line above the sentence. Empty means no line is drawn. */
  title: string;
  /** His own words, verbatim. Empty means no caption box appears at all. */
  caption: string;
  /** Relative hang size, 1 = normal. Used to hang a small piece small. */
  scale?: number;
  /** The one big photo at the end of the hall, in front of the bouquet scene. */
  hero?: boolean;
};

export const content = {
  /** Everything below is Arabic: the whole experience is in Arabic. */
  title: "متحفنا",
  startSubtitle: "متحفنا",
  enterLabel: "دخول",

  /**
   * The photos, in the order they hang down the hall. Left and right walls
   * alternate (1 left, 2 right, 3 left…).
   * The first one is behind the bouquet scene. Files are in public/photos/,
   * which git ignores on purpose: they are private.
   */
  photos: [
    { id: "p09", src: "photos/p09-native.webp", srcSmall: "photos/p09-1024.webp", blur: "photos/p09-blur.webp", width: 1280, height: 639, title: "",
      caption: "شكلك وانتي صغيره بجد تحفه اوي" },
    { id: "p01", src: "photos/p01-native.webp", srcSmall: "photos/p01-1024.webp", blur: "photos/p01-blur.webp", width: 720, height: 1280, title: "", caption: "" },
    { id: "p11", src: "photos/p11-native.webp", srcSmall: "photos/p11-1024.webp", blur: "photos/p11-blur.webp", width: 1280, height: 720, title: "", caption: "" },
    { id: "p02", src: "photos/p02-native.webp", srcSmall: "photos/p02-1024.webp", blur: "photos/p02-blur.webp", width: 828, height: 1108, title: "", caption: "الضحكة دي بجد حبيتها اوي اوي" },
    { id: "p03", src: "photos/p03-native.webp", srcSmall: "photos/p03-1024.webp", blur: "photos/p03-blur.webp", width: 960, height: 1280, title: "",
      caption: "فرحتك بالكليه دي بالنسبالي كانت حققت كل حاجه حلوه كنت عايزها" },
    { id: "p04", src: "photos/p04-native.webp", srcSmall: "photos/p04-1024.webp", blur: "photos/p04-blur.webp", width: 720, height: 1280, title: "", 
      caption: "دي صورة وأنتِ مبسوطه فيها بإنجاز أختك" },
    { id: "p05", src: "photos/p05-native.webp", srcSmall: "photos/p05-1024.webp", blur: "photos/p05-blur.webp", width: 720, height: 1152, title: "", caption: "الضحكه دي بحبها اوي" },
    { id: "p06", src: "photos/p06-native.webp", srcSmall: "photos/p06-1024.webp", blur: "photos/p06-blur.webp", width: 1280, height: 960, title: "", caption: "عيونك مدوباني" },
    { id: "p07", src: "photos/p07-native.webp", srcSmall: "photos/p07-1024.webp", blur: "photos/p07-blur.webp", width: 960, height: 1280, title: "", caption: "هه مقدرتش امسك نفسي" },
    { id: "p08", src: "photos/p08-native.webp", srcSmall: "photos/p08-1024.webp", blur: "photos/p08-blur.webp", width: 960, height: 1280, title: "", caption: "" },
    { id: "p10", src: "photos/p10-native.webp", srcSmall: "photos/p10-1024.webp", blur: "photos/p10-blur.webp", width: 1108, height: 828, title: "", caption: "الصورة دي بحبها اوي بجد" },
    { id: "p12", src: "photos/p12-native.webp", srcSmall: "photos/p12-1024.webp", blur: "photos/p12-blur.webp", width: 960, height: 1280, title: "", caption: "" },
  ] as Photo[],

  /**
   * The black card on the landing screen.
   */
  heroCard: {
    text: "فاضل أيام قليلة",
    /** Shown under his line, exactly as he writes it. */
    dateText: "1/1/2026",
    /** ISO date the card counts down to. Empty means no live counter. */
    countTo: "",
    /** Shown after the count reaches zero, when countTo is set. */
    todayText: "النهارده اليوم",
  },

  /** Shown above the doorway to the second room. */
  doorwaySign: {
    kicker: "الأوضة الجاية",
    title: "عمرنا اللي جاي",
  },

  /** Subtitles of the bouquet scene, in order. Empty hides a line. */
  gift: { offer: "جبتلك حاجة…", take: "ليكي إنتي.", always: "ليكي على طول. ♡" },

  /**
   * The question screen. Each press on "no" moves to the next line, makes "yes"
   * bigger and "no" smaller; the sizes come from the reference video and live in
   * museum-forever.js (STEP_SIZES). Keep exactly seven steps.
   */
  question: {
    steps: ["بتحبيني؟ ❤️", "استني… متأكدة؟ 🥺", "لأ مش كده خالص…", "جرّبي تاني 😭", "اتكلمي جد بقى…", "إنتي بتهزري صح؟…", "آخر فرصة…"],
    yes: "أيوه",
    no: "لأ",
    loveTitle: "وأنا بحبك أكتر! ♡",
    loveSub: "في كل لحظة، والعمر كله.",
    next: "كمّلي",
    /** The black sign beside the envelope. */
    signSmall: "افتحي قلبك",
    sign: "رسالة ليكي",
    rtl: true,
  },

  /** The letter. His own words replace this if he sends them. */
  letter: {
    kicker: "حتة صغيرة من العمر كله",
    title: "ليكي إنتي",
    salutation: "حبيبتي،",
    paragraphs: [
      "أنا بحبك. وكل يوم بيعدي بتأكد من ده أكتر.",
      "عمرنا ما هنسيب بعض تاني. اللي فات علّمني إن مكاني جنبك، ومش هسيبه.",
      "هنفضل سوا، في الحلو وفي الصعب، ومهما المسافة كانت بينا.",
      "ومستني اليوم اللي هنتقابل فيه. اليوم اللي أشوفك فيه قدامي بجد، مش في صورة.",
      "لحد ما ييجي اليوم ده، المكان ده بتاعنا. كل ما أوحشك، ادخلي وهتلاقيني مستنيكي.",
      "بحبك.",
    ] as string[],
    /** The line above the signature. Empty draws no line. */
    signatureLead: "",
    /** His name, at the end. */
    signature: "طارق",
    backLabel: "ارجعي لمتحفنا",
  },

  /** Nothing plays until a file is listed here. */
  music: { src: "", volume: 0.5 },

  /** Who the visitor plays: she walks, he waits for her with the flowers. */
  lead: "her",

  /** Metres. */
  heights: { him: 1.74, her: 1.62 },

  /** One-time hints along the way. */
  hints: {
    solo: "روحيله… دوسي على الأرض جنبه",
    together: "دوسي على أي صورة… والباب في الآخر",
    next: "الصورة الجاية",
    door: "يلا على الباب",
    free: "المكان بتاعكم… اتمشوا براحتكم",
  },

} as const;

export type Content = typeof content;
