// Option lists ported from chinstrap/src/lib/addUserUtil.js, plus a small
// SIMULATED directory that stands in for the live API calls the role pages
// make (organization search, teams by org, athlete / coach search).
import { asset, sleep } from "../ui.js";

// ---------------------------------------------------------------- lists
export const sportsList = [
  { label: "Men's Football", value: "mensFootball", icon: "⚽" },
  { label: "Women's Football", value: "womensFootball", icon: "⚽" },
  { label: "Men's Soccer", value: "mensSoccer", icon: "⚽" },
  { label: "Women's Soccer", value: "womensSoccer", icon: "⚽" },
  { label: "Men's Basketball", value: "mensBasketball", icon: "🏀" },
  { label: "Women's Basketball", value: "womensBasketball", icon: "🏀" },
  { label: "Men's Baseball", value: "mensBaseball", icon: "⚾" },
  { label: "Women's Baseball", value: "womensBaseball", icon: "⚾" },
  { label: "Men's Volleyball", value: "mensVolleyball", icon: "🏐" },
  { label: "Women's Volleyball", value: "womensVolleyball", icon: "🏐" },
  { label: "Men's Field Hockey", value: "mensFieldHockey", icon: "🏑" },
  { label: "Women's Field Hockey", value: "womensFieldHockey", icon: "🏑" },
  { label: "Men's Rugby", value: "mensRugby", icon: "🏉" },
  { label: "Women's Rugby", value: "womensRugby", icon: "🏉" },
  { label: "Men's Tennis", value: "mensTennis", icon: "🎾" },
  { label: "Women's Tennis", value: "womensTennis", icon: "🎾" },
  { label: "Men's Golf", value: "mensGolf", icon: "⛳" },
  { label: "Women's Golf", value: "womensGolf", icon: "⛳" },
  { label: "Men's Swimming", value: "mensSwimming", icon: "🏊" },
  { label: "Women's Swimming", value: "womensSwimming", icon: "🏊" },
  { label: "Men's Track and Field", value: "mensTrackAndField", icon: "🏃" },
  { label: "Women's Track and Field", value: "womensTrackAndField", icon: "🏃" },
  { label: "Men's Cycling", value: "mensCycling", icon: "🚴" },
  { label: "Women's Cycling", value: "womensCycling", icon: "🚴" },
  { label: "Men's Wrestling", value: "mensWrestling", icon: "🤼" },
  { label: "Women's Wrestling", value: "womensWrestling", icon: "🤼" },
  { label: "Men's Gymnastics", value: "mensGymnastics", icon: "🤸" },
  { label: "Women's Gymnastics", value: "womensGymnastics", icon: "🤸" },
  { label: "Men's Lacrosse", value: "mensLacrosse", icon: "🥍" },
  { label: "Women's Lacrosse", value: "womensLacrosse", icon: "🥍" },
  { label: "Men's Boxing", value: "mensBoxing", icon: "🥊" },
  { label: "Women's Boxing", value: "womensBoxing", icon: "🥊" },
  { label: "Men's Hockey", value: "mensHockey", icon: "🏑" },
  { label: "Women's Hockey", value: "womensHockey", icon: "🏑" },
  { label: "Men's Triathlon", value: "mensTriathlon", icon: "🚴‍♂️" },
  { label: "Women's Triathlon", value: "womensTriathlon", icon: "🚴‍♂️" },
  { label: "Men's Cheer/Cheerleading", value: "mensCheerleading", icon: "📣" },
  { label: "Women's Cheer/Cheerleading", value: "womensCheerleading", icon: "📣" },
];

export const genericSportsList = [
  { label: "Football", value: "football", icon: "⚽" },
  { label: "Soccer", value: "soccer", icon: "⚽" },
  { label: "Basketball", value: "basketball", icon: "🏀" },
  { label: "Baseball", value: "baseball", icon: "⚾" },
  { label: "Volleyball", value: "volleyball", icon: "🏐" },
  { label: "Field Hockey", value: "fieldHockey", icon: "🏑" },
  { label: "Rugby", value: "rugby", icon: "🏉" },
  { label: "Tennis", value: "tennis", icon: "🎾" },
  { label: "Golf", value: "golf", icon: "⛳" },
  { label: "Swimming", value: "swimming", icon: "🏊" },
  { label: "Track and Field", value: "trackAndField", icon: "🏃" },
  { label: "Cycling", value: "cycling", icon: "🚴" },
  { label: "Wrestling", value: "wrestling", icon: "🤼" },
  { label: "Gymnastics", value: "gymnastics", icon: "🤸" },
  { label: "Lacrosse", value: "lacrosse", icon: "🥍" },
  { label: "Boxing", value: "boxing", icon: "🥊" },
  { label: "Hockey", value: "hockey", icon: "🏑" },
  { label: "Triathlon", value: "triathlon", icon: "🚴" },
  { label: "Cheer/Cheerleading", value: "cheerleading", icon: "📣" },
];

const SPORT_LABEL_BY_VALUE = Object.fromEntries([...sportsList, ...genericSportsList].map((s) => [String(s.value).toLowerCase(), s.label]));
export function getSportLabel(raw) {
  if (raw == null) return "";
  const v = String(raw);
  if (!v) return "";
  return SPORT_LABEL_BY_VALUE[v.toLowerCase()] || v;
}
export function roleSportLabel(isParent, sportValue, athleteWord = "Athlete") {
  const base = isParent ? "Parent" : athleteWord;
  const sport = sportValue ? getSportLabel(sportValue) : "";
  return sport ? `${base}-${sport}` : base;
}

export const GRADUATION_YEAR_OPTIONS = (() => {
  const now = new Date().getFullYear();
  const years = [];
  for (let y = now + 10; y >= now - 60; y -= 1) years.push({ label: String(y), value: String(y) });
  return years;
})();

export const GENDER_OPTIONS = [
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
];
export const genderList = [
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
];

export const organizationList = [
  { label: "High School", value: "High School" },
  { label: "Secondary School", value: "Secondary School" },
  { label: "College", value: "College" },
  { label: "University", value: "University" },
];

const GENERIC_EMAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "hotmail.com", "outlook.com", "live.com", "msn.com", "icloud.com",
  "aol.com", "mail.com", "protonmail.com", "zoho.com", "yandex.com", "mail.ru", "comcast.net", "att.net", "verizon.net",
]);
export const isGenericEmailDomain = (email) => {
  if (typeof email !== "string") return false;
  const at = email.lastIndexOf("@");
  if (at === -1) return false;
  return GENERIC_EMAIL_DOMAINS.has(email.slice(at + 1).trim().toLowerCase());
};

export const schoolSearchTypeForLevel = (level) => {
  if (level === "highSchool") return "highschool";
  if (level === "college" || level === "professional") return "college";
  return "school";
};
export const orgTypeBucket = (orgType) => {
  const t = String(orgType || "").toLowerCase();
  if (/college|university/.test(t)) return "college";
  if (/school/.test(t)) return "school";
  return "business";
};
export const orgMatchesLevel = (orgType, level) => {
  const wanted = schoolSearchTypeForLevel(level);
  const bucket = orgTypeBucket(orgType);
  if (wanted === "highschool") return bucket === "school";
  if (wanted === "college") return bucket === "college";
  return true;
};

export const agentTypeList = [
  { label: "Player Agent", value: "player_agent" },
  { label: "Sports Agent", value: "sports_agent" },
  { label: "Talent Scout", value: "scout" },
  { label: "Manager", value: "manager" },
  { label: "Agency Representative", value: "agency_rep" },
  { label: "Independent Agent", value: "independent" },
];
export const serviceTypeList = [
  "Athlete Representation", "Contract Negotiation", "NIL & Sponsorship", "Brand Partnerships",
  "Marketing & PR", "Recruitment & Scouting", "Career Management", "Financial & Legal Advisory",
].map((v) => ({ label: v, value: v }));

export const schoolTeamAffiliationList = [
  { label: "School Team", value: "school_team" },
  { label: "College / University Team", value: "college_team" },
  { label: "Club Team", value: "club_team" },
  { label: "Academy Team", value: "academy_team" },
  { label: "Independent / No Affiliation", value: "independent" },
];

export const MIN_DOB_AGE = 16;
export const maxDobAgeForRole = (role) => (String(role || "").toLowerCase() === "athlete" ? 66 : 99);
export const getDobBounds = (role) => {
  const now = new Date();
  const maxAge = maxDobAgeForRole(role);
  return {
    minDate: new Date(now.getFullYear() - (maxAge + 1), now.getMonth(), now.getDate() + 1),
    maxDate: new Date(now.getFullYear() - MIN_DOB_AGE, now.getMonth(), now.getDate()),
  };
};
/** Simulates the backend's DOB age check (utils/validation.js). "" when ok. */
export function dobAgeError(dob, role) {
  const m = String(dob || "").match(/^(\d{4})-(\d{2})-(\d{2})/) || String(dob || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return "";
  const d = m[0].includes("/") ? new Date(+m[3], +m[2] - 1, +m[1]) : new Date(+m[1], +m[2] - 1, +m[3]);
  const { minDate, maxDate } = getDobBounds(role);
  if (d > maxDate) return `You must be at least ${MIN_DOB_AGE} years of age to sign up.`;
  if (d < minDate) return `Date of birth cannot indicate an age over ${maxDobAgeForRole(role)} years.`;
  return "";
}

// lib/validation.js isValidDate
export const isValidDate = (s) => {
  if (!s || typeof s !== "string") return false;
  const a = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (a) return !isNaN(new Date(`${a[3]}-${a[2]}-${a[1]}`));
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return !isNaN(new Date(s));
  return false;
};
// utils/validName.js
export function isValidName(raw) {
  const name = String(raw ?? "").trim();
  if (!name) return false;
  if (/[^A-Za-zÀ-ÖØ-öø-ÿ0-9 &.,'-]/.test(name)) return false;
  const letters = (name.match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g) || []).length;
  const symbols = (name.match(/[&.,'-]/g) || []).length;
  return letters > symbols;
}
// utils/orgDisplay.js
const SCHOOL_SUFFIX_RE = /\s+(?:(?:sr|jr|senior|junior)\.?\s+)?(?:high|secondary|middle|elementary|primary)\s+school\.?$/i;
export const getOrgDisplayName = (org) => {
  if (!org) return "";
  const clean = (v) => (typeof v === "string" ? v.trim() : "");
  const athletic = clean(org.athleticName);
  if (athletic) return athletic;
  const name = clean(org.orgName) || clean(org.name) || clean(org.fullname);
  const mascot = clean(org.schoolMascot);
  if (!name) return mascot;
  if (!mascot) return name;
  const shortened = name.replace(SCHOOL_SUFFIX_RE, "").trim() || name;
  return `${shortened} ${mascot}`;
};
// config/settingConfig.js REVIEW_QUESTIONS.organization
export const ORG_REVIEW_QUESTIONS = [
  { key: "development", label: "How well did this program help athletes get better?" },
  { key: "fairness", label: "How fair and honest was the coaching staff?" },
  { key: "transparency", label: "How transparent was the program about playing time and roles?" },
  { key: "support", label: "How much did this program support athletes on and off the field?" },
  { key: "recommend", label: "Would you recommend this program to another athlete or parent?" },
];

// ---------------------------------------------------------------- simulated directory
// 24-hex ids like Mongo ObjectIds (the athlete page only fetches teams for a
// valid ObjectId).
const oid = (n) => n.toString(16).padStart(24, "0");
const SCHOOL_ICON = asset("/icon/schoolIcon.png");
const loc = (city, state) => ({ city, state, country: "USA", formattedAddress: `${city}, ${state}, USA` });

const ORGS = [
  { orgName: "Roman Catholic High School", schoolMascot: "Cahillites", orgType: "High School", location: loc("Philadelphia", "PA"), sports: ["mensBasketball", "mensFootball", "mensBaseball", "mensSoccer", "mensLacrosse"] },
  { orgName: "Monsignor Bonner & Archbishop Prendergast HS", athleticName: "Bonner & Prendie Friars", orgType: "High School", location: loc("Drexel Hill", "PA"), sports: ["mensFootball", "womensBasketball", "mensBasketball", "womensSoccer", "mensBaseball"] },
  { orgName: "acfamf", orgType: "Secondary School", location: loc("Philadelphia", "PA"), sports: ["mensSoccer", "womensSoccer"] },
  { orgName: "St. Joseph's Preparatory School", schoolMascot: "Hawks", orgType: "High School", location: loc("Philadelphia", "PA"), sports: ["mensFootball", "mensBasketball", "mensLacrosse", "mensSwimming"] },
  { orgName: "Archbishop Wood Catholic High School", schoolMascot: "Vikings", orgType: "High School", location: loc("Warminster", "PA"), sports: ["mensFootball", "womensBasketball", "mensBaseball"] },
  { orgName: "La Salle College High School", schoolMascot: "Explorers", orgType: "High School", location: loc("Wyndmoor", "PA"), sports: ["mensFootball", "mensSoccer", "mensLacrosse", "mensTrackAndField"] },
  { orgName: "Cardinal O'Hara High School", schoolMascot: "Lions", orgType: "High School", location: loc("Springfield", "PA"), sports: ["mensFootball", "womensBasketball", "womensSoccer"] },
  { orgName: "Neumann-Goretti High School", schoolMascot: "Saints", orgType: "High School", location: loc("Philadelphia", "PA"), sports: ["mensBasketball", "womensBasketball", "mensBaseball"] },
  { orgName: "Archbishop Carroll High School", schoolMascot: "Patriots", orgType: "High School", location: loc("Radnor", "PA"), sports: ["mensBasketball", "womensBasketball", "mensFootball"] },
  { orgName: "Malvern Preparatory School", schoolMascot: "Friars", orgType: "High School", location: loc("Malvern", "PA"), sports: ["mensLacrosse", "mensFootball", "mensWrestling"] },
  { orgName: "Haverford High School", schoolMascot: "Fords", orgType: "High School", location: loc("Havertown", "PA"), sports: ["mensFootball", "womensLacrosse", "womensFieldHockey"] },
  { orgName: "Upper Darby High School", schoolMascot: "Royals", orgType: "High School", location: loc("Drexel Hill", "PA"), sports: ["mensBasketball", "womensTrackAndField", "mensTrackAndField"] },
  { orgName: "Imhotep Institute Charter High School", schoolMascot: "Panthers", orgType: "High School", location: loc("Philadelphia", "PA"), sports: ["mensFootball", "mensBasketball"] },
  { orgName: "Camden High School", schoolMascot: "Panthers", orgType: "High School", location: loc("Camden", "NJ"), sports: ["mensBasketball", "mensFootball", "womensBasketball"] },
  { orgName: "Cherry Hill High School East", schoolMascot: "Cougars", orgType: "High School", location: loc("Cherry Hill", "NJ"), sports: ["mensSoccer", "womensSoccer", "mensSwimming"] },
  { orgName: "Haddonfield Memorial High School", schoolMascot: "Bulldawgs", orgType: "High School", location: loc("Haddonfield", "NJ"), sports: ["womensFieldHockey", "mensLacrosse", "mensFootball"] },
  { orgName: "St. Augustine Preparatory School", schoolMascot: "Hermits", orgType: "High School", location: loc("Richland", "NJ"), sports: ["mensBaseball", "mensSoccer", "mensLacrosse"] },
  { orgName: "Paul VI High School", schoolMascot: "Eagles", orgType: "Secondary School", location: loc("Haddon Township", "NJ"), sports: ["mensFootball", "womensBaseball", "womensVolleyball"] },
  { orgName: "Villanova University", schoolMascot: "Wildcats", orgType: "University", location: loc("Villanova", "PA"), sports: ["mensBasketball", "womensBasketball", "mensFootball", "womensSoccer", "mensTrackAndField"] },
  { orgName: "Saint Joseph's University", schoolMascot: "Hawks", orgType: "University", location: loc("Philadelphia", "PA"), sports: ["mensBasketball", "womensBasketball", "mensBaseball", "womensFieldHockey"] },
  { orgName: "Temple University", schoolMascot: "Owls", orgType: "University", location: loc("Philadelphia", "PA"), sports: ["mensFootball", "mensBasketball", "womensLacrosse"] },
  { orgName: "La Salle University", schoolMascot: "Explorers", orgType: "University", location: loc("Philadelphia", "PA"), sports: ["mensBasketball", "womensVolleyball", "mensSoccer"] },
  { orgName: "Drexel University", schoolMascot: "Dragons", orgType: "University", location: loc("Philadelphia", "PA"), sports: ["mensBasketball", "mensLacrosse", "womensFieldHockey"] },
  { orgName: "University of Pennsylvania", schoolMascot: "Quakers", orgType: "University", location: loc("Philadelphia", "PA"), sports: ["mensFootball", "mensBasketball", "womensLacrosse", "mensTrackAndField"] },
  { orgName: "Penn State University", schoolMascot: "Nittany Lions", orgType: "University", location: loc("State College", "PA"), sports: ["mensFootball", "mensWrestling", "womensVolleyball"] },
  { orgName: "Rowan University", schoolMascot: "Profs", orgType: "University", location: loc("Glassboro", "NJ"), sports: ["mensFootball", "womensSoccer", "mensBaseball"] },
  { orgName: "Rutgers University–Camden", schoolMascot: "Scarlet Raptors", orgType: "University", location: loc("Camden", "NJ"), sports: ["mensBasketball", "womensSoccer"] },
  { orgName: "Princeton University", schoolMascot: "Tigers", orgType: "University", location: loc("Princeton", "NJ"), sports: ["mensLacrosse", "womensFieldHockey", "mensBasketball"] },
  { orgName: "Cabrini College", schoolMascot: "Cavaliers", orgType: "College", location: loc("Radnor", "PA"), sports: ["mensLacrosse", "womensLacrosse", "mensBasketball"] },
  { orgName: "Haverford College", schoolMascot: "Fords", orgType: "College", location: loc("Haverford", "PA"), sports: ["mensSoccer", "womensSoccer", "mensTrackAndField"] },
  { orgName: "Swarthmore College", schoolMascot: "Garnet", orgType: "College", location: loc("Swarthmore", "PA"), sports: ["mensSoccer", "womensVolleyball", "mensSwimming"] },
  { orgName: "Delaware County Community College", schoolMascot: "Phantoms", orgType: "College", location: loc("Media", "PA"), sports: ["mensBaseball", "womensBaseball", "mensBasketball"] },
  // Clubs / academies (not schools — only surfaced by the broad search).
  { orgName: "Philadelphia Union Academy", orgType: "Club", location: loc("Chester", "PA"), sports: ["mensSoccer"] },
  { orgName: "FC Delco", orgType: "Club", location: loc("Downingtown", "PA"), sports: ["mensSoccer", "womensSoccer"] },
  { orgName: "Team Final AAU", orgType: "Club", location: loc("Philadelphia", "PA"), sports: ["mensBasketball"] },
  { orgName: "South Jersey Select", orgType: "Club", location: loc("Mount Laurel", "NJ"), sports: ["mensBaseball", "womensBaseball"] },
].map((o, i) => ({ ...o, _id: oid(0x5f00 + i), userId: oid(0x5f00 + i), avatar: "", role: "organization", fullname: o.orgName }));

const TEAM_NAMES = {
  school: ["Varsity", "Junior Varsity", "Freshman"],
  college: ["Varsity", "Club Team"],
  club: ["U17 Elite", "U15 Premier", "U13 Academy"],
};
let teamSeq = 0x7a00;
const TEAMS = [];
ORGS.forEach((o) => {
  const kind = o.orgType === "Club" ? "club" : orgTypeBucket(o.orgType) === "college" ? "college" : "school";
  (o.sports || []).slice(0, 3).forEach((sport) => {
    TEAM_NAMES[kind].slice(0, kind === "school" ? 2 : 2).forEach((suffix) => {
      TEAMS.push({ _id: oid(teamSeq++), teamName: `${getOrgDisplayName(o)} ${getSportLabel(sport).replace(/^(Men's|Women's) /, "")} ${suffix}`, organization: o._id, sport, category: /^womens/.test(sport) ? "women" : "men" });
    });
  });
});

const ATHLETES = [
  { fullname: "Jordan Miles", username: "jmiles", primarySport: "basketball", school: "Roman Catholic High School", location: "Philadelphia, PA" },
  { fullname: "Jordan Hayes", username: "jhayes22", primarySport: "football", school: "Monsignor Bonner & Archbishop Prendergast HS", location: "Drexel Hill, PA" },
  { fullname: "Ava Thompson", username: "avat", primarySport: "soccer", school: "Cardinal O'Hara High School", location: "Springfield, PA" },
  { fullname: "Marcus Bell", username: "mbell3", primarySport: "football", school: "St. Joseph's Preparatory School", location: "Philadelphia, PA" },
  { fullname: "Sophia Ramirez", username: "sophiar", primarySport: "volleyball", school: "Paul VI High School", location: "Haddon Township, NJ" },
  { fullname: "Tyler Brooks", username: "tbrooks", primarySport: "baseball", school: "La Salle College High School", location: "Wyndmoor, PA" },
  { fullname: "Maya Johnson", username: "mayaj", primarySport: "basketball", school: "Neumann-Goretti High School", location: "Philadelphia, PA" },
  { fullname: "Ethan Carter", username: "ecarter", primarySport: "lacrosse", school: "Malvern Preparatory School", location: "Malvern, PA" },
  { fullname: "Olivia Chen", username: "oliviac", primarySport: "fieldHockey", school: "Haddonfield Memorial High School", location: "Haddonfield, NJ" },
  { fullname: "Isaiah Wright", username: "iwright", primarySport: "trackAndField", school: "Upper Darby High School", location: "Drexel Hill, PA" },
  { fullname: "Chloe Murphy", username: "chloem", primarySport: "soccer", school: "Cherry Hill High School East", location: "Cherry Hill, NJ" },
  { fullname: "Dante Robinson", username: "drob", primarySport: "basketball", school: "Camden High School", location: "Camden, NJ" },
  { fullname: "Liam O'Connor", username: "liamoc", primarySport: "wrestling", school: "Archbishop Wood Catholic High School", location: "Warminster, PA" },
  { fullname: "Grace Kelly", username: "gkelly", primarySport: "swimming", school: "Haverford High School", location: "Havertown, PA" },
].map((a, i) => ({ ...a, _id: oid(0xa000 + i), avatar: "", role: "athlete" }));

const COACHES = [
  { fullname: "Chris Bonner", username: "coachbonner", primarySport: "mensFootball", organization: "Monsignor Bonner & Archbishop Prendergast HS", location: "Drexel Hill, PA" },
  { fullname: "Matt Griffin", username: "mgriffin", primarySport: "mensBasketball", organization: "Roman Catholic High School", location: "Philadelphia, PA" },
  { fullname: "Dana Whitfield", username: "dwhitfield", primarySport: "womensBasketball", organization: "Neumann-Goretti High School", location: "Philadelphia, PA" },
  { fullname: "Tom Pellegrino", username: "tpell", primarySport: "mensFootball", organization: "St. Joseph's Preparatory School", location: "Philadelphia, PA" },
  { fullname: "Renee Alvarez", username: "ralvarez", primarySport: "womensSoccer", organization: "Cardinal O'Hara High School", location: "Springfield, PA" },
  { fullname: "Kevin Doyle", username: "kdoyle", primarySport: "mensLacrosse", organization: "Malvern Preparatory School", location: "Malvern, PA" },
  { fullname: "Angela Price", username: "aprice", primarySport: "womensVolleyball", organization: "Paul VI High School", location: "Haddon Township, NJ" },
  { fullname: "Rob Kessler", username: "rkessler", primarySport: "mensBaseball", organization: "St. Augustine Preparatory School", location: "Richland, NJ" },
  { fullname: "Jordan Miles", username: "coachmiles", primarySport: "mensBasketball", organization: "Camden High School", location: "Camden, NJ" },
].map((c, i) => ({ ...c, _id: oid(0xc000 + i), avatar: "", role: "coach" }));

// Orgs / teams added during this session ("Can't find it? Add it").
const added = { orgs: [], teams: [] };

const norm = (s) => String(s || "").toLowerCase();
const tokenMatch = (text, q) => {
  const t = norm(text);
  const query = norm(q).trim();
  if (!query) return true;
  return t.includes(query) || query.split(/\s+/).every((p) => t.split(/[\s'’&.,-]+/).some((w) => w.startsWith(p)));
};
const typeOk = (orgType, type) => {
  if (!type) return true;
  const b = orgTypeBucket(orgType);
  if (type === "highschool") return b === "school";
  if (type === "college") return b === "college";
  if (type === "school") return b === "school" || b === "college";
  return true;
};

/**
 * searchOrganizations(query, type) → { data: [org] }
 * type: "highschool" | "college" | "school" (both) | "" (everything incl. clubs).
 * Empty query returns the default list (nearest first), like the live API.
 */
export async function searchOrganizations(query = "", type = "") {
  await sleep(220);
  const all = [...added.orgs, ...ORGS];
  const data = all.filter((o) => typeOk(o.orgType, type) && (tokenMatch(getOrgDisplayName(o), query) || tokenMatch(o.orgName, query)));
  return { data: data.slice(0, query ? 20 : 8) };
}
export async function getOrganization(id) {
  await sleep(120);
  return [...added.orgs, ...ORGS].find((o) => String(o._id) === String(id)) || null;
}
export async function getTeamsByOrg(orgId) {
  await sleep(180);
  return { data: [...added.teams, ...TEAMS].filter((t) => String(t.organization) === String(orgId)) };
}
export async function searchTeams(query = "") {
  await sleep(200);
  return { data: [...added.teams, ...TEAMS].filter((t) => tokenMatch(t.teamName, query)).slice(0, 20) };
}
export async function searchAthletes(query = "") {
  await sleep(250);
  const q = norm(query).replace(/^@/, "");
  if (!q.trim()) return { results: [] };
  return { results: ATHLETES.filter((a) => tokenMatch(a.fullname, q) || norm(a.username).startsWith(q)) };
}
export async function searchCoaches(query = "") {
  await sleep(250);
  const q = norm(query).replace(/^@/, "");
  if (!q.trim()) return { results: [] };
  return { results: COACHES.filter((c) => tokenMatch(c.fullname, q) || norm(c.username).startsWith(q)) };
}
/** AddSchoolModal → /organization/suggest */
export async function suggestOrganization({ orgName, orgType, mascot, location, sport }) {
  await sleep(500);
  const existing = [...added.orgs, ...ORGS].find((o) => norm(o.orgName) === norm(orgName));
  if (existing) return { existed: true, message: "This school is already on Chinstrap.", data: { id: existing._id, orgName: getOrgDisplayName(existing) } };
  const addr = typeof location === "object" ? location?.address || "" : location || "";
  const [city = "", state = ""] = addr.split(",").map((s) => s.trim());
  const id = oid(0xe000 + added.orgs.length);
  const org = { _id: id, userId: id, orgName, schoolMascot: mascot || "", orgType, location: loc(city, state), sports: sport ? [sport] : [], avatar: "", role: "organization", fullname: orgName, pending: true };
  added.orgs.unshift(org);
  return { existed: false, message: "School added — thanks! It'll be reviewed by our team.", data: { id, orgName: getOrgDisplayName(org) } };
}
/** AddTeamModal → /team/suggest */
export async function suggestTeam({ teamName, organization, sport, category }) {
  await sleep(450);
  const existing = [...added.teams, ...TEAMS].find((t) => String(t.organization) === String(organization) && norm(t.teamName) === norm(teamName));
  if (existing) return { existed: true, data: { id: existing._id, teamName: existing.teamName } };
  const id = oid(0xf000 + added.teams.length);
  added.teams.unshift({ _id: id, teamName, organization, sport, category });
  return { existed: false, message: "Team added — thanks!", data: { id, teamName } };
}
/** WriteReview org search — "On Chinstrap" DB matches. */
export async function searchProfiles(query = "", location = "") {
  await sleep(250);
  if (!String(query).trim()) return { results: [] };
  const city = norm(location).split(",")[0].trim();
  return {
    results: [...added.orgs, ...ORGS].filter((o) => (tokenMatch(getOrgDisplayName(o), query) || tokenMatch(o.orgName, query)) && (!city || norm(o.location?.city) === city)).slice(0, 8),
  };
}
