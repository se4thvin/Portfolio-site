# Portfolio handoff for Claude / Orca

> **Update: the ribbon has been replaced by the Plate hero.** Everything below about the silver ribbon, `scene/*`, `SculpturePoster` and `AmbientAudio` is history; that code, `public/background-music.mp3` and the `three` dependency are gone.
>
> - `src/components/portfolio/plate/plateEngine.ts` + `shaders.ts`: a Chladni plate drawn in sand glyphs across the whole hero (WebGL2, two passes: field then glyph atlas). Keys 1–8 (9 = top do) play a C4→C5 do→do scale, ↑/↓ step it while the footer keys have focus, a click or tap strikes the next note. Sound only ever starts from a click, tap or key; nothing plays on load.
> - `src/components/portfolio/plate/nameIntro.ts`: the name and "ML / Product / Full Stack" are written by a stream of dots entering from the left; the real type hardens behind a mask front as dots land (`data-intro` on `#home`: pending → running → done). Skipped for reduced motion, without WebGL, or when the page starts after 3.2 s; CSS reveals the name on its own after 3.2 s without JavaScript.
> - Tests: `tests/hero.spec.ts` covers the intro, the keys, silence on load, pausing off screen, reduced motion, WebGL failure and context loss.
Updated: 2026-10-05.

## Start here
- Working directory: `/Users/sethvin-nanayakkara/Developer/Portfolio-site`.
- **Live on `main` since 2026-11-29** (Seth approved going live). `portfolio-rebuild` was merged into `main`, including the musical Plate hero from PR 1, and Vercel serves `main` at sethvin.dev. Make new changes on a branch off `main`.
- Hosting: Vercel (sethvin.dev → cname.vercel-dns.com). GitHub Pages config has been removed.

### Cleanup on 2026-10-21
- `.next/` and `tsconfig.tsbuildinfo` are no longer tracked.
- Removed: the Phaser game (code, art, palettes, scripts, docs), GitHub Pages leftovers (CNAME, gh-pages, predeploy), the blog (MDX pipeline, `/blog` routes, "Writing" link), the retired interactive project studies, and unused shadcn/magicui template components and their dependencies.
- `/blog/*` and `/world/` permanently redirect to `/`.
- `public/background-music.mp3` re-encoded to VBR ~136 kbps (3.8 MB → 2.1 MB).
- Verified: `npm run build`, `npm run typecheck`, `npm run lint` clean; `npm run test:portfolio` 68/68; `npm run test:mobile` 23 passed, 1 Chromium-only gesture test skipped on WebKit. No physical-device or Firefox testing.

### Remaining before going live
- All four project cards have images: Series (public/series-team.jpg), Core OS (public/core-os-graphic.png, an original abstract stack diagram with no Apple marks, made 2026-11-29), S&P 500 and Solfège (screenshots).
- About collage now has five photos (portrait plus four Seth supplied on 2026-11-29, pre-cropped to squares in public/about-*.jpg, EXIF stripped; the robot-arm photo is cropped to hide the monitor).
- Contact email is `nanasethvin@gmail.com` (confirmed by Seth on 2026-11-29).
- Mercor ML GPU Engineer role (Aug 2026 to Present) added to Experience on 2026-11-29.
- Hero no longer shows the "Experience at Series and Apple." / "Based in Dallas, TX." lines (removed at Seth's request, 2026-11-29).
- No Open Graph share image yet.

## Latest approved design — supersedes earlier iterations
1. Keep the name **Sethvin Nanayakkara** and the subheading **Full Stack / Product / ML** vertically centered as a block, with their shared left alignment.
2. Keep the silver ribbon vertically centered with that block, toward the right but inset from the right edge. Do not restore the old top-right placement or the upward `10vw` / `20vw` offsets.
3. **The name is in front of the ribbon.** Earlier requests put the ribbon in front; the user's later instruction explicitly reversed the layering.
4. The ribbon itself is now about 25% longer along its length, without increasing its cross-sectional width. Preserve its current center, silver material, blue accent, line detail, and gentle motion.
5. Do not bring back visible drag instructions, artwork labels, sliders, pause/reset toolbars, or other demo controls. Keep the sound control.

### Current hero CSS
In `src/components/portfolio/PortfolioHero.module.css`:
- `.composition`: flex layout with vertical centering and an isolated stacking context.
- `.headline`: `z-index: 4`; `pointer-events: none` lets ribbon dragging work through the overlapping text.
- `.sculpture`: `z-index: 3`, `top: 50%`, `transform: translateY(-50%)`, `right: 4.3%`.
- Sculpture container width: 46% normally, 50% at widths up to 1100px, 64% on phones up to 767px. The compact phone size limits text obstruction.
- `touch-action: pan-y pinch-zoom` preserves vertical scrolling and zoom.
- The container aspect ratio remains `10 / 7.4`. Increasing container size is not the same as lengthening the surface.

## Most recent implementation: longer ribbon
Files changed for the length adjustment:
- `src/components/portfolio/scene/surface.ts`
- `src/components/portfolio/scene/filaments.ts`
- `src/components/portfolio/scene/orientation.ts`
- `tests/hero.spec.ts`

Technical details:
- Shared `RIBBON_HALF_LENGTH = 4.25`, replacing the previous longitudinal coefficient `3.4`. Full longitudinal span is now 8.5 instead of 6.8 world units.
- The CPU surface sampler uses this constant. The SVG fallback consumes the same sampler.
- The live shader receives `uHalfLength`; both vertex positions and longitudinal tangents use it. Keep these in sync when changing the geometry.
- The width, height/depth wave profiles, twist functions, and spacing controls were not increased.
- Geometry bounding-box X limits are derived from the half-length with 0.1 padding. The bounding sphere is derived from that box rather than retaining a stale fixed radius.
- The shader program cache key is now `dense-parametric-filament-field-v5`.
- Orientation fitting allows up to 44% of the frame width and 39% of its height on either side of the center: at least roughly 6% horizontal and 11% vertical clearance.
- The default shape (`0.5`) is not scaled down, so fitting does not erase the length increase. The most folded shape (`1`) needs a small safety scale, approximately `0.97255`, at the default orientation. Arbitrary rotations may also need fitting. Do not require every pose to have scale 1.
- “25% longer” refers to the local longitudinal span; projected screen length naturally varies with the evolving shape and rotation.

### Ribbon appearance and motion to preserve
- `scene/density.ts`: high quality uses 19,200 nominal strands / 64 visible bundles; low quality uses 9,600 / 32.
- Fine strands were reduced by 25% from the previous 25,600 / 12,800 values. Coarser bundle spacing was also widened so lines remain visible.
- Changing only nominal strand count may have little visible effect: the shader filters unresolved detail to avoid moiré. Visible bundle spacing matters too.
- `SculpturePoster.tsx` shares the low-quality bundle count. It uses depth-ordered SVG patches and filtered line strokes; do not replace it with a mismatched static asset.
- Shape evolution loops over 24 seconds.
- Mouse drag has restrained exponential inertia: damping 3.6/s, maximum angular speed 2.4 rad/s, stop threshold 0.012 rad/s. A flick settles in roughly 1.5 seconds.
- Re-grabbing, resetting, stopping, hiding the page, scrolling offscreen, cancellation, and context loss cancel momentum.
- Arrow keys rotate; Home resets; Space stops/starts motion. Reduced motion uses the static fallback and does not start WebGL animation.
- Touch gestures scroll/zoom instead of capturing the page for rotation.

## Other completed work to preserve
### Portfolio content
- Section order: Selected work → Experience → About → Education → Contact.
- Four project image placeholders: Series, Core OS, S&P 500, and Solfège. Replace them with real user-provided assets only; do not restore the interactive project demos.
- About uses the existing `public/me.jpeg` plus three intentional empty photo frames configured in `src/data/about-photos.ts`.
- Photo cards support mouse dragging, phone taps to bring a card forward, and keyboard interaction. Reduced motion keeps transforms still while allowing cards to come forward.
- `TactileLink.tsx` supplies restrained fine-pointer feedback without changing normal link behavior.
- The header monogram and favicon/icon assets match.
- `/world/` redirects to the portfolio; the earlier Phaser game is retired. Old study-related files may remain on disk, but they are not the current project presentation.

### Audio
- `AmbientAudio.tsx` / `AmbientAudio.module.css` use `public/background-music.mp3`, not a synthesized placeholder.
- Sound preference defaults on, but browser autoplay policy is respected. “Sound ready” is shown until actual playback can start; a trusted interaction retries blocked playback.
- An explicit mute persists in localStorage under `portfolio-sound` (`on` / `off`). Do not override a saved mute or re-arm automatic retries after muting.
- The bottom-right control stays available with a minimum 44px height and safe-area positioning.
- Once playback starts, a noninteractive 6.5-second “Prefer quiet? Mute here.” callout points to the control. It disappears on timeout, Escape, mute, or stop.
- Gain fades to 0.1 over two seconds; the track loops.
- Hidden-page/pagehide/pause/context-interruption handling stops playback. Returning does not force an automatic restart.

### Mobile and accessibility
- Header, navigation, relevant links, and controls have enlarged touch targets.
- Footer bottom padding reserves space so the fixed sound button does not block “Back to the beginning.”
- Mobile section headings wrap to prevent overflow at 200% root text size.
- Contribution cells have 24px minimum touch dimensions in their own horizontal scroller; regular link controls use larger targets. Keep the graph contained rather than expanding the page.
- Calendar cells have date/count accessible labels and roving keyboard focus, with arrows / Home / End navigation. Do not add permanent visible instruction or date-readout demo UI.
- No-JavaScript, WebGL failure, reduced-motion, keyboard, and context-loss fallbacks exist.
- Previous mobile auditing covered widths 320, 360, 375, 390, 430, 568, 768, 844, and 1024, including landscape. No physical-device certification has been performed.

## File map
- `src/app/(site)/page.tsx`, `src/app/(site)/layout.tsx`: portfolio page and site layout.
- `src/components/portfolio/PortfolioHero.tsx`: heading, ribbon lifecycle, keyboard controls, audio placement.
- `src/components/portfolio/scene/surface.ts`: shared parametric surface and dimensions.
- `src/components/portfolio/scene/filaments.ts`: instanced geometry, material, and shader equations.
- `src/components/portfolio/scene/studio.ts`: renderer/camera, sizing, animation loop, dragging, visibility, disposal.
- `src/components/portfolio/scene/orientation.ts`: quaternion rotation, projection, envelopes, safe fitting.
- `src/components/portfolio/scene/inertia.ts`, `scene/evolution.ts`, `scene/density.ts`: motion math and quality settings.
- `src/components/portfolio/SculpturePoster.tsx`: SVG fallback.
- `src/components/portfolio/PortfolioContent.tsx` and its stylesheet: work, experience, About, education, contact, footer.
- `src/components/portfolio/AboutPhotos.tsx`, `src/data/about-photos.ts`: photo collage.
- `src/components/portfolio/GitHubActivity.tsx`, `ContributionCalendar.tsx`, `src/lib/github-contributions*.ts`, `src/data/github-contributions.json`: contribution data, saved fallback, and calendar.
- `src/data/resume.tsx`: portfolio copy and structured resume data.
- `tests/hero.spec.ts`, `tests/inertia.spec.ts`, `tests/interactions.spec.ts`, `tests/audio.spec.ts`, `tests/autoplay.spec.ts`, `tests/mobile.spec.ts`: relevant browser and math regressions.

## Environment and commands
- Next.js 15.5, React 19, Three.js 0.186, Playwright 1.63.
- At handoff: Node `v24.4.1`, npm `11.6.2`. Package-supported Node versions are 20, 22, or 24.
- Use the existing preview if it is still running. Otherwise:

```sh
npm run dev -- --hostname 127.0.0.1 --port 3100
```

- `npm run test:hero`: full hero test file.
- `npm run test:portfolio`: full default test suite.
- `npm run test:mobile`: dedicated Chrome + WebKit mobile projects.
- The default Playwright config uses the installed Chrome channel locally with SwiftShader flags and one worker. It can start/reuse the preview server.
- `playwright.mobile.config.ts` removes Chrome-specific launch settings before defining the WebKit project. Do not let `channel: "chrome"` leak into WebKit; setting an undefined value in a merged config was not sufficient.
- WebKit was installed earlier in this environment. Check browser availability if moving to another environment; do not assume a clean worktree includes browser binaries or dependencies.

## Verification history (superseded by the 2026-10-21 run above)
### Latest code: seven focused checks passed
Final command, completed in 19.9 seconds:

```sh
npx playwright test tests/hero.spec.ts \
  --grep '25 percent longer|reduced filament density|heading stays in front|desktop and mobile compile|rotation has no angle|arrow keys rotate|WebGL failure' \
  --output=test-results/ribbon-length-handoff-final
```

Coverage:
- 25% longitudinal extension and unchanged cross-section.
- Geometry budget, updated bounds, and reduced density.
- Centering, right inset, and text-in-front layering, including 2880px-wide layouts.
- Actual desktop/mobile WebGL uniforms, including `uHalfLength`.
- Rotation fitting across shapes, spacing extremes, and orientations.
- SVG fallback, keyboard rotation/reset, and WebGL failure behavior.

Desktop, phone, and wide-screen captures were visually inspected:
- [Live desktop](test-results/ribbon-length-handoff-final/hero-desktop-and-mobile-co-62f5c-eld-at-the-intended-quality/dense-ribbon-1440.png)
- [Live phone](test-results/ribbon-length-handoff-final/hero-desktop-and-mobile-co-62f5c-eld-at-the-intended-quality/dense-ribbon-390.png)
- [Wide-screen fallback and layering](test-results/ribbon-length-handoff-final/hero-the-heading-stays-in--5a97f-ntered-right-aligned-ribbon/ribbon-centered-2880.png)

These are local development artifacts, not hosted media. They are not necessarily present in a new worktree. The Next.js dev badge and temporary audio callout can appear in captures.

### Earlier validation — not a current full-suite claim
- The earlier mobile-audit stage passed 67/67 full portfolio tests.
- A later density/initial-composition stage passed 25 hero/momentum tests and 23 cross-browser mobile checks, with one Chromium-only gesture test skipped under WebKit.
- Those runs predate the latest centered placement, layering, and length change. Do not describe the entire current tree as fully revalidated.
- A subsequent combined heading/drag/gesture/WebKit command was canceled by the user. It was not a passing run. The latest seven-test run above is a new, targeted length-change verification, not a retry of that whole command.
- **Build, lint, and typecheck remain deferred.** Do not automatically restart previously deferred or canceled work.
- The latest length patch has not had a fresh full-suite or WebKit run. Physical iOS/Android devices and Firefox have not been tested here.
- Existing `THREE_CJS_DEPRECATED` warnings appeared during the successful Playwright run.

### Test pitfalls
- Strict autoplay tests intentionally disable Playwright tracing: trace snapshots can grant synthetic user activation and invalidate a “blocked before interaction” assertion. Keep the initial CDP observation's `userGesture: false`.
- On emulated phones, overflowing content can expand `innerWidth` and silently zoom out. Compare document scroll width against `document.documentElement.clientWidth` and the requested viewport width, not just `innerWidth`.
- Photo spring-reset checks compare DOMMatrix values with numerical tolerances, not exact transform strings.
- Current screenshot/test-output folders supersede older captures that show the ribbon above or in front of the name.
