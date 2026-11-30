"""Builds LaunchCheck_Presentation.pptx (5 slides). Run: python3 make_slides.py"""
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE

INK, STEEL, RED, GREEN, WHITE, MUTED = (RGBColor(0x0d,0x0f,0x11), RGBColor(0xd5,0xdb,0xe0), RGBColor(0xb8,0x16,0x0c),
                                         RGBColor(0x0a,0x6b,0x34), RGBColor(0xff,0xff,0xff), RGBColor(0x3d,0x46,0x50))
prs = Presentation(); prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
blank = prs.slide_layouts[6]

def rect(s, x, y, w, h, fill, shape=MSO_SHAPE.RECTANGLE):
    r = s.shapes.add_shape(shape, x, y, w, h); r.fill.solid(); r.fill.fore_color.rgb = fill; r.line.fill.background(); return r

def text(s, x, y, w, h, lines, size=20, color=INK, bold=False, font='Calibri'):
    tb = s.shapes.add_textbox(x, y, w, h); tf = tb.text_frame; tf.word_wrap = True
    for i, ln in enumerate(lines if isinstance(lines, list) else [lines]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        b = bold
        if isinstance(ln, tuple): ln, b = ln
        p.text = ln; p.font.size = Pt(size); p.font.color.rgb = color; p.font.bold = b; p.font.name = font; p.space_after = Pt(8)
    return tb

def slide(title, kicker=None):
    s = prs.slides.add_slide(blank); rect(s, 0, 0, prs.slide_width, prs.slide_height, STEEL)
    rect(s, 0, 0, prs.slide_width, Inches(1.25), INK)
    text(s, Inches(0.6), Inches(0.28), Inches(12), Inches(0.8), title, 34, WHITE, True)
    return s

# 1 Product name and problem
s = prs.slides.add_slide(blank); rect(s, 0, 0, prs.slide_width, prs.slide_height, INK)
rect(s, Inches(0.7), Inches(1.0), Inches(1.0), Inches(1.0), RED, MSO_SHAPE.ROUNDED_RECTANGLE)
text(s, Inches(0.78), Inches(1.05), Inches(0.9), Inches(0.9), '✓', 48, WHITE, True)
text(s, Inches(2.0), Inches(0.95), Inches(10), Inches(1.2), 'LaunchCheck', 60, WHITE, True)
text(s, Inches(2.0), Inches(2.0), Inches(10), Inches(0.6), 'A five-stage release audit for your MVP', 26, STEEL)
text(s, Inches(0.7), Inches(3.3), Inches(12), Inches(0.6), 'The problem', 24, RED, True)
text(s, Inches(0.7), Inches(3.9), Inches(11.8), Inches(3), [
    'Student and early-stage teams ship MVPs without checking whether the basics are done.',
    'Unclear requirements, untested features, exposed API keys and missing documentation are found by users, not developers.',
    'Essential question: has this MVP completed the basic software development checks, or does it still need improvement before release?'], 22, WHITE)

# 2 Proposed solution
s = slide('Proposed solution')
text(s, Inches(0.6), Inches(1.6), Inches(6.2), Inches(5.5), [
    ('A guided web app that audits an MVP in 15 questions', True),
    '1. Register the MVP: name, problem, technology, optional link.',
    '2. Answer Yes / No / Needs Improvement for 3 questions per stage, with comments or evidence.',
    '3. Approve Stage: only three Yes answers approve it; any other answer is flagged as an issue.',
    '4. The next stage unlocks only after approval. Answers are kept while navigating and after reload.',
    '5. Final report: READY FOR RELEASE or NEEDS IMPROVEMENT, printable and downloadable.',
    ('Built with HTML, CSS and JavaScript. No backend, no database, no API keys: data stays in browser local storage.', True)], 19)
s.shapes.add_picture('screenshots/home.png', Inches(7.1), Inches(1.7), width=Inches(5.7))

# 3 Five audit stages
s = slide('The five audit stages (SDLC)')
stages = [('Requirements', 'Problem defined, features identified, users\' needs met'),
          ('Software Design', 'Structure explained, modules identified, UI easy to navigate'),
          ('Development & Cybersecurity', 'Works correctly, inputs validated, secrets protected'),
          ('Testing', 'Features tested, bugs fixed, bad input handled'),
          ('Deployment & Documentation', 'Demo runs, instructions exist, limitations documented')]
w = Inches(2.35)
for i, (t, d) in enumerate(stages):
    x = Inches(0.55) + i * (w + Inches(0.12))
    rect(s, x, Inches(1.9), w, Inches(4.2), WHITE, MSO_SHAPE.ROUNDED_RECTANGLE)
    c = rect(s, x + Inches(0.2), Inches(2.1), Inches(0.7), Inches(0.7), INK, MSO_SHAPE.OVAL)
    text(s, x + Inches(0.2), Inches(2.17), Inches(0.7), Inches(0.6), str(i + 1), 24, WHITE, True).text_frame.paragraphs[0].alignment = 2
    text(s, x + Inches(0.15), Inches(3.0), w - Inches(0.3), Inches(1.2), t, 20, INK, True)
    text(s, x + Inches(0.15), Inches(4.1), w - Inches(0.3), Inches(1.9), d, 16, MUTED)
text(s, Inches(0.6), Inches(6.35), Inches(12), Inches(0.8), 'Each stage: 3 questions · comments/evidence box · Ask AI for Help · Approve Stage · Next Stage (locked until approved)', 18, INK, True)

# 4 Demo and AI
s = slide('Website demonstration and AI assistance')
s.shapes.add_picture('screenshots/stage.png', Inches(0.5), Inches(1.55), width=Inches(7.6))
text(s, Inches(8.4), Inches(1.6), Inches(4.5), Inches(5.6), [
    ('Ask AI for Help (demo mode)', True),
    'Explains what every question means.',
    'Gives a suggestion matched to the answer: a fix for No, a next step for Needs Improvement, evidence to keep for Yes.',
    'Adds technology-specific tips (JavaScript, Python, Java, PHP, .NET, HTML/CSS) for security and testing.',
    ('Clearly labelled as predefined recommendations: no API key, nothing sent to a server.', True),
    'Example: "Are user inputs validated?" → No → "Add input validation to prevent empty or incorrect values. Test with valid and invalid inputs."'], 17)

# 5 Results, challenges, improvements
s = slide('Results, challenges and improvements')
s.shapes.add_picture('screenshots/report.png', Inches(0.5), Inches(1.55), width=Inches(6.4))
text(s, Inches(7.2), Inches(1.5), Inches(5.7), Inches(5.8), [
    ('Results', True),
    'All 15 questions, approval rules, locking, persistence and the final report work; tested end to end in a browser, on desktop and phone widths.',
    'Accessible: semantic headings, visible labels, keyboard-operable radios and buttons, status shown with text and symbols, not colour alone.',
    ('Challenges', True),
    'Re-locking later stages when an approved answer changes; keeping answers across navigation and reloads; useful AI help without exposing keys.',
    ('Next improvements', True),
    'Optional real AI API through a server-side proxy · PDF export · team accounts and audit history.'], 16)

prs.save('LaunchCheck_Presentation.pptx'); print('saved')
