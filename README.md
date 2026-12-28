# Fieldnote — Internship Job Board

Search eight fictional internships by title, company or location. Select **Save** to keep a job in your shortlist on the same page. Search filters only the available jobs. A saved job has a disabled **Saved** button until you select **Remove**.

## Figma prototype

The prototype explores the internship search and saved-jobs experience across several screens.

[Open the interactive Figma prototype](https://www.figma.com/proto/wx7wAPQ9sCoIjSqvPfNe6Q/Job-board-%E2%80%93-Saved-internships?node-id=1-680&p=f&t=zX1r6UcAdpdKQy9X-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&starting-point-node-id=1%3A610&show-proto-sidebar=1)

[![Figma prototype overview](docs/images/figma-prototype-overview.webp)](https://www.figma.com/proto/wx7wAPQ9sCoIjSqvPfNe6Q/Job-board-%E2%80%93-Saved-internships?node-id=1-680&p=f&t=zX1r6UcAdpdKQy9X-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&starting-point-node-id=1%3A610&show-proto-sidebar=1)

## Interface

Fieldnote uses a responsive, search-first layout with a focused internship listing and a separate shortlist. The interface adapts to mobile screens, supports keyboard focus, and respects reduced-motion preferences.

## Run and test

Use Node.js 20 or newer. No installation or external dependencies are required.

1. Unzip the project and open a terminal in the folder containing package.json.
2. Run `npm start` and open http://localhost:3000 in a browser. If port 3000 is already in use, stop the other server or choose another port in PowerShell, for example `$env:PORT=3001; npm start`, then open http://localhost:3001.
3. Run `npm test` in a second terminal. The built-in Node test runner uses temporary files and random ports, leaving your saved list alone.
4. To check the page, save a job, search for another company and reload. Remove the saved job and reload again. Stop the server with Ctrl+C.

## API

| Request | Result |
| --- | --- |
| GET /api/jobs?q=remote | Matching listings |
| POST /api/saved with JSON `{"jobId":"j1"}` | 200 with the job. Repeating the save keeps one copy. |
| GET /api/saved | 200 with job details in saved order |
| DELETE /api/saved/j1 | 204 even if the known job was already removed |

Invalid JSON or a missing or blank ID returns 400. An unknown job ID returns 404 with a JSON error.

## Design and next step

The server stores only IDs in `saved-jobs.json`, so a changed job description is reflected on the next load. A single process queues updates and replaces the file after writing it, preventing overlapping requests from losing changes. This demo shares one list across browsers. Next I would give each signed-in student a separate list.

## Tool assistance

The supplied server and README credited Copilot SDK in VS Code for the saved-jobs API. OpenAI ChatGPT (Codex) combined those routes with the original starter, added UTF-8 request decoding, implemented JSON storage and the responsive page, wrote the new API tests and revised this README. The starter job data, search helpers and original tests are unchanged.
