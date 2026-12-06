# Correct Page Language

Correct Page Language is a Chrome extension that detects the probable language of a web page and corrects the page `html lang` attribute. This helps Chrome Translate use the correct source language when a site declares the wrong language.

## Features

- Automatic local language detection with Chrome's built-in language detector
- Correction of incorrect or missing top-level `html lang` values
- Manual language overrides for individual sites
- Remembered automatic corrections for individual sites
- Confidence threshold and automatic-detection controls
- Local-only processing and storage

## Privacy

The extension reads visible page text and the current host name only to provide the language-correction feature. It does not send page text, page addresses, or browsing data to the developer or a third party. Read the full policy in [PRIVACY_POLICY.md](PRIVACY_POLICY.md).

## Development

Requirements: Node.js and npm.

```bash
npm install
npm test
npm run typecheck
npm run build
```

The build creates:

- `dist/chrome` - unpacked extension directory
- `dist/chrome-0.1.0.zip` - upload package

Useful commands:

```bash
npm run dev        # build in watch mode
npm test           # run tests
npm run typecheck  # run TypeScript checks
npm run format     # format files
npm run store:assets # create store screenshots
```

## Manual installation for development

1. Run `npm run build`.
2. Open `chrome://extensions` in Chrome.
3. Enable Developer mode.
4. Choose "Load unpacked" and select `dist/chrome`.

## License

MIT. See [LICENSE](LICENSE).
