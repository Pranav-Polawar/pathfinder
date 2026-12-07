import fs from "fs"; import { parse, rank } from "../lib/match.mjs";
const startups = JSON.parse(fs.readFileSync(new URL("../data/startups.json", import.meta.url)));
const people = startups.flatMap((s) => s.founders.map((f) => ({ ...f, startup: s })));
const cvs = {
  "Marketing grad (no tech)": ["Meera Shah 7\nSt Xavier's College, Mumbai 2023\nBrand Intern, Acme Foods, Jun 2024 - Aug 2024\nSocial media, content, retail campaigns, D2C growth", "St Xavier's"],
  "CS student (IIIT Bhopal)": ["Pranav Polawar +91 1\nIndian Institute of Information Technology, Bhopal 2024\nReact Node.js Docker REST APIs MongoDB placement cell portfolio tracker", "IIIT Bhopal"],
  "Finance grad (IIT Roorkee)": ["Asha Rao +91 2\nIndian Institute of Technology, Roorkee 2022\nEquity research, DCF valuation, financial modelling, Excel, investment banking internship", "IIT Roorkee"],
  "Data analyst (NTU)": ["Li Wei 9\nNanyang Technological University\nSQL Python Tableau analytics dashboard", "NTU"],
};
for (const [label, [text, short]] of Object.entries(cvs)) {
  const u = { ...parse(text), short };
  console.log(`\n${label} -> past: ${u.pastCompanies} | interests: ${u.interests.join(",")} | skills: ${u.skills.join(",")}`);
  rank(u, people).slice(0, 3).forEach((p) => console.log(`  ${p.score}  ${p.name} (${p.startup.name}): ${p.why[0]}`));
}
