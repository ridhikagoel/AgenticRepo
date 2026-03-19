---
description: Codebase architecture and shared patterns
---

Each page is a self-contained HTML file with embedded `<style>` and `<script>` tags:

- `index.html` — Homepage / primary contact page with Netlify form
- `about.html` — Founder profiles and company story
- `contact.html` — Dedicated contact page with form and booking
- `services.html` — Services breakdown (may be in flux — check git status)

## Shared Design System

All pages use the same CSS custom properties defined in each file's `<style>` block:
- Color palette: black/white base with green accents (`--green: #10b981`)
- Typography: Inter (Google Fonts CDN), fluid sizing via `clamp()`
- Animation: `.reveal` class driven by `IntersectionObserver` in each page's script

## Shared JS Patterns

Each page includes the same vanilla JS functions: `initScrollReveal()`, `initNavbar()`, `initCursorGlow()`, `initScrollProgress()`. These are copy-pasted per page — there is no shared JS module.

## Forms

Contact forms use Netlify Forms (attribute `data-netlify="true"`). Honeypot field (`bot-field`) is included for spam protection. The Calendly booking link is `https://calendly.com/leftclick-meeting-30`.
