# Zapsters Academy design system

Approved 2026-12-24 from the hero and navbar prototype. Every new or redesigned page follows this.

**Design selection: done.** No further inspiration is needed to start a page; new references can be added later.

- Live prototype (private): https://claude.ai/artifact/8gAHz7R2t5UrwgH3h3nZac
- Source: [`design/hero-prototype.dc.html`](design/hero-prototype.dc.html) (design-canvas file; the logo URL only resolves inside the artifact)
- Updated 2026-12-25: blocks are raised and sit on a ground of dots and thin lines. The live prototype and its
  source still show the earlier flat blocks; the code and the images below are current.
- Status: the shared pieces, public pages and sign-in use this style. The other pages follow batch by batch.

![Hero](design/hero.png)

![Navbar menu](design/navbar-menu.png)

<img src="design/hero-phone.png" alt="Hero on a phone" width="260">

## The look

Pale and roomy, after the Microsoft Build 2019 key art: a grey wordmark, small raised colour blocks, short copy.

- Flat interface: cards, buttons and menus have no shadows, glows or gradients.
- Only the decorative colour blocks are raised. No tilted perspective.
- Generous empty space. One idea per screen, centred.
- Short copy. Two small lines under a hero, not a long headline plus paragraph.

## Colour

| Token | Value | Use |
|---|---|---|
| Ground | `#edf0f2` | Page background |
| Surface | `#ffffff` | Navbar, menus |
| Text | `#22272b` | Body and headings |
| Muted text | `#565e65` | Secondary lines |
| Hairline | `#e1e5e8` | Dividers (`#aab1b6` for outlined buttons) |
| Button | `#111315` | Primary action, white label |
| Wordmark grey | `#c3c8cb` | Large display letters only, never body text |
| Zapsters red | `#a80f33` | The **Z** and the logo only |
| Lattice | `#d3dde1` | Dots and thin lines behind blocks |
| Academy teal | `#1f6f63` | The word "academy" |

Block colours, for decoration only: violet `#b48cf2`, plum `#7f5fc4`, amber `#f5b52e`, orange `#f58f52`,
teal `#45dccb`, pine `#2f8577`, ink `#34424a`.

Red is never a button, link, or block colour.

## Type

- **Geist 600/700**: wordmark and headings.
- **Inter 400/500**: everything else.
- Sizes: nav 15px, body 16px, hero line 22px, menu detail 13px (the minimum). Keep sizes modest.

## Colour blocks

Code: `components/shared/color-blocks.tsx`. Use `ColorBlocks`; never draw blocks by hand.

- Squares and bars on a 22px unit, 1px corner radius.
- Raised: a 3px darker bottom edge and one soft shadow (`0 4px 4px`, 20% ink).
- Blocks **touch** to form small shapes: `stepped`, `scatter`, `post`, `bar`, `hook`, `zigzag`, `brick`, `hop`, `ell`.
- The blocks inside the wordmark letters stay flat.
- Shapes sit apart around the edges of a section, never bunched or on top of text.
- Hidden below 700px. The hero shows five shapes up to 1280px and nine above.

### Dots and lines

- `BlockGround` draws dot patches (16px grid) and thin diagonal lines behind the blocks.
- Lines fade out in the middle of the section, so they never cross the text.
- Use it on open sections: heroes, sign-in, pricing, the closing call to action, 404. Not behind catalogs, forms,
  tables or lesson content.
- The parent needs `relative isolate overflow-hidden`. Hidden below 700px.

## Wordmark

- Plain red Z, grey "apsters", teal "academy" filling the space under "Za".
- Width `min(1000px, 90%)`, centred.
- On load "Za" lifts and "academy" slides out from under it. Off under `prefers-reduced-motion`.

## Navbar

- White, 72px, hairline bottom. Logo left, links centred, Log In and Sign up right.
- **Learning Paths** and **Courses** open a full-width panel: category rail (220px), two columns of
  title plus one-line detail, artwork tile (240px). Z-and-blocks artwork, not stock photos.
- Below 1100px the links move into a menu button.

## Buttons

44px high (40px in the navbar), 6px radius, 15px medium. Primary is filled near-black; secondary is outlined.

## Accessibility

WCAG 2.1 AA: 4.5:1 text contrast, visible focus rings, 44px touch targets, keyboard-usable menus.

## Still open

- The menu's category names do not filter the list yet.
- Menu courses and paths are copied from demo seed data.
- The open panel should also close on an outside click and Escape when built for real.
