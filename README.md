# Einbürgerungstest RU/DE

Mobile-friendly practice site with immediate answer feedback and local progress. Choose any federal state (310 questions per state) or the complete catalog (460 questions). Berlin is the default. Each new training attempt shuffles the questions. The order and progress are saved in the browser.

## Run locally

```bash
npm ci
npm run dev
```

`npm run build` builds the static site into `dist/`.

## Sources

- German questions and illustrations are from the BAMF *Gesamtfragenkatalog zum Test „Leben in Deutschland“ und zum „Einbürgerungstest“*, 07.05.2025. Image credits are displayed where present in that catalog.
- Russian translations adapted from [Abdullah Butt's Leben in Deutschland Test](https://github.com/abdullahbutt/leben-in-deutschland-test) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Options were reordered and translations revised to match the BAMF PDF.
- Answer keys were matched to the options in the BAMF PDF against the marked [Leben in Deutschland answer catalog](https://lid-einbuergerung.de/de/einbuergerungstest-fragen-pdf/).
