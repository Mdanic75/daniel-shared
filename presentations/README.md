# Presentations

One folder per talk. Each is a self-contained [Slidev](https://sli.dev) project with a `package.json` and a committed `package-lock.json`.

| Folder | Talk |
| --- | --- |
| `kafka-fundamentals/` | Apache Kafka, event streaming fundamentals (Part 1), clickable diagrams |

## Add a talk
1. `cp -R` an existing folder (or `npm init slidev`) to `presentations/<name>/`.
2. `npm install` there, so the lock file is committed.
3. Open a PR; after merge it is live at `https://<user>.github.io/<repo>/<name>/`.

## Run one locally
```bash
cd presentations/<name>
npm install
npm run dev    # http://localhost:3030, presenter mode at /presenter
```

## How it is published
`.github/workflows/presentations.yml` runs on every push to `main` that touches `presentations/`. It builds each deck with `slidev build --base /<repo>/<name>/`, writes a small index page listing them, and deploys everything to GitHub Pages. Pages source must be set to **GitHub Actions** (Settings → Pages) once.
