# gattoMiao

## Risorse macchina (Mac M2, 8 GB RAM)

La macchina ha poca RAM: più browser o dev server in parallelo la mandano in swap.

- Test e2e: lancia sempre Playwright con **un solo worker**:
  `npm run test:e2e -- --workers=1` (mai `--workers=4` o superiore).
  Per un singolo file/test: `npx playwright test tests/e2e/<file> --workers=1`.
- Lancia solo i test e2e pertinenti alla modifica, non l'intera suite, salvo richiesta esplicita.
- Unit test: `npm test` (vitest run). Niente watch mode (`npm run test:watch`) nei job.
- A fine task chiudi i processi avviati (preview server su :4173, `vite`, Chromium headless). Non lasciare server in background.
