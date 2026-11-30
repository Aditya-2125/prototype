// Review content shared by all three prototypes (Web, Mobile, Chinstrap.com).
// Rating questions are the live site's REVIEW_QUESTIONS (chinstrap
// src/config/settingConfig.js), unchanged so scores stay comparable.
// Everything else (anchors, reason chips, prompts, facts) is new.

export const QUESTIONS = {
  coach: [
    ["development", "How much did this coach help you improve as an athlete?"],
    ["fairness", "How fair and honest was this coach with you?"],
    ["communication", "How well did this coach communicate with you and your family?"],
    ["support", "How much did this coach support you on and off the field?"],
    ["recommend", "Would you recommend this coach to another athlete or parent?"],
  ],
  school: [
    ["development", "How well did this program help athletes get better?"],
    ["fairness", "How fair and honest was the coaching staff?"],
    ["transparency", "How transparent was the program about playing time and roles?"],
    ["support", "How much did this program support athletes on and off the field?"],
    ["recommend", "Would you recommend this program to another athlete or parent?"],
  ],
  college: [
    ["development", "How well did this program develop athletes during college?"],
    ["recruiting", "How honest was the recruiting process?"],
    ["support", "How much support did athletes get academically and personally?"],
    ["promise", "Did this program match what was promised during recruiting?"],
    ["recommend", "Would you recommend this program to a future athlete?"],
  ],
  agent: [
    ["honesty", "Was the agent honest and upfront with you or your family?"],
    ["communication", "How well did the agent communicate with you?"],
    ["advocacy", "Did the agent act in the athlete's best interest?"],
    ["effectiveness", "How effective was the agent in creating real opportunities?"],
    ["recommend", "Would you work with or recommend this agent again?"],
  ],
  tournament: [
    ["organization", "How well organized was the tournament?"],
    ["officiating", "How fair and consistent was the officiating?"],
    ["competition", "Was the level of competition as advertised?"],
    ["value", "Was the tournament worth the cost (entry fee, travel, and time)?"],
    ["recommend", "Would you recommend this tournament to other athletes or parents?"],
  ],
};
QUESTIONS.club = QUESTIONS.school;

/** Words under each star so a rating means the same thing to everyone. */
export const ANCHORS = {
  default: ["Very poor", "Below expectations", "Okay", "Good", "Exceptional"],
  recommend: ["Definitely not", "Probably not", "Not sure", "Probably yes", "Definitely yes"],
  promise: ["Nothing like it", "Mostly not", "Partly", "Mostly", "Exactly as promised"],
};

/** Quick "why" chips for a question's key: [positives, negatives]. */
export const REASONS = {
  development: [["Individual skill work", "Strength & conditioning", "Film study", "Clear development plan", "Competitive practices"], ["Little coaching", "Same drills every day", "No feedback", "Favoritism in reps", "Injury management"]],
  fairness: [["Roles earned on merit", "Honest feedback", "Consistent rules", "Treated everyone equally"], ["Favoritism", "Politics / parents' influence", "Rules changed by player", "Broken promises"]],
  transparency: [["Roles explained early", "Playing time matched effort", "Open-door policy"], ["Roles never explained", "Surprise benching", "Told one thing, did another"]],
  communication: [["Responds quickly", "Clear schedules", "Talks to families", "Explains decisions"], ["Hard to reach", "Last-minute changes", "Only talks to some players", "Unclear expectations"]],
  support: [["Academic help", "Mental health support", "Recruiting help", "Injury care", "Team culture"], ["No academic support", "Ignored injuries", "Toxic culture", "No recruiting help"]],
  recruiting: [["Honest about role", "Realistic scholarship talk", "Met the team on visit"], ["Oversold playing time", "Pressure to commit", "Scholarship changed"]],
  promise: [["Role as promised", "Scholarship as promised", "Facilities as shown"], ["Role changed", "Scholarship reduced", "Coach left"]],
  honesty: [["Clear about fees", "Realistic expectations", "Disclosed conflicts"], ["Hidden fees", "Overpromised", "Pressure tactics"]],
  advocacy: [["Put athlete first", "Good negotiation", "Long-term thinking"], ["Pushed own interests", "Rushed decisions", "Ignored family input"]],
  effectiveness: [["Real offers / tryouts", "Good contacts", "NIL deals"], ["No real opportunities", "Mass emails only", "Wrong level of programs"]],
  organization: [["On-time schedule", "Good venues", "Clear communication"], ["Delays", "Poor venues", "Schedule chaos"]],
  officiating: [["Consistent calls", "Enough officials", "Professional"], ["Biased calls", "Too few officials", "Unsafe play allowed"]],
  competition: [["Level as advertised", "Good scouting exposure"], ["Mismatched brackets", "Few scouts", "Weak field"]],
  value: [["Worth the cost", "Fair fees", "Good exposure"], ["Overpriced", "Hidden costs", "Not worth the travel"]],
  recommend: [["Would join again", "Great for development", "Great people"], ["Wouldn't return", "Only for certain players", "Better options nearby"]],
};

export const RELATIONSHIPS = {
  default: [["roster", "I was on the roster"], ["parent", "My child was on the roster"], ["tryout", "Tryout, camp or clinic only"], ["recruited", "I was recruited or visited"], ["opponent", "We competed against them"]],
  agent: [["client", "I was a client"], ["parent", "My child was a client"], ["talked", "We talked but didn't sign"]],
  tournament: [["played", "I played in it"], ["parent", "My child played in it"], ["coached", "I coached a team there"], ["watched", "I attended as a spectator"]],
};
/** How much each connection counts toward the program's score. */
export const RELATIONSHIP_WEIGHT = { roster: 1, parent: 1, client: 1, played: 1, coached: 1, recruited: 0.7, tryout: 0.5, talked: 0.5, opponent: 0.3, watched: 0.3 };

export const DURATIONS = ["Less than a season", "1 season", "2–3 seasons", "4+ seasons"];
export const SEASONS = (() => { const y = new Date().getFullYear(); return [String(y), String(y - 1), String(y - 2), String(y - 3), `${y - 4} or earlier`]; })();

/** Measurable facts asked per target kind: [key, question, options]. */
export const FACTS = {
  default: [
    ["playingTime", "Playing time compared with what was promised", ["More than promised", "As promised", "Less than promised", "Nothing was promised"]],
    ["hours", "Hours per week (practice + games)", ["Under 5", "5–10", "10–15", "15+"]],
    ["cost", "Cost per season (fees, travel, gear)", ["Free", "Under $500", "$500–$2,000", "$2,000–$5,000", "$5,000+"]],
  ],
  college: [
    ["playingTime", "Playing time compared with what was promised", ["More than promised", "As promised", "Less than promised", "Nothing was promised"]],
    ["scholarship", "Scholarship compared with the offer", ["As offered", "Increased", "Reduced", "Walk-on / none"]],
    ["hours", "Hours per week in season", ["Under 15", "15–20", "20–30", "30+"]],
  ],
  agent: [
    ["fees", "Fees compared with what you were told", ["As agreed", "Higher than agreed", "No fees"]],
    ["opportunities", "Real opportunities created", ["None", "1–2", "3–5", "6+"]],
  ],
  tournament: [
    ["cost", "Total cost (entry, travel, stay)", ["Under $500", "$500–$1,500", "$1,500–$3,000", "$3,000+"]],
    ["scouts", "College scouts you saw", ["None", "A few", "Many", "Not sure"]],
  ],
};

// sports: programs the organization runs (an owner's onboarding list wins
// when present). A coach has one sport; agents and multi-sport events don't.
export const TARGETS = [
  { id: "roman-catholic-hs", name: "Roman Catholic High School", kind: "school", meta: "Organization · Philadelphia, PA", sports: ["Basketball", "American football", "Soccer", "Baseball", "Track & field", "Swimming", "Lacrosse"] },
  { id: "bonner-prendie", name: "Monsignor Bonner & Archbishop Prendergast HS", kind: "school", meta: "Organization · Drexel Hill, PA", sports: ["American football", "Basketball", "Soccer", "Volleyball", "Softball", "Track & field", "Tennis"] },
  { id: "la-salle-college-hs", name: "La Salle College High School", kind: "school", meta: "Organization · Wyndmoor, PA", sports: ["Basketball", "Soccer", "Swimming", "Tennis", "Lacrosse", "Baseball"] },
  { id: "acfamf", name: "acfamf", kind: "club", meta: "Travel team · Philadelphia, PA", sports: ["American football"] },
  { id: "northstar-academy", name: "Northstar Academy", kind: "club", meta: "Club / academy · Chicago, IL", sports: ["Soccer", "Basketball"] },
  { id: "temple-university", name: "Temple University", kind: "college", meta: "College · Philadelphia, PA", sports: ["American football", "Basketball", "Soccer", "Track & field", "Swimming", "Tennis", "Volleyball", "Softball", "Lacrosse"] },
  { id: "villanova-university", name: "Villanova University", kind: "college", meta: "College · Villanova, PA", sports: ["Basketball", "Track & field", "Swimming", "Soccer", "Volleyball", "Softball", "Lacrosse"] },
  { id: "coach-dana-whitfield", name: "Dana Whitfield", kind: "coach", meta: "Coach · La Salle College HS", sport: "Basketball" },
  { id: "coach-marcus-reed", name: "Marcus Reed", kind: "coach", meta: "Coach · Northstar Academy", sport: "Soccer" },
  { id: "coach-ana-silva", name: "Ana Silva", kind: "coach", meta: "Coach · Temple University", sport: "Swimming" },
  { id: "elite-sports-mgmt", name: "Elite Sports Management", kind: "agent", meta: "Agency · Philadelphia, PA" },
  { id: "keystone-state-games", name: "Keystone State Games", kind: "tournament", meta: "Tournament · Harrisburg, PA", sports: ["Basketball", "Soccer", "Track & field", "Swimming", "Volleyball", "Wrestling"] },
];

/** Review targets used by the Web and Mobile prototypes (same ids as their directories). */
export const APP_TARGETS = [
  { id: "northstar", name: "Northstar Academy", kind: "club", meta: "Club program · Chicago, IL", sports: ["Soccer", "Basketball"] },
  { id: "midwest-state", name: "Midwest State University", kind: "college", meta: "University athletic program · Madison, WI", sports: ["Basketball", "American football", "Soccer", "Track & field", "Swimming", "Volleyball"] },
  { id: "dav", name: "D.A.V High School", kind: "school", meta: "High school athletic program · Chicago, IL", sports: ["Basketball", "Soccer", "Track & field", "Tennis", "Volleyball"] },
  { id: "maya", name: "Coach Maya Chen", kind: "coach", meta: "Coach · Soccer development · Illinois", sport: "Soccer" },
  { id: "apex", name: "Apex Sports Agency", kind: "agent", meta: "Sports agency · National" },
  { id: "showcase", name: "Chicago Fall ID Showcase", kind: "tournament", meta: "Tournament · Chicago, IL", sports: ["Soccer", "Basketball", "Volleyball"] },
];

/** Reviews of these kinds are about one sport program, so sport is required. */
export const SPORT_REQUIRED = new Set(["school", "college", "club"]);

// ---------------------------------------------------------------- team vs. individual sports
// Individual sports are judged on event entries, times and results, not
// minutes on the field. The question keys and meanings stay the same, so
// scores remain comparable across sports; only the wording adapts.
export const INDIVIDUAL_SPORTS = new Set(["Track & field", "Swimming", "Tennis", "Wrestling", "Golf", "Cross country", "Gymnastics", "Diving"]);
export const isIndividual = (sport) => INDIVIDUAL_SPORTS.has(sport);

/** Individual-sport wording for questions whose team phrasing doesn't fit. */
export const INDIVIDUAL_QUESTION = {
  transparency: "How transparent was the program about event entries, lineups and roles?",
  officiating: "How fair and accurate were the officials, timing and judging?",
};

export const INDIVIDUAL_REASONS = {
  development: [["Technique work", "Individual training plan", "Strength & conditioning", "Race / match strategy", "Competitive practices"], ["Little coaching", "Same workouts every day", "No feedback", "Uneven coaching attention", "Injury management"]],
  transparency: [["Event selection explained", "Lineup spots earned on results", "Open-door policy"], ["Event entries never explained", "Surprise lineup changes", "Told one thing, did another"]],
  officiating: [["Accurate timing", "Consistent judging", "Professional officials"], ["Timing errors", "Inconsistent judging", "Unsafe conditions allowed"]],
};

/** Individual-sport wording for facts. */
export const INDIVIDUAL_FACTS = {
  playingTime: ["Event entries compared with what was promised", ["More than promised", "As promised", "Fewer than promised", "Nothing was promised"]],
};

/** Tailored prompt for the written part, based on the scores given. */
export function promptFor(kind, ratings) {
  const answered = Object.values(ratings).filter((v) => v > 0);
  const avg = answered.length ? answered.reduce((a, b) => a + b, 0) / answered.length : 0;
  const who = kind === "coach" ? "this coach" : kind === "agent" ? "this agent" : kind === "tournament" ? "this tournament" : "this program";
  if (!answered.length) return `What should other athletes know about ${who}?`;
  if (avg >= 4.3) return `What's the one thing ${who} does better than anyone? A specific moment helps most.`;
  if (avg <= 2.3) return `What happened, and what would have made it better? Stick to what you saw yourself.`;
  return `What would have made ${who} a 5 for you?`;
}
