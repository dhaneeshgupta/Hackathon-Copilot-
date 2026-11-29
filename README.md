# Hackathon Copilot

**Hackathon Copilot** is an AI architecture and execution planner built with **Flask**, **SQLite**, and **Google Gemini**. Enter any hackathon idea and it generates a structured, plain-English 16-module engineering blueprint—complete with a 4-hour feasibility rating, interactive SVG architecture diagrams, REST API specs, SQLite schema, build roadmap, and exportable IDE prompts.

---

## Key Features

- **Structured Blueprint Generation (`POST /api/generate-plan`)**
  - Uses Google Gemini (`gemini-4-hydrogen` with automatic fallback to `gemini-3.8-flash` and exponential `503` backoff retries of `2s / 4s / 6s`) with Pydantic schema validation.
  - Evaluates **4-hour hackathon feasibility** (`Easy Fit`, `Moderate`, or `Ambitious`) with a short rationale tooltip.
  - Displays a stepped **Agent Task List** loading sequence while generating.

- **Dashboard Artifact Cards & KPI Strip**
  - Six core artifact cards: **Features**, **Tech Stack**, **System Architecture**, **API Endpoints**, **Database Schema**, and **Implementation Plan**.
  - Live KPI strip showing total modules (`16 / 16`), feature count, API route count, and roadmap progress percentage synced with interactive checkboxes (`localStorage`).

- **Interactive SVG Architecture Diagrams**
  - **Compact Diagram** inside the Dashboard System Architecture card with per-step lanes.
  - **Full Sequence Diagram** inside the **System Architecture** module view showing component columns, lifelines, self-loops, and clickable step trace highlighting.

- **Inline Section Refinement (`POST /api/refine-section`)**
  - Refine any of the 16 blueprint sections individually with natural-language feedback without creating duplicate history rows.

- **16 Collapsible Blueprint Modules**
  - **Discovery & Product**: Idea Analysis, Problem Validation, Product Requirements, Feature Planning, User Stories
  - **Engineering & System**: Tech Stack, System Architecture, Database Design, API Documentation, Folder Structure
  - **Execution & Team**: Development Roadmap, Team Management, Testing & QA
  - **Ops & Launch**: Security, Deployment, Cost Estimation

- **Persistence & Export**
  - **Agent Inbox & My Projects**: SQLite-backed history (`plans` table) for searching and reloading saved blueprints.
  - **Antigravity IDE Prompt (`POST /api/generate-antigravity-prompt`)**: Deterministic build prompt ready to copy and paste.
  - **Markdown Export (`GET /api/export/<plan_id>`)**: Downloads the full blueprint as `plan.md`.
  - **Quick Exports**: Copy/download JSON, copy SQL DDL statements, or copy the recommended folder tree.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Python, Flask (`3.1.3`), Pydantic (`2.14.4`), `google-genai` (`3.6.1`), `python-dotenv` |
| **Database** | SQLite (`hackathon_copilot.db` via `database.py`) |
| **Frontend** | Vanilla JavaScript (`static/js/app.js`), Jinja HTML (`templates/index.html`), Custom Dark SaaS CSS + Bootstrap 5.3.3 utilities (`static/css/style.css`) |

---

## Project Structure

```text
Hackathon Copilot/
├── app.py                   # Flask routes, Pydantic schemas, Gemini client & retries
├── database.py              # SQLite connection, schema init, history CRUD helpers
├── requirements.txt         # Python dependencies
├── .env.example             # Environment template (copy to .env)
├── .gitignore               # Excludes .env, .venv/, __pycache__/, and *.db
├── templates/
│   └── index.html           # App shell, collapsible sidebar, Dashboard & module views
└── static/
    ├── css/
    │   └── style.css        # Dark SaaS theme, card styles, SVG diagram styling
    └── js/
        └── app.js           # Client state, DOM rendering, SVG diagram builder, exports
```

---

## Local Setup & Run

1. **Create and activate a virtual environment**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure your Gemini API key**
   Create a `.env` file in the project root (never commit `.env` — it is ignored by `.gitignore`):
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

4. **Start the server**
   ```bash
   python app.py
   ```
   Optional environment variables:
   - `PORT` (defaults to `5000`)
   - `FLASK_DEBUG=1` to enable Flask debug mode
   - `DATABASE_PATH` to customize the SQLite file location

5. Open `http://127.0.0.1:5000` in your browser.

---

## API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/` | Render the Hackathon Copilot single-page workspace |
| `POST` | `/api/generate-plan` | Generate a structured 16-section blueprint from `{ "idea": "..." }` and save to SQLite |
| `POST` | `/api/refine-section` | Refine one section in place via `{ "idea", "section_name", "current_section", "feedback" }` |
| `POST` | `/api/generate-antigravity-prompt` | Format `{ "idea", "plan" }` into an Antigravity IDE build prompt |
| `GET` | `/api/export/<plan_id>` | Download a saved blueprint as `plan.md` (`text/markdown`) |
| `GET` | `/api/history` | List up to the 10 most recent saved blueprints |
| `GET` | `/api/history/<plan_id>` | Retrieve full saved blueprint JSON by ID |
