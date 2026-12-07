# NEXORA form design

The supplied brief defines a restrained professional Persian questionnaire. This is a task surface: clarity and precision take priority. No visual approval step was added because the user expressly delegated ordinary design decisions.

## Tokens
- Navy / primary / header: `#142d4e`
- Ink: `#20354d`
- Muted text: `#5b6b7d`
- Page: `#f5f7fa`; section: `#ffffff`
- Divider: `#dce3ec`; control border: `#7b8da3` (3:1 or better against white)
- Selection: `#edf3fa`; accent: `#245b97`
- Error: `#a52336`
- Font: self-hosted Vazirmatn 400/500/600/700, Tahoma, sans-serif.
- Body 15px; labels 14px; supporting copy 12–13px; section headings 19px; title 25–34px.
- Spacing: 4/8/12/16/24/32/40/48/64px. Section radius 12px, controls 6px. Borders define surfaces; no shadows.

## Composition and behavior
Navy brand header; right-aligned title, introduction and legal project identity; sticky RTL section index beside the single-page questionnaire. On narrow screens the index becomes a horizontally scrollable link list. Two text-input columns where space permits, full-width question groups. Real native radio and checkbox controls with 44px targets and visible focus. Review uses the same content hierarchy with complete answer summaries and section edit controls. Error messages sit next to fields and in a summary; failed delivery preserves answers. Motion is limited to control feedback; reduced-motion is respected.
