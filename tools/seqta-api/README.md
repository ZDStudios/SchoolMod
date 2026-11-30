# SEQTA API notes and helpers

Research into SEQTA Learn's JSON API, used by the SchoolMod desktop app and handy for anyone building on SEQTA.

| File | What it does |
|---|---|
| [`SEQTA-API-DOCS.md`](SEQTA-API-DOCS.md) | Endpoints, request bodies and response shapes |
| `seqta_mcp.py` | MCP server that lets AI tools read your SEQTA data (refreshes its session every 10 min) |
| `fetch-session.py` | Signs in through Microsoft SSO and prints your `JSESSIONID` |
| `fetch-info.py` | Fetches SEQTA data by command (`python fetch-info.py <command>`) and saves it as JSON |
| `info-fetch.py` | Given a `JSESSIONID`, prints your user details |
| `image-fetch.py` | Given a `JSESSIONID`, downloads your student photo |

These only read your own data, using your own login.

> [!WARNING]
> `seqta_mcp.py` and `fetch-info.py` have placeholder `SEQTA_EMAIL` / `SEQTA_PASSWORD` lines.
> Fill them in **on your computer only** and never commit them. This repo is public.

**Two corrections to the docs**, found while building SchoolMod:

- Course lesson content: in `/seqta/student/load/courses`, each week in `d` has an `n` field. That's an **index into `w`** (the lesson content), not a note. Lesson bodies are in `w[n][i].o` (older lessons) or, when `o` is empty, in the Lexical editor modules at `document.contents → modules[].content.html`.
- Report PDFs are **not** served by `/seqta/student/files/stream` (it returns HTTP 500 for report ids). Use `/seqta/student/load/file?type=report&file=<uuid>`.
