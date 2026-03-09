import type { MorphemeTile, Morpheme, Language } from "./types";

// Language constants
const LATIN: Language = { code: "la", name: "Latin", family: "Romance" };
const GREEK: Language = { code: "grc", name: "Ancient Greek", family: "Hellenic" };
const OLD_ENGLISH: Language = { code: "ang", name: "Old English", family: "Germanic" };
const OLD_FRENCH: Language = { code: "fro", name: "Old French", family: "Romance" };

// Helper to build a morpheme
function m(
  id: string,
  form: string,
  type: Morpheme["type"],
  origin: Language,
  meaning: string,
  productivity: number,
  examples: string[],
  rarity: MorphemeTile["rarity"]
): MorphemeTile {
  return {
    morpheme: { id, form, type, origin_language: origin, meaning, productivity, example_words: examples },
    rarity,
  };
}

// ============================================================
// COMMON (~50%) — the workhorses
// ============================================================
const COMMON: MorphemeTile[] = [
  // Prefixes
  m("pre-un", "un-", "prefix", OLD_ENGLISH, "not; reversal", 0.95, ["undo", "unhappy", "unwise", "unclear", "unrest"], "common"),
  m("pre-re", "re-", "prefix", LATIN, "again; back", 0.95, ["return", "rebuild", "review", "restore", "rewrite"], "common"),
  m("pre-dis", "dis-", "prefix", LATIN, "apart; not", 0.9, ["disconnect", "disagree", "displace", "dismiss", "distrust"], "common"),
  m("pre-pre", "pre-", "prefix", LATIN, "before", 0.9, ["preview", "predict", "prepare", "precede", "prevent"], "common"),
  m("pre-mis", "mis-", "prefix", OLD_ENGLISH, "wrongly; badly", 0.85, ["mistake", "mislead", "misfire", "misplace", "misread"], "common"),
  m("pre-over", "over-", "prefix", OLD_ENGLISH, "excessive; above", 0.85, ["overflow", "overlook", "overcome", "overwork", "overthrow"], "common"),
  m("pre-out", "out-", "prefix", OLD_ENGLISH, "surpassing; external", 0.8, ["outrun", "outgrow", "outside", "outcast", "output"], "common"),
  m("pre-in", "in-", "prefix", LATIN, "not; into", 0.9, ["invisible", "inject", "include", "insane", "incorrect"], "common"),
  m("pre-sub", "sub-", "prefix", LATIN, "under; below", 0.85, ["submarine", "subtract", "subject", "submerge", "suburb"], "common"),
  m("pre-inter", "inter-", "prefix", LATIN, "between; among", 0.85, ["interact", "international", "interrupt", "interval", "interject"], "common"),

  // Roots
  m("rt-duct", "-duct-", "root", LATIN, "lead", 0.8, ["conduct", "deduct", "induct", "produce", "reduce"], "common"),
  m("rt-scrib", "-scrib-", "root", LATIN, "write", 0.8, ["describe", "inscribe", "prescribe", "subscribe", "script"], "common"),
  m("rt-port", "-port-", "root", LATIN, "carry", 0.85, ["transport", "import", "export", "report", "support"], "common"),
  m("rt-spect", "-spect-", "root", LATIN, "look; see", 0.8, ["inspect", "respect", "spectacle", "suspect", "prospect"], "common"),
  m("rt-mit", "-mit-", "root", LATIN, "send", 0.8, ["transmit", "admit", "permit", "submit", "emit"], "common"),
  m("rt-vers", "-vers-", "root", LATIN, "turn", 0.8, ["reverse", "convert", "universe", "diverse", "adverse"], "common"),

  // Suffixes
  m("suf-tion", "-tion", "suffix", LATIN, "act or state of", 0.95, ["action", "creation", "nation", "position", "relation"], "common"),
  m("suf-able", "-able", "suffix", LATIN, "capable of", 0.95, ["readable", "breakable", "comfortable", "reliable", "notable"], "common"),
  m("suf-ness", "-ness", "suffix", OLD_ENGLISH, "state or quality", 0.95, ["kindness", "darkness", "sadness", "weakness", "goodness"], "common"),
  m("suf-ment", "-ment", "suffix", LATIN, "result or means of", 0.9, ["movement", "judgment", "agreement", "treatment", "statement"], "common"),
  m("suf-ful", "-ful", "suffix", OLD_ENGLISH, "full of", 0.9, ["beautiful", "hopeful", "grateful", "powerful", "wonderful"], "common"),
  m("suf-less", "-less", "suffix", OLD_ENGLISH, "without", 0.9, ["helpless", "careless", "endless", "fearless", "homeless"], "common"),
  m("suf-ly", "-ly", "suffix", OLD_ENGLISH, "in the manner of", 0.95, ["quickly", "kindly", "slowly", "bravely", "rarely"], "common"),
  m("suf-er", "-er", "suffix", OLD_ENGLISH, "one who; more", 0.95, ["teacher", "worker", "stronger", "builder", "faster"], "common"),
  m("suf-ing", "-ing", "suffix", OLD_ENGLISH, "ongoing action", 0.95, ["running", "thinking", "building", "reading", "writing"], "common"),

  // Germanic roots
  m("rt-wright", "-wright", "root", OLD_ENGLISH, "maker; worker", 0.5, ["playwright", "wheelwright", "shipwright", "wainwright"], "common"),
  m("rt-ward", "-ward", "suffix", OLD_ENGLISH, "in the direction of", 0.7, ["forward", "backward", "upward", "inward", "homeward"], "common"),
];

// ============================================================
// UNCOMMON (~35%)
// ============================================================
const UNCOMMON: MorphemeTile[] = [
  // Prefixes
  m("pre-anti", "anti-", "prefix", GREEK, "against", 0.85, ["antiwar", "antidote", "antibody", "antithesis", "antisocial"], "uncommon"),
  m("pre-auto", "auto-", "prefix", GREEK, "self", 0.8, ["automobile", "autopilot", "autobiography", "autograph", "autonomy"], "uncommon"),
  m("pre-trans", "trans-", "prefix", LATIN, "across; beyond", 0.85, ["transport", "transform", "translate", "transcend", "transmit"], "uncommon"),
  m("pre-super", "super-", "prefix", LATIN, "above; beyond", 0.8, ["supernatural", "supervise", "superfluous", "superior", "supercharge"], "uncommon"),
  m("pre-contra", "contra-", "prefix", LATIN, "against; opposite", 0.7, ["contradict", "contrast", "contrary", "contravene", "contraband"], "uncommon"),
  m("pre-mono", "mono-", "prefix", GREEK, "one; single", 0.75, ["monopoly", "monologue", "monotone", "monolith", "monarchy"], "uncommon"),
  m("pre-poly", "poly-", "prefix", GREEK, "many", 0.75, ["polygon", "polyglot", "polymer", "polyphonic", "polytechnic"], "uncommon"),
  m("pre-ex", "ex-", "prefix", LATIN, "out of; former", 0.85, ["export", "exclude", "exclaim", "extract", "exile"], "uncommon"),
  m("pre-fore", "fore-", "prefix", OLD_ENGLISH, "before; front", 0.6, ["foresee", "forehead", "forecast", "forearm", "forebode"], "uncommon"),
  m("pre-with", "with-", "prefix", OLD_ENGLISH, "against; back", 0.3, ["withdraw", "withstand", "withhold", "wither"], "uncommon"),

  // Roots
  m("rt-graph", "-graph-", "root", GREEK, "write; record", 0.8, ["photograph", "telegraph", "biography", "autograph", "graphite"], "uncommon"),
  m("rt-log", "-log-", "root", GREEK, "word; study; reason", 0.85, ["biology", "dialogue", "logic", "monologue", "prologue"], "uncommon"),
  m("rt-morph", "-morph-", "root", GREEK, "form; shape", 0.7, ["metamorphosis", "morphology", "amorphous", "polymorphic", "anthropomorphic"], "uncommon"),
  m("rt-path", "-path-", "root", GREEK, "feeling; suffering", 0.75, ["sympathy", "empathy", "pathology", "apathy", "pathos"], "uncommon"),
  m("rt-chron", "-chron-", "root", GREEK, "time", 0.7, ["chronicle", "chronic", "chronology", "synchronize", "anachronism"], "uncommon"),
  m("rt-cred", "-cred-", "root", LATIN, "believe", 0.7, ["credit", "credible", "creed", "incredible", "credential"], "uncommon"),
  m("rt-fac", "-fac-", "root", LATIN, "make; do", 0.75, ["factory", "manufacture", "artifact", "facilitate", "faculty"], "uncommon"),
  m("rt-rupt", "-rupt-", "root", LATIN, "break", 0.7, ["interrupt", "erupt", "corrupt", "rupture", "disrupt"], "uncommon"),
  m("rt-voc", "-voc-", "root", LATIN, "voice; call", 0.7, ["vocal", "invoke", "advocate", "vocabulary", "provoke"], "uncommon"),
  m("rt-monger", "-monger", "root", OLD_ENGLISH, "dealer; seller", 0.4, ["fishmonger", "warmonger", "ironmonger", "cheesemonger", "rumormonger"], "uncommon"),

  // Suffixes
  m("suf-ous", "-ous", "suffix", LATIN, "full of; having", 0.85, ["dangerous", "famous", "curious", "nervous", "generous"], "uncommon"),
  m("suf-ive", "-ive", "suffix", LATIN, "tending to", 0.85, ["active", "creative", "massive", "explosive", "decisive"], "uncommon"),
  m("suf-ist", "-ist", "suffix", GREEK, "one who practices", 0.85, ["artist", "scientist", "pianist", "cyclist", "novelist"], "uncommon"),
  m("suf-ism", "-ism", "suffix", GREEK, "doctrine; practice", 0.85, ["capitalism", "realism", "heroism", "organism", "criticism"], "uncommon"),
  m("suf-ize", "-ize", "suffix", GREEK, "to make; to become", 0.9, ["organize", "realize", "memorize", "energize", "criticize"], "uncommon"),
  m("suf-ology", "-ology", "suffix", GREEK, "study of", 0.8, ["biology", "geology", "mythology", "psychology", "zoology"], "uncommon"),
  m("suf-dom", "-dom", "suffix", OLD_ENGLISH, "state; realm", 0.7, ["kingdom", "freedom", "boredom", "wisdom", "stardom"], "uncommon"),
  m("suf-ship", "-ship", "suffix", OLD_ENGLISH, "state; office; skill", 0.7, ["friendship", "leadership", "hardship", "scholarship", "citizenship"], "uncommon"),
  m("suf-ish", "-ish", "suffix", OLD_ENGLISH, "resembling; somewhat", 0.8, ["childish", "foolish", "reddish", "smallish", "bookish"], "uncommon"),
];

// ============================================================
// RARE (~15%)
// ============================================================
const RARE: MorphemeTile[] = [
  // Prefixes
  m("pre-epi", "epi-", "prefix", GREEK, "upon; above", 0.5, ["epidemic", "epitaph", "epicenter", "episode", "epitome"], "rare"),
  m("pre-meta", "meta-", "prefix", GREEK, "beyond; about itself", 0.65, ["metaphor", "metabolism", "metaphysics", "metamorphosis", "metanarrative"], "rare"),
  m("pre-hyper", "hyper-", "prefix", GREEK, "excessive; above", 0.7, ["hyperactive", "hyperbole", "hypertension", "hyperlink", "hypersensitive"], "rare"),
  m("pre-neo", "neo-", "prefix", GREEK, "new", 0.6, ["neologism", "neonatal", "neoclassical", "neophyte", "neoconservative"], "rare"),
  m("pre-proto", "proto-", "prefix", GREEK, "first; original", 0.5, ["prototype", "protocol", "protozoan", "proto-language", "protoplasm"], "rare"),

  // Roots
  m("rt-phile", "-phile", "root", GREEK, "lover of", 0.65, ["bibliophile", "anglophile", "audiophile", "cinephile", "technophile"], "rare"),
  m("rt-phobe", "-phobe", "root", GREEK, "one who fears", 0.65, ["claustrophobe", "xenophobe", "arachnophobe", "technophobe", "agoraphobe"], "rare"),
  m("rt-cracy", "-cracy", "root", GREEK, "rule; government by", 0.6, ["democracy", "bureaucracy", "theocracy", "aristocracy", "meritocracy"], "rare"),
  m("rt-archy", "-archy", "root", GREEK, "rule; leadership", 0.55, ["monarchy", "anarchy", "oligarchy", "matriarchy", "patriarchy"], "rare"),
  m("rt-gon", "-gon-", "root", GREEK, "angle; corner", 0.5, ["polygon", "pentagon", "hexagon", "diagonal", "trigonometry"], "rare"),
  m("rt-anthrop", "-anthrop-", "root", GREEK, "human", 0.55, ["anthropology", "misanthrope", "philanthropy", "anthropomorphic", "anthropocene"], "rare"),
  m("rt-cosm", "-cosm-", "root", GREEK, "universe; order", 0.5, ["cosmos", "cosmopolitan", "microcosm", "cosmology", "cosmonaut"], "rare"),
  m("rt-nom", "-nom-", "root", GREEK, "law; custom; name", 0.6, ["economy", "astronomy", "taxonomy", "autonomy", "nominal"], "rare"),

  // Suffixes / combining forms
  m("suf-esque", "-esque", "suffix", OLD_FRENCH, "in the style of", 0.6, ["picturesque", "Kafkaesque", "statuesque", "arabesque", "grotesque"], "rare"),
  m("suf-ling", "-ling", "suffix", OLD_ENGLISH, "small; young; lesser", 0.5, ["duckling", "yearling", "underling", "darling", "foundling"], "rare"),
  m("suf-ster", "-ster", "suffix", OLD_ENGLISH, "one who does", 0.5, ["gangster", "trickster", "songster", "teamster", "punster"], "rare"),
  m("suf-oid", "-oid", "suffix", GREEK, "resembling", 0.6, ["android", "humanoid", "asteroid", "paranoid", "cuboid"], "rare"),
];

// ============================================================
// Full deck
// ============================================================
export const MORPHEME_DECK: MorphemeTile[] = [...COMMON, ...UNCOMMON, ...RARE];

// ============================================================
// Helpers
// ============================================================

/** Random draw weighted by rarity: common 50%, uncommon 35%, rare 15%. */
export function drawHand(count: number): MorphemeTile[] {
  const pool: MorphemeTile[] = [];
  const weights: Record<MorphemeTile["rarity"], number> = {
    common: 50,
    uncommon: 35,
    rare: 15,
  };

  // Build a weighted pool by repeating entries
  for (const tile of MORPHEME_DECK) {
    const w = weights[tile.rarity];
    for (let i = 0; i < w; i++) pool.push(tile);
  }

  const drawn: MorphemeTile[] = [];
  const usedIds = new Set<string>();

  while (drawn.length < count && usedIds.size < MORPHEME_DECK.length) {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!usedIds.has(pick.morpheme.id)) {
      usedIds.add(pick.morpheme.id);
      drawn.push(pick);
    }
  }
  return drawn;
}

/** Filter the deck by morpheme type. */
export function getMorphemesByType(type: "prefix" | "root" | "suffix"): MorphemeTile[] {
  return MORPHEME_DECK.filter((t) => t.morpheme.type === type);
}
