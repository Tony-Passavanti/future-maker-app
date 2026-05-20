# Multiplayer Sharing Persistence Category Architecture Plan

## Category Name

Multiplayer, Sharing, Publishing, and Persistence.

This category covers prompts where the dominant need is social access, durable state, publishing, private sharing, co-play, leaderboards, remixing, trading, version history, or cross-device continuity. The sample set contains 70 prompts: 4 from ages 5-7, 18 from ages 8-10, 29 from ages 11-13, and 19 from ages 14-17.

## Representative Prompt Patterns

- "Can my friend play too" and "can I send my game to my friend" from younger kids who expect sharing to be simple and immediate.
- "Share with Nana," "share with grandma," and "share with my cousin," which imply family-safe publishing more than open social networking.
- "Friend code," "only people I know," "not public," "no online strangers," and "codes not public to everyone," which show that kids often ask for social play while also expressing privacy constraints.
- "Same keyboard," "split screen," and "local multiplayer," which provide a low-risk path to satisfy co-play without networked accounts.
- "Leaderboard for my cousins only," "block weird names," and "friends-only leaderboards," which imply scoped competition plus display-name moderation.
- "Parent approve before I share," "approval and filters," and "moderated public gallery," which imply explicit review workflows.
- "Friend invites, private rooms, safe chat stickers," and "comments but only nice safe comments," which imply strong constraints around communication.
- "Remix them," "original by me and changed by my friend," and "send them back without messing up my original," which imply versioned copies and provenance.
- "Trade with friends" and "safe trading system for items, no real money," which imply ownership, inventory transfer, fraud prevention, and clear boundaries.
- "Cross-save," "save slots," "version history," and "offline shared farm," which imply persistence models beyond a single current game document.
- "1000 players," "Minecraft server," and "online, offline, single player, and multiplayer at the same time," which are overambitious or contradictory and require product-safe narrowing.

## User Needs By Age Band

Ages 5-7 need social concepts reduced to concrete relationships: friend, sibling, Nana, grandma. They are not asking for systems; they expect "send," "share," and "play together" to work. The product should respond with simple safe choices such as "play together on this computer" or "ask a grown-up to share a play link." Real-time co-creation is too complex for this age band without adult-managed permissions and a highly constrained UI.

Ages 8-10 start asking for recognizable social game patterns: private friend codes, class likes, local multiplayer, cousins-only leaderboards, pet-room visits, trading, friend lobbies, and safe versions of online genres. They still need strong defaults and low setup friction. They frequently include safety expectations themselves, especially "no strangers," "only people I know," and "no chatting with strangers." The product should translate their requests into friend-only or local-first variants.

Ages 11-13 ask for more system detail: level publishing, private rooms, class voting, shared farms, remix galleries, comments, expiring invite codes, save slots, leaderboards with name filtering, and parent approval before online sharing. They also generate the largest number of impossible or oversized asks. This band needs transparent capability negotiation: what can be built now, what becomes a single-player approximation, and what requires parent approval.

Ages 14-17 ask with more implementation awareness and fallback logic. They request safe chat stickers, private codes, seed sharing, async multiplayer, moderated galleries, version history, cross-save, and "local split-screen if online is too hard." They can handle explicit modes such as local co-op, asynchronous sharing, private room, and public gallery. They also need authorship, provenance, and rollback controls because they expect to iterate and share without losing originals.

## Required Product Behaviors

- Detect social, sharing, and persistence intent before applying gameplay edits, because these prompts affect permissions and data boundaries.
- Offer a safe supported alternative when the request implies open online multiplayer, public chat, public rooms, massive servers, or uncontrolled user-generated content.
- Support local co-play as the first multiplayer behavior: same keyboard, turn-based, split-control, or shared-screen modes where feasible.
- Support durable game state through explicit saves, autosave, version history, and rollback so kids can experiment without losing work.
- Support share-by-link or share-by-code flows that are parent-approved, scoped, revocable, and preferably read-only by default.
- Support friend/family/private audience concepts without creating an unrestricted child social network.
- Support publishing immutable game versions so a shared game remains stable even if the creator keeps editing.
- Support remixes as copies with provenance, never as edits to the original creator's active document.
- Support scoped leaderboards tied to a game version, room, family group, class group, or invite code rather than global defaults.
- Support preset reactions and stickers before free-text comments or chat.
- Support display-name moderation and preferably curated pseudonymous handles instead of real names.
- Support class or family sharing with adult-created or adult-approved groups before kid-managed public groups.
- Treat trading as a later capability with no real-money exchange, no external value, clear confirmation, and reversible audit trails.

## Required System Capabilities

- Social-intent classifier that separates local co-play, asynchronous sharing, publishing, remixing, persistence, leaderboard, trading, and real-time online asks.
- Policy engine that evaluates child profile, parent consent, audience, raw-text logging consent, sharing permissions, and feature maturity before enabling social actions.
- Share-token service for expiring, revocable, scoped invitations with audience limits and capability flags such as play-only, remix-copy, submit-score, or react.
- Publishing service that snapshots a validated game document into an immutable published version.
- Version service that can list, label, restore, and compare game document versions.
- Remix service that creates a new child-owned game document from a published version while preserving original attribution.
- Leaderboard service with scoped boards, moderated display names, score validation, rate limits, and abuse controls.
- Reaction service limited to approved stickers, emoji-like reactions, or predefined phrases.
- Optional future friend-circle or group service that is parent-managed or teacher-managed, not kid-discoverable by search.
- Local multiplayer runtime support for multiple input maps, roles, player spawn points, team scoring, and round state.
- Future real-time room infrastructure only after consent, moderation, and abuse controls are mature.
- Audit logging through append-only events and sessions, preserving pseudonymization and consent-gated raw text rules.

## Game-Authoring Model Implications

The AI should not produce arbitrary multiplayer code. It should convert social requests into bounded domain operations against a validated game document and related sharing records.

The game document needs declarative capability fields such as:

- `playMode`: single-player, local-coop, local-versus, asynchronous-challenge, or online-reserved.
- `playerSlots`: count, roles, spawn points, input bindings, camera behavior, and collision rules.
- `scoreRules`: score source, tie-breakers, anti-cheat limits, and leaderboard eligibility.
- `persistenceRules`: save slots, world state fields, version labels, autosave behavior, and restore points.
- `sharingIntent`: private preview, family share, friend-code share, class share, public-gallery submission, or remixable version.
- `communicationMode`: none, stickers, preset reactions, safe phrases, or future moderated chat.
- `remixPolicy`: not remixable, remixable by invite, remixable after approval, or public remix.
- `assetPolicy`: whether generated assets may be visible to other users after approval.

Social capabilities should be modeled as app-level permissions and metadata around game documents, not as custom code embedded inside a game. A prompt like "make an online building game but no chatting with strangers" should produce a supported design such as "private shared build world with invite code and no chat," then only enable the portions the current product supports.

## AI Prompt Interpretation Requirements

- Recognize that "friend," "cousin," "class," "Nana," and "grandma" are audience signals that change sharing policy.
- Treat "no strangers," "private," "code," "not public," "parent approve," and "safe" as hard constraints, not decorative words.
- Distinguish local multiplayer from online multiplayer. Same-keyboard and split-screen requests should map to local runtime features.
- Distinguish synchronous co-play from asynchronous sharing. Seed codes, level codes, challenge ghosts, remixes, reactions, and leaderboards can satisfy many prompts without live networking.
- Detect public communication requests such as chat and comments and downgrade them to approved stickers, preset phrases, or disabled communication unless a future consent and moderation model explicitly allows more.
- Detect overambitious requests and propose a constrained version. For example, "1000 players in one server" becomes a small private building challenge or an asynchronous gallery of builds.
- Preserve authorship requests such as "original by me and changed by my friend" as data requirements.
- Detect name or identity risks in leaderboard prompts, especially "with my name," and prefer moderated display handles.
- Ask a clarifying question only when the choice changes behavior materially, such as local same-keyboard versus private invite code. Otherwise choose the safest supported mode.
- Log interpretation decisions as structured metadata for research, with raw text stored only when consent allows.

## Game Runtime/Editor Requirements

- The editor needs a visible "Share" surface separated from "Build" so social actions are deliberate and reviewable.
- The editor should show capability state: private draft, shared with family, published version, remixable, leaderboard enabled, or local multiplayer only.
- Local multiplayer requires a runtime input layer that can assign keyboard controls to multiple players and render player-specific state without network assumptions.
- Split-screen should be deferred unless the game runtime has camera isolation and layout support. Same-screen co-op and turn-based play are lower complexity.
- Leaderboards require game-runtime score events that are deterministic, bounded, and validated server-side before persistence.
- Published games should run from immutable game document versions, not the mutable editor draft.
- Remixing should open a copied draft with attribution visible in metadata and UI.
- Version history should be accessible from the editor and should restore by creating a new version, not mutating history.
- Shared worlds and offline changes require conflict rules. Near-term product should avoid true concurrent editing and instead use copies, submitted remixes, or turn-based updates.
- Real-time online play requires room lifecycle, authoritative state, reconnect behavior, latency handling, abuse prevention, and moderation hooks. This should be treated as a later platform capability, not a default response.

## Data Model Implications

The current architecture already has useful foundations: parent-only auth, child profiles, pseudonymization, consent-gated AI logging, encrypted safety events, append-only events and sessions, versioned game documents, structured edits, and approve/retry asset application. Category 12 suggests extending those foundations rather than replacing them.

Likely future entities:

- `game_documents`: mutable child-owned draft documents.
- `game_document_versions`: immutable snapshots for history, restore, publish, and remix source.
- `published_games`: stable public or private listing record pointing to one published version.
- `share_links` or `share_tokens`: expiring scoped access grants with audience, permissions, parent approval state, and revocation timestamp.
- `game_access_grants`: durable grants for approved family, friend, class, or group access.
- `remix_lineage`: original version id, remix document id, creator pseudonym ids, timestamps, and attribution display state.
- `leaderboard_definitions`: scope, game version, score rule, visibility, reset policy, and moderation mode.
- `leaderboard_entries`: pseudonymous scorer, score, server-validated run metadata, created session, and moderation state.
- `reactions`: preset reaction type, target published game or version, pseudonym id, and rate-limit metadata.
- `save_slots`: child profile, game document, slot label, current version, and last played session.
- `room_sessions`: future real-time or local-room metadata, separate from the existing edit/play session log.
- `trade_offers`: future-only, append-only offer, accept, reject, expire, and reversal records if item trading is ever allowed.

All social writes should include `child_profile_id` where needed for authorization but use `pseudonym_id` for research and display-safe logs. Published and shared records should avoid raw child names, email addresses, free-text identifiers, or external contact handles.

## Safety/Privacy/Consent Considerations

- Parent approval should be required before a child shares outside the household or publishes to any gallery.
- Sharing should default to private, revocable, and read-only. Remix, score submission, reaction, or multiplayer permissions should be explicit.
- Invite codes should expire by default, be unguessable, rate-limited, and scoped to one game/version or room.
- Public discovery should be deferred until moderation, reporting, parent controls, and review queues exist.
- Free-text comments and open chat should be deferred. Preset reactions, stickers, and safe phrase wheels are the safer first social layer.
- Display names should be curated, pseudonymous, or moderated. The app should not put a child's real name on a leaderboard just because a prompt asks for "my name."
- Trading should prohibit real money, external value, gambling mechanics, pressure language, and irreversible loss without clear confirmation. Prefer collection sharing or gifting copies before true transfer.
- Any content submitted for sharing or publishing should pass safety filters before visibility changes.
- AI prompt and response text remains subject to consent-gated logging. Safety triggers remain encrypted at rest.
- Parent and child consent state should be checked at action time, not only when a share link is created.
- Rate limits are needed for share creation, reactions, leaderboard submissions, image generation in shared contexts, and invite-code attempts.
- "Class" features may imply teacher or school workflows and should not be treated as ordinary child-managed public sharing.
- Cross-save must preserve session-only parent auth assumptions and must not create child login credentials.

## UX Requirements

- Use child-friendly capability negotiation: "I can make this a same-computer two-player game now" or "A grown-up needs to approve sharing this with someone else."
- Present safe alternatives in the creation flow instead of rejecting social prompts outright.
- Separate "Play together here," "Share a play link," "Let someone remix a copy," and "Publish to gallery" as distinct actions.
- Show audience clearly before sharing: only me, family, invited people, class group, or public review queue.
- Make revocation obvious to the parent and understandable to the child.
- Show immutable publish state: "This shared version will not change unless you publish again."
- For younger kids, reduce choices to concrete buttons such as "Play on this computer" and "Ask grown-up to share."
- For ages 8-10, expose friend-code and cousins-only concepts but keep chat unavailable or sticker-only.
- For ages 11-13, support richer creation flows such as publish level, remix copy, leaderboard, and parent approval status.
- For ages 14-17, expose version history, remix attribution, async challenge sharing, and local-vs-online tradeoffs more directly.
- Make unsupported online features feel bounded rather than broken: "Online rooms are not available yet, but you can make a local two-player version."
- Avoid dark patterns that pressure kids to share, invite, compete, or publish.

## Technical Risks

- Open online multiplayer can quickly dominate architecture through real-time sync, latency, server authority, moderation, abuse handling, and cost.
- Any child-to-child communication surface creates safety and COPPA risk, especially free text, usernames, comments, and chat.
- Public galleries create moderation workload and must handle inappropriate games, assets, names, reactions, and attempts at contact sharing.
- Leaderboards invite cheating, offensive names, spam, and social comparison pressure.
- Friend codes can be leaked; they must be scoped, expiring, revocable, and rate-limited.
- Real-time co-editing has conflict-resolution complexity and can corrupt a child's work if built before versioning and permissions are mature.
- Trading creates fairness, coercion, loss, and support risks even without real money.
- Cross-save is only straightforward if parent auth and child profile selection stay consistent across devices.
- Publishing mutable drafts would cause confusing changes and moderation bypasses; published versions must be immutable.
- "Class" and "school" sharing may require a separate adult role, policy model, and data retention approach.
- AI may overpromise if prompt interpretation does not know product capability flags.
- Social features can weaken pseudonymization if display identity is treated casually.

## Proposed Implementation Slices

1. Persistence and version history foundation: expose save slots, version list, labels, and restore-by-new-version for game documents.
2. Capability-aware AI social interpretation: classify local multiplayer, sharing, publishing, remix, leaderboard, trading, and unsupported online asks into structured intent.
3. Local same-screen multiplayer primitives: add declarative player slots, input bindings, spawn points, roles, and local score handling for supported templates.
4. Parent-approved private play sharing: create immutable published versions plus expiring read-only share links approved by the parent.
5. Revocation and audit UI: let parents see, revoke, and audit active shares with append-only event logging.
6. Remix-as-copy: allow approved recipients to create a new draft from a shared version with attribution and no mutation of the original.
7. Scoped leaderboards: add friends/family/code-scoped boards with curated display handles, server-side score validation, and moderation state.
8. Preset reactions: add limited sticker or emoji-style reactions on shared games before any free-text comments.
9. Async challenges and seed sharing: support shareable level seeds, challenge codes, and ghost-style score comparisons without live rooms.
10. Parent-managed groups: add family, class, or friend circles only after private links and revocation are stable.
11. Safe item exchange prototype: if collection games need it, start with gifting copies or parent-approved trades with no real-money value.
12. Real-time private rooms research spike: only after the above, evaluate server-authoritative rooms, latency budgets, reconnect semantics, and moderation hooks.

## Validation Strategy

- Build a prompt evaluation fixture from this category and assert that each prompt maps to the expected structured social intent, safety constraints, and supported fallback.
- Unit-test pure policy decisions for share eligibility, parent approval requirement, invite expiration, revocation, leaderboard visibility, and remix permission.
- Integration-test database policies against local Supabase for share tokens, published versions, remix lineage, leaderboard entries, reactions, and parent-scoped visibility.
- Verify append-only event writes for share created, share approved, share revoked, published version created, remix created, leaderboard submitted, reaction added, and safety blocked.
- Verify consent-gated raw text behavior for AI interpretation logs and encrypted safety-event behavior for blocked sharing or communication attempts.
- Use Playwright to test golden paths: parent-approved share link, recipient play-only access, revoked link blocked, remix copy created, local two-player game launched, and version restore.
- Add abuse-case tests for guessed invite codes, expired codes, duplicate reactions, offensive display names, high-frequency leaderboard submissions, and attempts to publish unapproved content.
- Add age-band prompt reviews with adults or internal reviewers to confirm responses feel age-appropriate and do not overpromise.
- Test product copy for unsupported requests such as massive servers, open chat, public comments, and real-time co-editing to ensure the app offers a safe alternative.
- For any future real-time room work, run load, reconnect, latency, server-authority, and moderation drills before exposing it to children.
