"""Flask backend and Google Gemini integration for Hackathon Copilot."""

from __future__ import annotations

import json
import logging
import os
import re
import sys
import time
from typing import Any

from dotenv import load_dotenv

# Load environment variables from .env before initializing Flask or reading config.
load_dotenv()

from flask import Flask, Response, jsonify, render_template, request
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, Field, TypeAdapter, ValidationError, create_model, field_validator

from database import delete_plan_by_id, get_history, get_plan_by_id, init_db, save_plan

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# CHANGED: gemini-flash-latest 404 de raha tha v1 endpoint pe
PRIMARY_MODEL = "gemini-4-hydrogen"
FALLBACK_MODELS = (
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite-preview",
    "gemini-3.8-flash",
    "gemini-flash-lite-latest",
)
FALLBACK_MODEL = FALLBACK_MODELS[0]
RETRY_DELAYS_SECONDS = (2, 4, 6)
MAX_IDEA_LENGTH = 4000
CODE_FENCE_RE = re.compile(
    r"^\s*```(?:json|JSON)?\s*\n?(.*?)\n?\s*```\s*$",
    re.DOTALL,
)


class TechStack(BaseModel):
    """Recommended technology stack split by architectural layer."""

    frontend: str = Field(min_length=1)
    backend: str = Field(min_length=1)
    database: str = Field(min_length=1)
    ai: str = Field(min_length=1)


class ApiEndpoint(BaseModel):
    """REST API endpoint specification."""

    method: str = Field(min_length=1)
    endpoint: str = Field(min_length=1)
    description: str = Field(min_length=1)


class DatabaseTable(BaseModel):
    """Database table definition with typed column strings."""

    table: str = Field(min_length=1)
    columns: list[str] = Field(min_length=1)


class ImplementationStep(BaseModel):
    """Actionable build step with a hackathon-friendly time estimate."""

    step: str = Field(min_length=1)
    time_estimate: str = Field(min_length=1)


class IdeaAnalysis(BaseModel):
    """Section 01: High-level concept positioning and risks."""

    summary: str = Field(min_length=1)
    target_audience: str = Field(min_length=1)
    unique_value_prop: str = Field(min_length=1)
    key_risks: list[str] = Field(min_length=1)


class ProblemValidation(BaseModel):
    """Section 02: Problem validation, pain points, and signals."""

    problem_statement: str = Field(min_length=1)
    pain_points: list[str] = Field(min_length=1)
    existing_alternatives: list[str] = Field(min_length=1)
    validation_signals: list[str] = Field(min_length=1)


class ProductRequirements(BaseModel):
    """Section 03: Functional, non-functional requirements, and metrics."""

    functional_requirements: list[str] = Field(min_length=1)
    non_functional_requirements: list[str] = Field(min_length=1)
    success_metrics: list[str] = Field(min_length=1)


class UserStory(BaseModel):
    """Section 05: Agile user story with acceptance criteria."""

    role: str = Field(min_length=1)
    goal: str = Field(min_length=1)
    benefit: str = Field(min_length=1)
    acceptance_criteria: list[str] = Field(min_length=1)


class TeamRole(BaseModel):
    """Section 12: Hackathon team role and deliverables."""

    role: str = Field(min_length=1)
    focus: str = Field(min_length=1)
    deliverables: list[str] = Field(min_length=1)


class TestCaseItem(BaseModel):
    """Section 13: Testing and QA scenario."""

    area: str = Field(min_length=1)
    scenario: str = Field(min_length=1)
    priority: str = Field(min_length=1)


class SecurityControl(BaseModel):
    """Section 14: Security control and implementation detail."""

    control: str = Field(min_length=1)
    implementation: str = Field(min_length=1)


class DeploymentPlan(BaseModel):
    """Section 15: Deployment platform, commands, and checklist."""

    platform: str = Field(min_length=1)
    build_command: str = Field(min_length=1)
    start_command: str = Field(min_length=1)
    env_vars: list[str] = Field(min_length=1)
    steps: list[str] = Field(min_length=1)


class CostItem(BaseModel):
    """Individual service line item in Section 16 cost estimation."""

    service: str = Field(min_length=1)
    tier: str = Field(min_length=1)
    estimated_cost: str = Field(min_length=1)


class CostEstimate(BaseModel):
    """Section 16: Hackathon and MVP monthly cost estimate."""

    monthly_estimate_usd: str = Field(min_length=1)
    free_tier_viable: bool
    breakdown: list[CostItem] = Field(min_length=1)


class DiagramStep(BaseModel):
    """Directed connection in the system architecture diagram."""

    source: str = Field(min_length=1)
    target: str = Field(min_length=1)
    label: str = Field(min_length=1)


ALLOWED_FIT_VALUES = ("easy", "moderate", "ambitious")
REFINE_SECTION_SCHEMAS: dict[str, Any] = {}


class HackathonPlan(BaseModel):
    """Output schema for generated hackathon project plans (backwards-compatible)."""

    features: list[str] = Field(min_length=1)
    tech_stack: TechStack
    architecture: str = Field(min_length=1)
    architecture_diagram: list[DiagramStep] = Field(default_factory=list)
    apis: list[ApiEndpoint] = Field(min_length=1)
    database_schema: list[DatabaseTable] = Field(min_length=1)
    implementation_plan: list[ImplementationStep] = Field(min_length=1)
    hackathon_fit: str = Field(min_length=1)
    hackathon_fit_reason: str = Field(min_length=1)
    idea_analysis: IdeaAnalysis | None = None
    problem_validation: ProblemValidation | None = None
    product_requirements: ProductRequirements | None = None
    user_stories: list[UserStory] = Field(default_factory=list)
    folder_structure: list[str] = Field(default_factory=list)
    team_management: list[TeamRole] = Field(default_factory=list)
    testing_qa: list[TestCaseItem] = Field(default_factory=list)
    security: list[SecurityControl] = Field(default_factory=list)
    deployment: DeploymentPlan | None = None
    cost_estimation: CostEstimate | None = None

    @field_validator("hackathon_fit")
    @classmethod
    def validate_hackathon_fit(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in ALLOWED_FIT_VALUES:
            raise ValueError(
                f"hackathon_fit must be one of {ALLOWED_FIT_VALUES}, got {value!r}"
            )
        return normalized


class HackathonBlueprintSchema(BaseModel):
    """Strict generation schema requiring all 16 blueprint sections from Gemini."""

    features: list[str] = Field(min_length=1)
    tech_stack: TechStack
    architecture: str = Field(min_length=1)
    architecture_diagram: list[DiagramStep] = Field(min_length=1)
    apis: list[ApiEndpoint] = Field(min_length=1)
    database_schema: list[DatabaseTable] = Field(min_length=1)
    implementation_plan: list[ImplementationStep] = Field(min_length=1)
    hackathon_fit: str = Field(min_length=1)
    hackathon_fit_reason: str = Field(min_length=1)
    idea_analysis: IdeaAnalysis
    problem_validation: ProblemValidation
    product_requirements: ProductRequirements
    user_stories: list[UserStory] = Field(min_length=1)
    folder_structure: list[str] = Field(min_length=1)
    team_management: list[TeamRole] = Field(min_length=1)
    testing_qa: list[TestCaseItem] = Field(min_length=1)
    security: list[SecurityControl] = Field(min_length=1)
    deployment: DeploymentPlan
    cost_estimation: CostEstimate


REFINE_SECTION_SCHEMAS.update(
    {
        "features": list[str],
        "tech_stack": TechStack,
        "architecture": str,
        "apis": list[ApiEndpoint],
        "database_schema": list[DatabaseTable],
        "implementation_plan": list[ImplementationStep],
        "idea_analysis": IdeaAnalysis,
        "problem_validation": ProblemValidation,
        "product_requirements": ProductRequirements,
        "user_stories": list[UserStory],
        "folder_structure": list[str],
        "team_management": list[TeamRole],
        "testing_qa": list[TestCaseItem],
        "security": list[SecurityControl],
        "deployment": DeploymentPlan,
        "cost_estimation": CostEstimate,
    }
)


PLAIN_ENGLISH_SYSTEM_INSTRUCTION = (
    "You are a friendly hackathon mentor helping a student developer. "
    "Always write in simple, clear, everyday English using short sentences. "
    "Avoid corporate buzzwords, complex vocabulary, or heavy academic jargon."
)


def build_plan_prompt(idea: str) -> str:
    """Build a strict prompt instructing Gemini to return simple-English JSON."""
    return f"""You are a friendly hackathon mentor helping a developer plan a simple, buildable 4-hour project.

Project idea:
\"\"\"{idea}\"\"\"

Return ONLY valid JSON (no markdown, no code fences, no commentary) matching this exact schema:
{{
  "features": ["simple core feature 1", "simple core feature 2"],
  "tech_stack": {{
    "frontend": "simple frontend tools (e.g. HTML, CSS, JavaScript)",
    "backend": "simple backend tools (e.g. Python, Flask)",
    "database": "database choice (e.g. SQLite)",
    "ai": "AI model or N/A if not needed"
  }},
  "architecture": "2-3 plain-English sentences explaining how the frontend, backend, database, and AI pass data to each other",
  "architecture_diagram": [
    {{
      "source": "User Browser",
      "target": "Flask Server",
      "label": "Sends idea"
    }},
    {{
      "source": "Flask Server",
      "target": "Gemini AI",
      "label": "Asks for plan"
    }},
    {{
      "source": "Flask Server",
      "target": "SQLite DB",
      "label": "Saves result"
    }}
  ],
  "apis": [
    {{
      "method": "GET/POST/PUT/DELETE",
      "endpoint": "/api/example",
      "description": "plain-English description of what this route does"
    }}
  ],
  "database_schema": [
    {{
      "table": "table_name",
      "columns": ["id: INTEGER PRIMARY KEY", "name: TEXT NOT NULL"]
    }}
  ],
  "implementation_plan": [
    {{
      "step": "clear, simple step to build",
      "time_estimate": "e.g. 30 min"
    }}
  ],
  "hackathon_fit": "easy | moderate | ambitious",
  "hackathon_fit_reason": "one short plain-English sentence explaining if it fits in 4 hours",
  "idea_analysis": {{
    "summary": "2 short, easy sentences explaining what the app does",
    "target_audience": "who will use this app",
    "unique_value_prop": "why users will like this app",
    "key_risks": ["simple risk 1", "simple risk 2"]
  }},
  "problem_validation": {{
    "problem_statement": "1-2 simple sentences describing the problem",
    "pain_points": ["everyday frustration 1", "everyday frustration 2"],
    "existing_alternatives": ["what people use today 1", "what people use today 2"],
    "validation_signals": ["how you know people want this 1", "signal 2"]
  }},
  "product_requirements": {{
    "functional_requirements": ["Users can do X", "App saves Y"],
    "non_functional_requirements": ["Pages load quickly", "Errors show clear messages"],
    "success_metrics": ["simple goal 1", "simple goal 2"]
  }},
  "user_stories": [
    {{
      "role": "type of user",
      "goal": "what they want to do",
      "benefit": "why it helps them",
      "acceptance_criteria": ["simple check 1", "simple check 2"]
    }}
  ],
  "folder_structure": [
    "app.py — backend server and API routes",
    "database.py — SQLite database helpers",
    "templates/index.html — main webpage",
    "static/css/style.css — page styling",
    "static/js/app.js — button clicks and API calls"
  ],
  "team_management": [
    {{
      "role": "Backend & AI Developer",
      "focus": "API routes and Gemini calls",
      "deliverables": ["Working API", "Database saving"]
    }}
  ],
  "testing_qa": [
    {{
      "area": "API / UI / Database",
      "scenario": "simple check to test before the demo",
      "priority": "P0 | P1"
    }}
  ],
  "security": [
    {{
      "control": "Keep API Keys Hidden",
      "implementation": "Store GEMINI_API_KEY in .env on the server only"
    }}
  ],
  "deployment": {{
    "platform": "Render / Railway / Fly.io",
    "build_command": "pip install -r requirements.txt",
    "start_command": "gunicorn app:app",
    "env_vars": ["GEMINI_API_KEY"],
    "steps": ["simple deploy step 1", "step 2", "step 3"]
  }},
  "cost_estimation": {{
    "monthly_estimate_usd": "$0 - $5/mo (MVP)",
    "free_tier_viable": true,
    "breakdown": [
      {{
        "service": "Gemini API / Hosting / DB",
        "tier": "Free Tier",
        "estimated_cost": "$0/mo"
      }}
    ]
  }}
}}

Guidelines:
- Write everything in simple, clear, beginner-friendly English with short sentences and everyday words.
- Avoid corporate buzzwords, complex vocabulary, or heavy technical jargon.
- Keep every item brief (3-5 items per list, 5-6 features, 4-5 APIs, 2-3 DB tables, 5-6 roadmap steps, 3 user stories, 3 team roles, 3-4 test scenarios, 3-4 security controls, 3 cost line items).
- Provide 4 to 5 simple architecture_diagram connections with short labels (2-4 words each) showing how data flows step-by-step.
- Rate hackathon_fit strictly as "easy", "moderate", or "ambitious" for a 4-hour hackathon, with a one-sentence hackathon_fit_reason.
- Ensure every required key is present and non-empty."""


def build_refine_section_prompt(
    idea: str,
    section_name: str,
    current_section: Any,
    feedback: str,
) -> str:
    """Build a focused prompt to refine a single section in plain English."""
    current_json = json.dumps(current_section, ensure_ascii=False, indent=2)
    return f"""You are a friendly hackathon mentor helping update one section of a project plan.

Original project idea:
\"\"\"{idea}\"\"\"

Section to update: "{section_name}"

Current "{section_name}" JSON value:
{current_json}

User feedback:
\"\"\"{feedback}\"\"\"

Write the updated content in simple, clear, everyday English with short sentences and no jargon.
Return ONLY valid JSON (no markdown, no code fences) with a single key "updated_value" containing the updated value for "{section_name}", keeping the exact same JSON shape and types as the current value:
{{"updated_value": ...}}"""


def strip_markdown_fences(raw_text: str) -> str:
    """Remove surrounding markdown code fences from model output if present."""
    cleaned = raw_text.strip()
    match = CODE_FENCE_RE.match(cleaned)
    if match:
        return match.group(1).strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json|JSON)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def parse_and_validate_plan(raw_text: str) -> dict[str, Any]:
    """Parse JSON from Gemini output and validate against HackathonPlan schema."""
    cleaned = strip_markdown_fences(raw_text)
    if not cleaned:
        raise ValueError("Gemini returned an empty response.")

    parsed = json.loads(cleaned)
    if not isinstance(parsed, dict):
        raise ValueError("Expected a JSON object at the top level.")

    validated = HackathonPlan.model_validate(parsed)
    return validated.model_dump()


def get_candidate_models() -> list[str]:
    """Return primary Gemini model followed by ordered fallback models."""
    primary = os.environ.get("GEMINI_MODEL", "").strip() or PRIMARY_MODEL
    models = [primary]
    for fallback in FALLBACK_MODELS:
        if fallback not in models:
            models.append(fallback)
    return models


def is_model_unavailable_error(err: genai_errors.APIError) -> bool:
    """Check whether an APIError indicates an unavailable or retired model."""
    message = (err.message or str(err)).lower()
    if err.code == 404:
        return True
    return any(
        hint in message
        for hint in ("not found", "not supported", "deprecated", "unknown model")
    )


def is_model_overloaded_error(err: genai_errors.APIError) -> bool:
    """Check whether an APIError indicates a 503 overloaded model."""
    if err.code == 503:
        return True
    status = (err.status or "").upper()
    message = (err.message or str(err)).lower()
    return status == "UNAVAILABLE" and "overload" in message


def is_rate_limit_error(err: genai_errors.APIError) -> bool:
    """Check whether an APIError indicates rate limiting or quota exhaustion (429)."""
    if err.code == 429:
        return True
    status = (err.status or "").upper()
    message = (err.message or str(err)).lower()
    return (
        status == "RESOURCE_EXHAUSTED"
        or "quota" in message
        or "rate limit" in message
    )


def ensure_api_key_present() -> str:
    """Verify GEMINI_API_KEY is configured on startup or exit gracefully."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_key_here":
        print("GEMINI_API_KEY not set in .env", file=sys.stderr)
        sys.exit(1)
    return api_key


def call_model_with_retry(
    client: genai.Client,
    model_name: str,
    prompt: str,
    config: types.GenerateContentConfig,
) -> str | None:
    """Invoke a Gemini model, retrying 503 overload errors with 2s, 4s, 6s backoff."""
    max_attempts = len(RETRY_DELAYS_SECONDS) + 1
    for attempt in range(max_attempts):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=config,
            )
            return response.text
        except genai_errors.APIError as err:
            if is_model_overloaded_error(err):
                if attempt < len(RETRY_DELAYS_SECONDS):
                    delay = RETRY_DELAYS_SECONDS[attempt]
                    logger.warning(
                        "Model %s overloaded (503); retry %d/%d in %ds.",
                        model_name,
                        attempt + 1,
                        len(RETRY_DELAYS_SECONDS),
                        delay,
                    )
                    time.sleep(delay)
                    continue
                logger.warning(
                    "Model %s remained overloaded (503) after %d retries.",
                    model_name,
                    len(RETRY_DELAYS_SECONDS),
                )
            raise
    return None


def call_gemini_structured(prompt: str, response_schema: Any) -> str:
    """Execute a structured JSON Gemini request using v1beta, retries, and fallback."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_key_here":
        logger.error("GEMINI_API_KEY not set in .env")
        raise RuntimeError("Missing API key configuration")

    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(api_version="v1beta"),
    )
    config = types.GenerateContentConfig(
        system_instruction=PLAIN_ENGLISH_SYSTEM_INSTRUCTION,
        response_mime_type="application/json",
        response_schema=response_schema,
        temperature=0.4,
        thinking_config=types.ThinkingConfig(thinking_level="low"),  # NEW: kam reasoning, faster response
    )

    models = get_candidate_models()
    last_model_error: genai_errors.APIError | None = None
    response_text: str | None = None

    for idx, model_name in enumerate(models):
        has_fallback = idx < len(models) - 1
        try:
            response_text = call_model_with_retry(client, model_name, prompt, config)
            break
        except genai_errors.APIError as err:
            if has_fallback and (
                is_model_overloaded_error(err)
                or is_model_unavailable_error(err)
                or is_rate_limit_error(err)
            ):
                logger.warning(
                    "Model %s failed (%s); falling back to %s.",
                    model_name,
                    err.code,
                    models[idx + 1],
                )
                last_model_error = err
                continue
            raise

    if response_text is None:
        if last_model_error is not None:
            raise last_model_error
        raise RuntimeError("No Gemini model response was received.")

    return response_text


def generate_plan_from_gemini(idea: str) -> dict[str, Any]:
    """Call Google Gemini API and return a validated HackathonPlan dictionary."""
    prompt = build_plan_prompt(idea)
    response_text = call_gemini_structured(prompt, HackathonBlueprintSchema)
    return parse_and_validate_plan(response_text)


def parse_and_validate_section(section_name: str, raw_text: str) -> Any:
    """Parse JSON from Gemini output and validate against the section's sub-model."""
    cleaned = strip_markdown_fences(raw_text)
    if not cleaned:
        raise ValueError("Gemini returned an empty response.")

    parsed = json.loads(cleaned)
    candidate = (
        parsed["updated_value"]
        if isinstance(parsed, dict) and set(parsed.keys()) == {"updated_value"}
        else parsed
    )

    schema = REFINE_SECTION_SCHEMAS[section_name]
    adapter = TypeAdapter(schema)
    validated = adapter.validate_python(candidate)

    if isinstance(validated, str) and not validated.strip():
        raise ValueError("Refined section string cannot be empty.")
    if isinstance(validated, list) and len(validated) == 0:
        raise ValueError("Refined section list cannot be empty.")

    return adapter.dump_python(validated)


def refine_section_with_gemini(
    idea: str,
    section_name: str,
    current_section: Any,
    feedback: str,
) -> Any:
    """Refine a single blueprint section via Gemini and validate its schema."""
    prompt = build_refine_section_prompt(idea, section_name, current_section, feedback)
    schema = REFINE_SECTION_SCHEMAS[section_name]
    # Wrap section schema in an OBJECT BaseModel so v1beta structured output works for str/list[str] too.
    wrapper_model = create_model(
        f"Refined_{section_name}",
        updated_value=(schema, ...),
    )
    response_text = call_gemini_structured(prompt, wrapper_model)
    return parse_and_validate_section(section_name, response_text)


def format_antigravity_prompt(idea: str, plan: dict[str, Any]) -> str:
    """Deterministically format a HackathonPlan into a build prompt for Antigravity IDE."""
    tech_stack = plan.get("tech_stack") or {}
    features = plan.get("features") or []
    architecture = str(plan.get("architecture") or "").strip()
    apis = plan.get("apis") or []
    schema = plan.get("database_schema") or []
    steps = plan.get("implementation_plan") or []

    feature_lines = "\n".join(f"- {item}" for item in features) or "- Core MVP workflow"
    api_lines = (
        "\n".join(
            f"- {str(api.get('method', 'GET')).upper()} {api.get('endpoint', '/api')} — {api.get('description', '')}"
            for api in apis
        )
        or "- GET /api/health — Health check"
    )
    schema_lines = (
        "\n".join(
            f"{tbl.get('table', 'table')}: {', '.join(tbl.get('columns') or [])}"
            for tbl in schema
        )
        or "records: id INTEGER PRIMARY KEY"
    )
    step_lines = (
        "\n".join(
            f"{idx}. {entry.get('step', '')} ({entry.get('time_estimate', 'TBD')})"
            for idx, entry in enumerate(steps, start=1)
        )
        or "1. Scaffold project and wire core endpoints (30 min)"
    )

    clean_idea = idea.strip().rstrip(".")
    return (
        f"Build a web app that {clean_idea}.\n\n"
        "TECHNICAL REQUIREMENTS:\n"
        f"- Frontend: {tech_stack.get('frontend', 'HTML5, CSS3, JavaScript')}\n"
        f"- Backend: {tech_stack.get('backend', 'Python, Flask')}\n"
        f"- Database: {tech_stack.get('database', 'SQLite')}\n"
        f"- AI: {tech_stack.get('ai', 'N/A')}\n\n"
        "FEATURES:\n"
        f"{feature_lines}\n\n"
        "ARCHITECTURE:\n"
        f"{architecture}\n\n"
        "API ENDPOINTS:\n"
        f"{api_lines}\n\n"
        "DATABASE SCHEMA:\n"
        f"{schema_lines}\n\n"
        "IMPLEMENTATION PLAN:\n"
        f"{step_lines}\n\n"
        "Generate the full working code for all necessary files."
    )


def format_plan_markdown(idea: str, plan: dict[str, Any]) -> str:
    """Format a saved HackathonPlan into clean downloadable Markdown."""
    tech_stack = plan.get("tech_stack") or {}
    features = plan.get("features") or []
    architecture = str(plan.get("architecture") or "").strip()
    apis = plan.get("apis") or []
    schema = plan.get("database_schema") or []
    steps = plan.get("implementation_plan") or []

    sections: list[str] = [f"# Hackathon Blueprint\n\n**Idea:** {idea.strip()}"]

    fit = plan.get("hackathon_fit")
    fit_reason = plan.get("hackathon_fit_reason")
    if fit:
        fit_line = f"## Hackathon Fit\n\n- **Rating:** {str(fit).capitalize()}"
        if fit_reason:
            fit_line += f"\n- **Reason:** {fit_reason}"
        sections.append(fit_line)

    sections.append(
        "## Technical Stack\n\n"
        f"- **Frontend:** {tech_stack.get('frontend', 'N/A')}\n"
        f"- **Backend:** {tech_stack.get('backend', 'N/A')}\n"
        f"- **Database:** {tech_stack.get('database', 'N/A')}\n"
        f"- **AI:** {tech_stack.get('ai', 'N/A')}"
    )

    feature_md = "\n".join(f"- {item}" for item in features) or "- None listed"
    sections.append(f"## Features\n\n{feature_md}")

    arch_section = f"## Architecture\n\n{architecture}"
    diagram_steps = plan.get("architecture_diagram") or []
    if diagram_steps:
        mermaid_lines = ["```mermaid", "flowchart LR"]
        for step in diagram_steps:
            src = str(step.get("source", "Client")).replace('"', "'")
            dst = str(step.get("target", "Server")).replace('"', "'")
            lbl = str(step.get("label", "calls")).replace('"', "'")
            mermaid_lines.append(f'  "{src}" -->|"{lbl}"| "{dst}"')
        mermaid_lines.append("```")
        arch_section += "\n\n" + "\n".join(mermaid_lines)
    sections.append(arch_section)

    api_md = (
        "\n".join(
            f"- `{str(api.get('method', 'GET')).upper()} {api.get('endpoint', '/api')}` — {api.get('description', '')}"
            for api in apis
        )
        or "- None listed"
    )
    sections.append(f"## API Endpoints\n\n{api_md}")

    schema_md = (
        "\n".join(
            f"- **{tbl.get('table', 'table')}**: `{'`, `'.join(tbl.get('columns') or [])}`"
            for tbl in schema
        )
        or "- None listed"
    )
    sections.append(f"## Database Schema\n\n{schema_md}")

    steps_md = (
        "\n".join(
            f"{idx}. {entry.get('step', '')} *({entry.get('time_estimate', 'TBD')})*"
            for idx, entry in enumerate(steps, start=1)
        )
        or "1. None listed"
    )
    sections.append(f"## Implementation Plan\n\n{steps_md}")

    idea_analysis = plan.get("idea_analysis")
    if isinstance(idea_analysis, dict):
        risks = "\n".join(f"- {r}" for r in (idea_analysis.get("key_risks") or []))
        sections.append(
            "## Idea Analysis\n\n"
            f"- **Summary:** {idea_analysis.get('summary', '')}\n"
            f"- **Target Audience:** {idea_analysis.get('target_audience', '')}\n"
            f"- **Value Proposition:** {idea_analysis.get('unique_value_prop', '')}\n"
            f"**Key Risks:**\n{risks}"
        )

    problem = plan.get("problem_validation")
    if isinstance(problem, dict):
        pains = "\n".join(f"- {p}" for p in (problem.get("pain_points") or []))
        sections.append(
            "## Problem Validation\n\n"
            f"{problem.get('problem_statement', '')}\n\n**Pain Points:**\n{pains}"
        )

    reqs = plan.get("product_requirements")
    if isinstance(reqs, dict):
        fr = "\n".join(f"- {r}" for r in (reqs.get("functional_requirements") or []))
        nfr = "\n".join(f"- {r}" for r in (reqs.get("non_functional_requirements") or []))
        sections.append(f"## Product Requirements\n\n**Functional:**\n{fr}\n\n**Non-Functional:**\n{nfr}")

    stories = plan.get("user_stories") or []
    if stories:
        story_md = "\n".join(
            f"- As a **{s.get('role', 'user')}**, I want to {s.get('goal', '')} so that {s.get('benefit', '')}."
            for s in stories
        )
        sections.append(f"## User Stories\n\n{story_md}")

    folders = plan.get("folder_structure") or []
    if folders:
        folder_md = "\n".join(folders)
        sections.append(f"## Folder Structure\n\n```text\n{folder_md}\n```")

    team = plan.get("team_management") or []
    if team:
        team_md = "\n".join(
            f"- **{t.get('role', '')}** ({t.get('focus', '')}): {', '.join(t.get('deliverables') or [])}"
            for t in team
        )
        sections.append(f"## Team Management\n\n{team_md}")

    tests = plan.get("testing_qa") or []
    if tests:
        tests_md = "\n".join(
            f"- **[{t.get('priority', 'P1')}] {t.get('area', '')}**: {t.get('scenario', '')}"
            for t in tests
        )
        sections.append(f"## Testing & QA\n\n{tests_md}")

    sec = plan.get("security") or []
    if sec:
        sec_md = "\n".join(
            f"- **{s.get('control', '')}**: {s.get('implementation', '')}"
            for s in sec
        )
        sections.append(f"## Security\n\n{sec_md}")

    deploy = plan.get("deployment")
    if isinstance(deploy, dict):
        sections.append(
            "## Deployment\n\n"
            f"- **Platform:** {deploy.get('platform', '')}\n"
            f"- **Build:** `{deploy.get('build_command', '')}`\n"
            f"- **Start:** `{deploy.get('start_command', '')}`\n"
            f"- **Env Vars:** {', '.join(deploy.get('env_vars') or [])}"
        )

    cost = plan.get("cost_estimation")
    if isinstance(cost, dict):
        breakdown = "\n".join(
            f"- **{c.get('service', '')}** ({c.get('tier', '')}): {c.get('estimated_cost', '')}"
            for c in (cost.get("breakdown") or [])
        )
        sections.append(
            "## Cost Estimation\n\n"
            f"- **Estimated Monthly Cost:** {cost.get('monthly_estimate_usd', '')}\n"
            f"{breakdown}"
        )

    return "\n\n".join(sections) + "\n"


def _gemini_error_response(err: Exception, generic_msg: str):
    """Map Gemini/validation errors to safe, non-leaking JSON HTTP responses."""
    if isinstance(err, genai_errors.APIError):
        logger.exception("Gemini API error (%s)", getattr(err, "code", "unknown"))
        if is_model_overloaded_error(err):
            return (
                jsonify(
                    {
                        "error": (
                            "The AI service is temporarily overloaded. "
                            "Please try again in a few moments."
                        )
                    }
                ),
                503,
            )
        if is_rate_limit_error(err):
            return (
                jsonify(
                    {
                        "error": (
                            "Gemini API rate limit or daily quota reached. "
                            "Please wait a moment and try again, or check your API quota."
                        )
                    }
                ),
                429,
            )
        return jsonify({"error": generic_msg}), 502

    if isinstance(err, (json.JSONDecodeError, ValidationError, ValueError)):
        logger.exception("Invalid JSON returned by Gemini")
        return jsonify({"error": generic_msg}), 502

    logger.exception("Unexpected error during Gemini request")
    return jsonify({"error": generic_msg}), 500


def create_app(check_api_key: bool = True) -> Flask:
    """Create and configure the Flask application."""
    if check_api_key:
        ensure_api_key_present()

    flask_app = Flask(__name__)
    init_db()

    @flask_app.errorhandler(500)
    def handle_internal_error(err: Exception):
        logger.exception("Unhandled internal server error: %s", err)
        return jsonify({"error": "Internal server error"}), 500

    @flask_app.route("/", methods=["GET"])
    def index():
        base_dir = os.path.dirname(os.path.abspath(__file__))
        try:
            asset_v = int(
                max(
                    os.path.getmtime(os.path.join(base_dir, "static", "js", "app.js")),
                    os.path.getmtime(os.path.join(base_dir, "static", "css", "style.css")),
                )
            )
        except OSError:
            asset_v = 1
        return render_template("index.html", asset_v=asset_v)

    @flask_app.route("/favicon.ico", methods=["GET"])
    def favicon():
        return Response(status=204)

    @flask_app.route("/api/generate-plan", methods=["POST"])
    def api_generate_plan():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"error": "Request body must be valid JSON."}), 400

        raw_idea = payload.get("idea")
        if not isinstance(raw_idea, str):
            return jsonify({"error": "Field 'idea' must be a string."}), 400

        idea = raw_idea.strip()
        if not idea:
            return jsonify({"error": "Please enter a hackathon project idea first."}), 400

        if len(idea) > MAX_IDEA_LENGTH:
            return (
                jsonify(
                    {
                        "error": (
                            f"Project idea is too long ({len(idea)} characters). "
                            f"Please keep it under {MAX_IDEA_LENGTH} characters."
                        )
                    }
                ),
                400,
            )

        try:
            plan = generate_plan_from_gemini(idea)
        except Exception as err:
            return _gemini_error_response(err, "Failed to generate plan, try again")

        try:
            save_plan(idea, plan)
        except Exception:
            logger.exception("Failed to save generated plan to SQLite")
            return jsonify({"error": "Failed to generate plan, try again"}), 500

        return jsonify(plan), 200

    @flask_app.route("/api/refine-section", methods=["POST"])
    def api_refine_section():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"error": "Request body must be valid JSON."}), 400

        idea = payload.get("idea")
        section_name = payload.get("section_name")
        current_section = payload.get("current_section")
        feedback = payload.get("feedback")

        if not isinstance(idea, str) or not idea.strip():
            return jsonify({"error": "Field 'idea' must be a non-empty string."}), 400
        if not isinstance(section_name, str) or section_name not in REFINE_SECTION_SCHEMAS:
            return jsonify({"error": "Invalid section_name provided."}), 400
        if current_section is None:
            return jsonify({"error": "Field 'current_section' is required."}), 400
        if not isinstance(feedback, str) or not feedback.strip():
            return jsonify({"error": "Please enter refinement feedback."}), 400
        if len(feedback.strip()) > 1000:
            return jsonify({"error": "Refinement feedback must be under 1000 characters."}), 400

        try:
            updated_value = refine_section_with_gemini(
                idea.strip(),
                section_name,
                current_section,
                feedback.strip(),
            )
        except Exception as err:
            return _gemini_error_response(err, "Failed to refine section, try again")

        return jsonify({"section_name": section_name, "updated_value": updated_value}), 200

    @flask_app.route("/api/generate-antigravity-prompt", methods=["POST"])
    def api_generate_antigravity_prompt():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"error": "Request body must be valid JSON."}), 400

        idea = payload.get("idea")
        plan = payload.get("plan")
        if not isinstance(idea, str) or not idea.strip():
            return jsonify({"error": "Field 'idea' must be a non-empty string."}), 400
        if not isinstance(plan, dict):
            return jsonify({"error": "Field 'plan' must be a JSON object."}), 400

        prompt_text = format_antigravity_prompt(idea.strip(), plan)
        return jsonify({"prompt_text": prompt_text}), 200

    @flask_app.route("/api/export/<int:plan_id>", methods=["GET"])
    def api_export_plan(plan_id: int):
        try:
            record = get_plan_by_id(plan_id)
        except Exception:
            logger.exception("Failed to export plan %s", plan_id)
            return jsonify({"error": "Failed to export plan"}), 500

        if record is None:
            return jsonify({"error": "Saved plan not found."}), 404

        try:
            parsed = json.loads(record["response_json"])
        except json.JSONDecodeError:
            logger.exception("Stored plan JSON is corrupted for export id=%s", plan_id)
            return jsonify({"error": "Failed to export plan"}), 500

        markdown_text = format_plan_markdown(record["idea"], parsed)
        return Response(
            markdown_text,
            status=200,
            mimetype="text/markdown",
            headers={"Content-Disposition": "attachment; filename=plan.md"},
        )

    @flask_app.route("/api/history", methods=["GET"])
    def api_history():
        try:
            plans = get_history(limit=10)
            return jsonify(plans), 200
        except Exception:
            logger.exception("Failed to read plan history")
            return jsonify({"error": "Failed to load history"}), 500

    @flask_app.route("/api/history/<int:plan_id>", methods=["GET"])
    def api_history_detail(plan_id: int):
        try:
            record = get_plan_by_id(plan_id)
        except Exception:
            logger.exception("Failed to read plan %s", plan_id)
            return jsonify({"error": "Failed to load saved plan"}), 500

        if record is None:
            return jsonify({"error": "Saved plan not found."}), 404

        try:
            parsed = json.loads(record["response_json"])
        except json.JSONDecodeError:
            logger.exception("Stored plan JSON is corrupted for id=%s", plan_id)
            return jsonify({"error": "Failed to load saved plan"}), 500

        return jsonify(parsed), 200

    @flask_app.route("/api/history/<int:plan_id>", methods=["DELETE"])
    def api_history_delete(plan_id: int):
        try:
            deleted = delete_plan_by_id(plan_id)
        except Exception:
            logger.exception("Failed to delete plan %s", plan_id)
            return jsonify({"error": "Failed to delete saved plan"}), 500

        if not deleted:
            return jsonify({"error": "Saved plan not found."}), 404

        return jsonify({"deleted": True, "id": plan_id}), 200

    return flask_app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True, port=5001)