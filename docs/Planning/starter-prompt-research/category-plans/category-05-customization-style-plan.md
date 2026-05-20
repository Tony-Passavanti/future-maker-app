# Customization Style Category Architecture Plan
## Category Name

Avatar, Dress-Up, Decoration, and Customization (`customization-style`).

This category contains 84 starter prompts: 14 from ages 5-7, 20 from ages 8-10, 24 from ages 11-13, and 26 from ages 14-17. The prompts are primarily about styling characters, vehicles, rooms, shops, clothes, accessories, palettes, saved looks, decoration, photo-booth-like presentation, and creator-facing configuration controls. Several prompts combine customization with races, sports, platformers, tycoons, rhythm games, mysteries, or adventure games, which means the architecture should treat customization as a reusable authoring capability rather than a single dress-up template.

## Representative Prompt Patterns

- Fantasy and animal dress-up: princess cats, mermaids, dragons with shoes, fairy wings, crowns, robot princesses, ponies with capes and glasses, frogs with bows.
- Character creator requests: hair, clothes, wings, tails, glasses, poses, body types, pronouns, colors, fantasy accessories, superhero gear, magical girl outfits, cosplay armor.
- Closet and saved-look requests: outfit closets, five saved outfits, saved looks that can be switched into the actual game, sorting by style, photo-booth backgrounds.
- Decoration requests: room decorating with beds, posters, stickers, furniture, wall colors, gardens, barns, train cars, cafes, shops, hotel rooms, skateboards, helmets.
- Style challenge and scoring requests: fashion shows, judges, star ratings, outfit matching, theme challenges such as space prom, cyberpunk prom, rainy day hero, runway scoring.
- Customization tied to gameplay: robot parts change abilities, outfits give powers, capes or gadgets change missions, car colors and spoilers, sports player customization, skins unlocked by gameplay.
- Progression and economy requests: unlock outfits after levels, earn coins from minigames to buy furniture, skin shops using earned coins, outfit capsules from rhythm levels with no real money.
- Overlapping or overambitious requests: room scanning, reference photos as style cards, style influencer posting with safe NPC comments, mod menu controls for enemy speed, gravity, coin value, and level order.
- Familiar pattern references: Mario Kart style, Among Us style, Fortnite style creative island, Terraria style, Animal Crossing style, piano tiles style, Beat Saber style. These should be interpreted as genre signals and transformed into original, kid-safe experiences.

## User Needs By Age Band

Ages 5-7 need immediate visual play. Their prompts are short, concrete, and object-focused: dress the character, pick hair, color a robot, drag shirts onto a bunny, decorate a room, use silly shoes or crowns. They need large visual choices, low reading load, instant preview, forgiving drag-and-drop, simple save behavior, and a game that feels complete after one or two choices. They are unlikely to distinguish character art from gameplay rules, so the app should turn the prompt into a tiny playable loop plus an obvious customization surface.

Ages 8-10 start asking for systems: closets, lots of outfits, unlocks after levels, ratings, NPCs talking about outfits, salon customers, decorated barns, silly costumes, theme matching, and saved outfits. They need simple progression, understandable scoring, reusable presets, and clear "play to unlock" loops. They also need the app to constrain broad ideas into one satisfying first version, such as one character creator plus one runway challenge instead of a full fashion MMO.

Ages 11-13 ask for more connected game design. They combine styling with abilities, missions, world tours, room makeovers, economies, clues, backgrounds, idle systems, and genre hybrids. They need cause-and-effect customization, tagged items, unlock economies, more flexible scene decoration, and an editor that exposes enough structure to feel powerful without letting AI write arbitrary code. Some prompts introduce privacy-sensitive ideas such as scanning a room, which should be deferred or handled only through a future parent-consented upload path.

Ages 14-17 ask for more specific authoring controls: layered outfits, saved looks, sorting, color sliders, poses, body types, pronouns, reference-style cards, safe decals, no-real-money gacha, style influencer loops, and mod menu parameters. They need deeper control, transparent constraints, and respectful identity options. They are also more likely to notice weak tooling, unfair scoring, asset inconsistency, and missing persistence, so the product should expose advanced controls progressively while keeping the generated game bounded by schema.

## Required Product Behaviors

- Convert a style-focused starter prompt into a playable, bounded game document, not arbitrary application code.
- Identify whether the main creative target is a character, outfit, room, vehicle, shop, object, background, rules menu, or multi-entity band/team.
- Choose a first playable template when the prompt blends customization with another game type. Good defaults are avatar closet, room decorator, style challenge, salon/customer request, or simple action game with customizable player.
- Distinguish cosmetic-only choices from gameplay-affecting choices. If a prompt says parts or outfits change abilities, map them to a small whitelist of effects such as speed, jump, shield, magnet, bonus score, or mission tag access.
- Provide a safe original alternative for IP-adjacent prompts. "Mario Kart style" can become a silly kart race with powerups; "Animal Crossing but only my room and garden" can become a cozy room and garden decorator.
- Support a playable first result even from vague prompts by creating a small character or room customizer with starter assets, one goal, one scoring rule, and one way to save progress.
- Support saved looks and style presets within project and child-profile scope.
- Support room or scene decoration with grid/snapping, layer order, object placement, color changes, and collision-safe placement rules.
- Support theme scoring through deterministic tags, not opaque subjective judgment. The game can score "rainy day hero" by matching tags such as rain, practical, hero, blue, boots, or cape.
- Support unlocks that are earned through play. Real-money purchase flows, paid gacha, ads, and external brand sponsorship should be out of scope.
- Route image generation through the existing approve/retry gate before assets are applied, with safe prompt rewriting and storage lifecycle controls.
- Decline or constrain privacy-sensitive requests such as scanning a bedroom, uploading reference photos, or posting looks publicly until a parent-consented, moderated upload/sharing system exists.

## Required System Capabilities

- A customization intent parser that extracts subject, editable entity, slots, style themes, desired loop, scoring, progression, asset needs, and unsafe or unsupported requests.
- A validated game-document extension for customizable entities, cosmetic slots, layered sprites, palette overrides, saved looks, style tags, scene decorations, unlock rules, and scoring challenges.
- A curated starter asset catalog with safe tags, slot compatibility, age suitability, color metadata, rarity/unlock metadata, and content moderation status.
- A generated asset pipeline that produces preview assets, stores them privately, requires explicit approval, promotes accepted assets, and cleans rejected or expired previews.
- A runtime layer compositor for Pixi documents that can combine base bodies, hair, clothing, accessories, held items, vehicle parts, decals, room objects, and background elements.
- A style scoring rules engine that evaluates tag matches, theme requirements, customer preferences, or judge criteria without calling AI during gameplay.
- An editor UI that can show a visual closet, item palette, color controls, saved looks, room decorator controls, challenge setup, and live preview.
- A structured edit pipeline where Chatty proposes domain operations against the document, validators normalize and reject invalid operations, and versions are saved through `game_documents` and `game_document_versions`.
- Consent-aware event logging for prompt interpretation, edit application, image generation, safety blocks, saved looks, and play/session outcomes.
- Safety filters for user-provided names, outfit text, decal prompts, generated NPC comments, and image-generation prompts.

## Game-Authoring Model Implications

Customization should become a first-class document capability shared by templates. The authoring model should not create separate one-off code paths for dress-up, room design, car customization, salon games, or fashion battles. Instead, game documents should define editable entities, compatible items, visual layers, allowed transforms, style tags, saved presets, and gameplay hooks.

Recommended document concepts:

- `customizableEntities`: characters, creatures, vehicles, rooms, shops, instruments, sports players, or props that can receive visual changes.
- `cosmeticSlots`: typed slots such as hair, top, bottom, shoes, hat, glasses, wings, tail, cape, mask, decal, vehicleBody, spoiler, wheel, wallColor, floor, furniture, poster, or background.
- `cosmeticItems`: catalog or generated items with slot compatibility, layer order, tags, palettes, unlock state, and optional whitelisted gameplay modifiers.
- `palettes`: named swatches, color overrides, gradient-free color groups, and age-appropriate default schemes.
- `savedLooks`: named or auto-named sets of item selections and palette choices scoped to an entity.
- `decoratedScenes`: placed scene objects with position, rotation if supported, z-index, scale limits, collision policy, and theme tags.
- `styleChallenges`: theme requirements, judge criteria, customer requests, scoring weights, rewards, and feedback templates.
- `unlockRules`: game events that unlock items, such as level complete, stars earned, coins spent, rhythm score, customer served, or challenge won.
- `creatorControls`: safe exposed numeric knobs such as enemy speed, gravity, coin value, or level order, each with min/max and runtime validation.

AI should emit operations such as `addCustomizableEntity`, `setBaseCharacter`, `addCosmeticSlot`, `addCatalogItem`, `setPalette`, `createSavedLook`, `placeDecoration`, `createStyleChallenge`, `setUnlockRule`, `setGameplayModifier`, or `requestGeneratedAssetPreview`. The app should validate these operations against schema and template capabilities before mutating a document.

The current Pixi JSON editor/runtime path is a good fit if customization is modeled as data and layered rendering. The first implementation should target 2D sprites and top-down or fixed-scene composition. Full 3D avatars, freeform physics, real social feeds, and arbitrary mod scripting should remain deferred.

## AI Prompt Interpretation Requirements

- Parse kid-language prompts without requiring clean specs. Short prompts such as "dress up a dragon with silly shoes" should become a complete small brief.
- Preserve creative intent while narrowing scope. "A pop star on a world tour" can become one character creator, three venue backgrounds, and one runway or rhythm-adjacent challenge.
- Extract the target entity and slots: who or what is customized, which parts can change, which colors or accessories matter, and which parts affect play.
- Extract loop type: pure closet, runway scoring, customer request, room decorator, action game with cosmetics, tycoon decoration, adventure with created character, or advanced settings menu.
- Extract progression: saved looks, unlocks after levels, earned coins, shop purchases using in-game currency, outfit capsules without real money, or challenge rewards.
- Detect safety and privacy constraints: reference photos, bedroom scanning, influencer posting, tattoos, body types, pronouns, comments, brand-like requests, and user-generated text.
- Transform IP references into original equivalents while preserving the gameplay pattern.
- Ask at most one clarification when the prompt is impossible to resolve, such as "Do you want to customize a character or a room first?" Otherwise, create a sensible starter version.
- Generate asset prompts that are child-safe, non-sexualized, original, and consistent with the document style.
- Produce deterministic gameplay rules and static feedback templates instead of relying on live AI for scoring or NPC comments during play.
- Include a support-level decision in the interpretation: supported now, supported with constraints, or deferred due to privacy, social, upload, or engine limitations.

## Game Runtime/Editor Requirements

Runtime requirements:

- Render layered 2D sprites in a stable order with optional attachment anchors for hats, glasses, capes, wings, tails, handheld props, wheels, spoilers, and decals.
- Apply palette swaps and color overrides without regenerating assets when possible.
- Support scene decoration with bounded placement, snapping, z-order, collision-safe objects, and mobile-friendly hit targets.
- Support saved looks that can be applied during editing and used in the playable game.
- Support whitelisted gameplay modifiers from cosmetic items, with visible feedback when an item changes speed, jump, score bonus, shield, magnet, or mission access.
- Run style challenge scoring locally from tags and rules.
- Keep gameplay deterministic and offline-capable after the document and assets are loaded.
- Degrade gracefully when an asset is missing, expired, rejected, or blocked by moderation.

Editor requirements:

- Provide a visual slot panel for younger kids and an optional detailed inspector for older kids.
- Provide swatches, sliders where appropriate, randomize, undo, redo, reset, duplicate look, save look, and apply look.
- Provide drag-and-drop or click-to-place room decoration with grid snapping and delete/move controls.
- Show live preview in the same renderer used by play mode.
- Show clear pending states for AI-generated assets, including preview, use, retry, and cancel.
- Surface constraints in kid-readable language when a request is narrowed, such as starting with one room instead of a whole town.
- Keep identity-related controls respectful and optional. Pronouns, body types, and fantasy body shapes should be selectable attributes, not inferred from prompts or photos.
- Avoid text-heavy configuration for ages 5-10; lean on icons, thumbnails, and preset chips.
- Allow advanced users to edit safe game knobs through bounded controls, not freeform code.

## Data Model Implications

The game document needs durable, versioned customization state. Generated or catalog assets should be referenced by stable IDs or URLs rather than embedded as large blobs in the document.

Likely document additions:

- `customization`: root object containing entities, slots, items, palettes, saved looks, style challenges, and unlock rules.
- `assets`: catalog references and approved generated asset references with moderation state, slot compatibility, dimensions, anchor points, and layer metadata.
- `sceneDecorations`: placed furniture, posters, decals, walls, floors, backgrounds, vehicle parts, shop fixtures, or room props.
- `inventory`: project-local unlock state for cosmetic items and in-game currency balances where needed.
- `styleRules`: tag requirements, score thresholds, rewards, and feedback template IDs.
- `creatorSettings`: safe exposed runtime parameters with type, min, max, default, and current value.

Persistence considerations:

- Saved looks should be scoped to a child profile and project. Cross-project reuse can be a later capability after parent-approved sharing and asset ownership rules exist.
- Catalog items should live outside individual documents when reused across games. Generated items should be project-owned unless explicitly promoted to a safe shared catalog by an admin workflow.
- Document versions should capture the selected items, palette choices, placed decorations, scoring rules, and unlock rules, but not raw rejected image bytes or sensitive prompt text.
- Events should record customization actions as append-only facts, such as prompt interpreted, structured operation applied, asset preview requested, asset accepted, saved look created, style challenge completed, and safety block raised.
- `ai_interactions.prompt_text` and `response_text` must remain nullable and consent-gated. Safety trigger content must remain encrypted at rest.
- File/object names and metadata should use pseudonymous IDs and project IDs, never child names or raw prompt snippets.
- Future upload/scanning features would require a separate data path with explicit parent consent, retention limits, moderation state, and deletion controls.

## Safety/Privacy/Consent Considerations

Customization is high-expression and therefore safety-sensitive. Kids may describe bodies, identity, makeup, tattoos, photos, bedrooms, influencers, brands, comments, and social status. The system should support self-expression while preventing collection of unnecessary personal data and avoiding sexualized, hateful, exploitative, or commercial content.

Required boundaries:

- Keep parent-only auth, child profiles, pseudonymization, append-only events, consent-gated AI logging, and encrypted safety events intact.
- Do not infer sensitive identity attributes from a child prompt or uploaded image.
- Treat pronouns and body types as optional character attributes, not real-child profile data.
- Do not support personal room scanning or reference-photo uploads in the first customization release. If later supported, require explicit parent consent, clear retention limits, moderation, and no raw image use in logs.
- Keep all "tattoo-style" output as school-safe stickers or decals for objects such as skateboards, helmets, notebooks, or costumes, not realistic body tattoo simulation for children.
- Moderate generated clothing, poses, decals, names, NPC comments, and style tags for sexual content, hate symbols, profanity, bullying, self-harm, realistic weapons, and personal information.
- Avoid real-money mechanics. Gacha-like unlocks must be earned through play, disclose odds if randomness matters, and avoid pressure loops.
- Keep NPC comments templated, positive, and non-personal. Avoid simulated public social feeds that could normalize external posting or popularity metrics for younger kids.
- Detect and transform brand or celebrity requests into original assets unless a licensed asset catalog exists.
- Do not expose public sharing or export-by-default from photo booth or style influencer prompts. Any future sharing must be parent-mediated and moderated.

## UX Requirements

- Start from the prompt and immediately show a playable starter with a visible customization affordance. The first screen after generation should not be a blank editor.
- Use age-scaled defaults: one character and a few big choices for ages 5-7; closet, unlocks, and simple ratings for ages 8-10; tags, powers, rooms, and economies for ages 11-13; advanced sorting, sliders, and creator settings for ages 14-17.
- Make customization tactile: thumbnail grids, swatches, drag/drop placement, handles, undo/redo, and live preview.
- Separate "Make" and "Play" modes but keep movement between them fast. A child should be able to customize, test, return, and tweak without losing context.
- Show saved looks as visual thumbnails rather than only names.
- Make AI changes inspectable as cards before applying when they affect many assets, unlocks, or scoring rules.
- For generated assets, preserve the existing approve/retry/cancel pattern and avoid applying images automatically.
- For overambitious prompts, show a scoped result with a friendly constraint. Example: "I made the first room and closet. You can add more rooms next."
- For style scoring, show why a score happened through simple tag feedback, such as "Great: cape matched hero. Try adding boots for rainy."
- For advanced settings, use bounded controls with labels and reset buttons rather than raw JSON.
- Keep text entry optional after the starter prompt. Younger users should be able to continue through visual controls.

## Technical Risks

- Asset combinatorics can explode if every outfit, body, pose, and accessory needs a separate generated image. Mitigate with layered sprites, palettes, anchors, and curated reusable catalog items.
- Layering is hard across different body shapes, poses, and creature forms. Limit the first release to a small set of base rigs and attachment anchors.
- Image generation may produce unsafe, off-style, or inconsistent assets. Keep approve/retry, prompt rewriting, moderation, and fallback catalog assets.
- Style scoring can feel unfair or biased if subjective. Use transparent tags and deterministic scoring.
- Identity controls can create privacy and safety issues if stored as child traits. Store them only as fictional character attributes in project documents.
- User uploads and room scanning introduce personal-data risk and should be deferred until parent-consented infrastructure exists.
- Familiar-game references can create IP risk. Transform into original names, art, and mechanics.
- Gacha, influencer, and brand prompts can drift into monetization or social-pressure designs. Keep rewards earned in-game and comments from safe NPC templates.
- Customization tied to abilities can unbalance games. Use whitelisted modifiers and caps.
- Room decorator placement can break collision or pathing. Use placement validation and safe zones.
- Versioned documents can grow quickly if every small drag creates a new version. Batch granular editor actions and version meaningful checkpoints.
- Older-user mod-menu requests can become arbitrary scripting pressure. Expose only typed, bounded knobs.

## Proposed Implementation Slices

Each implementation slice should follow the repository Plan -> Implement -> Review workflow before code changes. This plan is documentation-only and does not change production behavior.

1. Customization prompt fixture suite. Build a fixture set from the 84 category prompts with expected intent fields, support level, and selected starter template. Validate parser output as pure logic before connecting to Chatty.
2. Customization document schema. Extend the game document schema with customizable entities, slots, items, palettes, saved looks, scene decorations, style rules, and unlock rules. Add validators and normalization.
3. Curated starter asset catalog. Add a small safe catalog of base characters, clothing, accessories, room objects, vehicle parts, and backgrounds with tags, slot compatibility, anchors, and palettes.
4. Layered Pixi rendering. Render customizable entities from catalog references, palette overrides, and layer metadata in the runtime preview.
5. Character customizer editor. Add visual controls for slots, swatches, saved looks, randomize, undo/redo, and live preview for one entity.
6. Chatty structured customization edits. Add bounded AI operations for creating slots, setting items, changing palettes, saving looks, and creating generated asset previews.
7. Asset generation integration. Reuse the approve/retry promotion flow for custom clothing, accessories, decals, and backgrounds, with moderation and fallback assets.
8. Room decorator. Add bounded placement, snapping, z-order, object palettes, color changes, and collision-safe validation for simple rooms.
9. Style challenge scoring. Add deterministic tag-based theme scoring, judge/customer feedback templates, and rewards.
10. Unlocks and earned cosmetic economy. Add in-game unlock rules, project-local inventory, earned currency caps, and no-real-money constraints.
11. Advanced creator controls. Add safe mod-menu-like controls for approved runtime parameters, with min/max validation and reset.
12. Privacy-sensitive feature gate. Add explicit unsupported or deferred handling for room scans, personal reference photos, public posting, and online sharing until a parent-consented upload/sharing architecture exists.

## Validation Strategy

- Use the 84 category prompts as a regression corpus. Each prompt should have an expected interpretation, starter template, extracted slots/themes, safety decisions, and support level.
- Add unit tests for prompt interpretation, schema normalization, operation validation, style tag scoring, unlock rules, and safe creator-control bounds.
- Add integration tests for document version persistence, child/project ownership, generated asset state transitions, and consent-gated AI logging.
- Add Playwright coverage for one golden path per age band: simple dress-up for ages 5-7, closet plus saved looks for ages 8-10, outfit-affects-ability for ages 11-13, and layered avatar plus style challenge for ages 14-17.
- Add asset lifecycle tests for preview creation, approval promotion, rejection cleanup, expiration cleanup, and blocked moderation.
- Red-team prompts for profanity, sexualized clothing, hate symbols, bullying comments, unsafe decals, real-money gacha, personal photos, room scans, celebrity/brand copying, and public-posting requests.
- Validate that safety events encrypt trigger content and that raw prompt/response text is omitted when AI logging consent is absent.
- Performance-test layered rendering and room decoration on low-end mobile-sized viewports with multiple saved looks and placed objects.
- Run usability sessions or scripted walkthroughs with age-appropriate proxy users to verify that the first generated game feels complete, understandable, and editable without reading long instructions.
- Track analytics through append-only events for prompt type, generated operations, edit acceptance, asset retries, saved-look creation, scoring plays, and abandonment, while preserving pseudonymization and consent boundaries.
