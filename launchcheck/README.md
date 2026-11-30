# LaunchCheck: a five-stage release audit for your MVP

LaunchCheck answers one question: **has this MVP completed the basic software development checks, or does it still need improvement before release?**

It guides a developer through 15 questions across five SDLC stages, enforces approval rules, offers AI assistance (demo mode), and produces a printable audit report.

## How to run

No installation, build step, backend or database is needed.

- **Option 1:** double-click `index.html` to open it in any modern browser (Chrome, Edge, Firefox, Safari).
- **Option 2 (local server):** from this folder run the command below, then open http://localhost:8000.

```bash
python3 -m http.server 8000
```

- **Option 3 (hosting):** upload the folder to GitHub Pages, Netlify or any static host.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Page structure: header, progress track, main view, footer |
| `styles.css` | Layout, colours (light and dark), responsive and print styles |
| `app.js` | Questions, AI recommendations, approval rules, local storage, report |
| `make_slides.py` | Generates `LaunchCheck_Presentation.pptx` (needs `python-pptx`) |
| `screenshots/` | Images used in the presentation |

## How it works

1. **MVP registration:** name, problem it solves, technology (all required), and an optional website or repository link (must start with `http://` or `https://`). Select **Start Audit**. "Fill in a sample MVP" loads example data for demos.
2. **Five audit stages, three questions each:** Requirements; Software Design; Development & Cybersecurity; Testing; Deployment & Documentation. Each question has **Yes**, **No** and **Needs Improvement**. Each stage has a comments/evidence box, **Ask AI for Help**, **Approve Stage** and **Next Stage**.
3. **Approval rules**
   - All three questions must be answered, or an error lists the unanswered ones.
   - A stage is approved only when all three answers are **Yes**.
   - Any **No** or **Needs Improvement** answer is flagged as an issue, with a suggested fix.
   - The user can change answers and select Approve Stage again.
   - **Next Stage** and later stages stay locked until the current stage is approved. Changing an approved answer to something other than Yes removes the approval and locks later stages again.
   - Answers and comments are saved in browser local storage, so they stay through navigation and page reloads.
4. **AI assistance (demo mode):** clearly labelled predefined recommendations. For each question it explains what the question means and gives a suggestion matched to the answer, plus technology-specific tips (JavaScript, Python, Java, .NET, PHP, HTML/CSS) for the security and testing stages. No AI API is called and no API key exists in the code.
5. **Final audit report:** MVP name and audit date, results for each stage, number of approved stages, problems identified, suggested improvements, and the final recommendation: **READY FOR RELEASE** (all five approved) or **NEEDS IMPROVEMENT**. Use **Print report** (or Save as PDF from the print dialog) or **Download report (HTML)**. The report is available from the progress track at any time.

## Accessibility

- Semantic landmarks (`header`, `nav`, `main`, `aside`, `footer`), one `h1` per view, and a skip link.
- Visible labels on every field; questions are `fieldset`/`legend` groups of native radio buttons.
- Fully keyboard operable, with a visible focus outline. Focus moves to error summaries and results.
- Error messages are linked to their fields (`aria-describedby`, `aria-invalid`) and announced (`role="alert"`).
- Results are never shown by colour alone: every status has a word and a symbol (✓ Approved, ! Issues found, – Locked).
- High-contrast colours in light and dark mode, 16px body text, 44px touch targets, responsive down to 360px wide.

## Known limitations

- AI assistance uses predefined recommendations, not a live model. A real AI API should be called through a server-side proxy so the key is never exposed in the browser.
- Data is stored only in the current browser; clearing site data or switching browsers starts a new audit.
- One audit at a time; there is no audit history or team sharing.

> This is a basic educational audit. Passing the checklist does not constitute professional cybersecurity certification.
