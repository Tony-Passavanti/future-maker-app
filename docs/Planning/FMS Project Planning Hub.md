# Future Maker Studio — Project Planning Hub

**From Founder Brief to Beta Launch**
Document Version: 1.1 | April 2026 | Status: Planning Phase
**Target Deadline: ~May 3, 2026 (school project submission)**

---

## 1. Project Overview

Future Maker Studio is a creative AI learning platform for kids where they use AI to build their own video games while developing future-ready skills: prompting, editing, iteration, keyboard fluency, creative problem solving, and digital confidence.

This document serves as the central planning hub for taking the product from concept (Founder Messaging Brief) through to a working beta launch. It is structured around a solo-founder build approach using AI-assisted development.

### What Exists Today

- Founder Messaging Document (brand, positioning, voice, target customer, messaging framework)
- Clear product concept and value proposition
- Target customer profile (thoughtful, future-aware parents)
- **Marketing site + beta waitlist — live at [futuremakerstudio.ai](https://futuremakerstudio.ai)**
- **App domain decided: `app.futuremakerstudio.ai`** (subdomain of existing domain, no additional purchase needed)

### What Needs to Be Built

- Product requirements and feature specifications
- Technical architecture and stack decisions
- User experience design and user flows
- Core application (game builder, AI integration, learning scaffolding)
- Content and curriculum for guided game-building experiences

---

## 2. Development Roadmap (4-Week Sprint)

This timeline is compressed to deliver a functional MVP for a school project deadline (~May 3, 2026). The strategy: make decisions fast, build the core experience, and defer everything else to post-launch.

### Sprint Overview

| Phase | Timeline | Focus | Key Deliverables |
|-------|----------|-------|------------------|
| Phase 0 | Week 1 (Days 1–3) | Decisions + Setup | Product decisions, tech stack, dev environment, repo |
| Phase 1 | Week 1 (Days 4–7) | Scaffold + Deploy | App scaffold, deploy pipeline ~~landing page~~ ✅ |
| Phase 2 | Weeks 2–3 | Core Game Builder | Game editor, AI prompt integration, 1–2 game templates, save/load |
| Phase 3 | Week 4 (Days 1–4) | Polish + Connect | Basic onboarding, parent-facing info, bug fixes, demo-readiness |
| Phase 4 | Week 4 (Days 5–7) | Launch Beta | Deploy, test with real users, prepare school project presentation |

### What's IN the 4-Week MVP

- A working game editor where a kid can use AI to build a simple game
- AI-powered prompt interface (kid describes what they want, AI helps build it)
- 1–2 starter templates to guide new users
- Save and load projects
- ~~Simple landing page with beta waitlist~~ ✅ Live at futuremakerstudio.ai
- Basic auth (login/signup — can be simple, parent/child separation comes later)
- Deployed and accessible via a public URL

### What's DEFERRED to Post-MVP

- Parent dashboard and detailed skill tracking
- Progression system (badges, levels, unlockables)
- Content moderation at scale (use API-level guardrails for now)
- Full COPPA compliance flow (acceptable for a beta/school project, must address before public launch)
- Generated asset rights/licensing review before public or commercial launch
  (tool/model terms, commercial use, redistribution, attribution, retention, and
  reuse). Current asset-factory decision record:
  `docs/Planning/asset-factory/imagine-gen-license.md`
- Curriculum / guided lesson structure
- Mobile responsiveness (desktop-first for MVP)
- Multiplayer, sharing, social features
- Payment / subscription system
- Brand design system (use clean defaults for now)
- **Multiple child profiles per parent account** — schema (`child_profiles.account_id`, no unique constraint) and the JWT custom access token hook (`active_child_profile_id` in `raw_app_meta_data`) already support this. MVP onboarding creates one child and guards against creating a second. Post-MVP work: add-child flow, child switcher UI, per-child state isolation in the app shell.
- **Visual regression testing for brand surfaces** — G7 brand pass ships with Playwright behavioral smoke only. Once the brand stabilizes, add Playwright screenshot baselines for `/login`, `/signup`, `/onboarding`, `/my-games`, and `/games/[id]` so future styling changes can't drift the brand silently. Out of scope for MVP because baselines require a stable visual target and dedicated review when intentional changes land.

> *The 4-week timeline is aggressive but achievable for a solo builder with AI assistance, IF decisions are made quickly in Week 1. Every day spent deliberating in Phase 0 compresses the build phases.*

---

## 3. Phase 0: Foundation (Week 1, Days 1–3)

This is your current phase. With a 4-week deadline, you have about 3 days to make core decisions and get your environment running. Speed matters here — good-enough decisions now beat perfect decisions next week.

### 3a. Product Requirements Document (PRD)

Define what the product actually does, for whom, and what the first version includes vs. what comes later.

- [x] **Define target age range** — Ages 8–13
- [x] **List core features for MVP** — Game editor (hybrid engine), AI chat (Claude), AI image gen (OpenAI GPT Image), 2 templates (platformer + top-down), guided first project, save/load, parent-creates-child auth
- [x] **List features explicitly NOT in MVP** — Sharing/gallery, multiplayer, marketplace, mobile app, social features, skill dashboard, progression system, payment
- [x] **Define user roles and permissions** — Parent account (creates child profiles), child account, admin
- [ ] **Write 3–5 core user stories** — Next step: draft these based on the decisions above
- [ ] **Define success metrics for beta** — e.g., kids complete a game, parents report value, retention rate

### 3b. Technical Architecture Decisions

As a solo founder using AI-assisted development, your stack should prioritize simplicity, strong community support, and AI-friendly tooling.

- [x] **Frontend framework** — Next.js (React)
- [x] **Game engine approach** — Hybrid: custom engine for templates (platformer + top-down), AI-generated HTML5/JS in iframe for freeform
- [x] **Backend / API** — Next.js API routes + Supabase (BaaS)
- [x] **Database** — PostgreSQL via Supabase
- [x] **AI integration** — Claude (Anthropic) for code/logic/chat + OpenAI GPT Image for image generation
- [x] **Auth provider** — Supabase Auth (parent account creates child profiles)
- [x] **Hosting** — Vercel, app deployed at `app.futuremakerstudio.ai`
- [ ] **Choose asset storage** — For game assets, images: Cloudflare R2 or Supabase Storage (decide during setup)
- [ ] **Set up version control** — GitHub repository
- [ ] **Set up dev environment** — Local dev, linting, formatting, deploy pipeline to Vercel

### 3c. Safety and Compliance Planning

Building for kids requires early attention to safety, privacy, and compliance. These are not afterthoughts — they shape architecture decisions.

- [ ] **Research COPPA requirements** — Children's Online Privacy Protection Act — applies to under-13 users in the US
- [ ] **Define content moderation approach** — How will AI-generated content be filtered for safety?
- [ ] **Plan parental consent flow** — Verifiable parental consent is required by COPPA for under-13
- [ ] **Define data collection policy** — What data is collected, stored, and how long it's retained
- [ ] **Plan AI safety guardrails** — Prompt filtering, output review, content boundaries for kids

---

## 3d. Analytics & Data Logging (Build From Day One)

This is a core architectural priority, not a post-launch add-on. Every interaction in the system should be logged so we can later analyze how kids think, create, struggle, and succeed. The logging layer should be lightweight to build but comprehensive in what it captures.

### What to Log

**AI Interactions**
- Every prompt a kid sends (full text, timestamp, session context)
- Every AI response returned (full text, model used, latency, token count)
- Prompt revision history — when a kid edits and re-submits a prompt
- Whether the kid accepted, modified, or rejected the AI's output
- Safety guardrail triggers — what was flagged, what was blocked, the original input

**Game Editor Activity**
- Every action in the editor (add element, move, delete, resize, change property) with timestamps
- Time spent on each action/screen (dwell time)
- Undo/redo frequency — signals confusion or experimentation
- Template selection and how much kids modify vs. keep from templates

**Session & Project Data**
- Session start/end, total duration, active vs. idle time
- Project lifecycle: created, last edited, completed, abandoned
- Where kids abandon a project — last screen/action before leaving
- How many sessions it takes to "finish" a game
- Save frequency — are kids saving often (engaged) or rarely (confused or disengaged)?

**Navigation & UX**
- Page/screen views and transitions
- Button clicks, menu interactions, feature discovery
- Onboarding step completion and drop-off points
- Error encounters — what broke, what the kid was trying to do

**Learning Signals**
- Prompt quality over time — are prompts getting more specific/effective?
- Iteration patterns — how many rounds of prompt → review → refine before satisfaction?
- Keyboard input speed/patterns (if measuring keyboard fluency)
- Feature usage progression — which tools do kids discover and adopt over time?

### Logging Architecture (MVP Approach)

The goal is a simple, append-only event log that's cheap to build now and rich enough to analyze later.

- [ ] **Design a research-grade event schema** — This needs dedicated design work before any product code is written. Beyond basic fields (`event_type`, `user_id`, `session_id`, `project_id`, `timestamp`, `payload`), the schema must include: developmental cohort markers (age bracket, entry skill level), structured consent provenance fields, and fields that support longitudinal research queries. Treat this schema as a permanent research asset — it needs to be right before data starts flowing, since you can't backfill what wasn't captured.
- [ ] **Choose logging destination** — MVP: dedicated `events` table in Supabase (PostgreSQL). Note: Supabase is a good transactional store but not a long-term analytics database. **Post-MVP:** plan a migration pipeline from Supabase → a proper data warehouse (BigQuery, Redshift, or Snowflake) to support complex research queries across cohorts and longitudinal sessions at scale.
- [ ] **Build a lightweight logging utility** — A single `logEvent()` function called throughout the app. Keep it async and non-blocking so it never slows the user experience.
- [ ] **Add logging hooks to the AI integration layer** — Every API call to the AI should automatically log the request, response, and any safety flags.
- [ ] **Add logging hooks to the game editor** — Capture editor actions as events. Can start coarse (action type + timestamp) and add detail over time.
- [ ] **Build a data export API** — Even for MVP, build a simple endpoint to export event data as CSV/JSON for AI analysis. This is how you generate research value from the platform early — including during the school project demo. Low cost to build in Week 1 alongside `logEvent()`.
- [ ] **Add internal analytics dashboard (optional for MVP)** — Consider connecting Metabase (free, open source) to Supabase for visualizing event data without writing SQL. Useful for monitoring beta usage and demonstrating research value.

> *Design principle: Log generously, analyze later. It's cheap to store events in a JSON column now. It's impossible to go back and capture data you didn't log. When in doubt, log it.*

---

## 3e. Child Safety & AI Guardrails

Safety is non-negotiable for a kids' platform. For the MVP, we need a functional safety layer that prevents inappropriate content from being generated or displayed. This doesn't need to be enterprise-grade on day one, but it does need to work.

### Safety Architecture (Three Layers)

**Layer 1: System Prompt Guardrails**
The AI's system prompt is the first and most important line of defense. It should explicitly instruct the AI to operate in a child-safe mode.

- [ ] **Write a child-safe system prompt** that instructs the AI to: only generate age-appropriate content, refuse requests for violence/gore/sexual content/profanity, keep all characters and scenarios kid-friendly, avoid real-world controversial topics, and respond helpfully when a kid's request is blocked ("That's not something we can build here, but how about trying...?")
- [ ] **Define content boundaries** — What's allowed: fantasy adventure, silly humor, animals, space, sports, puzzles. What's not: realistic weapons, horror, mean/bullying themes, real people, anything sexual.
- [ ] **Test the system prompt adversarially** — Try to get the AI to produce inappropriate output. Kids will try things you don't expect.

**Layer 2: Input Filtering (Before AI Sees It)**
A lightweight filter that checks the kid's prompt before it reaches the AI.

- [ ] **Build a keyword/pattern filter** — Catch obvious inappropriate inputs (profanity, slurs, explicit terms). Use an existing word list as a starting point.
- [ ] **Define the blocked-input response** — Don't shame the kid. Use a friendly redirect: "Hmm, let's try a different idea! What kind of character or world would you like to build?"
- [ ] **Log all filtered inputs** — Critical for understanding what kids are trying and improving the filter over time.

**Layer 3: Output Validation (After AI Responds)**
A check on the AI's response before it's shown to the kid.

- [ ] **Run AI output through a content check** — Can use a second, fast AI call (e.g., Claude Haiku) to classify whether the output is child-appropriate. Quick and cheap.
- [ ] **Define fallback behavior** — If output fails the check, don't show an error. Regenerate with a tighter prompt, or show a generic safe response.
- [ ] **Log all flagged outputs** — What the AI tried to return and why it was caught. This data is gold for improving the system.

### Safety Events to Log

All of these feed into the analytics system (Section 3d):

- Guardrail triggers: input blocked, output flagged, regeneration requested
- The original input that caused the trigger
- The filter/layer that caught it (keyword filter, AI content check, system prompt refusal)
- User behavior after a block — did they rephrase, try something else, or leave?
- False positive candidates — inputs that seem safe but were flagged (for tuning)

### MVP Safety Checklist

- [ ] System prompt with explicit child-safety instructions is active
- [ ] Basic input keyword filter is functional
- [ ] Output content check is running (even if simple)
- [ ] Blocked content gets a friendly, non-shaming redirect
- [ ] All safety events are being logged
- [ ] You've done at least one round of adversarial testing

> *The safety system will improve over time using the logged data. The MVP goal is: no obviously inappropriate content gets through, and kids who hit a guardrail have a good experience rather than a confusing or shaming one.*

---

## 4. Product Decisions (Resolved)

### The Game Builder — DECIDED

- **Target age range:** 8–13 (upper elementary through middle school)
- **Game types:** Open-ended — kids describe whatever game they imagine, AI helps build it. Not restricted to specific genres.
- **Starter templates:** 2D platformer and top-down adventure provided as guided starting points
- **Game engine approach:** Hybrid — custom engine powers the two template types (polished, reliable), AI-generated HTML5/JS code for freeform creation (maximum flexibility, runs in iframe)
- **Sharing (MVP):** Kids can play their own games only. Shareable links deferred to post-MVP.
- **Templates vs. freeform:** Both. Kids can start from a template or create from scratch.

### The Learning Experience — DECIDED

- **Structure:** Guided first project ("Let's build a game together!") that walks kids through the workflow, then freeform sandbox for subsequent projects
- **Skill tracking (MVP):** Deferred — comprehensive logging captures the data, but a parent-facing skill dashboard is post-MVP
- **Progression system:** Deferred to post-MVP (badges, levels, unlockables)
- **Keyboard fluency:** Will be captured by logging (input speed/patterns) but no explicit typing practice in MVP

### The AI Integration — DECIDED

- **AI providers:** Claude (Anthropic) for game logic, code generation, and conversation; OpenAI GPT Image for image generation
- **Kid interaction model:** Hybrid — guided prompts to start a project (structured questions like "Describe your character", "What's the setting?"), then open chat for iterating and refining
- **What AI generates:** Both game code AND visual assets. AI generates playable game logic + images for characters/backgrounds from kid descriptions
- **AI image generation (MVP):** Include if time allows — single images (character portraits, backgrounds) from text descriptions via OpenAI GPT Image. Pair with a curated asset library as fallback. Cut this first if Week 3 is tight. **Post-MVP:** Evaluate self-hosted open source models (Stable Diffusion, Flux) or lower-cost API services (Replicate, Together AI) to reduce per-image cost before scaling.
- **Image-generation credential boundary:** user-requested image generation
  inside the app may use the app's configured OpenAI API key. Asset-factory
  warehouse generation is separate, runs through Codex-managed image generation
  access, and must not use app-local runtime credentials.
- **Generated asset rights/licensing:** Internal prototypes and non-commercial
  demos may use generated assets after QA. Public or commercial launch requires
  a final rights/licensing decision for the exact tool and model used, recorded
  in `docs/Planning/asset-factory/imagine-gen-license.md`.
- **Content boundaries:** Defined in Section 3e (child safety guardrails). Fantasy, humor, animals, space, sports, puzzles = allowed. Violence, horror, bullying, real people, sexual content = blocked with friendly redirect.

### Business Model — DECIDED

- **MVP:** Completely free for beta. No payment system, no tier limits.
- **Post-MVP:** Pricing model to be determined based on beta usage data and feedback.

### Still Open (Can Resolve During Build)

1. What does the kid's step-by-step creative workflow look like in detail? (Will emerge as we build the editor)
2. How do we teach kids to prompt better over time? (Can iterate based on logged prompt data)
3. What curated assets should be in the starter library? (Can source during Week 2)

---

## 5. Week-by-Week Action Plan

### Week 1: Decisions + Scaffold (Apr 6–12)

**Days 1–3: Foundation**
1. ~~Answer the Key Product Questions~~ ✅ See Section 4
2. ~~Decide target age range~~ ✅ Ages 8–13
3. ~~Lock in tech stack~~ ✅ Next.js + Supabase + Vercel + Claude + OpenAI GPT Image
4. Set up GitHub repo, Next.js project, and deploy a "hello world" to Vercel.
5. Write 3–5 core user stories and define beta success metrics (remaining PRD items).

**Days 4–7: Scaffold + Deploy**
5. ~~Build the landing page with beta waitlist signup~~ ✅ Live at futuremakerstudio.ai
6. Set up basic auth (Supabase Auth or Clerk — simple email/password for now).
7. Create the app shell: navigation, layout, placeholder pages for dashboard and game editor.
8. **Design the research-grade event schema** — do this before setting up the database. Define all fields including cohort markers and consent provenance. This is a dedicated design step, not a quick checkbox.
9. Set up database schema (users, projects, events table based on designed schema).
10. Build the `logEvent()` utility function and data export API endpoint.
11. Set up deploy pipeline for the app at `app.futuremakerstudio.ai` (add CNAME record in DNS settings pointing to hosting provider).

### Week 2: Game Editor Core (Apr 13–19)

1. Build the game editor canvas — the central screen where kids create.
2. Integrate AI prompting: kid types a description, AI generates game elements (characters, backgrounds, rules).
3. **Build the AI safety layer** — child-safe system prompt, input keyword filter, output content check.
4. **Wire up event logging** on all AI interactions and editor actions.
5. Implement save/load for game projects.
6. Build 1 starter template that gives kids a starting point.

### Week 3: AI + Polish (Apr 20–26)

1. Refine the AI interaction — improve prompts, add guided suggestions, handle edge cases.
2. **Adversarial testing of safety guardrails** — try to break them, tighten what needs tightening.
3. Build a second template or expand what kids can create.
4. Add a simple "play/preview" mode so kids can test their game.
5. Basic onboarding flow: first-time user experience that explains what to do.
6. **Add session/navigation logging** — page views, onboarding step completion, project lifecycle events.

### Week 4: Launch-Ready (Apr 27–May 3)

1. Bug fixes, UI cleanup, and rough-edge smoothing.
2. Add a simple parent-facing info page (what is this, how does it work, what skills does it teach).
3. Test with 2–3 real kids if possible — observe what confuses them.
4. **Review logged data from testing** — verify events are capturing correctly, check for gaps.
5. **Verify all safety guardrails are working** in production environment.
6. Prepare school project presentation/demo.
7. Final deploy and share the live URL.

---

## 6. Planning Documents to Develop

As the project progresses, these documents will help you stay organized and make decisions consistently. We can build each of these together.

**For the 4-week sprint**, only the first three are essential before building. The rest can be created post-MVP.

| Document | Purpose | Priority | Status |
|----------|---------|----------|--------|
| Product Requirements (PRD) | Features, user stories, MVP scope | **Must have — Week 1** | Not started |
| Technical Architecture | Stack, infrastructure, data model | **Must have — Week 1** | Not started |
| User Flow Map | Screen-by-screen user journey | **Must have — Week 1** | Not started |
| AI Integration Spec | What AI does, how kids interact with it, safety layers | **Must have — Week 2** | Not started |
| Analytics & Logging Spec | Event schema, what to log, data export plan | **Must have — Week 1** | Not started |
| Wireframes / Mockups | Visual layout of key screens | Helpful — Week 1 | Not started |
| Data Warehouse Migration Plan | Supabase → BigQuery/Redshift/Snowflake pipeline for research-scale analytics | Post-MVP | Not started |
| Safety + Compliance Plan | Full COPPA compliance, content moderation at scale | Post-MVP (before public launch) | Not started |
| Content / Curriculum Plan | Guided experiences, learning goals | Post-MVP | Not started |
| Brand + Design System | Colors, typography, component library | Post-MVP | Not started |
| Go-to-Market Plan | Beta launch, waitlist, early marketing | Post-MVP | Not started |
| Business Model Canvas | Revenue, pricing, unit economics | Post-MVP | Not started |

> *Focus on the "must haves" this week. Everything else can be built after the school project deadline. The Founder Messaging Document you already have covers brand and positioning — that's a strong start.*
