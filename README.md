# Sagnik Majumder: portfolio

The portfolio of Sagnik Majumder, architect and BIM specialist: a scroll-driven 3D walk through
his projects, built with three.js.

## Run it locally

Needs Node.js 22.

```sh
npm ci
npm run build
python3 -m http.server 8000   # or any other static server
```

Then open http://localhost:8000/. `npm run watch` rebuilds as you edit.

## Deployment

Every push to `main` runs `.github/workflows/pages.yml`, which builds the site with `npm run site`
and publishes `dist/` to GitHub Pages. The build stops if a chapter does not compile or a file the
site refers to is missing.

## Licences of third-party assets

- Textures, skies and 3D plant models: from [Poly Haven](https://polyhaven.com), CC0 1.0. Each asset
  and its author is listed in [assets/3d/SOURCES-opening.md](assets/3d/SOURCES-opening.md).
- Fonts: SIL Open Font License 1.1, see [assets/fonts/OFL.txt](assets/fonts/OFL.txt).

These licences cover only those third-party files, not the portfolio's text, drawings or images.
