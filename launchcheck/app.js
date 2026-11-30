/* LaunchCheck - five-stage MVP audit. Plain JavaScript, no build step, no backend.
   AI assistance runs in DEMO MODE: predefined recommendations, no API keys, no network calls. */
{
const STORE = 'launchcheck.v1';
const ANS = { yes: 'Yes', no: 'No', ni: 'Needs Improvement' };

/* Each question: q = audit question, help = what it means, no / ni = AI suggestion for that answer, yes = evidence to keep */
const STAGES = [
  { title: 'Requirements', goal: 'Verify that the MVP solves a clearly defined problem.', qs: [
    { q: 'Is the problem clearly defined?',
      help: 'Can you state, in one or two sentences, who has the problem and why it matters? A clear problem statement keeps every later decision focused.',
      no: 'Write a one-paragraph problem statement: who the users are, what they struggle with today, and what success looks like. Put it at the top of your README.',
      ni: 'Your problem statement exists but is vague. Add a concrete user, a measurable pain point (time lost, errors made) and one example scenario.',
      yes: 'Keep the problem statement in your README and quote it in the comments box as evidence.' },
    { q: 'Are the main features of the MVP identified?',
      help: 'An MVP should have a short, prioritised list of the features that solve the core problem, and nothing more.',
      no: 'List 3 to 5 core features as user stories ("As a student, I can ... so that ..."). Mark anything else as "later".',
      ni: 'Some features are listed but not prioritised. Rank them as must-have, should-have and later, and cut what is not essential.',
      yes: 'Link your feature list or user stories in the evidence box.' },
    { q: "Does the MVP address the intended users' needs?",
      help: 'Each core feature should connect to a real user need. Ideally you have heard this from at least one real user.',
      no: 'Talk to 2 or 3 intended users. Write down their top needs and check each feature against them. Remove features no one needs.',
      ni: 'Map each feature to a user need in a two-column table. Any need without a feature is a gap; any feature without a need is extra work.',
      yes: 'Note who you spoke to or what feedback confirmed the need.' } ] },
  { title: 'Software Design', goal: 'Verify that the software has a clear structure.', qs: [
    { q: 'Is the software structure or design explained?',
      help: 'Someone new should be able to understand how the parts of your MVP fit together, from a diagram or a short write-up.',
      no: 'Draw a simple architecture diagram (boxes and arrows): user interface, logic, data storage, any external services. Add it to the README.',
      ni: 'Your design is partly described. Explain how data flows from user input to output, and why you chose this structure.',
      yes: 'Reference the diagram or design section as evidence.' },
    { q: 'Are the main components or modules identified?',
      help: 'Code should be split into named parts with clear jobs, for example UI, validation, storage and API calls.',
      no: 'List each file or module with one sentence on its responsibility. If one file does everything, split it into smaller functions or files.',
      ni: 'Some modules are clear but others mix responsibilities. Move repeated or unrelated logic into its own function or file.',
      yes: 'List the modules in the evidence box.' },
    { q: 'Is the user interface easy to understand and navigate?',
      help: 'A first-time user should complete the main task without help. Labels, headings and buttons should say what they do.',
      no: 'Ask someone unfamiliar with the MVP to complete the main task while you watch silently. Fix every place they hesitate.',
      ni: 'Check that every form field has a visible label, buttons use clear verbs, and the app works with the keyboard alone.',
      yes: 'Note the result of a usability check or tester feedback.' } ] },
  { title: 'Development & Cybersecurity', goal: 'Verify that the MVP works and follows basic security practices.', qs: [
    { q: 'Does the main functionality work correctly?',
      help: 'The core feature should produce the expected result every time with normal input.',
      no: 'Write down the expected result for the main task, run it step by step, and fix the first place the actual result differs.',
      ni: 'It works sometimes. Record the exact steps that fail, check the browser console or error logs, and fix the cause before adding features.',
      yes: 'Describe a successful run (input and output) as evidence.' },
    { q: 'Are user inputs validated to prevent common errors?',
      help: 'Validation checks that input is present, the right type, and within limits before the program uses it.',
      no: 'Add input validation to prevent empty or incorrect values: required fields, type and length checks, allowed ranges. Test with valid and invalid inputs.',
      ni: 'Validate on the server or in the core logic too, not only in the form. Show a clear message that tells the user how to fix the input.',
      yes: 'Give one example of invalid input your MVP rejects.' },
    { q: 'Are passwords, API keys, and sensitive information protected, if applicable?',
      help: 'Secrets must never be in source code, public repositories or the browser. Passwords must be hashed, never stored as plain text.',
      no: 'Move keys and passwords into environment variables or a .env file listed in .gitignore. Rotate any key that was ever committed. Hash passwords with bcrypt or a similar library.',
      ni: 'Search your repository history for keys ("key", "secret", "token"). Use HTTPS, and give API keys the smallest permissions they need.',
      yes: 'State where secrets are stored (for example, environment variables), or "not applicable: the MVP stores no sensitive data".' } ] },
  { title: 'Testing', goal: 'Verify that the software has been tested.', qs: [
    { q: 'Have the main features been tested?',
      help: 'Each core feature needs at least one test, manual or automated, with an expected result written down beforehand.',
      no: 'Create a simple test table: feature, steps, expected result, actual result, pass or fail. Run it for every core feature.',
      ni: 'Some features are tested. Cover the rest, and automate the most important test so it can run after every change.',
      yes: 'Attach or link your test table or test results.' },
    { q: 'Have errors or bugs been identified and corrected?',
      help: 'Bugs found during testing should be recorded, fixed and re-tested.',
      no: 'Keep a bug list (GitHub Issues or a simple table) with steps to reproduce. Fix the most severe first and re-run the test that found each bug.',
      ni: 'Some bugs remain open. Fix the ones that block the main task; document the rest as known limitations.',
      yes: 'Link the bug list or note how many bugs were found and fixed.' },
    { q: 'Does the MVP handle incorrect user inputs appropriately?',
      help: 'Wrong input should produce a helpful message, not a crash, a blank screen or wrong data.',
      no: 'Test empty fields, very long text, letters in number fields and special characters. Each should show a clear error message instead of failing.',
      ni: 'Some bad inputs are handled. Make sure error messages explain how to fix the problem and that the app recovers without a reload.',
      yes: 'List the invalid inputs you tested and the message each produced.' } ] },
  { title: 'Deployment & Documentation', goal: 'Verify that the MVP can be demonstrated and maintained.', qs: [
    { q: 'Can the MVP be launched or demonstrated successfully?',
      help: 'You should be able to run the MVP from a clean start, on another computer or a hosting service, and show the main task.',
      no: 'Deploy to a free host (GitHub Pages, Netlify, Render) or write exact steps to run it locally. Rehearse the demo from a fresh start.',
      ni: 'It runs on your machine only. Test it on another computer or browser and fix missing dependencies or hard-coded paths.',
      yes: 'Add the live link or demo video to the evidence box.' },
    { q: 'Are basic instructions available for using the MVP?',
      help: 'A README should explain what the MVP does, how to install or open it, and how to use the main feature.',
      no: 'Write a README with: purpose, requirements, how to run, how to use (with a screenshot), and who to contact.',
      ni: 'Your instructions are incomplete. Ask someone to follow them exactly; add every step they had to guess.',
      yes: 'Link the README as evidence.' },
    { q: 'Are known limitations or remaining problems documented?',
      help: 'Honest documentation of what does not work yet helps users and the next developer.',
      no: 'Add a "Known limitations" section listing unfinished features, open bugs and unsupported browsers or devices.',
      ni: 'Add an owner or a planned fix to each limitation, so it is clear what happens next.',
      yes: 'Quote the limitations section in the evidence box.' } ] }
];

/* Technology-aware tips for the Development and Testing stages (matched against the registered technology) */
const TECH = [
  { re: /react|vue|angular|next|node|javascript|\bjs\b|typescript/i, dev: 'For JavaScript projects: run "npm audit", keep keys in a .env file read only on the server, and never ship secrets in front-end code.', test: 'Jest or Vitest can automate tests for your main functions; Playwright can test the user interface.' },
  { re: /python|django|flask|fastapi|streamlit/i, dev: 'For Python projects: load secrets with os.environ or python-dotenv, and check dependencies with "pip-audit".', test: 'pytest makes it quick to write a test per feature, including tests that feed in invalid input.' },
  { re: /java\b|spring|kotlin/i, dev: 'For Java projects: keep credentials in environment variables or application properties excluded from Git, and use Bean Validation for inputs.', test: 'JUnit tests can cover each service method and its error cases.' },
  { re: /c#|\.net|asp/i, dev: 'For .NET projects: use User Secrets locally and Data Annotations for input validation.', test: 'xUnit or NUnit can automate tests for each feature.' },
  { re: /php|laravel|wordpress/i, dev: 'For PHP projects: use prepared statements to prevent SQL injection and password_hash() for passwords.', test: 'PHPUnit can automate tests for core functions.' },
  { re: /html|css/i, dev: 'For HTML/CSS projects: use required, type and pattern attributes on inputs, and check pages with the W3C validator.', test: 'Test in at least two browsers and on a phone-sized screen.' }
];

const blank = () => ({ mvp: null, answers: STAGES.map(() => [null, null, null]), comments: STAGES.map(() => ''), approved: STAGES.map(() => false), checked: STAGES.map(() => false), view: 'register', stage: 0, ai: -1, started: null });
let S = load();

function load() {
  try { const d = JSON.parse(localStorage.getItem(STORE)); if (d && d.answers && d.answers.length === 5) return Object.assign(blank(), d); } catch (e) {}
  return blank();
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const unlocked = i => S.mvp && STAGES.slice(0, i).every((_, j) => S.approved[j]);
const approvedCount = () => S.approved.filter(Boolean).length;
const fmtDate = d => new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

function status(i) {
  if (S.approved[i]) return { cls: 'st-ok', sym: '✓', txt: 'Approved' };
  if (!unlocked(i)) return { cls: 'st-lock', sym: '–', txt: 'Locked' };
  if (S.checked[i]) return { cls: 'st-bad', sym: '!', txt: 'Issues found' };
  return { cls: 'st-open', sym: '○', txt: S.answers[i].some(Boolean) ? 'In progress' : 'Not started' };
}

/* ---------- progress track ---------- */
function renderTrack() {
  const nav = $('progress');
  if (!S.mvp) { nav.innerHTML = ''; return; }
  const items = STAGES.map((st, i) => {
    const s = status(i), cur = S.view === 'stage' && S.stage === i;
    return `<li><button type="button" class="step" data-go="${i}" ${unlocked(i) ? '' : 'disabled'} ${cur ? 'aria-current="step"' : ''} aria-label="Stage ${i + 1}, ${st.title}: ${s.txt}">
      <span class="n">Stage ${i + 1}</span><span class="t">${st.title}</span><span class="s ${s.cls}"><span aria-hidden="true">${s.sym}</span>${s.txt}</span></button></li>`;
  }).join('');
  const rep = `<li><button type="button" class="step" data-go="report" ${S.view === 'report' ? 'aria-current="step"' : ''} aria-label="Final audit report">
      <span class="n">Finish</span><span class="t">Audit report</span><span class="s st-open"><span aria-hidden="true">▤</span>${approvedCount()} of 5 approved</span></button></li>`;
  const pct = approvedCount() * 20;
  nav.innerHTML = `<ol>${items}${rep}</ol>
    <div class="meter"><div class="bar" role="progressbar" aria-label="Stages approved" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${approvedCount()}"><span style="width:${pct}%"></span></div><p>${approvedCount()} of 5 stages approved</p></div>`;
}

/* ---------- step 1: registration ---------- */
function renderRegister(errors = {}, vals) {
  const m = vals || S.mvp || {};
  const list = Object.values(errors);
  $('view').innerHTML = `<div class="intro">
    <div>
      <h1>Is your MVP ready for release?</h1>
      <p class="lead">LaunchCheck walks you through 15 questions across the five essential stages of the software development life cycle. Each stage must be approved before the next one opens. At the end you get a printable audit report.</p>
      <ol class="gates">${STAGES.map((s, i) => `<li><b>${i + 1}</b><span><strong>${s.title}.</strong> ${s.goal}</span></li>`).join('')}</ol>
    </div>
    <form class="panel" id="regForm" novalidate aria-labelledby="regTitle">
      <h2 id="regTitle">Register your MVP</h2>
      <p class="hint" style="margin:6px 0 18px">Fields marked "required" must be filled in.</p>
      ${list.length ? `<div class="summary" role="alert" tabindex="-1" id="errSum"><strong>Please fix ${list.length} ${list.length === 1 ? 'problem' : 'problems'}:</strong><ul>${list.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
      ${field('mName', 'MVP name (required)', `<input type="text" id="mName" autocomplete="off" maxlength="80" value="${esc(m.name)}">`, errors.name)}
      ${field('mProblem', 'Problem it solves (required)', `<textarea id="mProblem" maxlength="600">${esc(m.problem)}</textarea>`, errors.problem, 'At least 15 characters. Who has the problem, and what is it?')}
      ${field('mTech', 'Programming language or technology used (required)', `<input type="text" id="mTech" maxlength="120" value="${esc(m.tech)}">`, errors.tech, 'For example: JavaScript and Firebase, Python with Flask')}
      ${field('mLink', 'Website or repository link (optional)', `<input type="url" id="mLink" inputmode="url" maxlength="300" value="${esc(m.link)}">`, errors.link, 'Must start with http:// or https://')}
      <div class="row"><button type="submit" class="btn go">${S.mvp ? 'Save and continue audit' : 'Start Audit'}</button>
      ${S.mvp ? '' : '<button type="button" class="btn ghost" id="sampleBtn">Fill in a sample MVP</button>'}</div>
    </form></div>`;
  const sum = $('errSum'); if (sum) sum.focus();
}
function field(id, label, control, err, hint) {
  const d = [hint ? id + 'H' : '', err ? id + 'E' : ''].filter(Boolean).join(' ');
  control = control.replace(`id="${id}"`, `id="${id}" ${d ? `aria-describedby="${d}"` : ''} ${err ? 'aria-invalid="true"' : ''}`);
  return `<div class="field"><label for="${id}">${label}</label>${hint ? `<span class="hint" id="${id}H">${hint}</span>` : ''}${control}<span class="err" id="${id}E">${err ? esc(err) : ''}</span></div>`;
}
function submitRegister(e) {
  e.preventDefault();
  const v = { name: $('mName').value.trim(), problem: $('mProblem').value.trim(), tech: $('mTech').value.trim(), link: $('mLink').value.trim() };
  const err = {};
  if (v.name.length < 2) err.name = 'Enter the MVP name (at least 2 characters).';
  if (v.problem.length < 15) err.problem = 'Describe the problem in at least 15 characters.';
  if (!v.tech) err.tech = 'Enter the programming language or technology used.';
  if (v.link) { try { const u = new URL(v.link); if (!/^https?:$/.test(u.protocol)) throw 0; } catch (x) { err.link = 'Enter a full link starting with http:// or https://, or leave it empty.'; } }
  if (Object.keys(err).length) { renderRegister(err, v); return; }
  S.mvp = v; if (!S.started) S.started = Date.now();
  go(S.approved.every(Boolean) ? 'report' : firstOpen());
}
const firstOpen = () => { const i = S.approved.findIndex(a => !a); return i < 0 ? 4 : i; };

/* ---------- step 2 and 3: audit stages ---------- */
function renderStage(i, feedback) {
  const st = STAGES[i], a = S.answers[i];
  $('view').innerHTML = `<div class="grid2">
    <form class="panel" id="stageForm" novalidate aria-labelledby="stTitle">
      <p class="hint">Stage ${i + 1} of 5 · ${esc(S.mvp.name)}</p>
      <h1 id="stTitle" style="font-size:clamp(28px,3.6vw,40px);margin-top:4px">${st.title}</h1>
      <p class="goal"><strong>Goal:</strong> ${st.goal}</p>
      ${st.qs.map((q, k) => `<fieldset class="q" id="q${k}"><legend>${k + 1}. ${q.q}</legend><div class="opts">
        ${Object.entries(ANS).map(([key, lab]) => `<label class="opt"><input type="radio" name="a${k}" value="${key}" ${a[k] === key ? 'checked' : ''}><span class="${key}">${lab}</span></label>`).join('')}
        </div>${S.checked[i] && a[k] && a[k] !== 'yes' ? `<p class="flag ${a[k]}"><span aria-hidden="true">! </span>Issue: answered "${ANS[a[k]]}". ${a[k] === 'no' ? 'Requirement not satisfied.' : 'Requirement only partly satisfied.'}</p>` : ''}
        ${S.checked[i] && !a[k] ? '<p class="flag"><span aria-hidden="true">! </span>Answer this question.</p>' : ''}</fieldset>`).join('')}
      <div class="field" style="margin:6px 0 0"><label for="cmt">Comments or evidence</label><span class="hint" id="cmtH">Links, test results, notes or what you plan to fix. Saved automatically.</span>
        <textarea id="cmt" aria-describedby="cmtH" maxlength="2000">${esc(S.comments[i])}</textarea></div>
      <div id="stageResult">${feedback || ''}</div>
      <div class="actions">
        <button type="button" class="btn ai" id="aiBtn" aria-controls="aiPanel">Ask AI for Help</button>
        <span class="spacer"></span>
        ${i > 0 ? '<button type="button" class="btn ghost" id="prevBtn">Previous stage</button>' : '<button type="button" class="btn ghost" id="editBtn">Edit MVP details</button>'}
        <button type="submit" class="btn go">Approve Stage</button>
        <button type="button" class="btn" id="nextBtn" ${S.approved[i] ? '' : 'disabled aria-describedby="nextWhy"'}>${i === 4 ? 'View final report' : 'Next Stage'}</button>
      </div>
      ${S.approved[i] ? '' : '<p class="hint" id="nextWhy" style="margin-top:8px">Next Stage unlocks after this stage is approved (all three answers Yes).</p>'}
    </form>
    <aside class="panel ai" id="aiPanel" aria-labelledby="aiTitle" aria-live="polite">${renderAI(i)}</aside></div>`;
}
function renderAI(i) {
  const head = `<span class="badge">Demo mode · predefined recommendations</span><h2 id="aiTitle" style="font-size:22px">AI audit assistant</h2>`;
  if (S.ai !== i) return head + `<p class="empty">Select <strong>Ask AI for Help</strong> for an explanation of each question and suggestions based on your answers.</p>`;
  const tech = TECH.find(t => t.re.test(S.mvp.tech || ''));
  const tips = STAGES[i].qs.map((q, k) => {
    const a = S.answers[i][k];
    const sug = a === 'no' ? q.no : a === 'ni' ? q.ni : a === 'yes' ? q.yes : 'Answer the question first for a tailored suggestion. If you are unsure, choose "Needs Improvement".';
    const lab = a === 'no' ? 'Problem and suggestion' : a === 'ni' ? 'How to improve' : a === 'yes' ? 'Evidence to keep' : 'Not answered yet';
    return `<div class="tip"><h3>${k + 1}. ${q.q}</h3><p><span class="k">What it means. </span>${q.help}</p><p><span class="k">${lab}${a ? ` (you answered ${ANS[a]})` : ''}. </span>${sug}</p></div>`;
  }).join('');
  const t = tech && (i === 2 ? tech.dev : i === 3 ? tech.test : '');
  return head + tips + (t ? `<div class="tip"><h3>Tip for ${esc(S.mvp.tech)}</h3><p>${t}</p></div>` : '');
}
function approve(e) {
  e.preventDefault();
  const i = S.stage, a = S.answers[i], st = STAGES[i];
  S.checked[i] = true;
  const missing = a.map((x, k) => x ? null : k).filter(k => k !== null);
  let fb;
  if (missing.length) {
    S.approved[i] = false;
    fb = `<div class="result bad" role="alert"><strong><span aria-hidden="true">! </span>Stage not approved: answer all three questions.</strong><ul>${missing.map(k => `<li>Question ${k + 1} is unanswered.</li>`).join('')}</ul></div>`;
  } else if (a.every(x => x === 'yes')) {
    S.approved[i] = true;
    fb = `<div class="result ok" role="status"><strong><span aria-hidden="true">✓ </span>Stage ${i + 1} approved.</strong> ${i < 4 ? `Stage ${i + 2}, ${STAGES[i + 1].title}, is now unlocked.` : 'All stages are complete. View the final report.'}</div>`;
  } else {
    S.approved[i] = false;
    const iss = a.map((x, k) => x !== 'yes' ? `<li><strong>Question ${k + 1}</strong> (${ANS[x]}): ${st.qs[k].q} ${x === 'no' ? st.qs[k].no : st.qs[k].ni}</li>` : '').join('');
    fb = `<div class="result bad" role="alert"><strong><span aria-hidden="true">! </span>Stage not approved. Issues identified:</strong><ul>${iss}</ul><p style="margin-top:8px">Correct the issue in your MVP, update your answers, and select Approve Stage again.</p></div>`;
  }
  save(); renderTrack(); renderStage(i, fb);
  const r = document.querySelector('#stageResult .result'); if (r) { r.tabIndex = -1; r.focus(); }
}
function setAnswer(k, v) {
  const i = S.stage; S.answers[i][k] = v;
  if (S.approved[i] && v !== 'yes') { S.approved[i] = false; }
  save(); renderTrack();
  const n = $('nextBtn'); if (n) n.disabled = !S.approved[i];
  if (S.ai === i) $('aiPanel').innerHTML = renderAI(i);
}

/* ---------- step 5: final report ---------- */
function reportData() {
  const problems = [], fixes = [];
  STAGES.forEach((st, i) => st.qs.forEach((q, k) => {
    const a = S.answers[i][k];
    if (a === 'yes') return;
    problems.push({ stage: st.title, q: q.q, a: a ? ANS[a] : 'Not answered' });
    fixes.push({ stage: st.title, txt: a === 'ni' ? q.ni : a === 'no' ? q.no : 'Complete this question: ' + q.help });
  }));
  const ready = S.approved.every(Boolean);
  return { problems, fixes, ready };
}
function reportHTML() {
  const { problems, fixes, ready } = reportData();
  const rows = STAGES.map((st, i) => {
    const s = status(i), a = S.answers[i];
    return `<tr><td data-l="Stage">${i + 1}. ${st.title}</td><td data-l="Result"><span class="pill ${s.cls}"><span aria-hidden="true">${s.sym} </span>${s.txt}</span></td><td data-l="Answers">${a.map(x => x ? ANS[x] : '–').join(', ')}</td><td data-l="Evidence">${esc(S.comments[i]) || '<span class="hint">None</span>'}</td></tr>`;
  }).join('');
  return `<article class="rep" aria-labelledby="repTitle">
    <p class="hint">LaunchCheck audit report</p>
    <h1 id="repTitle">${esc(S.mvp.name)}</h1>
    <div class="verdict ${ready ? 'ok' : 'bad'}" role="status"><span class="sym" aria-hidden="true">${ready ? '✓' : '!'}</span><div>
      <h2>${ready ? 'READY FOR RELEASE' : 'NEEDS IMPROVEMENT'}</h2>
      <p>${ready ? 'All five stages are approved. This MVP has completed the basic software development checks.' : `${5 - approvedCount()} of 5 stages are not approved. This MVP still needs improvement before release.`}</p></div></div>
    <dl class="facts">
      <div><dt>Audit date</dt><dd>${fmtDate(Date.now())}</dd></div>
      <div><dt>Stages approved</dt><dd>${approvedCount()} of 5</dd></div>
      <div><dt>Problems identified</dt><dd>${problems.length}</dd></div>
      <div><dt>Technology</dt><dd>${esc(S.mvp.tech)}</dd></div>
      ${S.mvp.link ? `<div><dt>Link</dt><dd>${esc(S.mvp.link)}</dd></div>` : ''}
    </dl>
    <p><strong>Problem it solves:</strong> ${esc(S.mvp.problem)}</p>
    <h3>Results for the five stages</h3>
    <div class="scroll"><table class="stack"><thead><tr><th scope="col">Stage</th><th scope="col">Result</th><th scope="col">Answers (Q1, Q2, Q3)</th><th scope="col">Comments / evidence</th></tr></thead><tbody>${rows}</tbody></table></div>
    <h3>Problems identified</h3>
    ${problems.length ? `<ol>${problems.map(p => `<li><strong>${p.stage}:</strong> ${p.q} <em>(${p.a})</em></li>`).join('')}</ol>` : '<p>No problems identified.</p>'}
    <h3>Suggested improvements</h3>
    ${fixes.length ? `<ol>${fixes.map(f => `<li><strong>${f.stage}:</strong> ${f.txt}</li>`).join('')}</ol>` : '<p>No changes required. Keep your evidence up to date and re-run the audit after major changes.</p>'}
    <h3>Final recommendation</h3>
    <p>${ready ? 'Release the MVP. Keep the documented limitations visible to users and repeat this audit after significant changes.' : 'Do not release yet. Work through the suggested improvements, starting with the earliest stage that is not approved, then re-approve each stage.'}</p>
    <p class="disc">This is a basic educational audit. Passing the checklist does not constitute professional cybersecurity certification.</p>
  </article>`;
}
function renderReport() {
  $('view').innerHTML = `<div class="panel">${reportHTML()}
    <div class="actions no-print"><button type="button" class="btn" id="printBtn">Print report</button><button type="button" class="btn ghost" id="dlBtn">Download report (HTML)</button><span class="spacer"></span><button type="button" class="btn ghost" id="backBtn">Back to audit</button></div>
    <p class="hint no-print" id="dlMsg" role="status" style="margin-top:8px"></p></div>`;
}
function download() {
  const css = [...document.styleSheets].map(s => { try { return [...s.cssRules].map(r => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
  const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>LaunchCheck report - ${esc(S.mvp.name)}</title><style>${css}</style></head><body><main class="band"><div class="wrap panel">${reportHTML()}</div></main></body></html>`;
  const url = URL.createObjectURL(new Blob([doc], { type: 'text/html' }));
  const a = document.createElement('a'); a.href = url; a.download = 'launchcheck-report-' + S.mvp.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.html';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  $('dlMsg').textContent = 'Download started. If nothing happens, use Print report and choose "Save as PDF".';
}

/* ---------- navigation ---------- */
function go(where) {
  if (where === 'register') S.view = 'register';
  else if (where === 'report') { if (!S.mvp) return; S.view = 'report'; }
  else { if (!unlocked(where)) return; S.view = 'stage'; S.stage = where; }
  save(); render(); window.scrollTo(0, 0);
  const h = document.querySelector('#view h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
function render() {
  renderTrack();
  if (!S.mvp || S.view === 'register') renderRegister();
  else if (S.view === 'report') renderReport();
  else renderStage(S.stage);
}

document.addEventListener('submit', e => { if (e.target.id === 'regForm') submitRegister(e); if (e.target.id === 'stageForm') approve(e); });
document.addEventListener('change', e => { const m = /^a(\d)$/.exec(e.target.name || ''); if (m) setAnswer(+m[1], e.target.value); });
document.addEventListener('input', e => { if (e.target.id === 'cmt') { S.comments[S.stage] = e.target.value; save(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go !== undefined) go(b.dataset.go === 'report' ? 'report' : +b.dataset.go);
  else if (b.id === 'nextBtn' && S.approved[S.stage]) go(S.stage === 4 ? 'report' : S.stage + 1);
  else if (b.id === 'prevBtn') go(S.stage - 1);
  else if (b.id === 'editBtn') go('register');
  else if (b.id === 'backBtn') go(firstOpen());
  else if (b.id === 'aiBtn') { S.ai = S.ai === S.stage ? -1 : S.stage; save(); $('aiPanel').innerHTML = renderAI(S.stage); $('aiPanel').querySelector('h2').tabIndex = -1; $('aiPanel').querySelector('h2').focus(); }
  else if (b.id === 'printBtn') window.print();
  else if (b.id === 'dlBtn') download();
  else if (b.id === 'sampleBtn') { $('mName').value = 'StudyBuddy Planner'; $('mProblem').value = 'University students miss assignment deadlines because due dates are spread across several course sites. StudyBuddy collects them in one weekly planner.'; $('mTech').value = 'JavaScript, HTML/CSS and Firebase'; $('mLink').value = 'https://github.com/example/studybuddy'; }
  else if (b.id === 'resetBtn') { $('confirmReset').hidden = false; $('confirmNo').focus(); }
  else if (b.id === 'confirmNo') { $('confirmReset').hidden = true; $('resetBtn').focus(); }
  else if (b.id === 'confirmYes') { S = blank(); save(); $('confirmReset').hidden = true; render(); $('mName').focus(); }
});
render();
}
