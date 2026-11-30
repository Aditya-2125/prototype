/*
 * Shared review engine for all three prototypes (Web, Mobile, Chinstrap.com).
 * Pure logic, no markup: which questions to ask, sport rules, reason chips,
 * facts, quality nudges, review strength and the saved review record.
 *
 * Flow: connection (sport program, relationship, season, duration) → rate
 * (anchored stars, "Not sure", nothing pre-filled) → why (reason chips for the
 * highest and lowest score, facts, one tailored prompt) → review & submit.
 * Quality checks only nudge; they never block.
 */
import {
  QUESTIONS, ANCHORS, REASONS, RELATIONSHIPS, RELATIONSHIP_WEIGHT, FACTS,
  SPORT_REQUIRED, isIndividual, INDIVIDUAL_QUESTION, INDIVIDUAL_REASONS, INDIVIDUAL_FACTS, promptFor,
} from "./review-data.js";

export { DURATIONS, SEASONS, TARGETS, APP_TARGETS, promptFor } from "./review-data.js";
export const STEPS = ["Your connection", "Rate", "Tell us why", "Review & submit"];

export function newReviewState(target, profileSport = "", ownerSports) {
  return {
    target: target || null, sport: defaultSport(target, profileSport, ownerSports), otherSport: false,
    relationship: "", season: "", duration: "",
    ratings: {}, notSure: {}, reasons: {}, facts: {}, text: "",
    showName: false, honest: false, nudgeOk: {}, rateStarted: 0,
  };
}

/** Sport programs a target runs. A verified owner's list wins over the directory. */
export function programsOf(target, ownerSports) {
  if (!target) return [];
  if (target.sport) return [target.sport];
  return ownerSports?.length ? ownerSports : target.sports || [];
}
export function defaultSport(target, profileSport = "", ownerSports) {
  const p = programsOf(target, ownerSports);
  return target?.sport || (p.length === 1 ? p[0] : p.includes(profileSport) ? profileSport : "");
}

export const kindOf = (st) => st.target?.kind || "school";
export const sportRequired = (st) => SPORT_REQUIRED.has(kindOf(st));
export const individual = (st) => isIndividual(st.sport);

/** Same keys and meaning for every sport; individual sports get adapted wording. */
export const questions = (st) => (QUESTIONS[kindOf(st)] || QUESTIONS.school).map(([k, l]) => [k, individual(st) && INDIVIDUAL_QUESTION[k] ? INDIVIDUAL_QUESTION[k] : l]);
export const reasonsFor = (st, k) => (individual(st) && INDIVIDUAL_REASONS[k]) || REASONS[k] || [[], []];
export const relationships = (st) => RELATIONSHIPS[kindOf(st)] || RELATIONSHIPS.default;
export const facts = (st) => (FACTS[kindOf(st)] || FACTS.default).map(([k, l, o]) => (individual(st) && INDIVIDUAL_FACTS[k] ? [k, ...INDIVIDUAL_FACTS[k]] : [k, l, o]));
export const anchor = (k, v) => (ANCHORS[k] || ANCHORS.default)[v - 1];
export const weight = (st) => RELATIONSHIP_WEIGHT[st.relationship] ?? 1;
export const relationshipLabel = (st) => (relationships(st).find(([k]) => k === st.relationship) || [])[1] || "";
export const prompt = (st) => promptFor(kindOf(st), st.ratings);

export const answered = (st) => questions(st).filter(([k]) => st.ratings[k] > 0);
export function overall(st) {
  const a = answered(st).map(([k]) => st.ratings[k]);
  return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
}
/** Highest and lowest answered question: the two we ask "why" about. */
export function focus(st) {
  const a = answered(st).map(([k, l]) => ({ k, l, v: st.ratings[k] }));
  if (!a.length) return [];
  const hi = a.reduce((m, x) => (x.v > m.v ? x : m), a[0]);
  const lo = a.reduce((m, x) => (x.v < m.v ? x : m), a[a.length - 1]);
  return hi.k === lo.k ? [hi] : [hi, lo];
}
/** Chips shown for a focus question: positives for a high score, negatives for a low one. */
export function reasonChips(st, { k, v }) {
  const [pos, neg] = reasonsFor(st, k);
  return v >= 4 ? pos : v <= 2 ? neg : [...pos.slice(0, 3), ...neg.slice(0, 3)];
}
export const reasonCount = (st) => Object.values(st.reasons).reduce((n, arr) => n + arr.length, 0);

export function strength(st) {
  const notSure = Object.keys(st.notSure).filter((k) => st.notSure[k]).length;
  const parts = [
    ["Told us your connection and season", !!(st.relationship && st.season && st.duration), 20],
    ["Answered every question", answered(st).length + notSure === questions(st).length && answered(st).length >= 4, 20],
    ["Picked reasons for your scores", reasonCount(st) >= 2, 20],
    [individual(st) ? "Added facts (event entries, cost, hours…)" : "Added facts (playing time, cost, hours…)", Object.keys(st.facts).length >= 2, 15],
    ["Wrote a specific example", st.text.trim().length >= 80, 25],
  ];
  const score = parts.reduce((n, [, ok, w]) => n + (ok ? w : 0), 0);
  return { score, parts, label: score >= 80 ? "Insightful" : score >= 50 ? "Helpful" : "Basic" };
}

/** Soft checks after rating: rushing, all-same scores, contradictions. */
export function qualityNudge(st, now = Date.now()) {
  const vals = answered(st).map(([k]) => st.ratings[k]);
  const rec = st.ratings.recommend;
  const others = answered(st).filter(([k]) => k !== "recommend").map(([k]) => st.ratings[k]);
  const avgOthers = others.length ? others.reduce((a, b) => a + b, 0) / others.length : 0;
  if (!st.nudgeOk.rush && st.rateStarted && now - st.rateStarted < 8000) return { id: "rush", text: "That was quick! Take a second to check each rating matches what you actually experienced.", ok: "Looks right", fix: "Let me check" };
  if (!st.nudgeOk.same && vals.length >= 5 && new Set(vals).size === 1) return { id: "same", text: `You gave every question ${vals[0]} star${vals[0] > 1 ? "s" : ""}. If that's accurate, great. Reviews with some variation tend to help families more.`, ok: "Yes, that's accurate", fix: "Let me adjust" };
  if (!st.nudgeOk.mixed && rec && others.length >= 3 && ((rec >= 4 && avgOthers <= 2) || (rec <= 2 && avgOthers >= 4))) return { id: "mixed", text: rec >= 4 ? "You'd recommend them, but rated the rest low. Is that right?" : "You rated them well, but wouldn't recommend them. Is that right? You can explain why on the next step.", ok: "Yes, that's right", fix: "Let me adjust" };
  return null;
}

/** Required-field errors for a step (0–3). */
export function stepErrors(st, step) {
  const e = {};
  if (step === 0) {
    if (sportRequired(st) && !st.sport) e.sport = "Choose which sport program you're reviewing.";
    if (!st.relationship) e.relationship = "Choose how you know them.";
    if (!st.season) e.season = "Choose a season.";
    if (!st.duration) e.duration = "Choose how long.";
  }
  if (step === 1) {
    const qs = questions(st);
    const left = qs.filter(([k]) => !st.ratings[k] && !st.notSure[k]).length;
    if (left) e.ratings = `Rate or mark “Not sure” for ${left} more question${left > 1 ? "s" : ""}.`;
    else if (answered(st).length < 3) e.ratings = "Rate at least 3 questions so your review can be scored.";
  }
  if (step === 2 && reasonCount(st) < 1) e.reasons = "Pick at least one reason for your scores.";
  if (step === 3 && !st.honest) e.honest = "Please confirm that your review is honest.";
  return e;
}

/** Changing sport resets the sport-specific answers. */
export function setSport(st, sport) {
  if (sport !== st.sport) { st.reasons = {}; st.facts = {}; }
  st.sport = sport;
}

/** Short headline used where a review needs a title (lists, cards). */
export function headline(st) {
  const tags = Object.values(st.reasons).flat();
  const o = overall(st).toFixed(1);
  return tags.length ? `${o}★ · ${tags.slice(0, 2).join(", ")}` : `${o}★ ${st.sport ? `${st.sport} program` : "experience"}`;
}

/** The saved review record (same shape in every prototype). */
export function buildReview(st) {
  const m = strength(st);
  return {
    id: `rv_${Date.now().toString(36)}`, at: new Date().toISOString(),
    targetId: st.target.id, targetName: st.target.name, kind: kindOf(st),
    sport: st.sport, sportType: st.sport ? (individual(st) ? "individual" : "team") : "", program: st.sport ? `${st.target.id}:${st.sport}` : st.target.id,
    relationship: st.relationship, relationshipLabel: relationshipLabel(st), season: st.season, duration: st.duration,
    ratings: st.ratings, notSure: Object.keys(st.notSure).filter((k) => st.notSure[k]), overall: +overall(st).toFixed(2),
    reasons: st.reasons, facts: st.facts, text: st.text.trim(), title: headline(st), showName: st.showName,
    strength: m.label, strengthScore: m.score, weight: weight(st),
    secondsOnRatings: st.rateStarted ? Math.round((Date.now() - st.rateStarted) / 1000) : null, nudgesConfirmed: Object.keys(st.nudgeOk),
  };
}
