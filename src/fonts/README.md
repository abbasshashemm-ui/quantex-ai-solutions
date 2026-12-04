# Fonts

The site's typefaces, kept in the repository so a build never depends on
downloading them. They are loaded in `src/app/fonts.ts`.

| Family | Files | Used for |
| :--- | :--- | :--- |
| Instrument Sans | Latin, 400 / 500 / 600 | Body text and interface (companion to Instrument Serif) |
| Instrument Serif | Latin, 400, upright and italic | Headlines, and the QUANTEX wordmark in capitals |
| IBM Plex Mono | Latin, 400 / 500 | Type stamped into the 3D cartridges |
| Cairo | Arabic, 400 / 600 / 700 | Arabic text |
| EMS Allure | Stroke data only, not a font file | The chrome signature on the About page (`src/lib/site/signature.ts`, from the `hersheytext` package's single-line SVG font) |

Each is licensed under the SIL Open Font License 1.1; the licence for each
family is beside the files. The files come from the Fontsource packages
(`@fontsource/instrument-sans`, `@fontsource/cairo`,
`@fontsource/instrument-serif`, `@fontsource/ibm-plex-mono`, version 5.3.0), which repackage the Google Fonts releases. To add a weight or
a subset, copy the matching `.woff2` from that package and list it in
`src/app/fonts.ts`.

The share images (`src/app/og/[key]/route.tsx`) use TTF copies of Instrument Serif and Instrument Sans in `src/app/og/fonts`, because the image renderer cannot read woff2. They were converted from the files here with fontTools and carry the same licence.
