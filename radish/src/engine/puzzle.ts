import type { MorphemeTile, PuzzleChallenge, PuzzleResult } from "./types";
import { MORPHEME_DECK } from "./morphemes";

// ============================================================
// Utility
// ============================================================

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pick<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

function findTile(id: string): MorphemeTile | undefined {
  return MORPHEME_DECK.find((t) => t.morpheme.id === id);
}

// ============================================================
// Predefined combos
// ============================================================

// Build: [target meaning, correct morpheme ids in order, assembled word, distractor ids]
const BUILD_COMBOS: [string, string[], string, string[]][] = [
  // =====================================================
  // rt-duct (lead)
  // =====================================================
  ["the act of leading into", ["pre-inter", "rt-duct", "suf-tion"], "interduction", ["pre-trans", "rt-port", "suf-er", "pre-sub"]],
  ["leading under", ["pre-sub", "rt-duct", "suf-ing"], "subducting", ["pre-inter", "rt-port", "suf-tion", "pre-re", "suf-er"]],
  ["one who leads out", ["pre-ex", "rt-duct", "suf-er"], "exducter", ["pre-in", "rt-port", "suf-tion", "pre-sub", "suf-ment"]],
  ["capable of being led again", ["pre-re", "rt-duct", "suf-able"], "reductable", ["pre-dis", "rt-vers", "suf-ive", "suf-ness", "pre-un"]],
  ["the skill of leading", ["rt-duct", "suf-ship"], "ductship", ["rt-port", "suf-dom", "pre-sub", "suf-ment", "rt-vers"]],
  ["wrongly leading", ["pre-mis", "rt-duct", "suf-ing"], "misducting", ["pre-over", "rt-port", "suf-tion", "pre-re", "suf-ment"]],
  ["excessive leading", ["pre-over", "rt-duct", "suf-ing"], "overducting", ["pre-mis", "rt-scrib", "suf-tion", "pre-sub", "suf-er"]],

  // =====================================================
  // rt-scrib (write)
  // =====================================================
  ["to write again", ["pre-re", "rt-scrib"], "rescribe", ["rt-port", "suf-tion", "pre-dis", "suf-ment", "rt-duct"]],
  ["one who writes excessively", ["pre-over", "rt-scrib", "suf-er"], "overscriber", ["pre-mis", "rt-duct", "suf-tion", "pre-sub", "rt-port"]],
  ["the act of writing before", ["pre-pre", "rt-scrib", "suf-tion"], "prescribtion", ["pre-re", "rt-port", "suf-ment", "pre-dis", "suf-er"]],
  ["writing wrongly", ["pre-mis", "rt-scrib", "suf-ing"], "misscribing", ["pre-over", "rt-duct", "suf-tion", "pre-re", "suf-er"]],
  ["not writable", ["pre-un", "rt-scrib", "suf-able"], "unscribable", ["pre-dis", "rt-rupt", "suf-ive", "suf-ness", "pre-re"]],
  ["one who writes between", ["pre-inter", "rt-scrib", "suf-er"], "interscriber", ["pre-trans", "rt-port", "suf-tion", "pre-sub", "suf-ment"]],

  // =====================================================
  // rt-port (carry)
  // =====================================================
  ["one who carries goods out", ["pre-ex", "rt-port", "suf-er"], "exporter", ["pre-in", "rt-duct", "suf-tion", "pre-sub"]],
  ["excessive carrying", ["pre-over", "rt-port", "suf-ing"], "overporting", ["pre-mis", "rt-duct", "suf-tion", "pre-sub", "suf-ment"]],
  ["capable of being carried", ["rt-port", "suf-able"], "portable", ["rt-duct", "suf-ive", "pre-trans", "pre-re", "suf-ness"]],
  ["carrying apart", ["pre-dis", "rt-port", "suf-ment"], "disportment", ["pre-re", "rt-duct", "suf-tion", "pre-sub", "suf-er"]],
  ["the result of carrying under", ["pre-sub", "rt-port", "suf-ment"], "subportment", ["pre-inter", "rt-duct", "suf-tion", "pre-re", "suf-er"]],
  ["surpassing in carrying", ["pre-out", "rt-port", "suf-ing"], "outporting", ["pre-over", "rt-duct", "suf-tion", "pre-mis", "suf-ment"]],

  // =====================================================
  // rt-spect (look, see)
  // =====================================================
  ["one who looks into things", ["pre-in", "rt-spect", "suf-er"], "inspector", ["pre-ex", "rt-port", "suf-tion", "pre-sub"]],
  ["before seeing", ["pre-fore", "rt-spect", "suf-ing"], "forespecting", ["pre-pre", "rt-duct", "suf-tion", "pre-over", "suf-er"]],
  ["wrongly looking", ["pre-mis", "rt-spect", "suf-ing"], "misspecting", ["pre-over", "rt-scrib", "suf-tion", "pre-re", "suf-er"]],
  ["the act of looking between", ["pre-inter", "rt-spect", "suf-tion"], "interspection", ["pre-trans", "rt-port", "suf-ment", "pre-sub", "suf-er"]],
  ["looking at oneself", ["pre-auto", "rt-spect", "suf-tion"], "autospection", ["pre-mono", "rt-graph", "suf-ism", "pre-meta", "suf-er"]],
  ["tending to look back", ["pre-re", "rt-spect", "suf-ive"], "respective", ["pre-dis", "rt-rupt", "suf-tion", "pre-inter", "suf-ous"]],
  ["excessive looking", ["pre-hyper", "rt-spect", "suf-tion"], "hyperspection", ["pre-over", "rt-graph", "suf-ism", "pre-auto", "suf-er"]],

  // =====================================================
  // rt-mit (send)
  // =====================================================
  ["wrongly sending", ["pre-mis", "rt-mit", "suf-ing"], "mismitting", ["pre-over", "rt-port", "suf-tion", "pre-re", "suf-ment"]],
  ["sending across", ["pre-trans", "rt-mit", "suf-tion"], "transmittion", ["pre-inter", "rt-port", "suf-ment", "pre-sub", "suf-er"]],
  ["capable of being sent out", ["pre-ex", "rt-mit", "suf-able"], "exmittable", ["pre-in", "rt-duct", "suf-tion", "pre-sub", "suf-ive"]],
  ["yielding; sending under", ["pre-sub", "rt-mit", "suf-tion"], "submission", ["pre-inter", "rt-port", "suf-ment", "pre-re", "suf-er"]],
  ["one who sends between", ["pre-inter", "rt-mit", "suf-er"], "intermitter", ["pre-trans", "rt-duct", "suf-tion", "pre-sub", "suf-ment"]],
  ["sending again", ["pre-re", "rt-mit", "suf-ing"], "remitting", ["pre-dis", "rt-scrib", "suf-tion", "pre-over", "suf-ment"]],

  // =====================================================
  // rt-vers (turn)
  // =====================================================
  ["capable of being turned back", ["pre-re", "rt-vers", "suf-able"], "reversable", ["pre-dis", "rt-rupt", "suf-ive", "suf-ness"]],
  ["direction of turning", ["rt-vers", "rt-ward"], "versward", ["rt-port", "suf-ly", "pre-re", "suf-ment", "rt-duct"]],
  ["turning across", ["pre-trans", "rt-vers", "suf-tion"], "transversion", ["pre-inter", "rt-port", "suf-ment", "pre-sub", "suf-er"]],
  ["one who turns against", ["pre-contra", "rt-vers", "suf-ist"], "contraversist", ["pre-anti", "rt-duct", "suf-er", "pre-re", "suf-ism"]],
  ["the state of being not turned", ["pre-un", "rt-vers", "suf-ness"], "unversness", ["pre-dis", "rt-rupt", "suf-able", "suf-ment", "pre-re"]],
  ["tending to turn apart", ["pre-dis", "rt-vers", "suf-ive"], "diversive", ["pre-re", "rt-rupt", "suf-tion", "pre-inter", "suf-ous"]],

  // =====================================================
  // rt-wright (maker)
  // =====================================================
  ["maker of forms", ["rt-morph", "rt-wright"], "morphowright", ["rt-graph", "suf-er", "pre-proto", "suf-dom", "rt-cosm"]],
  ["maker of words", ["rt-log", "rt-wright"], "logowright", ["rt-graph", "suf-er", "pre-neo", "suf-ism", "rt-morph"]],
  ["maker of records", ["rt-graph", "rt-wright"], "graphowright", ["rt-log", "suf-er", "pre-auto", "suf-ism", "rt-morph"]],
  ["maker of laws", ["rt-nom", "rt-wright"], "nomowright", ["rt-cosm", "suf-er", "pre-proto", "suf-dom", "rt-anthrop"]],
  ["maker of time-pieces", ["rt-chron", "rt-wright"], "chronowright", ["rt-cosm", "suf-er", "pre-neo", "suf-dom", "rt-morph"]],

  // =====================================================
  // rt-graph (write, record)
  // =====================================================
  ["writing about oneself", ["pre-auto", "rt-graph"], "autography", ["rt-log", "pre-mono", "suf-ness", "pre-dis", "suf-ment"]],
  ["lover of writing", ["rt-graph", "rt-phile"], "graphophile", ["rt-phobe", "suf-ist", "pre-auto", "rt-log", "suf-ism"]],
  ["one who fears writing", ["rt-graph", "rt-phobe"], "graphophobe", ["rt-phile", "suf-ist", "pre-auto", "rt-log", "suf-ism"]],
  ["the study of writing systems", ["rt-graph", "suf-ology"], "graphology", ["rt-log", "pre-auto", "suf-ism", "rt-morph", "suf-ist"]],
  ["a written inscription upon", ["pre-epi", "rt-graph"], "epigraph", ["pre-meta", "rt-log", "suf-tion", "rt-morph", "suf-ize"]],
  ["many recordings", ["pre-poly", "rt-graph", "suf-ing"], "polygraphing", ["pre-mono", "rt-log", "suf-ism", "rt-morph", "suf-ist"]],

  // =====================================================
  // rt-log (word, study, reason)
  // =====================================================
  ["a newly coined expression", ["pre-neo", "rt-log", "suf-ism"], "neologism", ["pre-proto", "rt-morph", "suf-ology", "pre-meta"]],
  ["a single long speech", ["pre-mono", "rt-log"], "monolog", ["pre-poly", "rt-graph", "suf-ist", "pre-auto", "suf-ism"]],
  ["many words", ["pre-poly", "rt-log"], "polylog", ["pre-mono", "rt-graph", "suf-tion", "pre-auto", "suf-ism"]],
  ["to make into a logical system", ["rt-log", "suf-ize"], "logize", ["rt-graph", "suf-ism", "pre-neo", "pre-auto", "suf-ist"]],
  ["the practice of original reasoning", ["pre-proto", "rt-log", "suf-ism"], "protologism", ["pre-neo", "rt-morph", "suf-ology", "pre-meta", "suf-ist"]],
  ["beyond reason", ["pre-meta", "rt-log"], "metalog", ["pre-proto", "rt-morph", "suf-ology", "pre-neo", "suf-oid"]],

  // =====================================================
  // rt-morph (form, shape)
  // =====================================================
  ["a change of form", ["pre-meta", "rt-morph"], "metamorph", ["rt-graph", "pre-proto", "suf-ize", "rt-chron", "suf-ous"]],
  ["having many forms", ["pre-poly", "rt-morph", "suf-ous"], "polymorphous", ["pre-mono", "rt-graph", "suf-ist", "pre-meta"]],
  ["an original form", ["pre-proto", "rt-morph"], "protomorph", ["pre-neo", "suf-ology", "rt-anthrop", "rt-cosm", "suf-ize"]],
  ["without form", ["rt-morph", "suf-less"], "morphless", ["rt-graph", "pre-un", "suf-ness", "rt-path", "suf-ful"]],
  ["resembling a form", ["rt-morph", "suf-oid"], "morphoid", ["rt-graph", "suf-esque", "pre-proto", "suf-ling", "rt-cosm"]],
  ["to make into a form", ["rt-morph", "suf-ize"], "morphize", ["rt-graph", "suf-ism", "pre-meta", "pre-proto", "suf-ist"]],
  ["the study of forms", ["rt-morph", "suf-ology"], "morphology", ["rt-graph", "pre-auto", "suf-ism", "rt-log", "suf-ist"]],
  ["a new form", ["pre-neo", "rt-morph"], "neomorph", ["pre-proto", "suf-ology", "rt-anthrop", "rt-cosm", "suf-ize"]],
  ["one form", ["pre-mono", "rt-morph"], "monomorph", ["pre-poly", "rt-graph", "suf-ist", "pre-auto", "suf-ism"]],
  ["excessive form", ["pre-hyper", "rt-morph", "suf-ism"], "hypermorphism", ["pre-over", "rt-graph", "suf-ology", "pre-auto", "suf-ist"]],

  // =====================================================
  // rt-path (feeling, suffering)
  // =====================================================
  ["the study of suffering", ["rt-path", "suf-ology"], "pathology", ["rt-graph", "pre-mono", "suf-ism", "rt-cosm", "pre-anti"]],
  ["full of suffering", ["rt-path", "suf-ful"], "pathful", ["rt-morph", "suf-less", "pre-anti", "suf-ology", "rt-cred"]],
  ["against suffering", ["pre-anti", "rt-path"], "antipath", ["pre-contra", "rt-morph", "suf-ism", "rt-cosm", "suf-ist"]],
  ["feeling between people", ["pre-inter", "rt-path", "suf-ing"], "interpathing", ["pre-trans", "rt-morph", "suf-tion", "pre-sub", "suf-er"]],
  ["self-feeling", ["pre-auto", "rt-path"], "autopath", ["pre-mono", "rt-graph", "suf-ism", "pre-meta", "suf-er"]],
  ["excessive feeling", ["pre-hyper", "rt-path", "suf-ism"], "hyperpathism", ["pre-over", "rt-graph", "suf-ology", "pre-auto", "suf-ist"]],

  // =====================================================
  // rt-chron (time)
  // =====================================================
  ["beyond time", ["pre-meta", "rt-chron"], "metachron", ["pre-proto", "rt-morph", "suf-ology", "pre-neo", "suf-oid"]],
  ["somewhat resembling time", ["rt-chron", "suf-ish"], "chronish", ["rt-cosm", "suf-oid", "pre-neo", "rt-morph", "suf-esque"]],
  ["one who deals in time", ["rt-chron", "rt-monger"], "chronomonger", ["rt-cosm", "suf-er", "pre-over", "rt-wright", "suf-ship"]],
  ["the study of time", ["rt-chron", "suf-ology"], "chronology", ["rt-cosm", "pre-auto", "suf-ism", "rt-log", "suf-ist"]],
  ["to synchronize; to make timely", ["rt-chron", "suf-ize"], "chronize", ["rt-cosm", "suf-ism", "pre-auto", "rt-log", "suf-ist"]],
  ["before time", ["pre-pre", "rt-chron"], "prechron", ["pre-fore", "rt-morph", "suf-ology", "pre-neo", "suf-oid"]],
  ["first in time", ["pre-proto", "rt-chron"], "protochron", ["pre-neo", "rt-morph", "suf-ology", "pre-meta", "suf-oid"]],
  ["in the direction of time", ["rt-chron", "rt-ward"], "chronward", ["rt-cosm", "suf-ly", "pre-re", "suf-ment", "rt-vers"]],

  // =====================================================
  // rt-cred (believe)
  // =====================================================
  ["without belief", ["rt-cred", "suf-less"], "credless", ["rt-vers", "suf-ful", "pre-dis", "suf-ment", "rt-duct"]],
  ["realm of belief", ["rt-cred", "suf-dom"], "creddom", ["rt-vers", "suf-ship", "pre-un", "suf-ness", "rt-fac"]],
  ["not believable", ["pre-un", "rt-cred", "suf-able"], "uncredable", ["pre-dis", "rt-rupt", "suf-ive", "suf-ness", "pre-re"]],
  ["full of belief", ["rt-cred", "suf-ful"], "credful", ["rt-vers", "suf-less", "pre-dis", "suf-ment", "rt-duct"]],
  ["believing wrongly", ["pre-mis", "rt-cred", "suf-ing"], "miscreding", ["pre-over", "rt-port", "suf-tion", "pre-re", "suf-ment"]],
  ["one who believes excessively", ["pre-over", "rt-cred", "suf-er"], "overcreder", ["pre-mis", "rt-port", "suf-tion", "pre-re", "suf-ment"]],

  // =====================================================
  // rt-fac (make, do)
  // =====================================================
  ["the act of making", ["rt-fac", "suf-tion"], "faction", ["rt-duct", "suf-ment", "pre-re", "pre-sub", "suf-er"]],
  ["one who makes", ["rt-fac", "suf-er"], "facer", ["rt-duct", "suf-tion", "pre-re", "pre-sub", "suf-ment"]],
  ["capable of being made", ["rt-fac", "suf-able"], "facable", ["rt-duct", "suf-ive", "pre-re", "pre-sub", "suf-ness"]],
  ["making again", ["pre-re", "rt-fac", "suf-tion"], "refaction", ["pre-dis", "rt-duct", "suf-ment", "pre-sub", "suf-er"]],
  ["making above and beyond", ["pre-super", "rt-fac", "suf-tion"], "superfaction", ["pre-sub", "rt-duct", "suf-ment", "pre-re", "suf-er"]],
  ["maker of things", ["rt-fac", "rt-wright"], "facowright", ["rt-duct", "suf-er", "pre-re", "suf-dom", "rt-port"]],
  ["the practice of self-making", ["pre-auto", "rt-fac", "suf-ism"], "autofacism", ["pre-mono", "rt-duct", "suf-tion", "pre-re", "suf-er"]],

  // =====================================================
  // rt-rupt (break)
  // =====================================================
  ["tending to break apart", ["pre-dis", "rt-rupt", "suf-ive"], "disruptive", ["pre-re", "rt-scrib", "suf-tion", "pre-inter", "suf-ous"]],
  ["not breakable", ["pre-un", "rt-rupt", "suf-able"], "unruptable", ["pre-dis", "rt-vers", "suf-ive", "suf-ness", "pre-re"]],
  ["the act of breaking between", ["pre-inter", "rt-rupt", "suf-tion"], "interruption", ["pre-trans", "rt-port", "suf-ment", "pre-sub", "suf-er"]],
  ["breaking out", ["pre-ex", "rt-rupt", "suf-tion"], "exruption", ["pre-in", "rt-port", "suf-ment", "pre-sub", "suf-er"]],
  ["one who breaks excessively", ["pre-over", "rt-rupt", "suf-er"], "overrupter", ["pre-mis", "rt-duct", "suf-tion", "pre-sub", "suf-ment"]],
  ["wrongly breaking", ["pre-mis", "rt-rupt", "suf-ing"], "misrupting", ["pre-over", "rt-port", "suf-tion", "pre-re", "suf-ment"]],
  ["the state of being broken", ["rt-rupt", "suf-ness"], "ruptness", ["rt-vers", "suf-dom", "pre-un", "suf-ment", "rt-fac"]],

  // =====================================================
  // rt-voc (voice, call)
  // =====================================================
  ["state of being without voice", ["rt-voc", "suf-less", "suf-ness"], "voclessness", ["rt-cred", "suf-ful", "pre-dis", "suf-dom", "suf-ment"]],
  ["calling out", ["pre-ex", "rt-voc", "suf-tion"], "exvocation", ["pre-in", "rt-port", "suf-ment", "pre-sub", "suf-er"]],
  ["full of voice", ["rt-voc", "suf-ful"], "vocful", ["rt-cred", "suf-less", "pre-dis", "suf-ment", "rt-duct"]],
  ["one who calls", ["rt-voc", "suf-er"], "vocer", ["rt-duct", "suf-tion", "pre-re", "pre-sub", "suf-ment"]],
  ["calling against", ["pre-contra", "rt-voc", "suf-tion"], "contravocation", ["pre-anti", "rt-duct", "suf-ment", "pre-re", "suf-er"]],
  ["to make into voice", ["rt-voc", "suf-ize"], "vocize", ["rt-duct", "suf-ism", "pre-re", "pre-auto", "suf-ist"]],
  ["many voices", ["pre-poly", "rt-voc", "suf-ous"], "polyvocous", ["pre-mono", "rt-graph", "suf-ist", "pre-auto", "suf-ism"]],

  // =====================================================
  // rt-monger (dealer, seller)
  // =====================================================
  ["dealer in fear", ["rt-phobe", "rt-monger"], "phobemonger", ["rt-phile", "suf-er", "pre-over", "suf-ship", "rt-cred"]],
  ["dealer in words", ["rt-log", "rt-monger"], "logomonger", ["rt-graph", "suf-er", "pre-neo", "suf-dom", "rt-morph"]],
  ["dealer in suffering", ["rt-path", "rt-monger"], "pathomonger", ["rt-morph", "suf-er", "pre-anti", "suf-dom", "rt-cred"]],
  ["dealer in belief", ["rt-cred", "rt-monger"], "credomonger", ["rt-vers", "suf-er", "pre-over", "suf-dom", "rt-fac"]],

  // =====================================================
  // rt-phile (lover of)
  // =====================================================
  ["lover of time", ["rt-chron", "rt-phile"], "chronophile", ["rt-phobe", "suf-ist", "pre-auto", "rt-cosm", "suf-ism"]],
  ["lover of the universe", ["rt-cosm", "rt-phile"], "cosmophile", ["rt-phobe", "suf-ist", "pre-auto", "rt-anthrop", "suf-ism"]],
  ["lover of humans", ["rt-anthrop", "rt-phile"], "anthropophile", ["rt-phobe", "suf-ist", "pre-auto", "rt-cosm", "suf-ism"]],
  ["lover of law", ["rt-nom", "rt-phile"], "nomophile", ["rt-phobe", "suf-ist", "pre-auto", "rt-cosm", "suf-ism"]],
  ["lover of form", ["rt-morph", "rt-phile"], "morphophile", ["rt-phobe", "suf-ist", "pre-auto", "rt-log", "suf-ism"]],

  // =====================================================
  // rt-phobe (one who fears)
  // =====================================================
  ["one who fears humans", ["rt-anthrop", "rt-phobe"], "anthropophobe", ["rt-phile", "pre-neo", "suf-ology", "rt-cosm", "suf-ism"]],
  ["one who fears the universe", ["rt-cosm", "rt-phobe"], "cosmophobe", ["rt-phile", "suf-ist", "pre-auto", "rt-anthrop", "suf-ism"]],
  ["one who fears time", ["rt-chron", "rt-phobe"], "chronophobe", ["rt-phile", "suf-ist", "pre-auto", "rt-cosm", "suf-ism"]],
  ["one who fears change of form", ["rt-morph", "rt-phobe"], "morphophobe", ["rt-phile", "suf-ist", "pre-auto", "rt-log", "suf-ism"]],

  // =====================================================
  // rt-cracy (rule, government by)
  // =====================================================
  ["the practice of self-rule", ["pre-auto", "rt-cracy", "suf-ism"], "autocracism", ["pre-mono", "rt-archy", "suf-ist", "rt-nom", "suf-dom"]],
  ["rule by one", ["pre-mono", "rt-cracy"], "monocracy", ["pre-poly", "rt-archy", "suf-ist", "rt-nom", "suf-dom"]],
  ["rule by many", ["pre-poly", "rt-cracy"], "polycracy", ["pre-mono", "rt-archy", "suf-ist", "rt-nom", "suf-dom"]],
  ["new system of rule", ["pre-neo", "rt-cracy"], "neocracy", ["pre-proto", "rt-archy", "suf-ist", "rt-nom", "suf-dom"]],
  ["rule above all others", ["pre-super", "rt-cracy"], "supercracy", ["pre-sub", "rt-archy", "suf-ist", "rt-nom", "suf-dom"]],
  ["rule from under", ["pre-sub", "rt-cracy"], "subcracy", ["pre-super", "rt-archy", "suf-ist", "rt-nom", "suf-dom"]],

  // =====================================================
  // rt-archy (rule, leadership)
  // =====================================================
  ["rule by one person", ["pre-mono", "rt-archy"], "monarchy", ["rt-cracy", "pre-poly", "suf-ist", "rt-nom", "pre-auto"]],
  ["rule by many", ["pre-poly", "rt-archy"], "polyarchy", ["pre-mono", "rt-cracy", "suf-ist", "rt-nom", "pre-auto"]],
  ["original rule; first leadership", ["pre-proto", "rt-archy"], "protoarchy", ["pre-neo", "rt-cracy", "suf-ist", "rt-nom", "suf-dom"]],
  ["self-rule", ["pre-auto", "rt-archy"], "autoarchy", ["pre-mono", "rt-cracy", "suf-ism", "rt-nom", "suf-dom"]],
  ["excessive rule", ["pre-hyper", "rt-archy"], "hyperarchy", ["pre-over", "rt-cracy", "suf-ist", "rt-nom", "suf-dom"]],

  // =====================================================
  // rt-gon (angle, corner)
  // =====================================================
  ["having many angles", ["pre-poly", "rt-gon", "suf-ous"], "polygonous", ["pre-mono", "rt-morph", "suf-ist", "rt-graph", "suf-ism"]],
  ["having one angle", ["pre-mono", "rt-gon"], "monogon", ["pre-poly", "rt-morph", "suf-ist", "rt-graph", "suf-ism"]],
  ["the study of angles", ["rt-gon", "suf-ology"], "gonology", ["rt-morph", "pre-auto", "suf-ism", "rt-log", "suf-ist"]],
  ["resembling an angle", ["rt-gon", "suf-oid"], "gonoid", ["rt-morph", "suf-esque", "pre-proto", "suf-ling", "rt-cosm"]],
  ["somewhat angular", ["rt-gon", "suf-ish"], "gonish", ["rt-morph", "suf-oid", "pre-neo", "rt-cosm", "suf-esque"]],

  // =====================================================
  // rt-anthrop (human)
  // =====================================================
  ["a small human", ["rt-anthrop", "suf-ling"], "anthropling", ["rt-cosm", "suf-oid", "pre-neo", "suf-dom", "rt-phile"]],
  ["resembling a human", ["rt-anthrop", "suf-oid"], "anthropoid", ["rt-phile", "suf-esque", "pre-proto", "rt-cosm", "suf-ling"]],
  ["the study of humans", ["rt-anthrop", "suf-ology"], "anthropology", ["rt-cosm", "pre-auto", "suf-ism", "rt-log", "suf-ist"]],
  ["the doctrine of human primacy", ["rt-anthrop", "suf-ism"], "anthropism", ["rt-cosm", "suf-ology", "pre-auto", "rt-log", "suf-ist"]],
  ["in the style of humans", ["rt-anthrop", "suf-esque"], "anthropesque", ["rt-cosm", "suf-oid", "pre-neo", "suf-dom", "rt-phile"]],
  ["to make human", ["rt-anthrop", "suf-ize"], "anthropize", ["rt-cosm", "suf-ism", "pre-auto", "rt-log", "suf-ist"]],

  // =====================================================
  // rt-cosm (universe, order)
  // =====================================================
  ["the study of the universe", ["rt-cosm", "suf-ology"], "cosmology", ["rt-path", "pre-dis", "suf-ive", "rt-duct", "pre-un"]],
  ["in the style of the universe", ["rt-cosm", "suf-esque"], "cosmesque", ["rt-anthrop", "suf-oid", "pre-meta", "rt-morph", "suf-ism"]],
  ["one who practices universal order", ["rt-cosm", "suf-ist"], "cosmist", ["rt-anthrop", "suf-ology", "pre-auto", "rt-log", "suf-ism"]],
  ["resembling the universe", ["rt-cosm", "suf-oid"], "cosmoid", ["rt-anthrop", "suf-esque", "pre-proto", "suf-ling", "rt-morph"]],
  ["beyond the universe", ["pre-meta", "rt-cosm"], "metacosm", ["pre-proto", "rt-morph", "suf-ology", "pre-neo", "suf-oid"]],
  ["a new universe", ["pre-neo", "rt-cosm"], "neocosm", ["pre-proto", "rt-morph", "suf-ology", "pre-meta", "suf-oid"]],
  ["first universe", ["pre-proto", "rt-cosm"], "protocosm", ["pre-neo", "rt-morph", "suf-ology", "pre-meta", "suf-oid"]],

  // =====================================================
  // rt-nom (law, custom, name)
  // =====================================================
  ["the study of laws", ["rt-nom", "suf-ology"], "nomology", ["rt-cosm", "pre-auto", "suf-ism", "rt-log", "suf-ist"]],
  ["one who practices law", ["rt-nom", "suf-ist"], "nomist", ["rt-cosm", "suf-ology", "pre-auto", "rt-log", "suf-ism"]],
  ["self-governing", ["pre-auto", "rt-nom"], "autonom", ["pre-mono", "rt-archy", "suf-ism", "rt-cracy", "suf-dom"]],
  ["many laws", ["pre-poly", "rt-nom"], "polynom", ["pre-mono", "rt-archy", "suf-ist", "rt-cracy", "suf-dom"]],
  ["dealer in names", ["rt-nom", "rt-monger"], "nomomonger", ["rt-cosm", "suf-er", "pre-over", "rt-wright", "suf-ship"]],
  ["beyond the law", ["pre-meta", "rt-nom"], "metanom", ["pre-proto", "rt-morph", "suf-ology", "pre-neo", "suf-oid"]],

  // =====================================================
  // Cross-family: Germanic prefix + Greek/Latin root
  // =====================================================
  ["surpassing all human limits", ["pre-out", "rt-anthrop", "suf-ing"], "outanthropping", ["pre-over", "rt-cosm", "suf-tion", "pre-mis", "suf-er"]],
  ["excessive recording", ["pre-over", "rt-graph", "suf-ing"], "overgraphing", ["pre-mis", "rt-scrib", "suf-tion", "pre-re", "suf-er"]],
  ["one who wrongly believes", ["pre-mis", "rt-cred", "suf-er"], "miscreder", ["pre-over", "rt-port", "suf-tion", "pre-re", "suf-ment"]],
  ["one who surpasses in carrying", ["pre-out", "rt-port", "suf-er"], "outporter", ["pre-over", "rt-duct", "suf-tion", "pre-mis", "suf-ment"]],
  ["the front of seeing", ["pre-fore", "rt-spect"], "forespect", ["pre-pre", "rt-duct", "suf-tion", "pre-over", "suf-er"]],
  ["withdrawing belief", ["pre-with", "rt-cred", "suf-ing"], "withcreding", ["pre-un", "rt-vers", "suf-tion", "pre-dis", "suf-ment"]],
  ["standing against form", ["pre-with", "rt-morph"], "withmorph", ["pre-un", "rt-graph", "suf-tion", "pre-dis", "suf-ment"]],

  // =====================================================
  // Cross-family: Latin prefix + OE suffix
  // =====================================================
  ["the realm of disbelief", ["pre-dis", "rt-cred", "suf-dom"], "discreddom", ["pre-re", "rt-vers", "suf-ship", "suf-ness", "rt-fac"]],
  ["the state of carrying below", ["pre-sub", "rt-port", "suf-ness"], "subportness", ["pre-inter", "rt-duct", "suf-tion", "pre-re", "suf-ment"]],
  ["somewhat leading", ["rt-duct", "suf-ish"], "ductish", ["rt-port", "suf-oid", "pre-re", "suf-esque", "rt-vers"]],
  ["in the manner of looking", ["rt-spect", "suf-ly"], "spectly", ["rt-duct", "suf-ness", "pre-re", "suf-ment", "rt-vers"]],
  ["a small break", ["rt-rupt", "suf-ling"], "ruptling", ["rt-vers", "suf-oid", "pre-un", "suf-dom", "rt-fac"]],
  ["the office of making", ["rt-fac", "suf-ship"], "facship", ["rt-duct", "suf-dom", "pre-sub", "suf-ment", "rt-vers"]],

  // =====================================================
  // Cross-family: Greek prefix + OE root/suffix
  // =====================================================
  ["a self-maker", ["pre-auto", "rt-wright"], "autowright", ["pre-mono", "suf-er", "rt-graph", "suf-ism", "rt-morph"]],
  ["dealing in one thing", ["pre-mono", "rt-monger"], "monomonger", ["pre-poly", "suf-er", "rt-graph", "suf-ism", "rt-morph"]],
  ["many makers", ["pre-poly", "rt-wright"], "polywright", ["pre-mono", "suf-er", "rt-graph", "suf-ism", "rt-morph"]],

  // =====================================================
  // More triple-morpheme combos
  // =====================================================
  ["the practice of looking between", ["pre-inter", "rt-spect", "suf-ism"], "interspectism", ["pre-trans", "rt-port", "suf-tion", "pre-sub", "suf-er"]],
  ["one who leads across", ["pre-trans", "rt-duct", "suf-er"], "transducter", ["pre-inter", "rt-port", "suf-tion", "pre-sub", "suf-ment"]],
  ["tending to carry out", ["pre-ex", "rt-port", "suf-ive"], "exportive", ["pre-in", "rt-duct", "suf-tion", "pre-sub", "suf-ment"]],
  ["the act of turning against", ["pre-contra", "rt-vers", "suf-tion"], "contraversion", ["pre-anti", "rt-duct", "suf-ment", "pre-re", "suf-er"]],
  ["the result of sending", ["rt-mit", "suf-ment"], "mitment", ["rt-port", "suf-tion", "pre-re", "pre-sub", "suf-er"]],
  ["the doctrine of being against law", ["pre-anti", "rt-nom", "suf-ism"], "antinomism", ["pre-contra", "rt-archy", "suf-ist", "rt-cracy", "suf-dom"]],
  ["above and beyond human", ["pre-super", "rt-anthrop", "suf-ism"], "superanthropism", ["pre-sub", "rt-cosm", "suf-ology", "pre-auto", "suf-ist"]],
  ["the original law", ["pre-proto", "rt-nom", "suf-ism"], "protonomism", ["pre-neo", "rt-archy", "suf-ist", "rt-cracy", "suf-dom"]],
  ["the act of sending forward", ["pre-fore", "rt-mit", "suf-tion"], "foremittion", ["pre-pre", "rt-duct", "suf-ment", "pre-over", "suf-er"]],
  ["one who writes for oneself", ["pre-auto", "rt-scrib", "suf-er"], "autoscriber", ["pre-mono", "rt-graph", "suf-ist", "pre-meta", "suf-ism"]],
  ["excessively breaking", ["pre-hyper", "rt-rupt", "suf-ive"], "hyperruptive", ["pre-over", "rt-vers", "suf-tion", "pre-dis", "suf-ous"]],
  ["writing across", ["pre-trans", "rt-scrib", "suf-tion"], "transcribtion", ["pre-inter", "rt-port", "suf-ment", "pre-sub", "suf-er"]],
  ["capable of being turned across", ["pre-trans", "rt-vers", "suf-able"], "transversable", ["pre-re", "rt-rupt", "suf-ive", "suf-ness", "pre-dis"]],
  ["one who looks above", ["pre-super", "rt-spect", "suf-er"], "superspecter", ["pre-sub", "rt-duct", "suf-tion", "pre-re", "suf-ment"]],
  ["tending to turn under", ["pre-sub", "rt-vers", "suf-ive"], "subversive", ["pre-inter", "rt-rupt", "suf-tion", "pre-re", "suf-ous"]],
  ["the result of carrying again", ["pre-re", "rt-port", "suf-ment"], "reportment", ["pre-dis", "rt-duct", "suf-tion", "pre-sub", "suf-er"]],
  ["not capable of being sent", ["pre-un", "rt-mit", "suf-able"], "unmittable", ["pre-dis", "rt-vers", "suf-ive", "suf-ness", "pre-re"]],
  ["the realm of writing", ["rt-scrib", "suf-dom"], "scribdom", ["rt-vers", "suf-ship", "pre-un", "suf-ness", "rt-fac"]],
  ["a lesser voice", ["rt-voc", "suf-ling"], "vocling", ["rt-duct", "suf-oid", "pre-un", "suf-dom", "rt-fac"]],
  ["one who does; a doer", ["rt-fac", "suf-ster"], "facster", ["rt-duct", "suf-er", "pre-re", "suf-dom", "rt-port"]],
  ["resembling a break", ["rt-rupt", "suf-oid"], "ruptoid", ["rt-morph", "suf-esque", "pre-proto", "suf-ling", "rt-cosm"]],
  ["in the style of turning", ["rt-vers", "suf-esque"], "versesque", ["rt-morph", "suf-oid", "pre-proto", "suf-ling", "rt-cosm"]],
  ["the result of leading", ["rt-duct", "suf-ment"], "ductment", ["rt-port", "suf-tion", "pre-re", "pre-sub", "suf-er"]],
  ["between times", ["pre-inter", "rt-chron", "suf-ous"], "interchronous", ["pre-trans", "rt-morph", "suf-ist", "pre-sub", "suf-ism"]],
  ["upon the human condition", ["pre-epi", "rt-anthrop", "suf-ism"], "epianthropism", ["pre-meta", "rt-cosm", "suf-ology", "pre-neo", "suf-ist"]],
  ["against the form", ["pre-anti", "rt-morph", "suf-ist"], "antimorphist", ["pre-contra", "rt-graph", "suf-ism", "pre-neo", "suf-ology"]],
  ["one who does time-keeping", ["rt-chron", "suf-ster"], "chronster", ["rt-cosm", "suf-er", "pre-neo", "suf-dom", "rt-morph"]],
  ["the act of carrying across", ["pre-trans", "rt-port", "suf-tion"], "transportation", ["rt-duct", "pre-sub", "suf-ment", "pre-re"]],
];

// ============================================================
// Procedural puzzle generation
// ============================================================

// Meaning templates for composing clues from morpheme meanings
const PREFIX_TEMPLATES: Record<string, (rootMeaning: string) => string> = {
  "pre-un": (r) => `not ${r}`,
  "pre-re": (r) => `${r} again`,
  "pre-dis": (r) => `${r} apart`,
  "pre-pre": (r) => `${r} beforehand`,
  "pre-mis": (r) => `wrongly ${r}`,
  "pre-over": (r) => `excessively ${r}`,
  "pre-out": (r) => `surpassing in ${r}`,
  "pre-in": (r) => `${r} into`,
  "pre-sub": (r) => `${r} from below`,
  "pre-inter": (r) => `${r} between`,
  "pre-anti": (r) => `against ${r}`,
  "pre-auto": (r) => `self-${r}`,
  "pre-trans": (r) => `${r} across`,
  "pre-super": (r) => `${r} above all`,
  "pre-contra": (r) => `${r} in opposition`,
  "pre-mono": (r) => `single ${r}`,
  "pre-poly": (r) => `many ${r}`,
  "pre-ex": (r) => `${r} outward`,
  "pre-fore": (r) => `${r} in advance`,
  "pre-with": (r) => `${r} against`,
  "pre-epi": (r) => `${r} upon`,
  "pre-meta": (r) => `beyond ${r}`,
  "pre-hyper": (r) => `excessive ${r}`,
  "pre-neo": (r) => `new ${r}`,
  "pre-proto": (r) => `original ${r}`,
};

const SUFFIX_TEMPLATES: Record<string, (rootMeaning: string) => string> = {
  "suf-tion": (r) => `the act of ${r}`,
  "suf-able": (r) => `capable of ${r}`,
  "suf-ness": (r) => `the state of ${r}`,
  "suf-ment": (r) => `the result of ${r}`,
  "suf-ful": (r) => `full of ${r}`,
  "suf-less": (r) => `without ${r}`,
  "suf-ly": (r) => `in the manner of ${r}`,
  "suf-er": (r) => `one who does ${r}`,
  "suf-ing": (r) => `ongoing ${r}`,
  "rt-ward": (r) => `in the direction of ${r}`,
  "suf-ous": (r) => `having ${r}`,
  "suf-ive": (r) => `tending to ${r}`,
  "suf-ist": (r) => `one who practices ${r}`,
  "suf-ism": (r) => `the doctrine of ${r}`,
  "suf-ize": (r) => `to make into ${r}`,
  "suf-ology": (r) => `the study of ${r}`,
  "suf-dom": (r) => `the realm of ${r}`,
  "suf-ship": (r) => `the office of ${r}`,
  "suf-ish": (r) => `somewhat ${r}`,
  "suf-esque": (r) => `in the style of ${r}`,
  "suf-ling": (r) => `a small ${r}`,
  "suf-ster": (r) => `one who does ${r}`,
  "suf-oid": (r) => `resembling ${r}`,
};

// Second roots that combine with a primary root
const ROOT_PAIR_TEMPLATES: Record<string, (rootMeaning: string) => string> = {
  "rt-phile": (r) => `lover of ${r}`,
  "rt-phobe": (r) => `one who fears ${r}`,
  "rt-cracy": (r) => `rule by ${r}`,
  "rt-archy": (r) => `leadership of ${r}`,
  "rt-wright": (r) => `maker of ${r}`,
  "rt-monger": (r) => `dealer in ${r}`,
  "rt-ward": (r) => `in the direction of ${r}`,
};

const PREFIXES = MORPHEME_DECK.filter(t => t.morpheme.type === "prefix");
const ROOTS = MORPHEME_DECK.filter(t => t.morpheme.type === "root");
const SUFFIXES = MORPHEME_DECK.filter(t => t.morpheme.type === "suffix");

// Roots that work as "second roots" (combining forms)
const COMBINABLE_ROOT_IDS = new Set(Object.keys(ROOT_PAIR_TEMPLATES));
const PRIMARY_ROOTS = ROOTS.filter(t => !COMBINABLE_ROOT_IDS.has(t.morpheme.id));
const COMBINING_ROOTS = ROOTS.filter(t => COMBINABLE_ROOT_IDS.has(t.morpheme.id));

// ---------------------------------------------------------------------------
// Phonotactic joining: insert connecting vowels at morpheme boundaries
// ---------------------------------------------------------------------------

const VOWELS = new Set('aeiouAEIOU');

/**
 * English morphophonemics for combining morphemes:
 *
 * 1. Root + root (Greek combining form): insert 'o' between consonant clusters
 *    chronophile, anthropology, cosmography (not chronphile, anthroplogy)
 *
 * 2. Root + root (Germanic): insert 'e' between consonant clusters
 *    wheelwright already has vowel, but "craftemonger" > "craftmonger"
 *    Actually Germanic compounds rarely need it, so we use 'o' as default
 *
 * 3. Prefix + root / root + suffix: generally no connector needed
 *    (transport, prescribe, reduction are already fine)
 *    BUT: if a prefix ends in consonant and root starts with same consonant,
 *    the double is kept (e.g. "misspell") which is correct concatenation.
 *
 * 4. Vowel hiatus (vowel + vowel at boundary): keep both; English tolerates
 *    this (auto-immune, re-enter) and it's clearer for learners.
 */
function assembleWord(tiles: MorphemeTile[]): string {
  if (tiles.length === 0) return '';

  const parts = tiles.map(t => ({
    form: t.morpheme.form.replace(/^-|-$/g, ''),
    type: t.morpheme.type,
    origin: t.morpheme.origin_language,
  }));

  let result = parts[0].form;

  for (let i = 1; i < parts.length; i++) {
    const prev = parts[i - 1];
    const curr = parts[i];
    const lastChar = result[result.length - 1];
    const firstChar = curr.form[0];

    // Insert connecting vowel between two roots when consonant meets consonant
    if (prev.type === 'root' && curr.type === 'root'
        && !VOWELS.has(lastChar) && !VOWELS.has(firstChar)) {
      // Greek 'o' is the standard English combining vowel
      result += 'o' + curr.form;
    }
    // Between any other morpheme types: just concatenate
    // (prefix+root, root+suffix already work: "transport", "duction", etc.)
    else {
      result += curr.form;
    }
  }

  return result;
}

function buildMeaning(parts: MorphemeTile[]): string {
  if (parts.length === 2) {
    const [a, b] = parts;
    // prefix + root
    if (a.morpheme.type === "prefix" && b.morpheme.type === "root") {
      const tpl = PREFIX_TEMPLATES[a.morpheme.id];
      return tpl ? tpl(b.morpheme.meaning) : `${a.morpheme.meaning} ${b.morpheme.meaning}`;
    }
    // root + suffix
    if (a.morpheme.type === "root" && (b.morpheme.type === "suffix" || SUFFIX_TEMPLATES[b.morpheme.id])) {
      const tpl = SUFFIX_TEMPLATES[b.morpheme.id];
      return tpl ? tpl(a.morpheme.meaning) : `${a.morpheme.meaning} ${b.morpheme.meaning}`;
    }
    // root + combining root
    if (a.morpheme.type === "root" && b.morpheme.type === "root") {
      const tpl = ROOT_PAIR_TEMPLATES[b.morpheme.id];
      return tpl ? tpl(a.morpheme.meaning) : `${a.morpheme.meaning} ${b.morpheme.meaning}`;
    }
  }

  if (parts.length === 3) {
    const [a, b, c] = parts;
    // prefix + root + suffix
    if (a.morpheme.type === "prefix") {
      const rootMeaning = b.morpheme.meaning;
      const sufTpl = SUFFIX_TEMPLATES[c.morpheme.id];
      const preTpl = PREFIX_TEMPLATES[a.morpheme.id];
      const rootPhrase = sufTpl ? sufTpl(rootMeaning) : `${rootMeaning} ${c.morpheme.meaning}`;
      return preTpl ? preTpl(rootPhrase) : `${a.morpheme.meaning} ${rootPhrase}`;
    }
  }

  if (parts.length === 4) {
    const [a, b, c, d] = parts;
    if (a.morpheme.type === "prefix" && b.morpheme.type === "root") {
      // prefix + root + suffix + suffix
      const rootMeaning = b.morpheme.meaning;
      const suf1Tpl = SUFFIX_TEMPLATES[c.morpheme.id];
      const suf2Tpl = SUFFIX_TEMPLATES[d.morpheme.id];
      const preTpl = PREFIX_TEMPLATES[a.morpheme.id];
      let phrase = suf1Tpl ? suf1Tpl(rootMeaning) : `${rootMeaning} ${c.morpheme.meaning}`;
      phrase = suf2Tpl ? suf2Tpl(phrase) : `${phrase} ${d.morpheme.meaning}`;
      return preTpl ? preTpl(phrase) : `${a.morpheme.meaning} ${phrase}`;
    }
    if (a.morpheme.type === "prefix" && b.morpheme.type === "prefix") {
      // prefix + prefix + root + suffix
      const rootMeaning = c.morpheme.meaning;
      const sufTpl = SUFFIX_TEMPLATES[d.morpheme.id];
      const pre1Tpl = PREFIX_TEMPLATES[a.morpheme.id];
      const pre2Tpl = PREFIX_TEMPLATES[b.morpheme.id];
      let phrase = sufTpl ? sufTpl(rootMeaning) : `${rootMeaning} ${d.morpheme.meaning}`;
      phrase = pre2Tpl ? pre2Tpl(phrase) : `${b.morpheme.meaning} ${phrase}`;
      return pre1Tpl ? pre1Tpl(phrase) : `${a.morpheme.meaning} ${phrase}`;
    }
  }

  if (parts.length === 5) {
    // prefix + prefix + root + suffix + suffix
    const [a, b, c, d, e] = parts;
    const rootMeaning = c.morpheme.meaning;
    const suf1Tpl = SUFFIX_TEMPLATES[d.morpheme.id];
    const suf2Tpl = SUFFIX_TEMPLATES[e.morpheme.id];
    const pre1Tpl = PREFIX_TEMPLATES[a.morpheme.id];
    const pre2Tpl = PREFIX_TEMPLATES[b.morpheme.id];
    let phrase = suf1Tpl ? suf1Tpl(rootMeaning) : `${rootMeaning} ${d.morpheme.meaning}`;
    phrase = suf2Tpl ? suf2Tpl(phrase) : `${phrase} ${e.morpheme.meaning}`;
    phrase = pre2Tpl ? pre2Tpl(phrase) : `${b.morpheme.meaning} ${phrase}`;
    return pre1Tpl ? pre1Tpl(phrase) : `${a.morpheme.meaning} ${phrase}`;
  }

  // Fallback: just join meanings
  return parts.map(t => t.morpheme.meaning).join("; ");
}

/** Generate a procedural puzzle from the morpheme deck */
function generateProceduralPuzzle(morphemeCount: number = 3): PuzzleChallenge {
  let correctTiles: MorphemeTile[];

  const pickPrefix = () => PREFIXES[Math.floor(Math.random() * PREFIXES.length)];
  const pickRoot = () => PRIMARY_ROOTS[Math.floor(Math.random() * PRIMARY_ROOTS.length)];
  const pickSuffix = () => SUFFIXES[Math.floor(Math.random() * SUFFIXES.length)];
  const pickCombiner = () => COMBINING_ROOTS.length > 0
    ? COMBINING_ROOTS[Math.floor(Math.random() * COMBINING_ROOTS.length)]
    : pickSuffix();

  // Ensure we don't pick duplicate morphemes
  const pickUnique = (picker: () => MorphemeTile, exclude: Set<string>): MorphemeTile => {
    let tile: MorphemeTile;
    let attempts = 0;
    do {
      tile = picker();
      attempts++;
    } while (exclude.has(tile.morpheme.id) && attempts < 50);
    return tile;
  };

  switch (morphemeCount) {
    case 2: {
      // prefix+root or root+suffix or root+combining-root
      const structures = [
        () => {
          const p = pickPrefix();
          const r = pickUnique(pickRoot, new Set([p.morpheme.id]));
          return [p, r];
        },
        () => {
          const r = pickRoot();
          const s = pickUnique(pickSuffix, new Set([r.morpheme.id]));
          return [r, s];
        },
        () => {
          const r = pickRoot();
          const c = pickUnique(pickCombiner, new Set([r.morpheme.id]));
          return [r, c];
        },
      ];
      correctTiles = structures[Math.floor(Math.random() * structures.length)]();
      break;
    }
    case 3: {
      // prefix+root+suffix
      const p = pickPrefix();
      const used = new Set([p.morpheme.id]);
      const r = pickUnique(pickRoot, used);
      used.add(r.morpheme.id);
      const s = pickUnique(pickSuffix, used);
      correctTiles = [p, r, s];
      break;
    }
    case 4: {
      // prefix+root+suffix+suffix or prefix+prefix+root+suffix
      if (Math.random() < 0.5) {
        const p = pickPrefix();
        const used = new Set([p.morpheme.id]);
        const r = pickUnique(pickRoot, used);
        used.add(r.morpheme.id);
        const s1 = pickUnique(pickSuffix, used);
        used.add(s1.morpheme.id);
        const s2 = pickUnique(pickSuffix, used);
        correctTiles = [p, r, s1, s2];
      } else {
        const p1 = pickPrefix();
        const used = new Set([p1.morpheme.id]);
        const p2 = pickUnique(pickPrefix, used);
        used.add(p2.morpheme.id);
        const r = pickUnique(pickRoot, used);
        used.add(r.morpheme.id);
        const s = pickUnique(pickSuffix, used);
        correctTiles = [p1, p2, r, s];
      }
      break;
    }
    case 5: {
      // prefix+prefix+root+suffix+suffix
      const p1 = pickPrefix();
      const used = new Set([p1.morpheme.id]);
      const p2 = pickUnique(pickPrefix, used);
      used.add(p2.morpheme.id);
      const r = pickUnique(pickRoot, used);
      used.add(r.morpheme.id);
      const s1 = pickUnique(pickSuffix, used);
      used.add(s1.morpheme.id);
      const s2 = pickUnique(pickSuffix, used);
      correctTiles = [p1, p2, r, s1, s2];
      break;
    }
    default:
      correctTiles = [pickPrefix(), pickRoot(), pickSuffix()];
  }

  const correctIds = correctTiles.map(t => t.morpheme.id);
  const word = assembleWord(correctTiles);
  const meaning = buildMeaning(correctTiles);

  // Pick distractors: 3-5 per puzzle
  const usedIds = new Set(correctIds);
  const distractorPool = MORPHEME_DECK.filter(t => !usedIds.has(t.morpheme.id));
  const distractorCount = Math.min(distractorPool.length, 3 + Math.floor(Math.random() * 3));
  const distractorTiles = pick(distractorPool, distractorCount);

  return {
    type: "build",
    morphemes: shuffle([...correctTiles, ...distractorTiles]),
    correctOrder: correctIds,
    assembledWord: word,
    targetMeaning: meaning,
    hint: `Select and arrange morphemes to express: "${meaning}"`,
  };
}

// Track used curated puzzles to avoid repeats
const usedCuratedIndices = new Set<number>();

/** Generate a Build puzzle with a specific morpheme count.
 *  For 2- and 3-morpheme puzzles: 30% curated, 70% procedural.
 *  For 4- and 5-morpheme puzzles: always procedural (no curated combos at that length).
 */
export function generateBuildPuzzle(morphemeCount: number = 3): PuzzleChallenge {
  // Only try curated for 2- and 3-morpheme puzzles
  if (morphemeCount <= 3) {
    if (usedCuratedIndices.size >= BUILD_COMBOS.length) {
      usedCuratedIndices.clear();
    }
    // Filter curated combos by morpheme count
    const matchingIndices = BUILD_COMBOS
      .map((combo, i) => ({ combo, i }))
      .filter(({ combo }) => combo[1].length === morphemeCount)
      .map(({ i }) => i)
      .filter(i => !usedCuratedIndices.has(i));

    if (Math.random() < 0.3 && matchingIndices.length > 0) {
      const idx = matchingIndices[Math.floor(Math.random() * matchingIndices.length)];
      return generateCuratedPuzzleByIndex(idx);
    }
  }
  return generateProceduralPuzzle(morphemeCount);
}

function generateCuratedPuzzleByIndex(idx: number): PuzzleChallenge {
  usedCuratedIndices.add(idx);

  const combo = BUILD_COMBOS[idx];
  const [meaning, correctIds, word, distractorIds] = combo;

  const correctTiles: MorphemeTile[] = correctIds
    .map(findTile)
    .filter((t): t is MorphemeTile => t !== undefined);

  let distractorTiles: MorphemeTile[] = distractorIds
    .map(findTile)
    .filter((t): t is MorphemeTile => t !== undefined);

  const totalTarget = Math.min(8, Math.max(6, correctTiles.length + distractorTiles.length));
  const distractorsNeeded = totalTarget - correctTiles.length;

  if (distractorTiles.length < distractorsNeeded) {
    const usedIds = new Set([...correctIds, ...distractorIds]);
    const extra = MORPHEME_DECK.filter((t) => !usedIds.has(t.morpheme.id));
    distractorTiles = [...distractorTiles, ...pick(extra, distractorsNeeded - distractorTiles.length)];
  }
  distractorTiles = distractorTiles.slice(0, distractorsNeeded);

  return {
    type: "build",
    morphemes: shuffle([...correctTiles, ...distractorTiles]),
    correctOrder: correctIds,
    assembledWord: word,
    targetMeaning: meaning,
    hint: `Select and arrange morphemes to express: "${meaning}"`,
  };
}

// ============================================================
// Evaluation (local, no API needed)
// ============================================================

/** Check if the player's arranged tiles match the correct order.
 *  Scoring: 20 points per morpheme in the correct position.
 */
export function evaluateArrangement(
  challenge: PuzzleChallenge,
  playerTileIds: string[]
): PuzzleResult {
  const correct = challenge.correctOrder;
  const pointsPerMorpheme = 20;
  const pointsPossible = correct.length * pointsPerMorpheme;

  // Per-morpheme position check
  const morphemeResults: boolean[] = correct.map((id, i) =>
    i < playerTileIds.length && playerTileIds[i] === id
  );
  const correctPositions = morphemeResults.filter(Boolean).length;
  const pointsEarned = correctPositions * pointsPerMorpheme;
  const isExactMatch = correctPositions === correct.length && playerTileIds.length === correct.length;

  // Check if they picked the right tiles but in wrong order
  const sameSet = playerTileIds.length === correct.length &&
    new Set(playerTileIds).size === new Set(correct).size &&
    playerTileIds.every(id => correct.includes(id));

  const assembledWord = challenge.assembledWord ?? "unknown";
  const meaning = challenge.targetMeaning ?? "unknown";

  if (isExactMatch) {
    return {
      correct: true,
      score: 100,
      pointsEarned,
      pointsPossible,
      morphemeResults,
      feedback: `"${assembledWord}" — ${meaning}`,
      actualMeaning: meaning,
      existingWord: assembledWord,
    };
  }

  if (sameSet) {
    return {
      correct: false,
      score: 50,
      pointsEarned,
      pointsPossible,
      morphemeResults,
      feedback: `Right morphemes, wrong order. The word is "${assembledWord}."`,
      actualMeaning: meaning,
      existingWord: assembledWord,
    };
  }

  // Wrong tiles
  const score = Math.round((correctPositions / correct.length) * 30);

  return {
    correct: false,
    score,
    pointsEarned,
    pointsPossible,
    morphemeResults,
    feedback: `The answer is "${assembledWord}" (${correct.map(id => {
      const tile = findTile(id);
      return tile ? tile.morpheme.form : id;
    }).join(" + ")}).`,
    actualMeaning: meaning,
    existingWord: assembledWord,
  };
}
