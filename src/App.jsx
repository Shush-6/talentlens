import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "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";

const SKILL_CATEGORIES = {
  Frontend: ["React", "Vue", "Angular", "HTML", "CSS", "JavaScript", "TypeScript", "Next.js", "Tailwind"],
  Backend: ["Node.js", "Python", "Java", "Go", "Ruby", "PHP", "Express", "Django", "FastAPI", "Spring"],
  Database: ["MongoDB", "PostgreSQL", "MySQL", "Redis", "Firebase", "SQLite", "Supabase"],
  Cloud: ["AWS", "GCP", "Azure", "Docker", "Kubernetes", "CI/CD", "Terraform"],
  Other: ["Git", "REST API", "GraphQL", "Machine Learning", "Data Science", "DevOps", "Agile"],
};

const ALL_SKILLS = Object.values(SKILL_CATEGORIES).flat();

const SAMPLE_CANDIDATES = [
  { id: "1", name: "Rahul Sharma", email: "rahul@gmail.com", skills: ["React", "Node.js", "MongoDB"], experience: 2, bio: "Full-stack developer with e-commerce project experience. Built 3 production apps.", createdAt: new Date().toISOString() },
  { id: "2", name: "Priya Mehta", email: "priya@gmail.com", skills: ["React", "Node.js", "AWS", "TypeScript"], experience: 4, bio: "Senior engineer at fintech startup. Led team of 5 developers. Open source contributor.", createdAt: new Date().toISOString() },
  { id: "3", name: "Ankit Verma", email: "ankit@gmail.com", skills: ["HTML", "CSS", "JavaScript"], experience: 1, bio: "Frontend enthusiast. Created portfolio sites and landing pages for 10+ clients.", createdAt: new Date().toISOString() },
  { id: "4", name: "Sneha Patel", email: "sneha@gmail.com", skills: ["Python", "Django", "PostgreSQL", "Docker"], experience: 3, bio: "Backend developer specializing in APIs. Built scalable microservices architecture.", createdAt: new Date().toISOString() },
  { id: "5", name: "Arjun Singh", email: "arjun@gmail.com", skills: ["React", "TypeScript", "GraphQL", "AWS", "Node.js"], experience: 5, bio: "Architect-level engineer. Designed and shipped 3 enterprise SaaS products from scratch.", createdAt: new Date().toISOString() },
];

function scoreCandidate(candidate, job) {
  const reqMatched = candidate.skills.filter(s =>
    job.requiredSkills.map(r => r.toLowerCase()).includes(s.toLowerCase())
  );
  const prefMatched = (job.preferredSkills || []).filter(s =>
    candidate.skills.map(c => c.toLowerCase()).includes(s.toLowerCase())
  );
  const skillScore = job.requiredSkills.length > 0 ? reqMatched.length / job.requiredSkills.length : 0;
  const prefScore = (job.preferredSkills || []).length > 0 ? prefMatched.length / job.preferredSkills.length * 0.3 : 0;
  const expScore = candidate.experience >= job.minExperience ? 1 : candidate.experience / job.minExperience * 0.5;
  const total = Math.min(1, skillScore * 0.6 + prefScore + expScore * 0.1);
  let tier = total >= 0.75 ? "high" : total >= 0.4 ? "partial" : "low";
  return { ...candidate, matchScore: total, tier, reqMatched, prefMatched, meetsExp: candidate.experience >= job.minExperience };
}

const TIER_CONFIG = {
  high: { label: "High Match", color: "#16a34a", bg: "#dcfce7", border: "#bbf7d0" },
  partial: { label: "Partial Match", color: "#d97706", bg: "#fef3c7", border: "#fde68a" },
  low: { label: "Low Match", color: "#dc2626", bg: "#fee2e2", border: "#fecaca" },
};

export default function App() {
  const [tab, setTab] = useState("candidates");
  const [candidates, setCandidates] = useState([]);
  const [shortlisted, setShortlisted] = useState([]);
  const [savedShortlists, setSavedShortlists] = useState([]);
  const [job, setJob] = useState({ requiredSkills: [], preferredSkills: [], minExperience: 1 });
  const [form, setForm] = useState({ name: "", email: "", skills: [], experience: "", bio: "" });
  const [skillInput, setSkillInput] = useState("");
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [interviewQs, setInterviewQs] = useState(null);
  const [iqLoading, setIqLoading] = useState(false);
  const [iqCandidate, setIqCandidate] = useState(null);
  const [search, setSearch] = useState("");
  const [filterSkill, setFilterSkill] = useState("");
  const [jobSkillInput, setJobSkillInput] = useState("");
  const [jobPrefInput, setJobPrefInput] = useState("");
  const [toast, setToast] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [openRouterKey, setOpenRouterKey] = useState(() => {
    try { return localStorage.getItem("openrouter_api_key") || ""; } catch { return ""; }
  });
  const [showKey, setShowKey] = useState(false);

  const saveApiKey = (key) => {
    setOpenRouterKey(key);
    try { localStorage.setItem("openrouter_api_key", key); } catch {}
  };

  const callOpenRouter = async (prompt, maxTokens = 1000) => {
    if (!openRouterKey.trim()) throw new Error("Please enter your OpenRouter API key first.");
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openRouterKey.trim()}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://talentlens.app",
        "X-Title": "TalentLens",
      },
      body: JSON.stringify({
        model: "openai/gpt-4o-mini",
        max_tokens: maxTokens,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `OpenRouter error ${response.status}`);
    }
    const data = await response.json();
    return data.choices?.[0]?.message?.content || "No response.";
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        setCandidates(data.candidates || SAMPLE_CANDIDATES);
        setSavedShortlists(data.savedShortlists || []);
      } else {
        setCandidates(SAMPLE_CANDIDATES);
      }
    } catch { setCandidates(SAMPLE_CANDIDATES); }
  }, []);

  const save = useCallback((cands, saves) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ candidates: cands, savedShortlists: saves })); } catch {}
  }, []);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const validateForm = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "Name required";
    if (!form.email.trim() || !/\S+@\S+\.\S+/.test(form.email)) errs.email = "Valid email required";
    if (form.skills.length === 0) errs.skills = "Add at least one skill";
    if (!form.experience || isNaN(form.experience) || form.experience < 0) errs.experience = "Valid experience required";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const addCandidate = () => {
    if (!validateForm()) return;
    const newC = { ...form, id: Date.now().toString(), experience: parseFloat(form.experience), createdAt: new Date().toISOString() };
    const updated = [...candidates, newC];
    setCandidates(updated);
    save(updated, savedShortlists);
    setForm({ name: "", email: "", skills: [], experience: "", bio: "" });
    setFormErrors({});
    showToast("Candidate added successfully!");
  };

  const deleteCandidate = (id) => {
    const updated = candidates.filter(c => c.id !== id);
    setCandidates(updated);
    save(updated, savedShortlists);
    showToast("Candidate removed.", "info");
  };

  const addSkillToForm = (skill) => {
    if (!skill.trim() || form.skills.includes(skill)) return;
    setForm(f => ({ ...f, skills: [...f.skills, skill] }));
    setSkillInput("");
  };

  const runMatch = () => {
    if (job.requiredSkills.length === 0) { showToast("Add required skills first.", "error"); return; }
    const scored = candidates.map(c => scoreCandidate(c, job)).sort((a, b) => b.matchScore - a.matchScore);
    setShortlisted(scored);
    setAiResult(null);
    setTab("shortlist");
  };

  const saveShortlist = () => {
    if (shortlisted.length === 0) return;
    const entry = { id: Date.now().toString(), date: new Date().toLocaleDateString(), job: { ...job }, results: shortlisted };
    const updated = [...savedShortlists, entry];
    setSavedShortlists(updated);
    save(candidates, updated);
    showToast("Shortlist saved!");
  };

  const runAI = async () => {
    if (shortlisted.length === 0) { showToast("Run basic match first.", "error"); return; }
    setAiLoading(true);
    setAiResult(null);
    const top = shortlisted.slice(0, 6);
    const candidateText = top.map((c, i) => `${i + 1}. ${c.name} — Skills: ${c.skills.join(", ")} — ${c.experience} years exp — Bio: ${c.bio || "N/A"}`).join("\n");
    const prompt = `You are an expert technical recruiter. A company needs candidates with these skills: ${job.requiredSkills.join(", ")} (preferred: ${(job.preferredSkills || []).join(", ") || "none"}) and at least ${job.minExperience} years experience.

Here are the top candidates:
${candidateText}

Analyze each candidate and provide:
1. A ranked list with their name and a 1-2 sentence explanation of their fit
2. Your top pick and why
3. Any red flags or concerns

Be specific and professional. Format clearly.`;

    try {
      const text = await callOpenRouter(prompt, 1000);
      setAiResult(text);
    } catch (e) {
      setAiResult("❌ " + (e.message || "AI analysis failed. Please try again."));
    }
    setAiLoading(false);
  };

  const generateInterviewQs = async (candidate) => {
    setIqCandidate(candidate);
    setIqLoading(true);
    setInterviewQs(null);
    const prompt = `Generate 5 targeted technical interview questions for ${candidate.name}, who has skills in ${candidate.skills.join(", ")} and ${candidate.experience} years of experience. The role requires ${job.requiredSkills.join(", ")}. Make questions specific, practical, and progressively harder. Format as a numbered list.`;
    try {
      const text = await callOpenRouter(prompt, 600);
      setInterviewQs(text);
    } catch (e) { setInterviewQs("❌ " + (e.message || "Failed to generate questions.")); }
    setIqLoading(false);
  };

  const filteredCandidates = candidates.filter(c => {
    const q = search.toLowerCase();
    const matchSearch = !search || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.skills.some(s => s.toLowerCase().includes(q));
    const matchSkill = !filterSkill || c.skills.includes(filterSkill);
    return matchSearch && matchSkill;
  });

  const allSkillsInCandidates = [...new Set(candidates.flatMap(c => c.skills))].sort();

  const scoreData = shortlisted.slice(0, 8);
  const maxScore = scoreData.length ? Math.max(...scoreData.map(c => c.matchScore)) : 1;

  const s = {
    app: { fontFamily: "'Segoe UI', system-ui, sans-serif", minHeight: "100vh", background: "var(--color-background-tertiary)", color: "var(--color-text-primary)" },
    header: { background: "var(--color-background-primary)", borderBottom: "0.5px solid var(--color-border-tertiary)", padding: "0 2rem", display: "flex", alignItems: "center", gap: "1.5rem", height: 56 },
    logo: { fontWeight: 600, fontSize: 18, letterSpacing: "-0.5px", color: "var(--color-text-primary)", display: "flex", alignItems: "center", gap: 8 },
    nav: { display: "flex", gap: 4, marginLeft: "auto" },
    navBtn: (active) => ({ padding: "6px 14px", borderRadius: "var(--border-radius-md)", border: "0.5px solid transparent", background: active ? "var(--color-background-secondary)" : "transparent", color: active ? "var(--color-text-primary)" : "var(--color-text-secondary)", cursor: "pointer", fontSize: 13, fontWeight: active ? 500 : 400, transition: "all 0.15s" }),
    main: { maxWidth: 1100, margin: "0 auto", padding: "2rem 1.5rem" },
    card: { background: "var(--color-background-primary)", borderRadius: "var(--border-radius-lg)", border: "0.5px solid var(--color-border-tertiary)", padding: "1.25rem 1.5rem", marginBottom: "1rem" },
    sectionTitle: { fontSize: 13, fontWeight: 500, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "1rem" },
    input: { width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "var(--border-radius-md)", border: "0.5px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", color: "var(--color-text-primary)", fontSize: 14 },
    label: { fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 4, display: "block" },
    btn: { padding: "8px 18px", borderRadius: "var(--border-radius-md)", border: "0.5px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", color: "var(--color-text-primary)", cursor: "pointer", fontSize: 13, fontWeight: 500 },
    btnPrimary: { padding: "8px 18px", borderRadius: "var(--border-radius-md)", border: "none", background: "#1e40af", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 500 },
    btnDanger: { padding: "5px 10px", borderRadius: "var(--border-radius-md)", border: "0.5px solid #fecaca", background: "#fee2e2", color: "#dc2626", cursor: "pointer", fontSize: 12 },
    chip: { display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 99, background: "var(--color-background-secondary)", border: "0.5px solid var(--color-border-tertiary)", fontSize: 12, color: "var(--color-text-secondary)", margin: "2px" },
    chipRemove: { cursor: "pointer", color: "var(--color-text-tertiary)", fontSize: 14, lineHeight: 1 },
    err: { fontSize: 12, color: "#dc2626", marginTop: 2 },
    grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" },
    row: { display: "flex", gap: 8, alignItems: "center" },
    aiBox: { background: "var(--color-background-secondary)", border: "0.5px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-md)", padding: "1rem 1.25rem", fontSize: 13, lineHeight: 1.7, color: "var(--color-text-primary)", whiteSpace: "pre-wrap" },
    toast: (type) => ({ position: "fixed", bottom: 24, right: 24, padding: "10px 20px", borderRadius: "var(--border-radius-md)", background: type === "error" ? "#fee2e2" : type === "info" ? "#e0f2fe" : "#dcfce7", color: type === "error" ? "#dc2626" : type === "info" ? "#0369a1" : "#16a34a", border: `0.5px solid ${type === "error" ? "#fecaca" : type === "info" ? "#bae6fd" : "#bbf7d0"}`, fontSize: 13, fontWeight: 500, zIndex: 9999, boxShadow: "0 2px 12px rgba(0,0,0,0.1)" }),
    metricCard: { background: "var(--color-background-secondary)", borderRadius: "var(--border-radius-md)", padding: "1rem", textAlign: "center" },
  };

  return (
    <div style={s.app}>
      <header style={s.header}>
        <div style={s.logo}>
          <i className="ti ti-users" style={{ fontSize: 20, color: "#1e40af" }} aria-hidden="true"></i>
          TalentLens
        </div>
        <nav style={s.nav}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginRight: 8, padding: "4px 10px", background: openRouterKey ? "var(--color-background-secondary)" : "#fef3c7", borderRadius: "var(--border-radius-md)", border: `0.5px solid ${openRouterKey ? "var(--color-border-tertiary)" : "#fde68a"}` }}>
            <i className="ti ti-key" style={{ fontSize: 14, color: openRouterKey ? "#16a34a" : "#d97706" }} aria-hidden="true"></i>
            <input
              type={showKey ? "text" : "password"}
              placeholder="OpenRouter API key..."
              value={openRouterKey}
              onChange={e => saveApiKey(e.target.value)}
              style={{ border: "none", background: "transparent", outline: "none", fontSize: 12, color: "var(--color-text-primary)", width: 180 }}
            />
            <button onClick={() => setShowKey(v => !v)} style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0, color: "var(--color-text-tertiary)", fontSize: 13 }}>
              <i className={`ti ${showKey ? "ti-eye-off" : "ti-eye"}`} aria-hidden="true"></i>
            </button>
            {openRouterKey && <i className="ti ti-circle-check" style={{ fontSize: 14, color: "#16a34a" }} aria-hidden="true"></i>}
          </div>
          {[["candidates", "ti-user-plus", "Candidates"], ["match", "ti-filter", "Match"], ["shortlist", "ti-list-check", "Shortlist"], ["saved", "ti-bookmark", "Saved"]].map(([id, icon, label]) => (
            <button key={id} style={s.navBtn(tab === id)} onClick={() => setTab(id)}>
              <i className={`ti ${icon}`} style={{ fontSize: 14, marginRight: 4 }} aria-hidden="true"></i>{label}
              {id === "shortlist" && shortlisted.length > 0 && <span style={{ marginLeft: 6, background: "#1e40af", color: "#fff", borderRadius: 99, fontSize: 11, padding: "1px 6px" }}>{shortlisted.length}</span>}
            </button>
          ))}
        </nav>
      </header>

      <main style={s.main}>

        {tab === "candidates" && (
          <div>
            <div style={{ ...s.card }}>
              <p style={s.sectionTitle}>Add new candidate</p>
              <div style={s.grid2}>
                <div>
                  <label style={s.label}>Full name</label>
                  <input style={s.input} placeholder="e.g. Rahul Sharma" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
                  {formErrors.name && <p style={s.err}>{formErrors.name}</p>}
                </div>
                <div>
                  <label style={s.label}>Email</label>
                  <input style={s.input} placeholder="e.g. rahul@gmail.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                  {formErrors.email && <p style={s.err}>{formErrors.email}</p>}
                </div>
                <div>
                  <label style={s.label}>Experience (years)</label>
                  <input style={s.input} type="number" min="0" placeholder="e.g. 2" value={form.experience} onChange={e => setForm(f => ({ ...f, experience: e.target.value }))} />
                  {formErrors.experience && <p style={s.err}>{formErrors.experience}</p>}
                </div>
                <div>
                  <label style={s.label}>Skills</label>
                  <div style={s.row}>
                    <input style={{ ...s.input, flex: 1 }} placeholder="Type or pick skill..." value={skillInput} onChange={e => setSkillInput(e.target.value)} onKeyDown={e => e.key === "Enter" && addSkillToForm(skillInput)} list="skillslist" />
                    <datalist id="skillslist">{ALL_SKILLS.map(s => <option key={s} value={s} />)}</datalist>
                    <button style={s.btn} onClick={() => addSkillToForm(skillInput)}>Add</button>
                  </div>
                  {formErrors.skills && <p style={s.err}>{formErrors.skills}</p>}
                  <div style={{ marginTop: 6 }}>
                    {form.skills.map(sk => (
                      <span key={sk} style={s.chip}>{sk}<span style={s.chipRemove} onClick={() => setForm(f => ({ ...f, skills: f.skills.filter(x => x !== sk) }))}>×</span></span>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: "0.75rem" }}>
                <label style={s.label}>Bio / Projects (optional)</label>
                <textarea style={{ ...s.input, height: 72, resize: "vertical" }} placeholder="Describe experience, projects, achievements..." value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} />
              </div>
              <button style={{ ...s.btnPrimary, marginTop: "0.75rem" }} onClick={addCandidate}>
                <i className="ti ti-plus" style={{ marginRight: 6 }} aria-hidden="true"></i>Add Candidate
              </button>
            </div>

            <div style={s.card}>
              <div style={{ ...s.row, marginBottom: "1rem" }}>
                <p style={{ ...s.sectionTitle, marginBottom: 0, flex: 1 }}>All candidates ({filteredCandidates.length})</p>
                <input style={{ ...s.input, width: 200 }} placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
                <select style={{ ...s.input, width: 160 }} value={filterSkill} onChange={e => setFilterSkill(e.target.value)}>
                  <option value="">All skills</option>
                  {allSkillsInCandidates.map(sk => <option key={sk} value={sk}>{sk}</option>)}
                </select>
              </div>
              {filteredCandidates.length === 0 ? (
                <p style={{ color: "var(--color-text-tertiary)", fontSize: 14, textAlign: "center", padding: "2rem 0" }}>No candidates found.</p>
              ) : filteredCandidates.map(c => (
                <div key={c.id} style={{ ...s.card, marginBottom: "0.5rem", padding: "0.9rem 1.1rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: 15 }}>{c.name}</div>
                      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 6 }}>{c.email} · {c.experience} yr{c.experience !== 1 ? "s" : ""}</div>
                      <div>{c.skills.map(sk => <span key={sk} style={s.chip}>{sk}</span>)}</div>
                      {c.bio && <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginTop: 6 }}>{c.bio}</div>}
                    </div>
                    <button style={s.btnDanger} onClick={() => deleteCandidate(c.id)}>
                      <i className="ti ti-trash" aria-hidden="true"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "match" && (
          <div>
            <div style={{ ...s.grid2, alignItems: "start" }}>
              <div style={s.card}>
                <p style={s.sectionTitle}>Required skills</p>
                <div style={s.row}>
                  <input style={{ ...s.input, flex: 1 }} placeholder="Add required skill..." value={jobSkillInput} onChange={e => setJobSkillInput(e.target.value)} onKeyDown={e => e.key === "Enter" && (() => { if (jobSkillInput.trim() && !job.requiredSkills.includes(jobSkillInput.trim())) { setJob(j => ({ ...j, requiredSkills: [...j.requiredSkills, jobSkillInput.trim()] })); setJobSkillInput(""); } })()} list="skillslist2" />
                  <datalist id="skillslist2">{ALL_SKILLS.map(s => <option key={s} value={s} />)}</datalist>
                  <button style={s.btn} onClick={() => { if (jobSkillInput.trim() && !job.requiredSkills.includes(jobSkillInput.trim())) { setJob(j => ({ ...j, requiredSkills: [...j.requiredSkills, jobSkillInput.trim()] })); setJobSkillInput(""); } }}>+</button>
                </div>
                <div style={{ marginTop: 8 }}>{job.requiredSkills.map(sk => <span key={sk} style={{ ...s.chip, background: "#dbeafe", color: "#1e40af", border: "0.5px solid #bfdbfe" }}>{sk}<span style={s.chipRemove} onClick={() => setJob(j => ({ ...j, requiredSkills: j.requiredSkills.filter(x => x !== sk) }))}>×</span></span>)}</div>

                <div style={{ marginTop: "1rem" }}>
                  <p style={s.sectionTitle}>Preferred skills (optional)</p>
                  <div style={s.row}>
                    <input style={{ ...s.input, flex: 1 }} placeholder="Add preferred skill..." value={jobPrefInput} onChange={e => setJobPrefInput(e.target.value)} onKeyDown={e => e.key === "Enter" && (() => { if (jobPrefInput.trim()) { setJob(j => ({ ...j, preferredSkills: [...(j.preferredSkills || []), jobPrefInput.trim()] })); setJobPrefInput(""); } })()} list="skillslist3" />
                    <datalist id="skillslist3">{ALL_SKILLS.map(s => <option key={s} value={s} />)}</datalist>
                    <button style={s.btn} onClick={() => { if (jobPrefInput.trim()) { setJob(j => ({ ...j, preferredSkills: [...(j.preferredSkills || []), jobPrefInput.trim()] })); setJobPrefInput(""); } }}>+</button>
                  </div>
                  <div style={{ marginTop: 8 }}>{(job.preferredSkills || []).map(sk => <span key={sk} style={{ ...s.chip, background: "#f0fdf4", color: "#16a34a", border: "0.5px solid #bbf7d0" }}>{sk}<span style={s.chipRemove} onClick={() => setJob(j => ({ ...j, preferredSkills: j.preferredSkills.filter(x => x !== sk) }))}>×</span></span>)}</div>
                </div>

                <div style={{ marginTop: "1rem" }}>
                  <label style={s.label}>Minimum experience (years)</label>
                  <input style={s.input} type="number" min="0" value={job.minExperience} onChange={e => setJob(j => ({ ...j, minExperience: parseFloat(e.target.value) || 0 }))} />
                </div>

                <button style={{ ...s.btnPrimary, marginTop: "1.25rem", width: "100%" }} onClick={runMatch}>
                  <i className="ti ti-filter" style={{ marginRight: 6 }} aria-hidden="true"></i>Run matching ↗
                </button>
              </div>

              <div style={s.card}>
                <p style={s.sectionTitle}>Quick skill presets</p>
                {[
                  { label: "Full-stack JS", req: ["React", "Node.js", "MongoDB"], pref: ["TypeScript", "AWS"], exp: 2 },
                  { label: "Backend Python", req: ["Python", "Django", "PostgreSQL"], pref: ["Docker", "Redis"], exp: 2 },
                  { label: "Frontend Dev", req: ["React", "TypeScript", "CSS"], pref: ["Next.js", "GraphQL"], exp: 1 },
                  { label: "Cloud Engineer", req: ["AWS", "Docker", "Kubernetes"], pref: ["Terraform", "CI/CD"], exp: 3 },
                ].map(p => (
                  <button key={p.label} style={{ ...s.btn, display: "block", width: "100%", textAlign: "left", marginBottom: 6 }} onClick={() => setJob({ requiredSkills: p.req, preferredSkills: p.pref, minExperience: p.exp })}>
                    <strong style={{ fontWeight: 500 }}>{p.label}</strong> <span style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>— {p.req.join(", ")}</span>
                  </button>
                ))}
                <div style={{ marginTop: "1rem", padding: "0.75rem", background: "var(--color-background-secondary)", borderRadius: "var(--border-radius-md)", fontSize: 13, color: "var(--color-text-secondary)" }}>
                  <strong style={{ fontWeight: 500 }}>Scoring formula:</strong><br />
                  Required skill match: 60% weight<br />
                  Preferred skill match: 30% weight<br />
                  Experience criterion: 10% weight
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "shortlist" && (
          <div>
            {shortlisted.length === 0 ? (
              <div style={{ ...s.card, textAlign: "center", padding: "3rem" }}>
                <i className="ti ti-filter" style={{ fontSize: 32, color: "var(--color-text-tertiary)" }} aria-hidden="true"></i>
                <p style={{ color: "var(--color-text-secondary)", marginTop: "0.75rem" }}>No shortlist yet — go to Match tab to run matching.</p>
                <button style={{ ...s.btnPrimary, marginTop: "0.75rem" }} onClick={() => setTab("match")}>Go to match ↗</button>
              </div>
            ) : (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: "1.25rem" }}>
                  {[
                    { label: "Total candidates", value: shortlisted.length },
                    { label: "High match", value: shortlisted.filter(c => c.tier === "high").length },
                    { label: "Partial match", value: shortlisted.filter(c => c.tier === "partial").length },
                    { label: "Low match", value: shortlisted.filter(c => c.tier === "low").length },
                  ].map(m => (
                    <div key={m.label} style={s.metricCard}>
                      <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>{m.label}</div>
                      <div style={{ fontSize: 24, fontWeight: 500 }}>{m.value}</div>
                    </div>
                  ))}
                </div>

                <div style={s.card}>
                  <p style={s.sectionTitle}>Match score chart</p>
                  <div style={{ marginBottom: "1rem" }}>
                    {scoreData.map((c, i) => (
                      <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                        <div style={{ fontSize: 12, color: "var(--color-text-secondary)", width: 110, textAlign: "right", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</div>
                        <div style={{ flex: 1, height: 20, background: "var(--color-background-secondary)", borderRadius: 4, overflow: "hidden" }}>
                          <div style={{ width: `${Math.round(c.matchScore * 100)}%`, height: "100%", background: TIER_CONFIG[c.tier].color, borderRadius: 4, transition: "width 0.5s ease" }}></div>
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 500, width: 38 }}>{Math.round(c.matchScore * 100)}%</div>
                        <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 99, background: TIER_CONFIG[c.tier].bg, color: TIER_CONFIG[c.tier].color, border: `0.5px solid ${TIER_CONFIG[c.tier].border}` }}>{TIER_CONFIG[c.tier].label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={s.card}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                    <p style={{ ...s.sectionTitle, marginBottom: 0 }}>Ranked candidates</p>
                    <div style={s.row}>
                      <button style={s.btn} onClick={saveShortlist}><i className="ti ti-bookmark" style={{ marginRight: 4 }} aria-hidden="true"></i>Save shortlist</button>
                      <button style={{ ...s.btnPrimary, background: aiLoading ? "#6b7280" : "#7c3aed" }} onClick={runAI} disabled={aiLoading}>
                        {aiLoading ? "Analyzing..." : <><i className="ti ti-sparkles" style={{ marginRight: 4 }} aria-hidden="true"></i>AI analysis ↗</>}
                      </button>
                    </div>
                  </div>

                  {shortlisted.map((c, i) => (
                    <div key={c.id} style={{ ...s.card, marginBottom: "0.5rem", padding: "1rem 1.1rem", borderLeft: `3px solid ${TIER_CONFIG[c.tier].color}` }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                            <span style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-tertiary)" }}>#{i + 1}</span>
                            <span style={{ fontWeight: 500, fontSize: 15 }}>{c.name}</span>
                            <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 99, background: TIER_CONFIG[c.tier].bg, color: TIER_CONFIG[c.tier].color, border: `0.5px solid ${TIER_CONFIG[c.tier].border}` }}>{TIER_CONFIG[c.tier].label}</span>
                            {!c.meetsExp && <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 99, background: "#fef3c7", color: "#d97706", border: "0.5px solid #fde68a" }}>Under-experienced</span>}
                          </div>
                          <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 6 }}>{c.email} · {c.experience} yr{c.experience !== 1 ? "s" : ""} experience</div>
                          <div style={{ marginBottom: 4 }}>
                            {c.skills.map(sk => {
                              const isReq = job.requiredSkills.map(r => r.toLowerCase()).includes(sk.toLowerCase());
                              const isPref = (job.preferredSkills || []).map(r => r.toLowerCase()).includes(sk.toLowerCase());
                              return (
                                <span key={sk} style={{ ...s.chip, background: isReq ? "#dbeafe" : isPref ? "#f0fdf4" : "var(--color-background-secondary)", color: isReq ? "#1e40af" : isPref ? "#16a34a" : "var(--color-text-secondary)", border: isReq ? "0.5px solid #bfdbfe" : isPref ? "0.5px solid #bbf7d0" : "0.5px solid var(--color-border-tertiary)" }}>{sk}</span>
                              );
                            })}
                          </div>
                          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                            <strong style={{ fontWeight: 500 }}>{c.reqMatched.length}/{job.requiredSkills.length}</strong> required skills · <strong style={{ fontWeight: 500 }}>{c.prefMatched.length}/{(job.preferredSkills || []).length}</strong> preferred
                          </div>
                          {c.bio && <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginTop: 4 }}>{c.bio}</div>}
                        </div>
                        <div style={{ textAlign: "center", marginLeft: 16 }}>
                          <div style={{ fontSize: 22, fontWeight: 600, color: TIER_CONFIG[c.tier].color }}>{Math.round(c.matchScore * 100)}%</div>
                          <div style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>match</div>
                          <button style={{ ...s.btn, fontSize: 11, marginTop: 8, padding: "5px 10px", background: iqCandidate?.id === c.id ? "#f3e8ff" : undefined }} onClick={() => generateInterviewQs(c)}>
                            <i className="ti ti-message-question" style={{ marginRight: 4 }} aria-hidden="true"></i>Questions ↗
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {(aiLoading || aiResult) && (
                  <div style={s.card}>
                    <p style={s.sectionTitle}><i className="ti ti-sparkles" style={{ marginRight: 4 }} aria-hidden="true"></i>AI analysis</p>
                    {aiLoading ? (
                      <div style={{ color: "var(--color-text-secondary)", fontSize: 13, padding: "1rem 0" }}>Analyzing candidates with AI...</div>
                    ) : (
                      <div style={s.aiBox}>{aiResult}</div>
                    )}
                  </div>
                )}

                {(iqLoading || interviewQs) && iqCandidate && (
                  <div style={s.card}>
                    <p style={s.sectionTitle}><i className="ti ti-message-question" style={{ marginRight: 4 }} aria-hidden="true"></i>Interview questions for {iqCandidate.name}</p>
                    {iqLoading ? (
                      <div style={{ color: "var(--color-text-secondary)", fontSize: 13, padding: "1rem 0" }}>Generating questions...</div>
                    ) : (
                      <div style={s.aiBox}>{interviewQs}</div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === "saved" && (
          <div>
            {savedShortlists.length === 0 ? (
              <div style={{ ...s.card, textAlign: "center", padding: "3rem" }}>
                <i className="ti ti-bookmark" style={{ fontSize: 32, color: "var(--color-text-tertiary)" }} aria-hidden="true"></i>
                <p style={{ color: "var(--color-text-secondary)", marginTop: "0.75rem" }}>No saved shortlists yet. Run a match and click "Save shortlist".</p>
              </div>
            ) : savedShortlists.slice().reverse().map(sl => (
              <div key={sl.id} style={s.card}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                  <div>
                    <div style={{ fontWeight: 500 }}>Shortlist from {sl.date}</div>
                    <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
                      Required: {sl.job.requiredSkills.join(", ")} · Min {sl.job.minExperience} yr
                    </div>
                  </div>
                  <button style={s.btnDanger} onClick={() => { const u = savedShortlists.filter(x => x.id !== sl.id); setSavedShortlists(u); save(candidates, u); }}>
                    <i className="ti ti-trash" aria-hidden="true"></i>
                  </button>
                </div>
                {sl.results.slice(0, 5).map((c, i) => (
                  <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderTop: "0.5px solid var(--color-border-tertiary)" }}>
                    <span style={{ fontSize: 12, color: "var(--color-text-tertiary)", width: 20 }}>#{i + 1}</span>
                    <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{c.name}</span>
                    <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{c.skills.slice(0, 3).join(", ")}</span>
                    <span style={{ fontSize: 13, fontWeight: 500, color: TIER_CONFIG[c.tier].color }}>{Math.round(c.matchScore * 100)}%</span>
                    <span style={{ fontSize: 11, padding: "1px 8px", borderRadius: 99, background: TIER_CONFIG[c.tier].bg, color: TIER_CONFIG[c.tier].color }}>{TIER_CONFIG[c.tier].label}</span>
                  </div>
                ))}
                {sl.results.length > 5 && <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginTop: 4 }}>+{sl.results.length - 5} more</div>}
              </div>
            ))}
          </div>
        )}
      </main>

      {toast && <div style={s.toast(toast.type)}>{toast.msg}</div>}
    </div>
  );
}
 