// Wiktionary parsing engine for Radish
// Fetches wikitext via MediaWiki Action API, parses etymology templates,
// morpheme decomposition, definitions, pronunciation, and related words.

import type {
  Word,
  WordRef,
  EtymologyStage,
  EtymologyChain,
  Morpheme,
  Definition,
  Language,
  LanguageCode,
  LanguageFamily,
  RelationshipType,
  GraphNode,
  POS,
} from "./types";

// ---------------------------------------------------------------------------
// Language code → name + family mapping
// ---------------------------------------------------------------------------

const LANG_DATA: Record<string, { name: string; family: LanguageFamily }> = {
  // Germanic
  en:       { name: "English",           family: "Germanic" },
  enm:      { name: "Middle English",    family: "Germanic" },
  ang:      { name: "Old English",       family: "Germanic" },
  de:       { name: "German",            family: "Germanic" },
  gmh:      { name: "Middle High German",family: "Germanic" },
  goh:      { name: "Old High German",   family: "Germanic" },
  nl:       { name: "Dutch",             family: "Germanic" },
  dum:      { name: "Middle Dutch",      family: "Germanic" },
  odt:      { name: "Old Dutch",         family: "Germanic" },
  non:      { name: "Old Norse",         family: "Germanic" },
  da:       { name: "Danish",            family: "Germanic" },
  sv:       { name: "Swedish",           family: "Germanic" },
  no:       { name: "Norwegian",         family: "Germanic" },
  nn:       { name: "Norwegian Nynorsk", family: "Germanic" },
  nb:       { name: "Norwegian Bokmål",  family: "Germanic" },
  is:       { name: "Icelandic",         family: "Germanic" },
  fo:       { name: "Faroese",           family: "Germanic" },
  got:      { name: "Gothic",            family: "Germanic" },
  fy:       { name: "West Frisian",      family: "Germanic" },
  af:       { name: "Afrikaans",         family: "Germanic" },
  yi:       { name: "Yiddish",           family: "Germanic" },
  lb:       { name: "Luxembourgish",     family: "Germanic" },
  sco:      { name: "Scots",             family: "Germanic" },
  "gem-pro":{ name: "Proto-Germanic",    family: "Germanic" },
  "gmw-pro":{ name: "Proto-West Germanic", family: "Germanic" },

  // Romance / Italic
  la:       { name: "Latin",             family: "Romance" },
  VL:       { name: "Vulgar Latin",      family: "Romance" },
  ML:       { name: "Medieval Latin",    family: "Romance" },
  NL:       { name: "New Latin",         family: "Romance" },
  LL:       { name: "Late Latin",        family: "Romance" },
  "la-vul": { name: "Vulgar Latin",      family: "Romance" },
  "la-med": { name: "Medieval Latin",    family: "Romance" },
  "la-lat": { name: "Late Latin",        family: "Romance" },
  fro:      { name: "Old French",        family: "Romance" },
  frm:      { name: "Middle French",     family: "Romance" },
  fr:       { name: "French",            family: "Romance" },
  es:       { name: "Spanish",           family: "Romance" },
  osp:      { name: "Old Spanish",       family: "Romance" },
  pt:       { name: "Portuguese",        family: "Romance" },
  it:       { name: "Italian",           family: "Romance" },
  ro:       { name: "Romanian",          family: "Romance" },
  ca:       { name: "Catalan",           family: "Romance" },
  gl:       { name: "Galician",          family: "Romance" },
  oc:       { name: "Occitan",           family: "Romance" },
  scn:      { name: "Sicilian",          family: "Romance" },
  nap:      { name: "Neapolitan",        family: "Romance" },
  vec:      { name: "Venetian",          family: "Romance" },
  an:       { name: "Aragonese",         family: "Romance" },
  "roa-opt":{ name: "Old Portuguese",    family: "Romance" },
  "itc-pro":{ name: "Proto-Italic",      family: "Italic" },
  osc:      { name: "Oscan",             family: "Italic" },
  xum:      { name: "Umbrian",           family: "Italic" },

  // Hellenic
  grc:      { name: "Ancient Greek",     family: "Hellenic" },
  el:       { name: "Greek",             family: "Hellenic" },
  "grc-koi":{ name: "Koine Greek",       family: "Hellenic" },
  gmy:      { name: "Mycenaean Greek",   family: "Hellenic" },
  "grk-pro":{ name: "Proto-Hellenic",    family: "Hellenic" },

  // Slavic
  ru:       { name: "Russian",           family: "Slavic" },
  pl:       { name: "Polish",            family: "Slavic" },
  cs:       { name: "Czech",             family: "Slavic" },
  sk:       { name: "Slovak",            family: "Slavic" },
  uk:       { name: "Ukrainian",         family: "Slavic" },
  be:       { name: "Belarusian",        family: "Slavic" },
  bg:       { name: "Bulgarian",         family: "Slavic" },
  mk:       { name: "Macedonian",        family: "Slavic" },
  sr:       { name: "Serbian",           family: "Slavic" },
  hr:       { name: "Croatian",          family: "Slavic" },
  sl:       { name: "Slovene",           family: "Slavic" },
  cu:       { name: "Old Church Slavonic",family: "Slavic" },
  "zlw-opl":{ name: "Old Polish",        family: "Slavic" },
  orv:      { name: "Old East Slavic",   family: "Slavic" },
  "sla-pro":{ name: "Proto-Slavic",      family: "Slavic" },

  // Baltic
  lt:       { name: "Lithuanian",        family: "Baltic" },
  lv:       { name: "Latvian",           family: "Baltic" },
  olt:      { name: "Old Lithuanian",    family: "Baltic" },
  prg:      { name: "Old Prussian",      family: "Baltic" },
  "bat-pro":{ name: "Proto-Balto-Slavic",family: "Baltic" },

  // Indo-Iranian
  sa:       { name: "Sanskrit",          family: "Indo-Iranian" },
  pali:     { name: "Pali",              family: "Indo-Iranian" },
  fa:       { name: "Persian",           family: "Indo-Iranian" },
  pal:      { name: "Middle Persian",    family: "Indo-Iranian" },
  peo:      { name: "Old Persian",       family: "Indo-Iranian" },
  hi:       { name: "Hindi",             family: "Indo-Iranian" },
  ur:       { name: "Urdu",              family: "Indo-Iranian" },
  bn:       { name: "Bengali",           family: "Indo-Iranian" },
  gu:       { name: "Gujarati",          family: "Indo-Iranian" },
  pa:       { name: "Punjabi",           family: "Indo-Iranian" },
  mr:       { name: "Marathi",           family: "Indo-Iranian" },
  ne:       { name: "Nepali",            family: "Indo-Iranian" },
  si:       { name: "Sinhalese",         family: "Indo-Iranian" },
  rom:      { name: "Romani",            family: "Indo-Iranian" },
  ku:       { name: "Kurdish",           family: "Indo-Iranian" },
  ps:       { name: "Pashto",            family: "Indo-Iranian" },
  os:       { name: "Ossetian",          family: "Indo-Iranian" },
  ae:       { name: "Avestan",           family: "Indo-Iranian" },
  "iir-pro":{ name: "Proto-Indo-Iranian",family: "Indo-Iranian" },
  "inc-pro":{ name: "Proto-Indo-Aryan",  family: "Indo-Iranian" },
  "ira-pro":{ name: "Proto-Iranian",     family: "Indo-Iranian" },

  // Celtic
  ga:       { name: "Irish",             family: "Celtic" },
  gd:       { name: "Scottish Gaelic",   family: "Celtic" },
  cy:       { name: "Welsh",             family: "Celtic" },
  br:       { name: "Breton",            family: "Celtic" },
  kw:       { name: "Cornish",           family: "Celtic" },
  gv:       { name: "Manx",              family: "Celtic" },
  sga:      { name: "Old Irish",         family: "Celtic" },
  mga:      { name: "Middle Irish",      family: "Celtic" },
  owl:      { name: "Old Welsh",         family: "Celtic" },
  "cel-pro":{ name: "Proto-Celtic",      family: "Celtic" },

  // Albanian
  sq:       { name: "Albanian",          family: "Albanian" },

  // Armenian
  hy:       { name: "Armenian",          family: "Armenian" },
  xcl:      { name: "Old Armenian",      family: "Armenian" },

  // Tocharian
  txb:      { name: "Tocharian B",       family: "Tocharian" },
  xto:      { name: "Tocharian A",       family: "Tocharian" },

  // Anatolian
  hit:      { name: "Hittite",           family: "Anatolian" },
  xlu:      { name: "Luwian",            family: "Anatolian" },
  xlc:      { name: "Lycian",            family: "Anatolian" },

  // Proto-Indo-European
  "ine-pro":{ name: "Proto-Indo-European", family: "Indo-European" },

  // Semitic
  ar:       { name: "Arabic",            family: "Semitic" },
  he:       { name: "Hebrew",            family: "Semitic" },
  arc:      { name: "Aramaic",           family: "Semitic" },
  akk:      { name: "Akkadian",          family: "Semitic" },
  am:       { name: "Amharic",           family: "Semitic" },
  ti:       { name: "Tigrinya",          family: "Semitic" },
  mt:       { name: "Maltese",           family: "Semitic" },
  syc:      { name: "Classical Syriac",  family: "Semitic" },
  gez:      { name: "Ge'ez",             family: "Semitic" },
  phn:      { name: "Phoenician",        family: "Semitic" },
  uga:      { name: "Ugaritic",          family: "Semitic" },
  "sem-pro":{ name: "Proto-Semitic",     family: "Semitic" },

  // Egyptian
  egy:      { name: "Egyptian",          family: "Egyptian" },
  cop:      { name: "Coptic",            family: "Egyptian" },

  // Berber
  ber:      { name: "Berber",            family: "Berber" },
  kab:      { name: "Kabyle",            family: "Berber" },
  shi:      { name: "Tashelhit",         family: "Berber" },

  // Uralic
  fi:       { name: "Finnish",           family: "Uralic" },
  et:       { name: "Estonian",          family: "Uralic" },
  hu:       { name: "Hungarian",         family: "Uralic" },
  smi:      { name: "Sami",              family: "Uralic" },
  "urj-pro":{ name: "Proto-Uralic",      family: "Uralic" },
  "fiu-pro":{ name: "Proto-Finno-Ugric", family: "Uralic" },

  // Turkic
  tr:       { name: "Turkish",           family: "Turkic" },
  az:       { name: "Azerbaijani",       family: "Turkic" },
  uz:       { name: "Uzbek",             family: "Turkic" },
  kk:       { name: "Kazakh",            family: "Turkic" },
  ky:       { name: "Kyrgyz",            family: "Turkic" },
  tk:       { name: "Turkmen",           family: "Turkic" },
  tt:       { name: "Tatar",             family: "Turkic" },
  ug:       { name: "Uyghur",            family: "Turkic" },
  otk:      { name: "Old Turkic",        family: "Turkic" },
  "trk-pro":{ name: "Proto-Turkic",      family: "Turkic" },

  // Mongolic
  mn:       { name: "Mongolian",         family: "Mongolic" },
  xng:      { name: "Middle Mongolian",  family: "Mongolic" },

  // Sino-Tibetan
  zh:       { name: "Chinese",           family: "Sinitic" },
  ltc:      { name: "Middle Chinese",    family: "Sinitic" },
  och:      { name: "Old Chinese",       family: "Sinitic" },
  yue:      { name: "Cantonese",         family: "Sinitic" },
  nan:      { name: "Min Nan",           family: "Sinitic" },
  hak:      { name: "Hakka",             family: "Sinitic" },
  bo:       { name: "Tibetan",           family: "Tibetic" },
  my:       { name: "Burmese",           family: "Burmese" },
  "sit-pro":{ name: "Proto-Sino-Tibetan",family: "Sino-Tibetan" },

  // Japonic
  ja:       { name: "Japanese",          family: "Japonic" },
  ojp:      { name: "Old Japanese",      family: "Japonic" },
  ryu:      { name: "Okinawan",          family: "Japonic" },

  // Koreanic
  ko:       { name: "Korean",            family: "Koreanic" },
  okm:      { name: "Middle Korean",     family: "Koreanic" },
  oko:      { name: "Old Korean",        family: "Koreanic" },

  // Austronesian
  ms:       { name: "Malay",             family: "Austronesian" },
  id:       { name: "Indonesian",        family: "Austronesian" },
  tl:       { name: "Tagalog",           family: "Austronesian" },
  jv:       { name: "Javanese",          family: "Austronesian" },
  mi:       { name: "Māori",             family: "Austronesian" },
  haw:      { name: "Hawaiian",          family: "Austronesian" },
  sm:       { name: "Samoan",            family: "Austronesian" },
  to:       { name: "Tongan",            family: "Austronesian" },
  mg:       { name: "Malagasy",          family: "Austronesian" },
  "map-pro":{ name: "Proto-Austronesian",family: "Austronesian" },
  "poz-pro":{ name: "Proto-Malayo-Polynesian", family: "Austronesian" },

  // Austroasiatic
  vi:       { name: "Vietnamese",        family: "Austroasiatic" },
  km:       { name: "Khmer",             family: "Austroasiatic" },
  "mkh-pro":{ name: "Proto-Mon-Khmer",   family: "Austroasiatic" },

  // Tai-Kadai
  th:       { name: "Thai",              family: "Tai-Kadai" },
  lo:       { name: "Lao",               family: "Tai-Kadai" },
  "tai-pro":{ name: "Proto-Tai",         family: "Tai-Kadai" },

  // Dravidian
  ta:       { name: "Tamil",             family: "Dravidian" },
  te:       { name: "Telugu",            family: "Dravidian" },
  kn:       { name: "Kannada",           family: "Dravidian" },
  ml:       { name: "Malayalam",         family: "Dravidian" },
  "dra-pro":{ name: "Proto-Dravidian",   family: "Dravidian" },

  // Kartvelian
  ka:       { name: "Georgian",          family: "Kartvelian" },
  "ccs-pro":{ name: "Proto-Kartvelian",  family: "Kartvelian" },

  // Niger-Congo / Bantu
  sw:       { name: "Swahili",           family: "Bantu" },
  zu:       { name: "Zulu",              family: "Bantu" },
  xh:       { name: "Xhosa",            family: "Bantu" },
  rw:       { name: "Kinyarwanda",       family: "Bantu" },
  yo:       { name: "Yoruba",            family: "Niger-Congo" },
  ig:       { name: "Igbo",              family: "Niger-Congo" },
  wo:       { name: "Wolof",             family: "Niger-Congo" },
  "bnt-pro":{ name: "Proto-Bantu",       family: "Bantu" },

  // Eskimo-Aleut
  iu:       { name: "Inuktitut",         family: "Eskimo-Aleut" },
  kl:       { name: "Kalaallisut",       family: "Eskimo-Aleut" },

  // Na-Dene
  nv:       { name: "Navajo",            family: "Na-Dene" },

  // Algonquian
  cr:       { name: "Cree",              family: "Algonquian" },
  oj:       { name: "Ojibwe",            family: "Algonquian" },

  // Uto-Aztecan
  nah:      { name: "Nahuatl",           family: "Uto-Aztecan" },
  nci:      { name: "Classical Nahuatl", family: "Uto-Aztecan" },

  // Mayan
  yua:      { name: "Yucatec Maya",      family: "Mayan" },

  // Quechuan
  qu:       { name: "Quechua",           family: "Quechuan" },

  // Tupian
  gn:       { name: "Guaraní",           family: "Tupian" },
  tpw:      { name: "Old Tupi",          family: "Tupian" },

  // Constructed
  eo:       { name: "Esperanto",         family: "Constructed" },
  io:       { name: "Ido",               family: "Constructed" },
  ia:       { name: "Interlingua",       family: "Constructed" },
  vo:       { name: "Volapük",           family: "Constructed" },

  // Hmong-Mien
  hmn:      { name: "Hmong",             family: "Hmong-Mien" },

  // Isolates / uncategorized
  eu:       { name: "Basque",            family: "Other" },
  ain:      { name: "Ainu",              family: "Other" },
  sux:      { name: "Sumerian",          family: "Other" },
  elx:      { name: "Elamite",           family: "Other" },
  xib:      { name: "Iberian",           family: "Other" },
  ett:      { name: "Etruscan",          family: "Other" },
};

function resolveLanguage(code: LanguageCode): Language {
  const data = LANG_DATA[code];
  if (data) return { code, name: data.name, family: data.family };
  // Fallback: capitalize the code, guess "Other"
  return { code, name: code, family: "Other" };
}

// Reverse mapping: language name → code (for L2 header lookup)
const NAME_TO_CODE: Record<string, string> = {};
for (const [code, data] of Object.entries(LANG_DATA)) {
  NAME_TO_CODE[data.name] = code;
}

// ---------------------------------------------------------------------------
// Wikitext fetching
// ---------------------------------------------------------------------------

const API_BASE = "https://en.wiktionary.org/w/api.php";

interface WikiResponse {
  parse?: {
    wikitext?: { "*": string };
  };
  error?: { info: string };
}

async function fetchWikitext(word: string): Promise<string | null> {
  const url =
    `${API_BASE}?action=parse&page=${encodeURIComponent(word)}` +
    `&prop=wikitext&format=json&origin=*`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const data: WikiResponse = await res.json();
  if (data.error || !data.parse?.wikitext) return null;
  return data.parse.wikitext["*"];
}

// ---------------------------------------------------------------------------
// Template parsing utilities
// ---------------------------------------------------------------------------

/** Split template arguments, respecting nested {{...}} */
function splitTemplateArgs(inner: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of inner) {
    if (ch === "{") depth++;
    else if (ch === "}") depth--;

    if (ch === "|" && depth === 0) {
      args.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  args.push(current);
  return args;
}

interface ParsedTemplate {
  name: string;
  positional: string[];
  named: Record<string, string>;
}

function parseTemplate(raw: string): ParsedTemplate {
  // raw is the content between {{ and }} (no braces)
  const args = splitTemplateArgs(raw);
  const name = (args[0] ?? "").trim();
  const positional: string[] = [];
  const named: Record<string, string> = {};

  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    const eq = a.indexOf("=");
    if (eq !== -1 && /^[a-zA-Z0-9_]+$/.test(a.slice(0, eq).trim())) {
      named[a.slice(0, eq).trim()] = a.slice(eq + 1).trim();
    } else {
      positional.push(a.trim());
    }
  }
  return { name, positional, named };
}

/** Yield all top-level templates from a string */
function* findTemplates(text: string): Generator<ParsedTemplate> {
  let i = 0;
  while (i < text.length) {
    const start = text.indexOf("{{", i);
    if (start === -1) break;

    let depth = 0;
    let j = start;
    while (j < text.length - 1) {
      if (text[j] === "{" && text[j + 1] === "{") { depth++; j += 2; continue; }
      if (text[j] === "}" && text[j + 1] === "}") { depth--; j += 2; if (depth === 0) break; continue; }
      j++;
    }
    if (depth === 0) {
      const inner = text.slice(start + 2, j - 2);
      yield parseTemplate(inner);
    }
    i = j;
  }
}

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

function makeId(lemma: string, langCode: string): string {
  return `${langCode}:${lemma}`;
}

// ---------------------------------------------------------------------------
// Section splitting
// ---------------------------------------------------------------------------

interface WiktionarySection {
  level: number;
  title: string;
  body: string;
}

function splitSections(wikitext: string): WiktionarySection[] {
  const lines = wikitext.split("\n");
  const sections: WiktionarySection[] = [];
  let current: WiktionarySection | null = null;

  for (const line of lines) {
    const m = line.match(/^(={2,})\s*(.+?)\s*\1\s*$/);
    if (m) {
      if (current) sections.push(current);
      current = { level: m[1].length, title: m[2], body: "" };
    } else {
      if (current) current.body += line + "\n";
      else {
        // preamble before any header
        current = { level: 0, title: "", body: line + "\n" };
      }
    }
  }
  if (current) sections.push(current);
  return sections;
}

/** Get a specific language section's subsections */
function getLanguageSections(wikitext: string, languageName: string): WiktionarySection[] {
  const all = splitSections(wikitext);
  const result: WiktionarySection[] = [];
  let inLang = false;

  for (const sec of all) {
    if (sec.level === 2) {
      inLang = sec.title === languageName;
      if (inLang) result.push(sec);
      continue;
    }
    if (inLang) {
      result.push(sec);
    }
  }
  return result;
}

/** Get the English section's subsections */
function getEnglishSections(wikitext: string): WiktionarySection[] {
  return getLanguageSections(wikitext, "English");
}

// ---------------------------------------------------------------------------
// POS detection
// ---------------------------------------------------------------------------

const POS_MAP: Record<string, POS> = {
  Noun: "noun",
  Verb: "verb",
  Adjective: "adjective",
  Adverb: "adverb",
  Preposition: "preposition",
  Conjunction: "conjunction",
  Interjection: "interjection",
  Determiner: "determiner",
  Pronoun: "other",
  Participle: "verb",
  "Proper noun": "noun",
};

// ---------------------------------------------------------------------------
// Core parsers
// ---------------------------------------------------------------------------

function parseOneEtymologyBody(body: string): {
  stages: EtymologyStage[];
  cognates: WordRef[];
  doublets: WordRef[];
  hasTemplates: boolean;
} {
  const stages: EtymologyStage[] = [];
  const cognates: WordRef[] = [];
  const doublets: WordRef[] = [];
  let hasTemplates = false;

  for (const tpl of findTemplates(body)) {
    const { name, positional, named } = tpl;

    if (name === "inh" || name === "inherited" || name === "bor" || name === "borrowed" || name === "der" || name === "derived") {
      hasTemplates = true;
      const srcLangCode = positional[1] ?? "";
      const form = positional[2] ?? "";
      if (!srcLangCode || !form) continue;

      const lang = resolveLanguage(srcLangCode);
      const meaning = named["t"] || named["gloss"] || "";

      let rel: RelationshipType = "derived";
      if (name === "inh" || name === "inherited") rel = "inherited";
      else if (name === "bor" || name === "borrowed") rel = "borrowed";

      stages.push({
        form,
        language: lang,
        meaning,
        borrowing_context: rel === "borrowed" ? `Borrowed from ${lang.name}` : undefined,
      });
    }

    if (name === "cog" || name === "cognate") {
      hasTemplates = true;
      const langCode = positional[0] ?? "";
      const form = positional[1] ?? "";
      if (!langCode || !form) continue;
      cognates.push({
        id: makeId(form, langCode),
        lemma: form,
        language: resolveLanguage(langCode),
        relationship: "cognate",
        gloss: named["t"] || named["gloss"] || undefined,
      });
    }

    if (name === "doublet" || name === "dbt") {
      hasTemplates = true;
      for (let i = 1; i < positional.length; i++) {
        const form = positional[i];
        if (!form) continue;
        doublets.push({
          id: makeId(form, "en"),
          lemma: form,
          language: resolveLanguage("en"),
          relationship: "doublet",
        });
      }
    }
  }

  // Reverse stages so oldest ancestor is first
  stages.reverse();
  return { stages, cognates, doublets, hasTemplates };
}

function parseEtymologySections(sections: WiktionarySection[]): {
  chain: EtymologyChain;
  cognates: WordRef[];
  doublets: WordRef[];
} {
  // Find numbered etymology sections (===Etymology 1===, ===Etymology 2===, etc.)
  const numberedEtymSections = sections.filter(
    (s) => s.level === 3 && /^Etymology \d+$/.test(s.title)
  );

  // Also find a plain ===Etymology=== section
  const plainEtymSections = sections.filter(
    (s) => s.level === 3 && s.title === "Etymology"
  );

  const allCognates: WordRef[] = [];
  const allDoublets: WordRef[] = [];
  let hasAnyTemplates = false;

  // If we have numbered sections, treat each as a separate path
  if (numberedEtymSections.length > 1) {
    const paths: EtymologyStage[][] = [];
    for (const sec of numberedEtymSections) {
      const parsed = parseOneEtymologyBody(sec.body);
      if (parsed.stages.length > 0) {
        paths.push(parsed.stages);
      }
      allCognates.push(...parsed.cognates);
      allDoublets.push(...parsed.doublets);
      if (parsed.hasTemplates) hasAnyTemplates = true;
    }

    // Primary path is the longest; rest are alternates
    paths.sort((a, b) => b.length - a.length);
    const primary = paths[0] ?? [];
    const alternates = paths.slice(1).filter(p => p.length > 0);

    const body = numberedEtymSections.map(s => s.body).join("\n");
    const hasNarrative = body.replace(/\{\{[^}]*\}\}/g, "").trim().length > 30;
    let confidence: EtymologyChain["confidence"] = "low";
    if (hasAnyTemplates && !hasNarrative) confidence = "high";
    else if (hasAnyTemplates) confidence = "medium";

    return {
      chain: {
        stages: primary,
        confidence,
        alternatePaths: alternates.length > 0 ? alternates : undefined,
      },
      cognates: allCognates,
      doublets: allDoublets,
    };
  }

  // Single etymology section (plain or single numbered)
  const etymSections = plainEtymSections.length > 0 ? plainEtymSections : numberedEtymSections;
  const body = etymSections.map((s) => s.body).join("\n");
  const parsed = parseOneEtymologyBody(body);

  const hasNarrative = body.replace(/\{\{[^}]*\}\}/g, "").trim().length > 30;
  let confidence: EtymologyChain["confidence"] = "low";
  if (parsed.hasTemplates && !hasNarrative) confidence = "high";
  else if (parsed.hasTemplates) confidence = "medium";

  return {
    chain: { stages: parsed.stages, confidence },
    cognates: parsed.cognates,
    doublets: parsed.doublets,
  };
}

function parseMorphemes(sections: WiktionarySection[]): {
  morphemes: Morpheme[];
  compounds: WordRef[];
  affixSiblings: WordRef[];
} {
  const morphemes: Morpheme[] = [];
  const compounds: WordRef[] = [];
  const affixSiblings: WordRef[] = [];

  // Look in etymology sections for af/affix and compound templates
  const etymBody = sections
    .filter((s) => s.level === 3 && s.title.startsWith("Etymology"))
    .map((s) => s.body)
    .join("\n");

  for (const tpl of findTemplates(etymBody)) {
    const { name, positional, named } = tpl;

    if (name === "af" || name === "affix" || name === "prefix" || name === "suffix" || name === "con" || name === "confix") {
      // {{af|en|un-|do|-able}}
      // positional[0] = lang code, rest are morpheme forms
      for (let i = 1; i < positional.length; i++) {
        const raw = positional[i];
        if (!raw) continue;

        let form = raw.replace(/^-|-$/g, "");
        let type: Morpheme["type"] = "root";
        if (raw.startsWith("-") && raw.endsWith("-")) type = "infix";
        else if (raw.startsWith("-")) type = "suffix";
        else if (raw.endsWith("-")) type = "prefix";

        const meaning = named[`t${i}`] || named[`gloss${i}`] || "";

        morphemes.push({
          id: `morpheme:${form}`,
          form,
          type,
          origin_language: resolveLanguage(positional[0] || "en"),
          meaning,
          productivity: 0.5, // default, can be refined later
          example_words: [],
        });

        affixSiblings.push({
          id: makeId(form, positional[0] || "en"),
          lemma: form,
          language: resolveLanguage(positional[0] || "en"),
          relationship: "affix_sibling",
          gloss: meaning || undefined,
        });
      }
    }

    if (name === "compound" || name === "com") {
      // {{compound|en|house|wife}}
      for (let i = 1; i < positional.length; i++) {
        const form = positional[i];
        if (!form) continue;
        const meaning = named[`t${i}`] || named[`gloss${i}`] || "";
        compounds.push({
          id: makeId(form, positional[0] || "en"),
          lemma: form,
          language: resolveLanguage(positional[0] || "en"),
          relationship: "compound",
          gloss: meaning || undefined,
        });
      }
    }
  }

  return { morphemes, compounds, affixSiblings };
}

function parseDerivedAndDescendants(sections: WiktionarySection[]): {
  descendants: WordRef[];
  derivedTerms: WordRef[];
} {
  const descendants: WordRef[] = [];
  const derivedTerms: WordRef[] = [];

  for (const sec of sections) {
    if (sec.title === "Derived terms" || sec.title === "Related terms") {
      // Extract linked words from the body: [[word]], {{l|en|word}}, etc.
      const body = sec.body;
      // Match [[word]] links
      const wikiLinks = body.matchAll(/\[\[([^\]|#]+?)(?:\|[^\]]*?)?\]\]/g);
      let count = 0;
      for (const match of wikiLinks) {
        if (count >= 12) break;
        const form = match[1].trim();
        if (!form || form.includes(":") || form.includes("/")) continue;
        derivedTerms.push({
          id: makeId(form, "en"),
          lemma: form,
          language: resolveLanguage("en"),
          relationship: "derived",
        });
        count++;
      }
      // Match {{l|en|word}} templates
      for (const tpl of findTemplates(body)) {
        if (count >= 12) break;
        if ((tpl.name === "l" || tpl.name === "link") && tpl.positional[0] === "en") {
          const form = tpl.positional[1];
          if (!form) continue;
          const existing = derivedTerms.find(d => d.lemma === form);
          if (existing) continue;
          derivedTerms.push({
            id: makeId(form, "en"),
            lemma: form,
            language: resolveLanguage("en"),
            relationship: "derived",
          });
          count++;
        }
      }
    }

    if (sec.title === "Descendants") {
      const body = sec.body;
      // Match {{desc|lang|word}} templates
      for (const tpl of findTemplates(body)) {
        if (tpl.name === "desc" || tpl.name === "descendant") {
          const langCode = tpl.positional[0] ?? "";
          const form = tpl.positional[1] ?? "";
          if (!langCode || !form) continue;
          descendants.push({
            id: makeId(form, langCode),
            lemma: form,
            language: resolveLanguage(langCode),
            relationship: "derived",
            gloss: tpl.named["t"] || tpl.named["gloss"] || undefined,
          });
        }
      }
    }
  }

  return { descendants, derivedTerms };
}

function parseDefinitions(sections: WiktionarySection[]): Definition[] {
  const defs: Definition[] = [];

  for (const sec of sections) {
    const pos = POS_MAP[sec.title];
    if (!pos) continue;

    // Definition lines start with # (but not ## which are sub-definitions)
    const lines = sec.body.split("\n");
    let count = 0;
    for (const line of lines) {
      if (count >= 4) break;
      const m = line.match(/^#\s+(.+)/);
      if (!m) continue;
      // Skip sub-definitions (##), usage notes (#*), etc.
      if (line.startsWith("##") || line.startsWith("#*") || line.startsWith("#:")) continue;

      let gloss = m[1];
      // Strip wiki markup: [[word]] → word, {{...}} templates, <ref>...</ref>
      gloss = gloss
        .replace(/<ref[^>]*>.*?<\/ref>/gs, "")
        .replace(/<ref[^>]*\/>/g, "")
        .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2")
        .replace(/'''?/g, "")
        .replace(/\{\{[^}]*\}\}/g, "")
        .replace(/\s+/g, " ")
        .trim();

      if (!gloss || gloss.length < 2) continue;

      defs.push({ pos, gloss });
      count++;
    }
  }

  return defs;
}

function parsePronunciation(sections: WiktionarySection[], langCode?: string): string | undefined {
  const pronSec = sections.find(
    (s) => s.level === 3 && s.title === "Pronunciation"
  );
  if (!pronSec) return undefined;

  for (const tpl of findTemplates(pronSec.body)) {
    if (tpl.name === "IPA") {
      // Accept matching language or any if no langCode filter
      if (!langCode || tpl.positional[0] === langCode) {
        return tpl.positional[1] || undefined;
      }
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Main builder
// ---------------------------------------------------------------------------

function buildWord(lemma: string, wikitext: string): Word | null {
  const sections = getEnglishSections(wikitext);
  if (sections.length === 0) return null;

  const { chain, cognates, doublets } = parseEtymologySections(sections);
  const { morphemes, compounds, affixSiblings } = parseMorphemes(sections);
  const { descendants, derivedTerms } = parseDerivedAndDescendants(sections);
  const definitions = parseDefinitions(sections);
  const pronunciation = parsePronunciation(sections, "en");

  return {
    id: makeId(lemma, "en"),
    lemma,
    language: resolveLanguage("en"),
    definitions,
    pronunciation,
    morphemes,
    etymology: chain,
    related: {
      cognates,
      doublets,
      descendants: [...descendants, ...derivedTerms],
      affix_siblings: affixSiblings,
      compounds,
    },
  };
}

/** Build a Word for a non-English language from Wiktionary */
function buildForeignWord(lemma: string, langCode: string, wikitext: string): Word | null {
  const langData = LANG_DATA[langCode];
  // Wiktionary uses the full language name as L2 header
  const langName = langData?.name ?? langCode;
  const sections = getLanguageSections(wikitext, langName);

  // If no language-specific section found, try some common alternatives
  if (sections.length === 0) {
    // For proto-languages and historical languages, the name might differ
    // Try all L2 sections and see if any match the family
    const allSections = splitSections(wikitext);
    const l2Headers = allSections.filter(s => s.level === 2).map(s => s.title);
    // If there's only one L2 section, use it (common for obscure languages)
    if (l2Headers.length === 1) {
      const fallbackSections = getLanguageSections(wikitext, l2Headers[0]);
      if (fallbackSections.length > 0) {
        const definitions = parseDefinitions(fallbackSections);
        const pronunciation = parsePronunciation(fallbackSections, langCode);
        if (definitions.length > 0) {
          return {
            id: makeId(lemma, langCode),
            lemma,
            language: resolveLanguage(langCode),
            definitions,
            pronunciation,
            morphemes: [],
            etymology: { stages: [], confidence: "low" },
            related: { cognates: [], doublets: [], descendants: [], affix_siblings: [], compounds: [] },
          };
        }
      }
    }
    return null;
  }

  const definitions = parseDefinitions(sections);
  const pronunciation = parsePronunciation(sections, langCode);
  const { chain, cognates, doublets } = parseEtymologySections(sections);
  const { morphemes, compounds, affixSiblings } = parseMorphemes(sections);
  const { descendants, derivedTerms } = parseDerivedAndDescendants(sections);

  // If standard definition parsing found nothing, try extracting glosses from
  // etymology templates (common for Old French, Middle English, etc.)
  if (definitions.length === 0) {
    for (const sec of sections) {
      if (sec.body.includes("#")) {
        const lines = sec.body.split("\n");
        for (const line of lines) {
          const m = line.match(/^#\s+(.+)/);
          if (!m || line.startsWith("##") || line.startsWith("#*") || line.startsWith("#:")) continue;
          let gloss = m[1]
            .replace(/<ref[^>]*>.*?<\/ref>/gs, "")
            .replace(/<ref[^>]*\/>/g, "")
            .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2")
            .replace(/'''?/g, "")
            .replace(/\{\{[^}]*\}\}/g, "")
            .replace(/\s+/g, " ")
            .trim();
          if (gloss && gloss.length >= 2) {
            definitions.push({ pos: "other", gloss });
          }
          if (definitions.length >= 4) break;
        }
        if (definitions.length > 0) break;
      }
    }
  }

  return {
    id: makeId(lemma, langCode),
    lemma,
    language: resolveLanguage(langCode),
    definitions,
    pronunciation,
    morphemes,
    etymology: chain,
    related: {
      cognates,
      doublets,
      descendants: [...descendants, ...derivedTerms],
      affix_siblings: affixSiblings,
      compounds,
    },
  };
}

// ---------------------------------------------------------------------------
// Any-language builder: scans all L2 sections, picks the best match
// ---------------------------------------------------------------------------

function buildAnyLanguageWord(lemma: string, wikitext: string): Word | null {
  const allSections = splitSections(wikitext);
  const l2Headers = allSections.filter(s => s.level === 2).map(s => s.title);

  // Try each language section, preferring ones we have a code for
  let bestWord: Word | null = null;

  for (const langName of l2Headers) {
    const langCode = NAME_TO_CODE[langName];
    if (!langCode) continue; // skip unknown languages for now

    const word = buildForeignWord(lemma, langCode, wikitext);
    if (word) {
      // Prefer sections that actually have definitions
      if (word.definitions.length > 0) {
        return word;
      }
      if (!bestWord) bestWord = word;
    }
  }

  // If no known language matched, try the first L2 header as a generic fallback
  if (!bestWord && l2Headers.length > 0) {
    const langName = l2Headers[0];
    const sections = getLanguageSections(wikitext, langName);
    if (sections.length > 0) {
      const definitions = parseDefinitions(sections);
      const pronunciation = parsePronunciation(sections);
      const { chain, cognates, doublets } = parseEtymologySections(sections);
      const { morphemes, compounds, affixSiblings } = parseMorphemes(sections);
      const { descendants, derivedTerms } = parseDerivedAndDescendants(sections);

      // Try to find a code for this language name
      const code = NAME_TO_CODE[langName] ?? langName.toLowerCase().replace(/\s+/g, '-');

      // Fallback definition extraction
      if (definitions.length === 0) {
        for (const sec of sections) {
          if (!sec.body.includes("#")) continue;
          for (const line of sec.body.split("\n")) {
            const m = line.match(/^#\s+(.+)/);
            if (!m || line.startsWith("##") || line.startsWith("#*") || line.startsWith("#:")) continue;
            let gloss = m[1]
              .replace(/<ref[^>]*>.*?<\/ref>/gs, "")
              .replace(/<ref[^>]*\/>/g, "")
              .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2")
              .replace(/'''?/g, "")
              .replace(/\{\{[^}]*\}\}/g, "")
              .replace(/\s+/g, " ")
              .trim();
            if (gloss && gloss.length >= 2) {
              definitions.push({ pos: "other", gloss });
            }
            if (definitions.length >= 4) break;
          }
          if (definitions.length > 0) break;
        }
      }

      bestWord = {
        id: makeId(lemma, code),
        lemma,
        language: resolveLanguage(code),
        definitions,
        pronunciation,
        morphemes,
        etymology: chain,
        related: {
          cognates,
          doublets,
          descendants: [...descendants, ...derivedTerms],
          affix_siblings: affixSiblings,
          compounds,
        },
      };
    }
  }

  return bestWord;
}

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------

const cache = new Map<string, Word | null>();
const foreignCache = new Map<string, Word | null>();

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function lookupWord(lemma: string): Promise<Word | null> {
  const key = lemma.trim();
  const cacheKey = key.toLowerCase();
  if (cache.has(cacheKey)) return cache.get(cacheKey)!;

  // Try multiple casings: as-is, lowercase, title case, diacritic-stripped
  const stripped = stripDiacritics(key);
  const variants = [
    key,
    key.toLowerCase(),
    key.charAt(0).toUpperCase() + key.slice(1).toLowerCase(),
    stripped,
    stripped.toLowerCase(),
  ];
  // Deduplicate
  const unique = [...new Set(variants)];

  let wikitext: string | null = null;
  let usedForm = key.toLowerCase();
  for (const variant of unique) {
    wikitext = await fetchWikitext(variant);
    if (wikitext) {
      usedForm = variant;
      break;
    }
  }

  if (!wikitext) {
    cache.set(cacheKey, null);
    return null;
  }

  // Try English first
  const word = buildWord(usedForm, wikitext);
  if (word) {
    cache.set(cacheKey, word);
    return word;
  }

  // English section not found: try all language sections on the page.
  // This makes search work for any language (e.g. searching "Haus" finds German,
  // "filosofía" finds Spanish, "maison" finds French, etc.)
  const anyLangWord = buildAnyLanguageWord(key, wikitext);
  cache.set(cacheKey, anyLangWord);
  return anyLangWord;
}

/** Strip common Latin/Greek diacritics for Wiktionary page title lookup */
function stripDiacritics(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Look up a non-English word on Wiktionary */
export async function lookupForeignWord(lemma: string, langCode: string): Promise<Word | null> {
  const key = lemma.trim();
  const cacheKey = `${langCode}:${key.toLowerCase()}`;
  if (foreignCache.has(cacheKey)) return foreignCache.get(cacheKey)!;

  // Build variant list: original, lowercase, title case, stripped diacritics
  const stripped = stripDiacritics(key);
  const variants = [
    key,
    key.toLowerCase(),
    key.charAt(0).toUpperCase() + key.slice(1).toLowerCase(),
    stripped,
    stripped.toLowerCase(),
  ];
  const unique = [...new Set(variants)];

  // Try each variant and check if the target language section exists
  let result: Word | null = null;
  for (const variant of unique) {
    const wikitext = await fetchWikitext(variant);
    if (!wikitext) continue;
    const word = buildForeignWord(variant, langCode, wikitext);
    if (word && word.definitions.length > 0) {
      result = word;
      // Override the lemma to show the original (macron) form
      result.lemma = key;
      result.id = makeId(key, langCode);
      break;
    }
    // Even if no definitions, keep as fallback
    if (word && !result) {
      result = word;
      result.lemma = key;
      result.id = makeId(key, langCode);
    }
  }

  foreignCache.set(cacheKey, result);
  return result;
}

export function getRelatedWords(word: Word): GraphNode[] {
  const nodes: GraphNode[] = [];
  const seen = new Set<string>();

  const add = (ref: WordRef) => {
    if (seen.has(ref.id)) return;
    seen.add(ref.id);
    nodes.push({
      id: ref.id,
      lemma: ref.lemma,
      language: ref.language,
      gloss: ref.gloss,
      relationship: ref.relationship,
    });
  };

  word.related.cognates.forEach(add);
  word.related.doublets.forEach(add);
  word.related.descendants.forEach(add);
  word.related.affix_siblings.forEach(add);
  word.related.compounds.forEach(add);

  // Include etymology stages as nodes (primary chain)
  for (const stage of word.etymology.stages) {
    const id = makeId(stage.form, stage.language.code);
    if (seen.has(id)) continue;
    seen.add(id);
    nodes.push({
      id,
      lemma: stage.form,
      language: stage.language,
      gloss: stage.meaning || undefined,
      relationship: "inherited",
    });
  }

  // Include alternate etymology path nodes
  if (word.etymology.alternatePaths) {
    for (const path of word.etymology.alternatePaths) {
      for (const stage of path) {
        const id = makeId(stage.form, stage.language.code);
        if (seen.has(id)) continue;
        seen.add(id);
        nodes.push({
          id,
          lemma: stage.form,
          language: stage.language,
          gloss: stage.meaning || undefined,
          relationship: "derived",
        });
      }
    }
  }

  return nodes;
}

export function clearCache(): void {
  cache.clear();
  foreignCache.clear();
}
