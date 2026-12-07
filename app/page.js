"use client";
import { useEffect, useMemo, useState } from "react";
import startups from "../data/startups.json";
import emails from "../data/emails.json";
import { DOMAINS, SKILLS, parse, rank, draft } from "../lib/match.mjs";

const STAGES = ["Drafted", "Sent", "Replied", "Follow-up"];
const STEPS = ["Your background", "Matches", "Profile", "Email", "Tracker"];
const PEOPLE = startups.flatMap((s) => s.founders.map((f) => ({ ...f, startup: s })));

async function readPdf(file) {
  if (!window.pdfjsLib) {
    await new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      s.onload = ok;
      s.onerror = () => no(new Error("Could not load the PDF reader. Check your connection."));
      document.head.appendChild(s);
    });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }
  const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const c = await (await pdf.getPage(i)).getTextContent();
    c.items.forEach((t) => {
      text += t.str + (t.hasEOL ? "\n" : " ");
    });
  }
  return text;
}

const Badge = ({ id }) => {
  const e = emails[id];
  const k = e ? e.status : "none";
  return <span className={`badge ${k}`}>{e ? k : "not checked"}</span>;
};

export default function Home() {
  const [step, setStep] = useState(0);
  const [u, setU] = useState({
    name: "",
    headline: "",
    college: "",
    short: "",
    pastCompanies: "",
    built: "",
    email: "",
    skills: [],
    interests: [],
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(null);
  const [mail, setMail] = useState({ subject: "", body: "" });
  const [track, setTrack] = useState({});
  useEffect(() => {
    try {
      setTrack(JSON.parse(localStorage.getItem("track") || "{}"));
    } catch {}
  }, []);
  const save = (t) => {
    setTrack(t);
    try {
      localStorage.setItem("track", JSON.stringify(t));
    } catch {}
  };
  const set = (k, v) => setU((x) => ({ ...x, [k]: v }));
  const toggle = (k, v) => set(k, u[k].includes(v) ? u[k].filter((x) => x !== v) : [...u[k], v]);
  const matches = useMemo(() => rank(u, PEOPLE), [u]);

  async function onFile(e) {
    const f = e.target.files[0];
    if (!f) return;
    setErr("");
    setBusy(true);
    try {
      setU({ ...parse(await readPdf(f)) });
    } catch (x) {
      setErr(x.message || "Could not read this PDF. Fill the fields by hand instead.");
    }
    setBusy(false);
  }
  const open = (p, to) => {
    const m = mail;
    window.open(
      `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(to)}&su=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`,
      "_blank",
    );
  };
  const pick = (p) => {
    setSel(p);
    setMail(draft(p, u));
    if (!track[p.id])
      save({
        ...track,
        [p.id]: {
          name: p.name,
          company: p.startup.name,
          stage: "Drafted",
          at: new Date().toLocaleDateString("en-IN"),
        },
      });
    setStep(2);
  };
  const e = sel && emails[sel.id];

  return (
    <>
      <nav className="nav">
        <span className="logo serif">
          Pathfinder<i>.</i>
          <small>cold outreach, kept honest</small>
        </span>
        <button className="btn sm" onClick={() => setStep(0)}>
          Start
        </button>
      </nav>
      <header className="hero wrap">
        <h1 className="serif">
          Write to founders with <em>something true</em> to say
        </h1>
        <p className="lead">
          Upload your CV, see which Indian startup founders you share ground with, and send emails
          built only from facts you can stand behind.
        </p>
      </header>
      <main className="wrap">
        <div className="steps">
          {STEPS.map((s, i) => (
            <button key={s} className={`step ${step === i ? "on" : ""}`} onClick={() => setStep(i)}>
              <b>0{i + 1}</b>
              {s}
            </button>
          ))}
        </div>

        {step === 0 && (
          <section className="card">
            <h2 className="serif" style={{ fontSize: 34, margin: "0 0 4px" }}>
              Add your background
            </h2>
            <p className="why">
              The PDF is read in your browser and never uploaded. Check the fields below and fix
              anything it got wrong.
            </p>
            <input
              type="file"
              accept="application/pdf"
              onChange={onFile}
              aria-label="Upload CV as PDF"
            />
            {busy && <p className="why">Reading your CV…</p>}
            {err && <p className="err">{err}</p>}
            <div className="grid">
              <div>
                <label>Full name</label>
                <input value={u.name} onChange={(x) => set("name", x.target.value)} />
              </div>
              <div>
                <label>Your email (test sends go here)</label>
                <input value={u.email} onChange={(x) => set("email", x.target.value)} />
              </div>
              <div>
                <label>How you describe yourself, e.g. a final-year CS student</label>
                <input value={u.headline} onChange={(x) => set("headline", x.target.value)} />
              </div>
              <div>
                <label>College</label>
                <input value={u.college} onChange={(x) => set("college", x.target.value)} />
              </div>
              <div>
                <label>College short name, e.g. IIIT Bhopal</label>
                <input value={u.short} onChange={(x) => set("short", x.target.value)} />
              </div>
              <div>
                <label>Past companies or clubs, comma separated</label>
                <input
                  value={u.pastCompanies}
                  onChange={(x) => set("pastCompanies", x.target.value)}
                />
              </div>
              <div>
                <label>One thing you built, in a few words</label>
                <input
                  value={u.built}
                  onChange={(x) => set("built", x.target.value)}
                  placeholder="a live portfolio tracker in React and Express"
                />
              </div>
            </div>
            <label>Skills found (tap to change)</label>
            {SKILLS.map((s) => (
              <button
                key={s}
                className={`chip ${u.skills.includes(s) ? "on" : ""}`}
                onClick={() => toggle("skills", s)}
              >
                {s}
              </button>
            ))}
            <label>Areas you want to work in</label>
            {DOMAINS.map((s) => (
              <button
                key={s}
                className={`chip ${u.interests.includes(s) ? "on" : ""}`}
                onClick={() => toggle("interests", s)}
              >
                {s}
              </button>
            ))}
            <p>
              <button className="btn" onClick={() => setStep(1)}>
                Find people to write to
              </button>
            </p>
          </section>
        )}

        {step === 1 && (
          <section>
            <h2 className="serif" style={{ fontSize: 34 }}>
              {matches.filter((m) => m.score > 0).length} people with something in common
            </h2>
            {!matches.length && (
              <div className="card">
                No matches yet. Pick at least one area of interest on the first step.
              </div>
            )}
            {matches.map((p) => (
              <div key={p.id} className="card ticket">
                <div className="row">
                  <div>
                    <b>{p.name}</b>{" "}
                    <span className="why">
                      {p.role}, {p.startup.name}
                    </span>
                    <p className="why">{p.why.join(". ")}.</p>
                  </div>
                  <div className="row">
                    <Badge id={p.id} />
                    <span className="score">{p.score}</span>
                    <button className="btn sm" onClick={() => pick(p)}>
                      Open profile
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}

        {step === 2 &&
          (sel ? (
            <section className="card">
              <h2 className="serif" style={{ fontSize: 34, margin: 0 }}>
                {sel.name}
              </h2>
              <p className="why">
                {sel.role} at {sel.startup.name} · {sel.startup.domain}
              </p>
              <p>{sel.startup.desc}</p>
              <p>
                <b>Education:</b> {sel.colleges.length ? sel.colleges.join(", ") : "Not added yet"}
                <br />
                <b>Past companies:</b>{" "}
                {sel.pastCompanies.length ? sel.pastCompanies.join(", ") : "Not added yet"}
              </p>
              <p className="why">
                Sources:{" "}
                {sel.sources && sel.sources.length
                  ? sel.sources.map((s, i) => (
                      <a
                        key={s}
                        href={s}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "var(--or)", marginRight: 10 }}
                      >
                        [{i + 1}]
                      </a>
                    ))
                  : "Background not sourced yet"}
              </p>
              <p>
                <b>Why they matched:</b> {sel.why.join(". ")}.
              </p>
              <p>
                <b>Email:</b> <Badge id={sel.id} />{" "}
                {e && <span className="mono why">{e.address}</span>}
              </p>
              {e && <p className="why">Evidence: {e.evidence.join("; ")}</p>}
              <button className="btn" onClick={() => setStep(3)}>
                Write the email
              </button>
            </section>
          ) : (
            <div className="card">Choose someone from Matches first.</div>
          ))}

        {step === 3 &&
          (sel ? (
            <section className="card">
              <h2 className="serif" style={{ fontSize: 34, margin: 0 }}>
                Email to {sel.name}
              </h2>
              <p className="why">
                Built from facts you entered and what you share with them. Edit freely before
                sending.
              </p>
              <label>Subject</label>
              <input
                value={mail.subject}
                onChange={(x) => setMail({ ...mail, subject: x.target.value })}
              />
              <label>Message</label>
              <textarea
                value={mail.body}
                onChange={(x) => setMail({ ...mail, body: x.target.value })}
              />
              <div className="row" style={{ marginTop: 14 }}>
                <button className="btn" disabled={!u.email} onClick={() => open(sel, u.email)}>
                  Send a test to myself
                </button>
                <button className="btn ghost" onClick={() => setStep(4)}>
                  Go to tracker
                </button>
              </div>
              <p className="why">
                During the assignment this only opens a Gmail draft addressed to you. Nothing is
                sent to founders.
              </p>
            </section>
          ) : (
            <div className="card">Choose someone from Matches first.</div>
          ))}

        {step === 4 && (
          <section className="card">
            <h2 className="serif" style={{ fontSize: 34, margin: "0 0 10px" }}>
              Who you contacted
            </h2>
            {!Object.keys(track).length ? (
              <p className="why">
                Nothing yet. Open a profile from Matches and it will appear here as Drafted.
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Company</th>
                    <th>Added</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(track).map(([id, t]) => (
                    <tr key={id}>
                      <td>{t.name}</td>
                      <td>{t.company}</td>
                      <td>{t.at}</td>
                      <td>
                        <select
                          value={t.stage}
                          onChange={(x) =>
                            save({ ...track, [id]: { ...t, stage: x.target.value } })
                          }
                        >
                          {STAGES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}
      </main>
      <footer className="wrap why" style={{ padding: "40px 20px" }}>
        Pathfinder is an assignment prototype. Founder emails show how sure we are, never a
        guarantee.
      </footer>
    </>
  );
}
