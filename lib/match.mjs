export const DOMAINS = [
  "fintech",
  "devtools",
  "data",
  "ai",
  "hiring",
  "edtech",
  "saas",
  "infra",
  "healthtech",
  "consumer",
  "deeptech",
  "mobility",
  "climate",
];
export const SKILLS = [
  "react",
  "next.js",
  "node.js",
  "express",
  "typescript",
  "javascript",
  "python",
  "mongodb",
  "postgresql",
  "docker",
  "tailwind",
  "sql",
  "java",
  "c++",
  "aws",
  "kubernetes",
  "machine learning",
  "nlp",
  "excel",
  "financial modelling",
  "valuation",
  "dcf",
  "equity research",
  "tableau",
  "power bi",
  "figma",
  "product management",
  "marketing",
  "sales",
  "recruiting",
];
// Words in a CV that suggest an area of work. Users can still change the chips.
export const DOMAIN_WORDS = {
  fintech: [
    "equity",
    "investment",
    "investing",
    "portfolio",
    "trading",
    "valuation",
    "financial",
    "banking",
    "payments",
    "fund",
    "dcf",
    "lbo",
    "credit",
  ],
  devtools: ["api", "apis", "docker", "sdk", "open source", "developer", "git", "ci/cd", "testing"],
  data: [
    "sql",
    "analytics",
    "data science",
    "tableau",
    "power bi",
    "pandas",
    "etl",
    "python",
    "dashboard",
  ],
  ai: ["machine learning", "deep learning", "nlp", "llm", "pytorch", "tensorflow", "ai-powered"],
  hiring: ["recruit", "placement", "hiring", "talent", "human resources", "campus drive"],
  edtech: ["teaching", "mentor", "students", "curriculum", "tutor", "education", "workshop"],
  saas: ["saas", "b2b", "crm", "product management", "customer success"],
  healthtech: [
    "clinical",
    "patient",
    "healthcare",
    "medical",
    "pharma",
    "biology",
    "biotech",
    "hospital",
  ],
  consumer: [
    "marketing",
    "brand",
    "d2c",
    "retail",
    "growth",
    "content",
    "design",
    "social media",
    "pr ",
    "outreach",
    "promotion",
  ],
  deeptech: [
    "robotics",
    "aerospace",
    "embedded",
    "electronics",
    "mechanical",
    "vlsi",
    "iot",
    "space",
    "satellite",
  ],
  mobility: ["automotive", "electric vehicle", "supply chain", "logistics", "mechanical"],
  climate: ["sustainability", "renewable", "energy", "environment", "agriculture"],
  infra: ["kubernetes", "aws", "cloud", "devops", "distributed", "google cloud"],
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (low, w) => new RegExp(`(^|[^a-z0-9])${esc(w)}($|[^a-z0-9])`).test(low);
export const first = (n) => n.split(" ")[0];
const hit = (a, b) =>
  a.some((x) =>
    b.some(
      (y) =>
        x &&
        y &&
        (x.toLowerCase().includes(y.toLowerCase()) || y.toLowerCase().includes(x.toLowerCase())),
    ),
  );
const fam = (s) => ((s || "").match(/\b(IIIT|IIT|NIT|BITS)\b/) || [])[0];

const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?";
// Past organisations: lines like "Training & Placement Cell, IIIT Bhopal  Mar 2026 - Present".
export function pastOrgs(text) {
  const re = new RegExp(`^(.{3,80}?)\\s+${MONTH}\\s+\\d{4}\\s*[-\u2013\u2014]`, "i");
  const out = [];
  text.split("\n").forEach((l) => {
    const m = l.trim().match(re);
    if (m) {
      const org = m[1].split(",")[0].trim();
      if (org && !out.includes(org)) out.push(org);
    }
  });
  return out;
}
export function parse(text) {
  const low = text.toLowerCase();
  const college = (text.match(
    /(Indian Institute[^\n\d]*|[A-Z][A-Za-z.&, ]*(University|Institute|College)[^\n\d]*)/,
  ) || [""])[0]
    .trim()
    .replace(/\s+/g, " ");
  return {
    name: text
      .trim()
      .split("\n")[0]
      .split(/[+#\d]/)[0]
      .trim(),
    college,
    short: "",
    headline: "",
    pastCompanies: pastOrgs(text).join(", "),
    built: "",
    email: (text.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [""])[0],
    skills: SKILLS.filter((s) => has(low, s)),
    interests: DOMAINS.map((d) => [d, DOMAIN_WORDS[d].filter((w) => has(low, w)).length])
      .filter((x) => x[1] > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map((x) => x[0]),
  };
}

export function rank(u, people) {
  const mine = [u.short, u.college].filter(Boolean);
  const past = u.pastCompanies
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return people
    .map((p) => {
      let score = 0;
      const why = [],
        hard = [];
      const add = (pts, msg, isHard) => {
        score += pts;
        why.push(msg);
        if (isHard) hard.push(msg);
      };
      if (hit(mine, p.colleges)) add(3, `You both studied at ${u.short || u.college}`, true);
      else {
        const fu = fam(mine.join(" "));
        const fc = fu && p.colleges.map(fam).find((x) => x === fu);
        if (fc)
          add(
            2,
            `You both studied at an ${fc} (${p.colleges.find((c) => fam(c) === fc)}), a shared alumni network`,
            true,
          );
      }
      if (hit(past, p.pastCompanies)) add(3, "You share a past organisation", true);
      const d = p.startup.tags.filter((t) => u.interests.includes(t));
      if (d.length)
        add(2 * d.length, `${p.startup.name} works in ${d.join(" and ")}, which you picked`);
      const sk = u.skills.filter(
        (s) =>
          p.startup.tags.some((t) => (DOMAIN_WORDS[t] || []).includes(s)) ||
          (p.startup.desc + " " + p.startup.tags.join(" ")).toLowerCase().includes(s),
      );
      if (sk.length)
        add(Math.min(sk.length, 3), `Your ${sk.slice(0, 3).join(", ")} skills fit what they build`);
      if (!why.length)
        why.push(
          "No shared background found yet. Add past companies, a college short name or interests to sharpen this",
        );
      return { ...p, score, why, hard };
    })
    .sort((a, b) => b.score - a.score);
}

export function draft(p, u) {
  const who = (u.headline || "a student") + (u.college ? ` at ${u.college}` : "");
  const lines = [`Hi ${first(p.name)},`, "", `I'm ${u.name || "a candidate"}, ${who}.`];
  if (p.hard.length) lines.push(p.hard.join(". ") + ".");
  else
    lines.push(
      `I have been following what ${p.startup.name} is building: ${p.startup.desc.charAt(0).toLowerCase() + p.startup.desc.slice(1)}`,
    );
  if (u.built) lines.push(`Recently I worked on ${u.built}.`);
  lines.push(
    "",
    "I would value 15 minutes to learn how you got started and what matters most for someone joining a team like yours.",
    "",
    "Thank you for your time,",
    u.name,
  );
  return {
    subject: `Reaching out from ${u.short || u.college || "India"}: ${p.startup.name}`,
    body: lines.join("\n"),
  };
}
