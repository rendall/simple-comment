# Styling Simple Comment

Simple Comment should look like part of your website, not like a third-party service embedded in it.

Styling is done with ordinary CSS. Simple Comment provides a default stylesheet so that it looks presentable out of the box, but you are free to override, modify, or replace it.

If you know CSS, you already know how to style Simple Comment.

## How styling works

First get the widget working on your own website using the [installation guide](INSTALLATION.md#embed-the-widget). Customization is optional.

The frontend build provides a default stylesheet. The examples below use root-relative paths. For a deployment-hosted embed, use your deployment’s absolute stylesheet URL from the [installation snippet](INSTALLATION.md#embed-the-widget). For copied assets, use the stylesheet address on your website.

```html
<link rel="stylesheet" href="/css/simple-comment-style.css">
```

Load that stylesheet first. Then load your own stylesheet after it to override whatever you want:

```html
<link rel="stylesheet" href="/css/simple-comment-style.css">
<link rel="stylesheet" href="/css/site-overrides.css">
```

Most of the widget’s styles are scoped under the `.simple-comment` class, so you can target the widget without affecting the rest of your site.

## Styling philosophy

Simple Comment deliberately does **not** use a proprietary theming system.

Instead:

- the default stylesheet gives you a clean starting point
- ordinary CSS controls the appearance
- the widget is meant to be adapted to your site, not the other way around

This keeps styling simple, transparent, and familiar.

## The easiest approach: override the default stylesheet

For most sites, the easiest way to customize Simple Comment is to keep the default stylesheet and add a few overrides of your own.

For example:

```css
.simple-comment {
  max-width: 48rem;
  background-color: #fff;
  color: #222;
}

.simple-comment button {
  border-radius: 6px;
}

.simple-comment .comment-info .user-name {
  color: #0057b8;
}
```

This approach is recommended when you want to:

- match your site’s colors
- adjust spacing or width
- change typography
- soften or sharpen the visual style
- support dark mode

## Typography

Simple Comment supports three CSS custom properties for fonts:

- `--interface-font-family`
- `--input-font-family`
- `--comment-font-family`

You can set them on the widget itself:

```css
.simple-comment {
  --interface-font-family: Inter, "Segoe UI", Helvetica, Arial, sans-serif;
  --input-font-family: "IBM Plex Mono", monospace;
  --comment-font-family: Georgia, "Times New Roman", serif;
}
```

These control:

- **interface font**: general UI text
- **input font**: form fields
- **comment font**: comment bodies

If you do not set them, the defaults from the stylesheet will be used.

## Common customization examples

### Match your site width

```css
.simple-comment {
  width: 100%;
  max-width: 52rem;
}
```

### Use a different accent color

```css
.simple-comment .comment-info .user-name,
.simple-comment .selection-tabs .selection-tab,
.simple-comment button svg {
  color: #8b5cf6;
  fill: #8b5cf6;
}

.simple-comment input,
.simple-comment textarea,
.simple-comment button {
  border-color: #8b5cf6;
}
```

### Make buttons feel softer

```css
.simple-comment button {
  border-radius: 8px;
  padding-inline: 1.25rem;
}
```

### Increase spacing for a roomier layout

```css
.simple-comment .simple-comment-discussion ul.comment-replies li.comment {
  margin-bottom: 4rem;
}

.simple-comment .comment-body {
  padding-left: 2.5rem;
}
```

### Create a scrollable discussion window

The [live demo](https://simple-comment.netlify.app/) constrains the threaded comments using host-page CSS. This is optional customization, not the widget's default layout.

Load this rule after the default stylesheet:

```css
#simple-comment .simple-comment-discussion > ul.comment-replies.is-root {
  max-height: 65vh;
  max-height: 65dvh;
  overflow-y: auto;
  padding-inline-end: 0.75rem;
}
```

This assumes your widget container has the ID `simple-comment`. The direct-child selector and `.is-root` class restrict scrolling to the outermost list; nested replies scroll with it. Account controls and the top-level composer remain outside the scrolling window. The first height is a fallback for browsers without dynamic viewport units.

Adjust the height to suit your layout, or remove the rule to restore normal page scrolling. Check keyboard access, focus visibility, inline reply and edit controls, and touch scrolling on narrow screens. Where needed, make the rendered root list keyboard-focusable with `tabindex="0"` and give it an accessible name.

The demo also provides an optional expand/restore button. That button uses a small amount of host-page JavaScript to toggle a class on the widget container, with an override that sets `max-height: none` and `overflow: visible`. Neither the button nor JavaScript is required for the CSS-only layout.

### Support dark mode

```css
@media (prefers-color-scheme: dark) {
  .simple-comment {
    background-color: #111827;
    color: #e5e7eb;
  }

  .simple-comment input,
  .simple-comment textarea,
  .simple-comment button {
    background-color: #1f2937;
    color: #e5e7eb;
    border-color: #60a5fa;
  }

  .simple-comment .self-display {
    background-color: #1f2937;
  }

  .simple-comment .comment-info .user-name {
    color: #60a5fa;
  }
}
```

## Useful selectors

These selectors are often useful when styling the widget:

- `.simple-comment`
- `.simple-comment-login`
- `.simple-comment-discussion`
- `.self-display`
- `.comment`
- `.comment-header`
- `.comment-info`
- `.comment-body`
- `.comment-footer`
- `.comment-markdown`
- `.selection-tabs`
- `.selection-tab`
- `.button-row`

You can inspect the rendered HTML in your browser’s developer tools to discover additional structure.

## Customize the source stylesheet

If you want deeper control, you can modify the SCSS source directly:

```text
src/scss/simple-comment-style.scss
```

Then rebuild the frontend:

```sh
yarn build:frontend
```

This approach is appropriate if you want to:

- change the default design globally
- adjust Sass variables and derived colors
- ship a custom stylesheet as part of your own fork

## Replace the stylesheet entirely

You are not required to use the default stylesheet.

If you prefer, you can write your own CSS from scratch and style the widget entirely yourself. The widget’s markup is ordinary HTML generated by Svelte components, and its appearance is not locked to a proprietary styling system.

That said, starting from the default stylesheet and overriding it is usually faster and easier.

## Notes and caveats

- Simple Comment does not currently provide a stable formal theming API.
- Class names and markup are reasonably inspectable, but very specific internal selectors may change over time.
- Prefer broad, readable overrides over fragile selectors tied to minor implementation details.
- If you maintain a heavily customized design, test it after upgrading.

## In short

Simple Comment is styled with CSS.

Use the default stylesheet if you want a good starting point. Override it if you want the widget to match your site. Replace it if you want complete control.
