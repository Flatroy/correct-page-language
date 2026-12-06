# Chrome Web Store listing draft

## Name

Correct Page Language

## Short summary

Corrects wrong page language metadata so Chrome Translate can use the correct source language.

## Detailed description

Correct Page Language helps when a website declares the wrong language in its HTML metadata and Chrome Translate offers the wrong source language.

The extension examines visible text on the page, uses Chrome's built-in local language detector, and corrects the page language attribute when the declared language is wrong or missing. You can also set a manual language for a site.

Features:

- Detects the probable language of a page locally in Chrome
- Corrects incorrect or missing page language metadata
- Helps Chrome Translate select the correct source language
- Supports manual language overrides for individual sites
- Remembers confident automatic corrections for future visits
- Lets you control automatic detection and the confidence threshold
- Works without sending page text or browsing data to an external server

How to use it:

1. Open a page that Chrome Translate detects incorrectly.
2. Let the extension detect the page language automatically, or open the extension popup and choose the correct language.
3. Reload the page if Chrome has already opened its translation prompt.

Correct Page Language is not affiliated with Google. It does not replace Chrome Translate. It corrects the language information that Chrome Translate uses.

## Single purpose description

Correct Page Language corrects incorrect or missing HTML page-language metadata so browser translation can use the correct source language.

## Permission justifications

### Host access to HTTP and HTTPS pages

The extension must read the declared page language and a small sample of visible page text to detect the real language of the current page. It also must change the page `html lang` attribute. This access is necessary for the single purpose of the extension.

### storage

The extension uses local storage to save extension settings, manual site overrides, and remembered automatic corrections.

### activeTab

The extension uses the active tab permission to identify the current page when the user opens the popup and to send the user's manual correction or detection request to that tab.

## Remote code declaration

No remote code is used.

## Data-use disclosure draft

The extension handles website content and limited web browsing activity only on the user's device:

- visible page text is sampled locally for language detection and is not stored or transmitted;
- page host names are stored locally when the user creates a manual override or when the extension remembers a confident automatic correction;
- no user data is transmitted to the developer or third parties;
- no user data is sold, used for advertising, or used for purposes unrelated to the single purpose.

## Privacy policy URL

https://github.com/Flatroy/correct-page-language/blob/main/PRIVACY_POLICY.md

## Homepage URL

https://github.com/Flatroy/correct-page-language

## Support URL

https://github.com/Flatroy/correct-page-language/issues

## Distribution

- Visibility: Public
- Regions: All regions
- Content rating: Not mature
- Language: English
