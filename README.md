# AXIS AI — Work in motion
Development MVP based on the supplied AXIS SDD and SRS. Original editorial landing page, React workspace and FastAPI API. Local single-user prototype, not safe for public deployment.

## Run on Fedora
Terminal 1:
```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# edit .env with your own API key if using generative features
uvicorn main:app --reload
```
Terminal 2:
```sh
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. API docs: http://127.0.0.1:8000/docs. For image OCR install `sudo dnf install tesseract`. MongoDB is optional: set MONGO_URI to your own database; otherwise task JSON is stored locally. Do not commit .env or data. API calls can incur charges and uploaded text is sent to the configured LLM for generative tasks. Use non-sensitive test data.

## Try
Upload sample.csv in Spreadsheet or Dashboard; run, review, approve, export. Compare two TXT files. OCR a clear image. With API key, ask Document to draft a report, or Workflow to summarize the sample spreadsheet and prepare a presentation. Voice uses browser speech recognition where supported. Exports are basic editable Office files, not live Microsoft 365 integration. Spreadsheet export includes first 1000 rows; charts show column totals. Spreadsheet mode does not interpret arbitrary instructions yet.

## Remaining engineering (suggested team split, not an existing assignment)
- Frontend/integration: refine scroll choreography, responsive workspace, accessible controls, authentication screens, API progress streaming, revision workflow, testing. Suggested owner: Karthik, based on frontend interest.
- Agent engine: implement LangGraph/CrewAI planner with structured tool calls, dependency graph, retries, validation, genuine multi-agent collaboration.
- Office intelligence: improve document formatting, spreadsheet formulas/anomalies, dashboard choices, slide layouts and speaker notes, OCR tables and handwriting, semantic comparison.
- Data/security: MongoDB user/task ownership, authentication, authorization, vector retrieval with citations, privacy masking, personalization, retention, deployment.

## SDD coverage
1 UI: implemented; 2 input: partial; 3 planning and 4 orchestration: fixed routing only; 5 document: LLM-assisted; 6 spreadsheet: descriptive statistics; 7 dashboard: totals chart; 8 presentation: basic export; 9 comparison: textual diff; 10 RAG: direct source context only, no vector retrieval; 11 validation: nonempty check and operation log only; 12 review: approval gate, revision requires new task; 13 history: JSON or MongoDB; 14 export: basic DOCX/XLSX/PPTX; 15 authentication: not implemented. Multilingual, privacy masking, anomaly detection, formula generation and personalization remain future work. No production security claims.

## Workspace update
- `/app/input`: dedicated Input Studio for text, browser speech recognition, multiple attachments, and task destination selection. Draft stays in memory while switching tabs.
- `/app/workflow`: Agentic Workflow tab; existing routing, spreadsheet analysis, LLM generation, review and exports. The four-stage strip is a conceptual flow, not live execution telemetry. Genuine autonomous multi-agent orchestration is still pending.
- `/app/knowledge`: Knowledge Hub with persistent add/list/remove sources and keyword-ranked excerpt retrieval. This is a local lexical retrieval prototype, not vector RAG. Extracted text is stored in `backend/data/knowledge`; no authentication or user isolation. Do not use sensitive files or expose publicly. Generative answers require the configured LLM key.
- Fedora fish shell: `source .venv/bin/activate.fish` (bash/zsh use `source .venv/bin/activate`).

## Redesigned workspace
`/app` opens the dashboard overview. The sidebar retains all original tools and adds Voice Assistant, Task History, AI Insights (counts from the most recent 30 tasks), and Settings (configuration guidance only). Dashboard Builder remains a separate spreadsheet chart tool. The overview composer and Voice Assistant send tasks to the existing Workflow endpoint. The original homepage and backend are unchanged. On narrow screens use the menu button to open the sidebar. JSX syntax was checked; full Vite/browser and live API tests remain necessary.

## Document API integration
The backend includes the document generation, extraction, refinement and translation endpoints from [Evlinsara/Axis_AI](https://github.com/Evlinsara/Axis_AI). Set `GEMINI_API_KEY` in `backend/.env` to use the three generative endpoints; `GEMINI_MODEL` can override the default model. PDF/DOCX extraction works without a key and accepts files up to 10 MB. Existing workflow features continue to use `OPENAI_API_KEY`. The existing frontend uses the task API; the new document endpoints are available through `/docs` and are not yet wired into its interface.
