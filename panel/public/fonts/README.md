# Local fonts

These WOFF2 files are self-hosted so the panel does not load third-party resources at runtime.

| Family | Weights | Upstream | License |
| --- | --- | --- | --- |
| Vazirmatn | 400, 500, 600, 700 | https://github.com/rastikerdar/vazirmatn | SIL Open Font License 1.1 |
| Space Grotesk | 600, 700 | https://github.com/floriankarsten/space-grotesk | SIL Open Font License 1.1 |
| Space Mono | 400, 700 | https://github.com/googlefonts/spacemono | SIL Open Font License 1.1 |

Files were downloaded from Google Fonts (woff2, Arabic and Latin subsets) and keep their original license terms.
`/fonts.css` holds the matching `@font-face` rules and is served by `panel/lib/app.js`.
