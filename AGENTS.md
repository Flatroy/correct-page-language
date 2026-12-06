# Correct Page Language agent notes

## Commands

- `npm install` - install dependencies.
- `npm run dev` - build the Chrome extension in watch mode.
- `npm test` - run the Vitest test suite.
- `npm run typecheck` - run Vue and TypeScript checks.
- `npm run build` - create `dist/chrome` and `dist/chrome-0.1.0.zip`.
- `npm run format` - format files with Prettier.
- `npm run store:assets` - create Chrome Web Store screenshots in `store/assets`.

## Manual browser check

1. Run `npm run build`.
2. Open `chrome://extensions` in Chrome.
3. Enable Developer mode.
4. Choose "Load unpacked" and select `dist/chrome`.
5. Open a page whose visible language does not match its `<html lang>` value.
6. Open the extension popup to inspect the detected and applied language.

Chrome 137 and newer can ignore the `--load-extension` command-line flag in branded Chrome. Use the manual steps or Chrome for Testing for automated checks.

## Architecture

- `src/content-script/index.ts` runs at document start on HTTP and HTTPS pages.
- It applies a manual site override first.
- It samples visible text and uses Chrome's local `chrome.i18n.detectLanguage` API.
- It changes only the top-level document `lang` attribute.
- Confident automatic corrections can be remembered per host. A remembered correction is used only when the page has the same declared language as when the correction was stored.
- `src/ui/action-popup` shows the current state and controls the current site.
- `src/ui/options-page` manages settings, manual overrides, and remembered corrections.
- Shared validation and decision logic is in `src/shared` and has unit tests in `tests`.

## Rules for changes

- Keep the extension Chrome-only unless the user asks for Firefox support.
- Do not send page text to a network service. Detection is local.
- Preserve explicit empty-state values such as `und` and empty strings. Do not introduce `null` in domain logic.
- Add or update tests for every logic change.
