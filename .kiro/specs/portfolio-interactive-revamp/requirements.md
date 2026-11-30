# Requirements Document

## Introduction

Riya Sharma's personal portfolio (React 19, Vite 6, Tailwind CSS v4, Framer Motion 12, lucide-react) currently renders from a single `src/Portfolio.jsx` file. The site reads well on desktop but has three problems: project evidence is missing or replaced by generic placeholder art, the central project-preview interaction does not work on mobile because the preview renders above the list that controls it, and the only real interactions available to a visitor are the theme toggle and a tap on the screenshot carousel.

This feature turns the portfolio into an interactive, playable experience that works as well on a phone as on a desktop, while repairing the credibility gaps that undermine the work on display. The scope covers three phases: credibility and shareability fixes (P0), a mobile-native project experience (P1), and an interaction layer that lets a visitor drive the site through gestures, keyboard, a command palette, deep links and a guided tour (P2).

Three goals drive every requirement:

1. **Eye-catching and interactive** — the visitor plays with the portfolio rather than scrolling past it.
2. **Mobile-first correctness** — every interaction works on a touch device, including notched hardware.
3. **A memorable way to navigate** — the existing scroll-climber character becomes a first-class navigation element rather than decoration.

### Out of Scope

The following are deferred to follow-up specs and are explicitly excluded here:

- Rewriting project copy into problem/action/result form, adding outcome metrics, or adding testimonials
- Migrating the codebase to TypeScript
- Splitting `Portfolio.jsx` into modules
- Lint, test and CI tooling setup

## Glossary

- **Portfolio_App**: The complete client-side React application rendered from `src/Portfolio.jsx` and its descendants.
- **Project_Record**: One entry in the `PROJECTS` data array, containing identifier, title, subtitle, type, description, highlights, tech list and screen list.
- **Device_Preview**: The `DeviceStage` component and its children, which render a Project_Record's screenshots inside an iPhone or browser frame.
- **Screen_Carousel**: The screenshot-advancing behaviour inside Device_Preview, including its auto-advance timer.
- **Cover_Art**: The generated gradient placeholder shown by Device_Preview when a screenshot file is unavailable.
- **Device_Chrome**: The browser address bar (`BrowserChrome`) and phone status-bar overlays (`PhoneOverlays`) drawn around a preview.
- **Project_Matrix**: The selectable list of Project_Records (`ProjectMatrix`).
- **Project_Deck**: The mobile-specific presentation of Project_Records introduced by this feature.
- **Command_Palette**: A keyboard-invoked overlay that searches and executes portfolio actions.
- **Shortcut_Sheet**: An overlay listing available keyboard shortcuts.
- **Keyboard_Router**: The handler that maps key presses to project selection and section navigation.
- **Climber**: The scroll-driven character system (`ScrollClimber`, `DesktopRail`, `MobileTrack`, `ClimbingFigure`, `ReminiscingFigure`, `TelescopeFigure`).
- **Tour_Mode**: An automatic presentation that advances through Project_Records with narration.
- **Theme_Store**: The `THEMES` token objects, `ThemeContext` provider and `useT()` accessor, together with the `rs-portfolio-theme` localStorage key.
- **Share_Metadata**: The document head and site-root files that control link previews and indexing, namely Open Graph tags, Twitter card tags, canonical link, JSON-LD Person schema, favicon, `robots.txt` and `sitemap.xml`.
- **Asset_Pipeline**: The build-time and runtime handling of screenshot images, covering format, dimensions and load strategy.
- **Deep_Link**: A path URL that identifies a single Project_Record, for example `/projects/aiqa`, where the segment following `/projects/` is the Project_Record identifier. A path is used rather than a URL fragment because fragments are never transmitted to the server and so cannot carry per-project link previews.
- **Reduced_Motion**: The state in which the user agent reports `prefers-reduced-motion: reduce`, already honoured through `MotionConfig reducedMotion="user"`.
- **Touch_Device**: A pointing environment where the primary pointer is coarse, as reported by `(pointer: coarse)`.
- **Mobile_Viewport**: A viewport narrower than the Tailwind `lg` breakpoint (1024 CSS pixels).

## Requirements

---

## Phase P0 — Credibility and Shareability

### Requirement 1: Project Evidence Integrity

**User Story:** As a hiring manager reviewing the portfolio, I want every project to show real product imagery or an honest statement about why imagery is unavailable, so that I can judge the work instead of looking at generic gradient tiles.

Three Project_Records (`crm`, `business-ops`, `ocr-vision`) reference screenshot paths that do not exist on disk, so the award-winning project and both production web applications currently render Cover_Art.

#### Acceptance Criteria

1. THE Portfolio_App SHALL render, for each Project_Record, either a screenshot file that resolves successfully or Cover_Art that states the reason imagery is unavailable.
2. WHERE a Project_Record has no available screenshot file, THE Cover_Art SHALL display a label identifying the imagery as withheld for client confidentiality.
3. WHEN a screenshot request fails, THE Device_Preview SHALL report the failed source path to the browser console at warning level.
4. WHEN a screenshot request fails, THE Device_Preview SHALL render Cover_Art for the affected Project_Record within 1 screen refresh of the failure event.
5. THE Portfolio_App SHALL include a build-time check that reports every `screens[].src` path in the `PROJECTS` array that has no matching file under `public/`.
6. IF the build-time check finds an unresolved screenshot path, THEN THE check SHALL exit with a non-zero status code and list each unresolved path.

### Requirement 2: Theme-Aware Placeholder Art

**User Story:** As a visitor using light mode, I want placeholder project art to match the page, so that the portfolio looks deliberately designed rather than broken.

`CoverArt` hardcodes `bg-[#070b14]`, white text and literal teal and indigo rgba values instead of reading Theme_Store.

#### Acceptance Criteria

1. THE Cover_Art SHALL read every colour value from Theme_Store through the `useT()` accessor.
2. WHILE the active theme is light, THE Cover_Art SHALL render a surface colour drawn from the light token set.
3. WHEN the visitor toggles the theme, THE Cover_Art SHALL complete the colour transition within 500 milliseconds, matching the existing `THEME_T` transition duration.
4. THE Cover_Art SHALL render text at a contrast ratio of at least 4.5:1 against its own surface colour in both the dark and light token sets.

### Requirement 3: Honest Device Chrome

**User Story:** As a visitor, I want the browser frame around a web project to describe what the product actually is, so that I am not invited to visit a URL that does not exist.

`BrowserChrome` currently shows the invented addresses `ops-console.app/care-management` and `ocr-vision.app/extract` behind a `Lock` icon.

#### Acceptance Criteria

1. THE Device_Chrome SHALL display, for each web Project_Record, a label that identifies the deployment as an internal tool rather than a public web address.
2. WHERE a Project_Record has a publicly reachable URL, THE Device_Chrome SHALL display that URL and SHALL render the lock indicator.
3. WHERE a Project_Record has no publicly reachable URL, THE Device_Chrome SHALL omit the lock indicator.
4. THE Portfolio_App SHALL represent public reachability as an explicit field on each Project_Record rather than inferring reachability from the presence of a URL string.

### Requirement 4: Disclaimer Placement

**User Story:** As a visitor, I want the top of the page to show the work rather than legal text, so that the first screen communicates capability.

The `DISCLAIMER` paragraph currently renders inside `DeviceStage`, directly beneath the device, inside the first viewport on every project.

#### Acceptance Criteria

1. THE Portfolio_App SHALL render the disclaimer text once, inside the page footer.
2. THE Device_Preview SHALL render project caption text and screenshot position indicators without the disclaimer text.
3. THE footer disclaimer SHALL remain selectable text that is exposed to assistive technology.

### Requirement 5: Professional Links and Identity Assets

**User Story:** As a recruiter, I want to reach the code, download the resume and recognise the browser tab, so that I can move the candidate forward without asking for attachments.

The application currently has no GitHub link, no resume download and no favicon.

#### Acceptance Criteria

1. THE Portfolio_App SHALL present a GitHub profile link in both the header action group and the contact section.
2. THE Portfolio_App SHALL present a resume download control that resolves to a PDF file served from the site origin.
3. WHEN the visitor activates the resume download control, THE Portfolio_App SHALL serve the PDF with a filename containing the profile name and the resume version date.
4. THE Portfolio_App SHALL serve a favicon in both ICO and SVG form, plus a 180-pixel square Apple touch icon.
5. THE Portfolio_App SHALL render every external link with `rel="noreferrer"` and an accessible name that states the destination.

### Requirement 6: Link Preview and Discoverability

**User Story:** As someone sharing the portfolio on LinkedIn or in a message, I want a rich preview card, so that the link earns a click.

`index.html` currently carries only a title and a description meta tag.

#### Acceptance Criteria

1. THE Share_Metadata SHALL include Open Graph title, description, type, URL and image tags.
2. THE Share_Metadata SHALL include a Twitter card tag set declaring a large image summary.
3. THE Open Graph image SHALL measure 1200 by 630 pixels and SHALL be smaller than 300 kilobytes.
4. THE Share_Metadata SHALL include a canonical link pointing at the deployed production origin.
5. THE Share_Metadata SHALL include a JSON-LD `Person` schema block carrying name, job title, employer, skill list and social profile URLs.
6. THE Portfolio_App SHALL serve a `robots.txt` file and a `sitemap.xml` file from the site root.
7. WHERE a Deep_Link identifies a Project_Record, THE Share_Metadata SHALL declare an Open Graph image specific to that Project_Record.

### Requirement 7: Privacy-Respecting Usage Measurement

**User Story:** As the portfolio owner, I want to know which projects visitors open and which interactions they use, so that I can improve the site with evidence.

#### Acceptance Criteria

1. THE Portfolio_App SHALL record a page-view event and a named event for each project selection, Command_Palette invocation, resume download and Tour_Mode start.
2. THE Portfolio_App SHALL record usage events without storing cookies and without transmitting personally identifying information.
3. IF the analytics endpoint is unreachable, THEN THE Portfolio_App SHALL continue rendering and SHALL discard the pending events.
4. WHILE the browser reports a Do Not Track preference, THE Portfolio_App SHALL omit all usage event transmission.

---

## Phase P1 — Mobile-Native Project Experience

### Requirement 8: Mobile Project Interaction

**User Story:** As a visitor on a phone, I want tapping a project to visibly change the preview, so that the site's central interaction responds to me.

Below `lg` the DOM order places the `aside` containing Device_Preview above Project_Matrix, so a tap updates a preview roughly 600 pixels off-screen while the list hint reads "tap to preview ↑".

#### Acceptance Criteria

1. WHILE the viewport is a Mobile_Viewport, WHEN the visitor selects a Project_Record, THE Portfolio_App SHALL display the corresponding preview within the visible viewport without requiring additional scrolling.
2. WHILE the viewport is a Mobile_Viewport, THE Portfolio_App SHALL present Project_Records through the Project_Deck rather than through the desktop two-column arrangement.
3. WHEN the visitor swipes horizontally across the Project_Deck, THE Project_Deck SHALL advance to the adjacent Project_Record.
4. WHEN the visitor completes a swipe gesture, THE Project_Deck SHALL settle on exactly one Project_Record.
5. THE Project_Deck SHALL expose a visible indicator of the current Project_Record position within the total count.
6. THE Project_Deck SHALL provide a control-based path to every Project_Record that operates without a swipe gesture.
7. WHILE the viewport is at or above the `lg` breakpoint, THE Portfolio_App SHALL retain the sticky side-by-side arrangement of Project_Matrix and Device_Preview.
8. THE Portfolio_App SHALL render matching interaction hint text for the presentation in use, so that the hint describes an action that produces a visible result.

### Requirement 9: Screenshot Fidelity

**User Story:** As a visitor, I want to see the whole screenshot, so that I can read the interface being shown.

`Screen` currently applies `object-cover object-top`, which crops screenshots inside the 2.07-ratio phone frame.

#### Acceptance Criteria

1. THE Device_Preview SHALL display each screenshot with its full content visible inside the device frame.
2. WHERE a screenshot aspect ratio differs from the device frame aspect ratio, THE Device_Preview SHALL fill the remaining frame area with a surface colour drawn from Theme_Store.
3. THE Device_Preview SHALL render each screenshot without horizontal or vertical distortion of the original aspect ratio.

### Requirement 10: Notched Device Support

**User Story:** As a visitor on a notched phone, I want controls to sit clear of the system interface, so that I can reach every control.

#### Acceptance Criteria

1. THE Portfolio_App SHALL declare `viewport-fit=cover` in the viewport meta tag.
2. THE Portfolio_App SHALL offset every viewport-pinned surface by the device safe-area inset values on all four edges.
3. WHILE a notched device is held in landscape orientation, THE Portfolio_App SHALL render all interactive controls outside the safe-area insets.
4. THE Portfolio_App SHALL render every interactive control at a touch target of at least 44 by 44 CSS pixels on a Touch_Device.

### Requirement 11: Mobile Viewport Reclamation

**User Story:** As a visitor on a phone, I want the top of the screen for content, so that a progress decoration does not cost me a band of the page.

`MobileTrack` is a `fixed inset-x-0 top-0 z-40 h-12` overlay that permanently occupies the top of the Mobile_Viewport.

#### Acceptance Criteria

1. WHILE the viewport is a Mobile_Viewport, THE Climber SHALL occupy a viewport-pinned band no taller than 4 CSS pixels when idle.
2. WHEN the visitor scrolls the page, THE Climber SHALL expand the pinned band and reveal the character for the duration of the scroll plus 600 milliseconds.
3. WHILE the Climber band is expanded, THE Climber SHALL pass pointer events through to the content beneath the band.
4. WHILE Reduced_Motion is active, THE Climber SHALL render scroll position as a static progress bar without character animation.

---

## Phase P2 — Interaction Layer

### Requirement 12: Playable Device Preview

**User Story:** As a visitor, I want to handle the device preview like a real device, so that I experience the native-feeling interaction work the portfolio describes.

#### Acceptance Criteria

1. WHEN the visitor drags horizontally across the Device_Preview, THE Device_Preview SHALL translate the current screenshot with the pointer.
2. WHEN the visitor releases a drag that exceeds 40 percent of the frame width or a release velocity of 400 pixels per second, THE Device_Preview SHALL settle on the adjacent screenshot.
3. WHEN the visitor releases a drag below both the distance and the velocity threshold, THE Device_Preview SHALL settle back on the current screenshot.
4. WHEN the visitor activates a screenshot without dragging, THE Device_Preview SHALL open that screenshot in a full-viewport zoomed view.
5. WHILE a screenshot is in the zoomed view, WHEN the visitor presses Escape, activates the close control or swipes downward, THE Device_Preview SHALL dismiss the zoomed view.
6. WHERE the pointer is fine, WHILE the visitor holds the pointer down on the device frame, THE Device_Preview SHALL rotate the frame in three dimensions by up to 14 degrees following pointer movement.
7. WHERE the pointer is fine, WHEN the visitor releases the pointer on the device frame, THE Device_Preview SHALL return the frame to its resting orientation within 400 milliseconds.
8. WHERE a Touch_Device reports device-orientation events and the visitor has granted orientation permission, THE Device_Preview SHALL apply a parallax tilt of up to 8 degrees derived from device orientation.
9. IF device-orientation permission is denied or unavailable, THEN THE Device_Preview SHALL render the frame at its resting orientation and SHALL keep all remaining preview interactions available.
10. WHILE Reduced_Motion is active, THE Device_Preview SHALL change screenshots by cross-fade and SHALL omit tilt, rotation and momentum effects.
11. THE Device_Preview SHALL expose previous-screenshot and next-screenshot controls that are reachable by keyboard.
12. WHILE the Device_Preview holds keyboard focus, WHEN the visitor presses Left Arrow or Right Arrow, THE Device_Preview SHALL move to the previous or next screenshot respectively.

### Requirement 13: Visitor-Controlled Carousel

**User Story:** As a visitor reading a screenshot, I want the carousel to stop moving once I take control, so that the page does not pull the content away from me.

The Screen_Carousel currently auto-advances every 3200 milliseconds (`SHOT_MS`) regardless of visitor input.

#### Acceptance Criteria

1. WHEN the visitor interacts with the Device_Preview through a drag, tap, control activation or key press, THE Screen_Carousel SHALL stop auto-advancing for the remainder of the session.
2. WHILE the Device_Preview is outside the viewport, THE Screen_Carousel SHALL suspend auto-advancing.
3. WHILE the browser tab is hidden, THE Screen_Carousel SHALL suspend auto-advancing.
4. WHILE Reduced_Motion is active, THE Screen_Carousel SHALL advance only in response to visitor input.
5. THE Screen_Carousel SHALL expose a visible pause control while auto-advancing is active.

### Requirement 14: Command Palette

**User Story:** As an engineer evaluating the portfolio, I want a command palette, so that I can reach any part of the site the way I reach commands in my editor.

#### Acceptance Criteria

1. WHEN the visitor presses Command+K or Control+K, THE Command_Palette SHALL open and SHALL place keyboard focus in its search field.
2. THE Command_Palette SHALL offer commands for navigating to each page section, selecting each Project_Record, toggling the theme, copying the email address, downloading the resume, opening the GitHub profile, opening the LinkedIn profile, starting Tour_Mode and opening the Shortcut_Sheet.
3. WHEN the visitor types in the search field, THE Command_Palette SHALL filter commands by substring match against command title, section name and Project_Record title and tech list.
4. WHEN the visitor presses Enter, THE Command_Palette SHALL execute the highlighted command and SHALL close.
5. WHEN the visitor presses Escape, THE Command_Palette SHALL close and SHALL return keyboard focus to the element focused before the palette opened.
6. WHILE the Command_Palette is open, THE Command_Palette SHALL confine Tab focus to its own contents and SHALL mark the page content behind it as hidden from assistive technology.
7. WHILE the Command_Palette is open, THE Command_Palette SHALL move the highlight with Up Arrow and Down Arrow and SHALL wrap the highlight at the list boundaries.
8. THE Portfolio_App SHALL present a visible control that opens the Command_Palette on a Touch_Device, labelled with the search action.
9. WHEN the visitor opens the Command_Palette, THE Command_Palette SHALL render its first frame within 150 milliseconds of the triggering event.
10. THE Command_Palette SHALL derive its command list from the existing `PROFILE`, `STATS`, `PROJECTS`, `EXPERIENCE`, `EDUCATION` and `SKILLS` data objects.

### Requirement 15: Keyboard Navigation and Shortcut Discovery

**User Story:** As a keyboard-driven visitor, I want to move through the portfolio without a mouse, so that browsing is fast and accessible.

#### Acceptance Criteria

1. WHEN the visitor presses Right Arrow or the `j` key outside a text input, THE Keyboard_Router SHALL select the next Project_Record.
2. WHEN the visitor presses Left Arrow or the `k` key outside a text input, THE Keyboard_Router SHALL select the previous Project_Record.
3. WHEN the visitor presses a digit key from 1 through the Project_Record count outside a text input, THE Keyboard_Router SHALL select the Project_Record at that position.
4. WHEN the visitor presses the `?` key outside a text input, THE Shortcut_Sheet SHALL open and SHALL list every shortcut with its action.
5. WHEN the visitor presses the `t` key outside a text input, THE Keyboard_Router SHALL toggle the active theme.
6. WHILE keyboard focus rests inside a text input or the Command_Palette, THE Keyboard_Router SHALL pass single-character key presses to that field.
7. WHEN the Keyboard_Router selects a Project_Record, THE Portfolio_App SHALL scroll the corresponding preview into the viewport and SHALL move keyboard focus to the selected Project_Record heading.
8. THE Portfolio_App SHALL render a visible focus indicator at a contrast ratio of at least 3:1 against the adjacent surface on every interactive element.
9. THE Portfolio_App SHALL provide a skip link as the first focusable element that moves focus to the main content region.

### Requirement 16: Shareable Project Deep Links

**User Story:** As a visitor who wants to show one project to a colleague, I want a URL for that project, so that the link opens directly on that work.

#### Acceptance Criteria

1. WHEN the visitor selects a Project_Record, THE Portfolio_App SHALL update the browser URL path to the Deep_Link for that Project_Record without adding a history entry for each hover-driven selection.
2. WHEN the Portfolio_App loads at a URL whose path matches a Deep_Link, THE Portfolio_App SHALL select the identified Project_Record before the first paint of the Device_Preview.
3. IF the requested URL path matches no Project_Record, THEN THE Portfolio_App SHALL select the first Project_Record and SHALL replace the invalid URL with the Deep_Link of that Project_Record without adding a history entry.
4. WHEN the visitor presses the browser back control after selecting a Project_Record through a control activation, THE Portfolio_App SHALL restore the previously selected Project_Record.
5. THE Portfolio_App SHALL serialise a selected Project_Record identifier to a Deep_Link string and SHALL parse a Deep_Link string back to a Project_Record identifier.
6. FOR ALL Project_Record identifiers, parsing the serialised Deep_Link SHALL produce the original identifier, and serialising a parsed Deep_Link SHALL produce the original Deep_Link string (round-trip property).
7. THE Portfolio_App SHALL expose a copy-link control for the selected Project_Record that writes the absolute Deep_Link URL to the clipboard.
8. IF the clipboard write fails, THEN THE Portfolio_App SHALL display the absolute Deep_Link URL as selectable text.

### Requirement 17: Guided Tour Mode

**User Story:** As a visitor who would rather watch than click, I want a guided tour, so that the portfolio presents itself to me.

#### Acceptance Criteria

1. WHEN the visitor starts Tour_Mode, THE Tour_Mode SHALL advance through every Project_Record in array order, holding each Project_Record for at least 6 seconds.
2. WHILE Tour_Mode is active, THE Tour_Mode SHALL display a caption summarising the current Project_Record and a visible progress indicator.
3. WHILE Tour_Mode is active, THE Tour_Mode SHALL expose pause, next, previous and exit controls.
4. WHEN the visitor scrolls, drags the Device_Preview or presses any key other than the Tour_Mode controls, THE Tour_Mode SHALL exit and SHALL keep the current Project_Record selected.
5. WHEN Tour_Mode reaches the final Project_Record, THE Tour_Mode SHALL exit and SHALL scroll the contact section into the viewport.
6. WHILE Reduced_Motion is active, THE Tour_Mode SHALL transition between Project_Records by cross-fade without scroll animation.

### Requirement 18: Climber as a Navigation Element

**User Story:** As a visitor, I want the climbing character to be something I can interact with, so that the site's most distinctive element becomes part of how I navigate.

The Climber is currently `aria-hidden` and `pointer-events-none`, so it carries no interactive or navigational role.

#### Acceptance Criteria

1. THE Climber SHALL display a marker on its track for each page section, positioned at that section's scroll offset.
2. WHEN the visitor activates a section marker, THE Climber SHALL scroll the page to that section.
3. WHEN the visitor activates the Climber character, THE Climber SHALL play a reaction animation lasting no longer than 1.5 seconds.
4. THE Climber SHALL expose its section markers to assistive technology as a labelled navigation list.
5. THE Climber SHALL keep the character graphic itself hidden from assistive technology.
6. WHILE Reduced_Motion is active, THE Climber SHALL render section markers as static controls without character movement.
7. WHILE the Climber is interactive, THE Portfolio_App SHALL keep every page section reachable through the page scroll and the Command_Palette.

### Requirement 19: Tactility Polish

**User Story:** As a visitor, I want the interface to respond to my pointer, so that the page feels alive under my hand.

#### Acceptance Criteria

1. WHERE the pointer is fine, WHEN the visitor moves the pointer across the page, THE Portfolio_App SHALL render a cursor-following highlight on the backdrop.
2. WHERE the pointer is fine, WHEN the visitor moves the pointer within 60 pixels of a primary action control, THE Portfolio_App SHALL translate that control toward the pointer by up to 4 pixels.
3. WHERE the pointer is fine, WHEN the visitor hovers a project card, THE Portfolio_App SHALL tilt that card by up to 4 degrees following pointer position.
4. WHERE the device exposes a vibration interface and the visitor interacts through touch, THE Portfolio_App SHALL emit a haptic pulse no longer than 10 milliseconds on project selection.
5. WHILE Reduced_Motion is active, THE Portfolio_App SHALL omit the cursor highlight, magnetic translation and card tilt.
6. THE Portfolio_App SHALL maintain a sustained frame rate of at least 55 frames per second during cursor highlight, magnetic translation and card tilt on a 2020-or-later laptop class device.

### Requirement 20: Easter Eggs

**User Story:** As a curious visitor, I want hidden rewards for exploring, so that the portfolio is memorable enough to mention to someone else.

#### Acceptance Criteria

1. WHEN the visitor enters the Konami key sequence, THE Portfolio_App SHALL play a celebratory animation lasting no longer than 3 seconds.
2. WHEN the visitor types the word `hire` outside a text input, THE Portfolio_App SHALL open the contact section with the email action highlighted.
3. THE Portfolio_App SHALL list every discovered easter egg in the Shortcut_Sheet after the visitor triggers that easter egg.
4. WHILE Reduced_Motion is active, THE Portfolio_App SHALL present easter egg rewards as static visual states.
5. THE Portfolio_App SHALL keep every easter egg free of effects that flash more than 3 times per second.

### Requirement 21: Terminal Mode

**User Story:** As a developer visiting the portfolio, I want a terminal I can type into, so that exploring the portfolio feels like using a tool I already know.

#### Acceptance Criteria

1. WHERE terminal mode is enabled, WHEN the visitor runs the `whoami` command, THE Portfolio_App SHALL print the profile name, role and current employer from the `PROFILE` data object.
2. WHERE terminal mode is enabled, WHEN the visitor runs the `ls projects` command, THE Portfolio_App SHALL print the identifier and title of every Project_Record.
3. WHERE terminal mode is enabled, WHEN the visitor runs the `open` command with a Project_Record identifier, THE Portfolio_App SHALL select that Project_Record and SHALL close terminal mode.
4. WHERE terminal mode is enabled, WHEN the visitor runs the `cat resume` command, THE Portfolio_App SHALL print the experience highlights and SHALL offer the resume download.
5. WHERE terminal mode is enabled, WHEN the visitor runs the `help` command, THE Portfolio_App SHALL print every available command with a one-line description.
6. IF the visitor enters an unrecognised command, THEN THE Portfolio_App SHALL print the entered text with a not-found message and a pointer to the `help` command.
7. THE terminal mode output region SHALL announce new output to assistive technology as a polite live region.

---

## Cross-Cutting Requirements

### Requirement 22: Motion and Input Accessibility Parity

**User Story:** As a visitor using a screen reader, a keyboard or reduced-motion settings, I want every feature to work for me, so that the interactive portfolio excludes nobody.

#### Acceptance Criteria

1. THE Portfolio_App SHALL retain the `MotionConfig reducedMotion="user"` wrapper around the application tree.
2. THE Portfolio_App SHALL provide a keyboard-operable path to every action that is available through a pointer gesture.
3. WHILE Reduced_Motion is active, THE Portfolio_App SHALL present every animated state change as an opacity transition no longer than 200 milliseconds or as an immediate state change.
4. THE Portfolio_App SHALL render each overlay surface, namely the Command_Palette, Shortcut_Sheet, zoomed screenshot view and terminal mode, with a dialog role, an accessible name, focus confinement and focus restoration on close.
5. WHEN an overlay surface closes, THE Portfolio_App SHALL return keyboard focus to the control that opened that overlay.
6. THE Portfolio_App SHALL announce each Project_Record selection change through a polite live region.
7. THE Portfolio_App SHALL render body text at a contrast ratio of at least 4.5:1 and non-text interface indicators at a contrast ratio of at least 3:1 against adjacent surfaces in both token sets.

### Requirement 23: Theme Token Integrity

**User Story:** As the portfolio owner, I want new interface surfaces to follow the existing theming system, so that a single token change restyles the whole site.

#### Acceptance Criteria

1. THE Portfolio_App SHALL resolve every colour used by a new component from Theme_Store through the `useT()` accessor.
2. THE Portfolio_App SHALL define any colour value required by a new component as a named token in both the dark and light entries of `THEMES`.
3. THE Portfolio_App SHALL persist the selected theme under the `rs-portfolio-theme` localStorage key.
4. IF localStorage access raises an error, THEN THE Portfolio_App SHALL apply the dark theme and SHALL continue rendering.
5. WHEN the visitor toggles the theme, THE Portfolio_App SHALL apply the new token set to every mounted surface, including open overlays, within 500 milliseconds.
6. THE Portfolio_App SHALL include a build-time check that reports literal hex and rgb colour values in component markup outside the `THEMES` definitions.

### Requirement 24: Performance Budget and Image Handling

**User Story:** As a visitor on a mobile network, I want the portfolio to load fast, so that the interactive features arrive before I lose patience.

`public/images` currently holds 1.6 megabytes of unoptimised JPEG files, every screenshot for the active Project_Record is eagerly preloaded through `new Image()` in `DeviceStage`, and no file declares intrinsic dimensions.

#### Acceptance Criteria

1. THE Asset_Pipeline SHALL emit each screenshot in AVIF, WebP and JPEG form and SHALL serve the first format the browser accepts.
2. THE Asset_Pipeline SHALL emit each screenshot at widths of 320, 640 and 1280 pixels and SHALL declare those widths in a `srcset` attribute.
3. THE Portfolio_App SHALL declare intrinsic width and height attributes on every screenshot element.
4. THE Portfolio_App SHALL transfer no more than 500 kilobytes of image data before the first contentful paint.
5. THE Portfolio_App SHALL preload only the screenshots of the selected Project_Record and the immediately adjacent Project_Record.
6. THE Portfolio_App SHALL reach a Largest Contentful Paint of 2.5 seconds or less on a simulated 4G connection with a 4-times CPU throttle.
7. THE Portfolio_App SHALL hold Cumulative Layout Shift at 0.1 or less across the full page scroll.
8. THE Portfolio_App SHALL keep the initial JavaScript transfer at or below 220 kilobytes after compression.
9. THE Portfolio_App SHALL load the Command_Palette, terminal mode and zoomed screenshot view as separate chunks requested on first use.
