// Insight Athlete report data shared by the web and mobile prototypes. It mirrors
// the live platform report; scoring helpers turn it into meets / below / gaps.
export const report = {
  sport: "Football",
  level: "D3",
  suitability: 70,
  athleticMetrics: 4,
  competition: "Regional",
  confidence: 85,
  comparable: 4,
  summary: (first) =>
    `${first}'s 40-yard dash time of 4.20s is significantly above the D3 benchmark of 4.90s, showcasing elite speed. However, height (5'7") and weight (135 lb) are below the D3 benchmarks of 5'11" and 210 lb, indicating areas for improvement. Logging more metrics could provide a clearer picture of the overall athletic profile.`,
  points: [
    ["meets", "40-yard dash time is exceptional and well above D3 benchmarks."],
    ["below", "Height and weight are below D3 standards; consider strength training."],
    ["below", "Bench press max is significantly below D3 benchmarks; focus on strength."],
    ["add", "Logging more metrics would help assess overall athletic potential."],
  ],
};
// school: the "School" column exactly as the platform returns it.
// lowerBetter flips the comparison (a faster time is a smaller number).
export const metrics = [
  {
    id: "dash",
    name: "40-yard dash",
    value: 4.2,
    school: 4.2,
    benchmark: 4.9,
    lowerBetter: true,
    format: (v) => `${v.toFixed(2)}s`,
    gapUnit: "s",
    decimals: 2,
  },
  {
    id: "height",
    name: "Height",
    value: 67,
    school: 67,
    benchmark: 71,
    format: (v) => `${Math.floor(v / 12)}'${v % 12}"`,
    gapUnit: "in",
  },
  {
    id: "weight",
    name: "Weight",
    value: 135,
    school: 135,
    benchmark: 210,
    format: (v) => `${v} lb`,
    gapUnit: "lb",
  },
  {
    id: "gpa",
    name: "GPA (weighted)",
    value: 4.0,
    school: 4.0,
    benchmark: 2.5,
    format: (v) => v.toFixed(1),
    gapUnit: "",
    decimals: 1,
  },
  {
    id: "bench",
    name: "Bench press max",
    value: 30,
    school: 30,
    benchmark: 250,
    format: (v) => `${v} lb`,
    gapUnit: "lb",
  },
];
// web: not in the Chinstrap database; the program was verified from public sources,
// so there's no in-app school page, only the organization link.
// standards: a college's own benchmarks, where the analysis found them.
export const colleges = [
  ["case-western", "Case Western Reserve University", "NCAA", "D3", "OH", 92, false, "Strong academic reputation and competitive football program in NCAA Division III.", { gpa: 3.5, dash: 4.8 }],
  ["grove-city", "Grove City College", "NCAA", "D3", "PA", 92, false, "Strong D3 program with recent conference titles and playoff appearances.", { height: 70 }],
  ["claremont", "Claremont McKenna-Harvey Mudd-Scripps Colleges", "NCAA", "D3", "CA", 90, false, "Part of the Claremont-Mudd-Scripps consortium with a competitive football program in NCAA Division III."],
  ["coe", "Coe College", "NCAA", "D3", "IA", 88, false, "Competitive football program in NCAA Division III with a strong emphasis on student-athlete development."],
  ["hamilton", "Hamilton College", "NCAA", "D3", "NY", 88, false, "Competitive D3 team in a strong conference with a dedicated coaching staff."],
  ["concordia-moorhead", "Concordia College, Moorhead", "NCAA", "D3", "MN", 87, false, "Strong academic programs and a competitive football team in NCAA Division III."],
  ["pikeville", "University of Pikeville", "NAIA", "", "Pikeville, KY", 70, true, "Verified active men's football program in the NAIA.", { weight: 190, bench: 200 }],
  ["uw-oshkosh", "University of Wisconsin–Oshkosh", "NCCAA", "D2", "Oshkosh, WI", 58, true, "Verified active men's football program in the NCCAA Division II."],
  ["uw-whitewater", "University of Wisconsin–Whitewater", "NCCAA", "D2", "Whitewater, WI", 55, true, "Verified active men's football program in the NCCAA Division II."],
  ["uw-stout", "University of Wisconsin–Stout", "NCCAA", "D2", "Menomonie, WI", 48, true, "Verified active men's football program in the NCCAA Division II."],
].map(([id, name, association, division, place, fit, web, why, standards = {}], i) => ({
  id,
  name,
  association,
  division,
  place,
  fit,
  web,
  why,
  standards,
  image: ["northstar-school.png", "editorial-school.jpg", "soccer-stadium.jpg"][i % 3],
}));
// Best match in each association, in the platform's order.
export const associations = [...new Set(colleges.map((c) => c.association))].map((name) => {
  const best = colleges.find((c) => c.association === name);
  return { name, fit: best.fit, college: best };
});
// Bars run from 0 to 150% of the benchmark; the benchmark line sits at 100%.
export const SCALE_MAX = 150;

export const sources = {
  school: { short: "College", long: "This college's standard" },
  web: { short: "Online", long: "Found online" },
  level: { short: report.level, long: `${report.level} benchmark` },
  none: { short: "None", long: "No benchmark found" },
};
export function evaluate(m, college) {
  let source = "level",
    benchmark = m.benchmark;
  if (college && m.id in college.standards) {
    source = college.web ? "web" : "school";
    benchmark = college.standards[m.id];
  } else if (benchmark == null) source = "none";
  if (benchmark == null) return { ...m, source, benchmark, pct: null, status: "none" };
  const pct = m.lowerBetter ? (benchmark / m.value) * 100 : (m.value / benchmark) * 100;
  return { ...m, source, benchmark, pct, status: pct >= 100 ? "meets" : "below" };
}
export function gapText(m) {
  if (m.status === "none") return "Not scored";
  const diff = Math.abs(m.value - m.benchmark);
  const shown = `${m.decimals ? diff.toFixed(m.decimals) : diff}${m.gapUnit ? ` ${m.gapUnit}` : ""}`;
  if (diff === 0) return "On target";
  if (m.lowerBetter) return m.status === "meets" ? `${shown} faster` : `${shown} to cut`;
  return m.status === "meets" ? `${shown} above` : `${shown} to go`;
}
export function explain(m, college) {
  if (m.source === "school") return `Compared with ${college.name}'s own standard.`;
  if (m.source === "web")
    return "This college's standard was found in a public search. Check the organization's site before relying on it.";
  if (m.source === "none")
    return "No benchmark was found for this metric, so it doesn't affect the fit.";
  return college
    ? `${college.name} hasn't published one, so this uses the ${report.level} benchmark.`
    : `Estimated ${report.level} recruiting benchmark for your sport and position. Not an official cut-off.`;
}
export const statusMeta = {
  meets: { label: "Meets", icon: "circle-check" },
  below: { label: "Below", icon: "circle-arrow-down" },
  none: { label: "Not scored", icon: "circle-minus" },
  add: { label: "Add data", icon: "circle-plus" },
};

