# Third-Party Notices & Attributions (`design-craft`)

`design-craft` is distributed under the **MIT License** as part of [`qingheng-ai-skills`](https://github.com/liaoqiaochunfengchuijiuxing/qingheng-ai-skills) (`Copyright (c) 2026 清珩AI`).

This skill synthesizes engineering principles, checklists, specifications, and zero-dependency runtime scripts from the following open-source projects and public specifications. All upstream copyright notices, license terms, and attributions are preserved below. No official endorsement by any upstream author or brand (including Apple, Google, Linear, Vercel, or others) is implied.

---

## 1. Vendored & Adapted Executable Scripts (MIT License)

### `ibelick/skills` & `@neueface/annotate`
- **Source:** https://github.com/ibelick/skills and https://github.com/Neueface/annotate
- **Adapted Files:**
  - `scripts/taste-measure.mjs` (adapted from `skills/extract-taste/measure.mjs`)
  - `scripts/taste-canvas.html`, `scripts/taste-canvas.js` (adapted from `skills/extract-taste/canvas/`)
  - `scripts/taste-annotate.js` (vendored from `skills/extract-taste/canvas/annotate.js` / `@neueface/annotate`)
  - `scripts/refine-session.mjs`, `scripts/refine-client.js`, `scripts/refine-versions.html` (adapted from `skills/refine-taste/`)
  - Also inspired portions of `references/05-design-md-and-taste-extraction.md` and `references/06-ui-audits-cls-and-stress-testing.md` (`baseline-ui`, `improve-ui`, `create-design-md`, `fixing-accessibility`, `fixing-metadata`, `fixing-motion-performance`, `photographing-software`, `filming-software`, `device-frames`).
- **License:** MIT License

```text
MIT License

Copyright (c) 2026 Julien Thibeaut

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. Design Engineering, Motion, Mobile, QA & Swift Knowledge Sources (MIT License)

### `emilkowalski/skills`
- **Source:** https://github.com/emilkowalski/skills (https://emilkowal.ski, https://aiforui.dev/skills)
- **Synthesized Into:** `SKILL.md` and `references/01` through `references/07` (design engineering philosophy, easing/duration/spring physics, web & Expo animation recipes, choreography, gestures, 88-term animation vocabulary, Sonner architecture, mobile-native platform fixes, motion review/audit/subtraction triad, CLS & UI stress testing, mid-flight interruptibility, taste learning, prototype picker, curated UI library stack, Apple WWDC fluid interfaces & Swift 6.2–6.4 engineering guide).
- **License:** MIT License

```text
MIT License

Copyright (c) 2026 Emil Kowalski

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### `dickwu/apple-design-skill`
- **Source:** https://github.com/dickwu/apple-design-skill
- **Synthesized Into:** `references/02-apple-hig-and-liquid-glass.md` (8 Apple design principles, 5-Lens audit framework, Liquid Glass two-layer discipline, Source-Class provenance, computed alpha-blended WCAG contrast math, cross-platform HIG vocabulary).
- **License:** MIT License (`Copyright (c) 2026 dickwu` and contributors). Public Apple HIG and WWDC talks are credited to Apple Inc. for educational/engineering reference only.

### `Nutlope/hallmark`
- **Source:** https://github.com/Nutlope/hallmark
- **Synthesized Into:** `SKILL.md` and `references/01-design-engineering-and-anti-slop.md` (3-tier `Floor / Reflex / Finish` gate, zero-regression `--before / --kept` redesign contract, Silent Success, 4 Motion Characters).
- **License:** MIT License (`Copyright (c) Hassan El Mghari / Nutlope`).

### `nextlevelbuilder/ui-ux-pro-max-skill`
- **Source:** https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- **Synthesized Into:** `references/01-design-engineering-and-anti-slop.md` (3-layer `Primitive -> Semantic -> Component` tokens, Master + Overrides persistence, W3C DTCG export, IME-safe `Enter` composition guard).
- **License:** MIT License (`Copyright (c) nextlevelbuilder`).

### `Leonxlnx/taste-skill`
- **Source:** https://github.com/Leonxlnx/taste-skill
- **Synthesized Into:** `SKILL.md` and `references/01-design-engineering-and-anti-slop.md` (6 business-kind routing, anti-convergence history tracking, multi-viewport browser gate).
- **License:** MIT License (`Copyright (c) Leonxlnx`).

### `komako-workshop/stringers`
- **Source:** https://github.com/komako-workshop/stringers
- **Synthesized Into:** `references/01-design-engineering-and-anti-slop.md` and `references/04-mobile-native-and-touch-craft.md` (8 mobile layout skeletons, Mobile Craft Floor bans, Chinese editorial restraint insights).
- **License:** MIT License (`Copyright (c) komako-workshop`).

### `VoltAgent/awesome-design-md`
- **Source:** https://github.com/VoltAgent/awesome-design-md
- **Usage & Compliance Note:** Referenced solely for open taxonomy and ecosystem awareness in `references/05-design-md-and-taste-extraction.md`. **No brand `DESIGN.md` files (and strictly none of the `getdesign.md License` Pro files) are copied or bundled in this repository.**
- **License:** Repository root MIT License (`Copyright (c) 2026 VoltAgent`).

### `kepano/flexoki`
- **Source:** https://github.com/kepano/flexoki
- **Synthesized Into:** Warm ink-and-paper editorial palette guidance in `references/01` and `references/07`.
- **License:** MIT License (`Copyright (c) Steph Ango / kepano`).

---

## 3. Apache-2.0 Licensed Specifications & Design Doctrines

### Google Labs `DESIGN.md` Open Specification (`google-labs-code/design.md`)
- **Source:** https://github.com/google-labs-code/design.md
- **Synthesized Into:** `references/05-design-md-and-taste-extraction.md` and `scripts/audit-ui.mjs` (`DESIGN.md` YAML frontmatter + 10-section canonical schema, `{token.refs}`, `@path#fragment`, `@google/design.md lint` integration).
- **License:** Apache License 2.0 (`Copyright Google LLC`).

### `pbakaus/impeccable`
- **Source:** https://github.com/pbakaus/impeccable
- **Synthesized Into:** `SKILL.md` and `references/01-design-engineering-and-anti-slop.md` (4 Surface Modes `Persuade / Operate / Read / Experience`, workspace rules, Cowan `<= 4` cognitive load + Nielsen 10 Heuristics + 5 Personas + P0–P3 20-pt audit rubric, 63-rule anti-slop detector categories, hover anti-flicker, `.design.json` sidecar).
- **License:** Apache License 2.0 (`Copyright Paul Bakaus`).

### `google-gemini/demolab`
- **Source:** https://github.com/google-gemini/demolab
- **Synthesized Into:** `references/01-design-engineering-and-anti-slop.md` (3-size body discipline, workspace hero-skip rule, automated pixel-contrast QA discipline).
- **License:** Apache License 2.0 (`Copyright Google LLC`).

---

## 4. Creative Commons Attribution 4.0 (CC BY 4.0)

### `heydamir/unslop`
- **Source:** https://github.com/heydamir/unslop
- **Attribution:** Inspired by `unslop` by Damir Sokolovsky (`@heydamir`), licensed under **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/).
- **Synthesized Into:** `SKILL.md` and `references/01-design-engineering-and-anti-slop.md` (5-line Direction Brief, 9-pass redline refinement sequence, neutral ramp discipline, concentric nested radius math, and CJK typography guidelines adapted and extended for Simplified/Traditional Chinese editorial software).

---

## 5. Curated External References & Open-Source Ecosystem Directory

`references/07-ecosystem-and-library-matrix.md` indexes 53 open-source UI, motion, typography, color, icon, 2D/3D, and video libraries plus commercial inspiration directories (`recent.design`, `land-book.com`, `landdding.com`, `60fps.design`, `fontinlogo.com`, `motionsites.ai`, `scrolltide.co`, `inspora.design`, `cta.gallery`, `ui.shadcn.com`). None of those third-party libraries are bundled in `design-craft`; each entry carries an explicit license & commercial-compliance classification (`MIT`, `Apache-2.0`, `OFL-1.1`, `Commons Clause`, `GPL/AGPL`, or `Deprecated`).
