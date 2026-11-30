// Simulated account state for the chinstrap.com replica.
// Never stores passwords. Everything lives in localStorage on this device.
const KEY = "chinstrap-site-session-v1";

const blank = () => ({
  fullName: "",
  email: "",
  verified: false,
  passwordSet: false,
  role: "", // athlete | coach | parent | agent | organization
  roleStep: 0, // resume point inside the role stepper
  roleData: {}, // per-role form values (never passwords)
  signupCompleted: false,
  loggedIn: false,
  claimedProfile: null,
  // In-app profile completion (shared persona steps from src/onboarding.js)
  profileDone: false,
  profileStep: 0,
  profileValues: {},
  reviewDone: false,
  questDismissed: false,
  // Organization claims / new listings this account submitted
  orgClaims: [],
});

export function getSession() {
  try {
    return { ...blank(), ...(JSON.parse(localStorage.getItem(KEY)) || {}) };
  } catch {
    return blank();
  }
}

export function setSession(patch) {
  const next = { ...getSession(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function resetSession() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  return blank();
}

/** Save role-specific form values without touching other roles. */
export function saveRoleData(role, values, step) {
  const s = getSession();
  const roleData = { ...s.roleData, [role]: { ...(s.roleData[role] || {}), ...values } };
  return setSession({ roleData, ...(step != null ? { roleStep: step } : {}) });
}

export function firstName(s = getSession()) {
  return (s.fullName || s.email.split("@")[0] || "").trim().split(/\s+/)[0];
}

// Seeded "ghost" profiles the claim step can surface (the live backend
// fuzzy-matches the signup name against unclaimed profiles that already
// have reviews written about them).
export const GHOST_PROFILES = [
  { ghostUserId: "g1", fullname: "Jordan Miles", role: "athlete", roleProfile: { location: "Philadelphia, PA" }, reviewCount: 3 },
  { ghostUserId: "g2", fullname: "Jordan Miles", role: "coach", roleProfile: { location: "Camden, NJ" }, reviewCount: 1 },
  { ghostUserId: "g3", fullname: "Chris Bonner", role: "coach", roleProfile: { location: "Drexel Hill, PA" }, reviewCount: 2 },
];

export function findClaimable(name) {
  const n = (name || "").trim().toLowerCase();
  if (n.length < 3) return [];
  const parts = n.split(/\s+/);
  return GHOST_PROFILES.filter((p) => {
    const f = p.fullname.toLowerCase();
    return f === n || (parts.length > 1 && parts.every((x) => f.includes(x)));
  });
}
