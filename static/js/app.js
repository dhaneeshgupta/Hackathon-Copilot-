/**
 * Hackathon Copilot — Client Controller
 * Handles prompt submission, skeleton shimmer states, 6-card DOM rendering,
 * copy-to-clipboard, and SQLite-backed collapsible history accordion.
 */

(() => {
  'use strict';

  const MAX_CHARS = 4000;
  const AGENT_TASKS = [
    'Analyzing idea...',
    'Designing architecture...',
    'Mapping API routes...',
    'Defining database schema...',
    'Building implementation roadmap...',
  ];

  const MODULES_META = [
    { key: 'idea_analysis', category: 'Discovery & Product', title: 'Idea Analysis', subtitle: 'Executive summary, target audience, differentiator, and hackathon fit.' },
    { key: 'problem_validation', category: 'Discovery & Product', title: 'Problem Validation', subtitle: 'Core pain points, existing alternatives, and validation signals.' },
    { key: 'product_requirements', category: 'Discovery & Product', title: 'Product Requirements', subtitle: 'Functional requirements, non-functional goals, and success metrics.' },
    { key: 'features', category: 'Discovery & Product', title: 'Feature Planning', subtitle: 'Interactive MVP scope checklist you can track and refine.' },
    { key: 'user_stories', category: 'Discovery & Product', title: 'User Stories', subtitle: 'User-centric flows with concrete acceptance criteria.' },
    { key: 'tech_stack', category: 'Engineering & System', title: 'Tech Stack', subtitle: 'Recommended technologies across frontend, backend, database, and AI.' },
    { key: 'architecture', category: 'Engineering & System', title: 'System Architecture', subtitle: 'End-to-end component topology and request data flow.' },
    { key: 'database_schema', category: 'Engineering & System', title: 'Database Design', subtitle: 'Tables, typed columns, and ready-to-run SQL DDL.' },
    { key: 'apis', category: 'Engineering & System', title: 'API Documentation', subtitle: 'Filterable REST routes with method badges and curl previews.' },
    { key: 'folder_structure', category: 'Engineering & System', title: 'Folder Structure', subtitle: 'Clean codebase layout ready for rapid hackathon iteration.' },
    { key: 'implementation_plan', category: 'Execution & Team', title: 'Development Roadmap', subtitle: 'Interactive build timeline with live completion tracking.' },
    { key: 'team_management', category: 'Execution & Team', title: 'Team Management', subtitle: 'Role split, focus areas, and clear ownership deliverables.' },
    { key: 'testing_qa', category: 'Execution & Team', title: 'Testing & QA', subtitle: 'Interactive pre-demo test scenarios and pass tracker.' },
    { key: 'security', category: 'Ops & Launch', title: 'Security', subtitle: 'Interactive security checklist covering secrets, validation, and API safety.' },
    { key: 'deployment', category: 'Ops & Launch', title: 'Deployment', subtitle: 'Hosting target, build/start commands, env vars, and launch steps.' },
    { key: 'cost_estimation', category: 'Ops & Launch', title: 'Cost Estimation', subtitle: 'Free-tier viability and itemized monthly cost projection.' },
  ];

  const state = {
    isGenerating: false,
    lastIdea: '',
    currentPlan: null,
    activeHistoryId: null,
    activeView: 'dashboard',
    activeApiMethodFilter: 'ALL',
    historyItems: [],
    planCache: new Map(),
    taskIntervalId: null,
  };

  // DOM References
  const appSidebar = document.getElementById('app-sidebar');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
  const sidebarProjectsCount = document.getElementById('sidebar-projects-count');
  const navActiveProjectLabel = document.getElementById('nav-active-project-label');

  const viewDashboard = document.getElementById('view-dashboard');
  const viewProjects = document.getElementById('view-projects');
  const viewModule = document.getElementById('view-module');
  const viewExport = document.getElementById('view-export');

  const kpiFeatures = document.getElementById('kpi-features');
  const kpiApis = document.getElementById('kpi-apis');
  const kpiRoadmapProgress = document.getElementById('kpi-roadmap-progress');

  const projectsSearchInput = document.getElementById('projects-search-input');
  const projectsGrid = document.getElementById('projects-grid');

  const moduleEmptyState = document.getElementById('module-empty-state');
  const moduleActiveShell = document.getElementById('module-active-shell');
  const moduleEyebrow = document.getElementById('module-eyebrow');
  const moduleTitle = document.getElementById('module-title');
  const moduleSubtitle = document.getElementById('module-subtitle');
  const modulePrevBtn = document.getElementById('module-prev-btn');
  const moduleNextBtn = document.getElementById('module-next-btn');
  const moduleRefineToggle = document.getElementById('module-refine-toggle');
  const moduleRefineForm = document.getElementById('module-refine-form');
  const moduleRefineInput = document.getElementById('module-refine-input');
  const moduleRefineError = document.getElementById('module-refine-error');
  const moduleRefineCancel = document.getElementById('module-refine-cancel');
  const moduleRefineApply = document.getElementById('module-refine-apply');
  const moduleRefineSpinner = document.getElementById('module-refine-spinner');
  const moduleRefineApplyLabel = document.getElementById('module-refine-apply-label');
  const moduleViewBody = document.getElementById('module-view-body');

  const exportEmptyState = document.getElementById('export-empty-state');
  const exportGrid = document.getElementById('export-grid');
  const exportMdAction = document.getElementById('export-md-action');
  const exportAntigravityAction = document.getElementById('export-antigravity-action');
  const exportCopyJsonAction = document.getElementById('export-copy-json-action');
  const exportDlJsonAction = document.getElementById('export-dl-json-action');
  const exportCopySqlAction = document.getElementById('export-copy-sql-action');
  const exportCopyTreeAction = document.getElementById('export-copy-tree-action');
  const exportPreviewPanel = document.getElementById('export-preview-panel');
  const exportPreviewTitle = document.getElementById('export-preview-title');
  const exportPreviewTextarea = document.getElementById('export-preview-textarea');
  const exportPreviewClose = document.getElementById('export-preview-close');

  // DOM References
  const form = document.getElementById('plan-form');
  const ideaInput = document.getElementById('idea-input');
  const charCounter = document.getElementById('char-counter');
  const generateBtn = document.getElementById('generate-btn');
  const generateBtnLabel = document.getElementById('generate-btn-label');

  const errorSection = document.getElementById('error-section');
  const errorTitleEl = document.getElementById('error-title');
  const errorMessageEl = document.getElementById('error-message');
  const retryBtn = document.getElementById('retry-btn');
  const dismissErrorBtn = document.getElementById('dismiss-error-btn');

  const loadingSection = document.getElementById('loading-section');
  const agentTaskList = document.getElementById('agent-task-list');
  const resultsSection = document.getElementById('results-section');
  const resultsGrid = document.getElementById('results-grid');
  const activeIdeaTitle = document.getElementById('active-idea-title');
  const feasibilityBadge = document.getElementById('feasibility-badge');
  const generatePromptBtn = document.getElementById('generate-prompt-btn');
  const generatePromptLabel = document.getElementById('generate-prompt-label');
  const downloadMdBtn = document.getElementById('download-md-btn');
  const copyJsonBtn = document.getElementById('copy-json-btn');
  const copyJsonLabel = document.getElementById('copy-json-label');
  const promptPanel = document.getElementById('antigravity-prompt-panel');
  const promptTextarea = document.getElementById('antigravity-prompt-textarea');
  const copyPromptBtn = document.getElementById('copy-prompt-btn');
  const copyPromptLabel = document.getElementById('copy-prompt-label');
  const closePromptPanelBtn = document.getElementById('close-prompt-panel-btn');

  // Card bodies & badges
  const featuresCount = document.getElementById('features-count');
  const featuresBody = document.getElementById('card-features-body');
  const techStackBody = document.getElementById('card-tech-stack-body');
  const architectureBody = document.getElementById('card-architecture-body');
  const apisCount = document.getElementById('apis-count');
  const apisBody = document.getElementById('card-apis-body');
  const schemaCount = document.getElementById('schema-count');
  const databaseBody = document.getElementById('card-database-body');
  const planTotalTime = document.getElementById('plan-total-time');
  const planBody = document.getElementById('card-plan-body');

  // History controls
  const navHistoryJump = document.getElementById('nav-history-jump');
  const navHistoryCount = document.getElementById('nav-history-count');
  const historySection = document.getElementById('history-section');
  const historyAccordion = document.getElementById('history-accordion');
  const historyToggle = document.getElementById('history-toggle');
  const historyPanel = document.getElementById('history-panel');
  const historyBadgeCount = document.getElementById('history-badge-count');
  const historyList = document.getElementById('history-list');

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */

  function createEl(tag, className, textContent) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (textContent !== undefined && textContent !== null) {
      el.textContent = String(textContent);
    }
    return el;
  }

  function updateCharCounter() {
    const len = ideaInput.value.length;
    charCounter.textContent = `${len} / ${MAX_CHARS}`;
  }

  function stopTaskSequence() {
    if (state.taskIntervalId !== null) {
      clearInterval(state.taskIntervalId);
      state.taskIntervalId = null;
    }
  }

  function createTaskItem(text) {
    const li = createEl('li', 'hc-task-item');
    const left = createEl('div', 'd-flex align-items-center gap-2');
    const spinner = createEl('span', 'hc-task-spinner');
    spinner.setAttribute('aria-hidden', 'true');
    const label = createEl('span', '', text);
    left.append(spinner, label);

    const stateEl = createEl('span', 'hc-task-state', 'Running');
    li.append(left, stateEl);
    return li;
  }

  function markTaskDone(taskItem) {
    if (!taskItem) return;
    taskItem.classList.remove('is-pulsing');
    taskItem.classList.add('is-done');
    const spinner = taskItem.querySelector('.hc-task-spinner');
    if (spinner) {
      const check = createEl('span', 'hc-task-check', '✓');
      check.setAttribute('aria-hidden', 'true');
      spinner.replaceWith(check);
    }
    const stateEl = taskItem.querySelector('.hc-task-state');
    if (stateEl) stateEl.textContent = 'Done';
  }

  function startTaskSequence() {
    stopTaskSequence();
    agentTaskList.replaceChildren();

    let currentIdx = 0;
    let currentEl = createTaskItem(AGENT_TASKS[0]);
    agentTaskList.appendChild(currentEl);

    const pulseStates = ['Running', 'Synthesizing', 'Finalizing'];
    let pulseTick = 0;

    state.taskIntervalId = setInterval(() => {
      if (currentIdx < AGENT_TASKS.length - 1) {
        markTaskDone(currentEl);
        currentIdx += 1;
        currentEl = createTaskItem(AGENT_TASKS[currentIdx]);
        if (currentIdx === AGENT_TASKS.length - 1) {
          currentEl.classList.add('is-pulsing');
        }
        agentTaskList.appendChild(currentEl);
      } else {
        currentEl.classList.add('is-pulsing');
        pulseTick = (pulseTick + 1) % pulseStates.length;
        const stateEl = currentEl.querySelector('.hc-task-state');
        if (stateEl) stateEl.textContent = pulseStates[pulseTick];
      }
    }, 700);
  }

  function setLoadingState(loading) {
    state.isGenerating = loading;
    generateBtn.disabled = loading;
    generateBtn.setAttribute('aria-disabled', loading ? 'true' : 'false');
    retryBtn.disabled = loading;
    generateBtn.classList.toggle('is-loading', loading);
    generateBtnLabel.textContent = loading ? 'Architecting...' : 'Generate Plan';

    if (loading) {
      hideError();
      resultsSection.classList.add('d-none');
      loadingSection.classList.remove('d-none');
      startTaskSequence();
    } else {
      stopTaskSequence();
      loadingSection.classList.add('d-none');
    }
  }

  function formatActionError(err, fallbackMsg) {
    const raw = err && typeof err === 'object' ? String(err.message || '') : String(err || '');
    if (
      (err && err.name === 'TypeError' && /fetch|network/i.test(raw)) ||
      /failed to fetch|networkerror|load failed/i.test(raw)
    ) {
      return 'Cannot reach the Flask backend on port 5000. Start the server with python app.py and refresh.';
    }
    return raw || fallbackMsg || 'Something went wrong. Please try again.';
  }

  function showError(message, { title = 'Could not generate blueprint', showRetry = true } = {}) {
    if (errorTitleEl) {
      errorTitleEl.textContent = title;
    }
    errorMessageEl.textContent = message || 'Something went wrong. Please try again.';
    if (retryBtn) {
      retryBtn.classList.toggle('d-none', !showRetry);
    }
    errorSection.classList.remove('d-none');
  }

  function hideError() {
    errorSection.classList.add('d-none');
    if (errorTitleEl) {
      errorTitleEl.textContent = 'Could not generate blueprint';
    }
    errorMessageEl.textContent = '';
    if (retryBtn) {
      retryBtn.classList.remove('d-none');
    }
  }

  function formatTimestamp(rawTimestamp) {
    if (!rawTimestamp) return 'Saved';
    // SQLite CURRENT_TIMESTAMP produces "YYYY-MM-DD HH:MM:SS" in UTC
    const isoCandidate = rawTimestamp.includes('T')
      ? rawTimestamp
      : `${rawTimestamp.replace(' ', 'T')}Z`;
    const parsed = new Date(isoCandidate);
    if (Number.isNaN(parsed.getTime())) {
      return rawTimestamp;
    }

    const diffSec = Math.floor((Date.now() - parsed.getTime()) / 1000);
    if (diffSec >= 0 && diffSec < 60) return 'Just now';
    if (diffSec >= 60 && diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec >= 3600 && diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;

    return parsed.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function computeTotalTimeLabel(steps) {
    if (!Array.isArray(steps) || steps.length === 0) return 'Roadmap';
    let totalMinutes = 0;
    let matchedCount = 0;

    for (const item of steps) {
      const est = String(item?.time_estimate || '').toLowerCase();
      const hourMatch = est.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
      const minMatch = est.match(/(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)\b/);

      let stepMins = 0;
      if (hourMatch) stepMins += parseFloat(hourMatch[1]) * 60;
      if (minMatch) stepMins += parseFloat(minMatch[1]);

      if (stepMins > 0) {
        totalMinutes += stepMins;
        matchedCount += 1;
      }
    }

    if (matchedCount === 0) return `${steps.length} Steps`;
    const rounded = Math.round(totalMinutes);
    const hrs = Math.floor(rounded / 60);
    const mins = rounded % 60;
    if (hrs > 0 && mins > 0) return `~${hrs}h ${mins}m`;
    if (hrs > 0) return `~${hrs}h`;
    return `~${mins}m`;
  }

  function replayCardAnimations() {
    const cards = resultsGrid.querySelectorAll('.hc-result-card');
    cards.forEach((card) => {
      card.style.animation = 'none';
      // Force reflow so staggered animation replays cleanly
      void card.offsetWidth;
      card.style.animation = '';
    });
  }

  /* ------------------------------------------------------------------------
     Card Renderers
     ------------------------------------------------------------------------ */

  function renderFeatures(features) {
    featuresBody.replaceChildren();
    const list = Array.isArray(features) ? features : [];
    featuresCount.textContent = `${list.length} Core`;

    if (list.length === 0) {
      featuresBody.appendChild(createEl('p', 'mb-0 text-secondary', 'No features listed.'));
      return;
    }

    const ul = createEl('ul', 'hc-feature-list');
    list.forEach((feature) => {
      const li = createEl('li', 'hc-feature-item');
      const check = createEl('span', 'hc-feature-check', '✓');
      check.setAttribute('aria-hidden', 'true');
      const text = createEl('span', '', feature);
      li.append(check, text);
      ul.appendChild(li);
    });
    featuresBody.appendChild(ul);
  }

  function renderTechStack(techStack) {
    techStackBody.replaceChildren();
    const stack = techStack && typeof techStack === 'object' ? techStack : {};
    const layers = [
      { key: 'frontend', label: 'Frontend' },
      { key: 'backend', label: 'Backend' },
      { key: 'database', label: 'Database' },
      { key: 'ai', label: 'AI / Models' },
    ];

    const container = createEl('div', 'hc-stack-list');
    layers.forEach(({ key, label }) => {
      const row = createEl('div', 'hc-stack-row');
      const keyEl = createEl('div', 'hc-stack-key', label);
      const valEl = createEl('div', 'hc-stack-val', stack[key] || 'Not specified');
      row.append(keyEl, valEl);
      container.appendChild(row);
    });
    techStackBody.appendChild(container);
  }

  function shortenLabel(text, maxLen) {
    const clean = String(text || '').trim();
    if (clean.length <= maxLen) return clean;
    return `${clean.slice(0, Math.max(1, maxLen - 1))}…`;
  }

  function compactTechName(raw, fallback) {
    const text = String(raw || '').trim();
    if (!text || /^n\/?a$/i.test(text)) return fallback;
    const firstPart = text.split(/[,(+]/)[0].trim();
    return shortenLabel(firstPart || fallback, 18);
  }

  function getDiagramSteps(plan) {
    if (Array.isArray(plan?.architecture_diagram) && plan.architecture_diagram.length > 0) {
      return plan.architecture_diagram
        .filter((s) => s && s.source && s.target)
        .slice(0, 6)
        .map((s) => ({
          source: String(s.source).trim(),
          target: String(s.target).trim(),
          label: String(s.label || 'sends data').trim(),
        }));
    }

    const stack = plan?.tech_stack || {};
    const archText = String(plan?.architecture || '').toLowerCase();
    const fe = compactTechName(stack.frontend, 'Web Browser');
    const be = compactTechName(stack.backend, 'Flask Server');
    const db = compactTechName(stack.database, 'SQLite DB');
    const hasAi = stack.ai && !/^n\/?a$/i.test(String(stack.ai).trim());
    const ai = compactTechName(stack.ai, 'Gemini AI');

    const steps = [
      { source: 'User Browser', target: fe === 'Web Browser' ? 'Web UI' : fe, label: 'Opens app' },
      { source: fe === 'Web Browser' ? 'Web UI' : fe, target: be, label: 'Sends request' },
    ];
    if (archText.includes('redis') || archText.includes('cache')) {
      steps.push({ source: be, target: 'Cache', label: 'Checks fast cache' });
    }
    if (hasAi) {
      steps.push({ source: be, target: ai, label: 'Generates response' });
    }
    steps.push({ source: be, target: db, label: 'Saves & reads data' });
    return steps;
  }

  function buildMermaidDiagram(steps) {
    const lines = ['flowchart LR'];
    const nodeIds = new Map();
    const getId = (name) => {
      if (!nodeIds.has(name)) {
        nodeIds.set(name, `N${nodeIds.size + 1}`);
      }
      return nodeIds.get(name);
    };

    steps.forEach((step) => {
      const sId = getId(step.source);
      const tId = getId(step.target);
      const sLabel = step.source.replace(/"/g, "'");
      const tLabel = step.target.replace(/"/g, "'");
      const edgeLabel = step.label.replace(/"/g, "'");
      lines.push(`  ${sId}["${sLabel}"] -->|"${edgeLabel}"| ${tId}["${tLabel}"]`);
    });
    return lines.join('\n');
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  }

  function wrapLabelLines(text, maxChars) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return ['Component'];
    const lines = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word.length > maxChars ? shortenLabel(word, maxChars) : word;
        if (lines.length === 1) break;
      }
    }
    if (current && lines.length < 2) lines.push(current);
    if (lines.length === 2 && words.join(' ').length > lines.join(' ').length + 2) {
      lines[1] = shortenLabel(lines[1], maxChars);
    }
    return lines;
  }

  function appendWrappedSvgText(parent, x, centerY, text, maxChars, fontSize, fill, fontWeight = '700') {
    const lines = wrapLabelLines(text, maxChars);
    const textEl = createSvgEl('text', {
      x,
      'text-anchor': 'middle',
      fill,
      'font-family': 'Plus Jakarta Sans, Inter, sans-serif',
      'font-size': String(fontSize),
      'font-weight': fontWeight,
    });

    if (lines.length === 1) {
      textEl.setAttribute('y', String(centerY + fontSize * 0.35));
      textEl.textContent = lines[0];
    } else {
      const lineGap = fontSize + 2.5;
      const firstY = centerY - lineGap * 0.25;
      lines.forEach((line, i) => {
        const tspan = createSvgEl('tspan', {
          x,
          y: String(firstY + i * lineGap),
        });
        tspan.textContent = line;
        textEl.appendChild(tspan);
      });
    }
    parent.appendChild(textEl);
  }

  function buildArchitectureDiagramWidget(plan, { compact = false } = {}) {
    const steps = getDiagramSteps(plan);
    const wrap = createEl('div', 'hc-diagram-wrap');
    const canvas = createEl('div', 'hc-diagram-canvas');

    const nodes = [];
    steps.forEach((s) => {
      if (!nodes.includes(s.source)) nodes.push(s.source);
      if (!nodes.includes(s.target)) nodes.push(s.target);
    });

    const palette = ['#6366F1', '#8B5CF6', '#38BDF8', '#10B981', '#F59E0B'];
    const nodeColors = new Map(nodes.map((n, i) => [n, palette[i % palette.length]]));

    const edgeGroups = [];
    const nodeGroups = new Map();
    let svg;

    const markerId = compact ? 'hc-arrow-compact' : 'hc-arrow-full';

    function makeArrowDefs() {
      const defs = createSvgEl('defs');
      const marker = createSvgEl('marker', {
        id: markerId,
        viewBox: '0 0 10 10',
        refX: '8',
        refY: '5',
        markerWidth: '6',
        markerHeight: '6',
        orient: 'auto-start-reverse',
      });
      marker.appendChild(createSvgEl('path', { d: 'M 0 1 L 10 5 L 0 9 z', fill: '#818CF8' }));
      defs.appendChild(marker);
      return defs;
    }

    function drawNodeBox(parent, x, y, w, h, name, accent, maxChars, fontSize) {
      const g = createSvgEl('g', { class: 'hc-diagram-node', 'data-node': name });
      const titleEl = createSvgEl('title');
      titleEl.textContent = name;
      g.appendChild(titleEl);

      g.appendChild(
        createSvgEl('rect', {
          x,
          y,
          width: w,
          height: h,
          rx: 9,
          fill: '#1A1D27',
          stroke: 'rgba(255, 255, 255, 0.14)',
          'stroke-width': '1.2',
        })
      );
      g.appendChild(
        createSvgEl('rect', {
          x: x + 1,
          y: y + 1,
          width: w - 2,
          height: 3.5,
          rx: 3,
          fill: accent,
        })
      );
      appendWrappedSvgText(g, x + w / 2, y + h / 2 + 2, name, maxChars, fontSize, '#F8FAFC');
      parent.appendChild(g);
      return g;
    }

    if (compact) {
      // Dedicated per-step horizontal lanes: guaranteed zero text or box overlap at any card width
      const svgWidth = 380;
      const rowH = 60;
      const boxW = 112;
      const boxH = 42;
      const leftX = 14;
      const rightX = svgWidth - boxW - 14;
      const svgHeight = Math.max(96, 16 + steps.length * rowH);

      svg = createSvgEl('svg', {
        viewBox: `0 0 ${svgWidth} ${svgHeight}`,
        class: 'hc-diagram-svg',
        role: 'img',
        'aria-label': 'System architecture data flow diagram',
      });
      svg.appendChild(makeArrowDefs());

      steps.forEach((step, idx) => {
        const rowTop = 10 + idx * rowH;
        const boxY = rowTop + 8;
        const arrowY = boxY + boxH / 2 + 6;

        const srcGroup = drawNodeBox(
          svg,
          leftX,
          boxY,
          boxW,
          boxH,
          step.source,
          nodeColors.get(step.source) || palette[0],
          15,
          10.5
        );
        const dstGroup = drawNodeBox(
          svg,
          rightX,
          boxY,
          boxW,
          boxH,
          step.target,
          nodeColors.get(step.target) || palette[1],
          15,
          10.5
        );

        if (!nodeGroups.has(step.source)) nodeGroups.set(step.source, []);
        if (!nodeGroups.has(step.target)) nodeGroups.set(step.target, []);
        nodeGroups.get(step.source).push(srcGroup);
        nodeGroups.get(step.target).push(dstGroup);

        const edgeG = createSvgEl('g', { class: 'hc-diagram-edge', 'data-step-idx': idx });
        const startX = leftX + boxW + 4;
        const endX = rightX - 5;
        const midX = (startX + endX) / 2;

        edgeG.appendChild(
          createSvgEl('path', {
            d: `M ${startX} ${arrowY} L ${endX} ${arrowY}`,
            fill: 'none',
            stroke: 'rgba(129, 140, 248, 0.7)',
            'stroke-width': '1.8',
            'marker-end': `url(#${markerId})`,
          })
        );

        const pillText = shortenLabel(step.label, 16);
        const pillW = Math.min(endX - startX - 6, Math.max(58, pillText.length * 5.8 + 14));
        edgeG.appendChild(
          createSvgEl('rect', {
            x: midX - pillW / 2,
            y: arrowY - 22,
            width: pillW,
            height: 17,
            rx: 8.5,
            fill: '#141720',
            stroke: 'rgba(129, 140, 248, 0.35)',
            'stroke-width': '1',
          })
        );
        const lbl = createSvgEl('text', {
          x: midX,
          y: arrowY - 10.5,
          'text-anchor': 'middle',
          fill: '#C7D2FE',
          'font-family': 'JetBrains Mono, monospace',
          'font-size': '8.8',
        });
        lbl.textContent = pillText;
        edgeG.appendChild(lbl);
        svg.appendChild(edgeG);
        edgeGroups.push(edgeG);
      });
    } else {
      // Full-view sequence diagram: each component gets a column and each step gets its own row
      const colStep = 185;
      const boxW = 152;
      const boxH = 46;
      const padX = 24;
      const headerY = 14;
      const rowStepY = 64;
      const firstRowY = 96;

      const svgWidth = Math.max(620, padX * 2 + (nodes.length - 1) * colStep + boxW);
      const svgHeight = Math.max(210, firstRowY + steps.length * rowStepY + 14);

      svg = createSvgEl('svg', {
        viewBox: `0 0 ${svgWidth} ${svgHeight}`,
        class: 'hc-diagram-svg',
        role: 'img',
        'aria-label': 'System architecture sequence diagram',
      });
      svg.appendChild(makeArrowDefs());

      const colCenters = new Map();
      nodes.forEach((name, idx) => {
        const boxX = padX + idx * colStep;
        const cx = boxX + boxW / 2;
        colCenters.set(name, cx);

        // Vertical dashed lifeline behind edges
        svg.appendChild(
          createSvgEl('line', {
            x1: cx,
            y1: headerY + boxH,
            x2: cx,
            y2: svgHeight - 16,
            stroke: 'rgba(148, 163, 184, 0.22)',
            'stroke-width': '1.4',
            'stroke-dasharray': '4 4',
          })
        );

        const ng = drawNodeBox(
          svg,
          boxX,
          headerY,
          boxW,
          boxH,
          name,
          nodeColors.get(name) || palette[0],
          17,
          12
        );
        nodeGroups.set(name, [ng]);
      });

      steps.forEach((step, idx) => {
        const sx = colCenters.get(step.source);
        const dx = colCenters.get(step.target);
        if (sx === undefined || dx === undefined) return;

        const y = firstRowY + idx * rowStepY;
        const edgeG = createSvgEl('g', { class: 'hc-diagram-edge', 'data-step-idx': idx });

        if (sx === dx) {
          edgeG.appendChild(
            createSvgEl('path', {
              d: `M ${sx} ${y - 6} C ${sx + 60} ${y - 6}, ${sx + 60} ${y + 18}, ${sx + 4} ${y + 18}`,
              fill: 'none',
              stroke: 'rgba(129, 140, 248, 0.72)',
              'stroke-width': '2',
              'marker-end': `url(#${markerId})`,
            })
          );
          const pillText = shortenLabel(`${idx + 1}. ${step.label}`, 22);
          const pillW = Math.min(162, Math.max(78, pillText.length * 6.2 + 18));
          const pillX = Math.max(8, Math.min(svgWidth - pillW - 8, sx + 12));
          edgeG.appendChild(
            createSvgEl('rect', {
              x: pillX,
              y: y - 24,
              width: pillW,
              height: 20,
              rx: 10,
              fill: '#141720',
              stroke: 'rgba(129, 140, 248, 0.35)',
              'stroke-width': '1',
            })
          );
          const lbl = createSvgEl('text', {
            x: pillX + pillW / 2,
            y: y - 10.5,
            'text-anchor': 'middle',
            fill: '#C7D2FE',
            'font-family': 'JetBrains Mono, monospace',
            'font-size': '10',
          });
          lbl.textContent = pillText;
          edgeG.appendChild(lbl);
        } else {
          const leftToRight = dx > sx;
          const startX = leftToRight ? sx + 4 : sx - 4;
          const endX = leftToRight ? dx - 5 : dx + 5;
          const midX = (startX + endX) / 2;

          edgeG.appendChild(
            createSvgEl('path', {
              d: `M ${startX} ${y + 10} L ${endX} ${y + 10}`,
              fill: 'none',
              stroke: 'rgba(129, 140, 248, 0.75)',
              'stroke-width': '2',
              'marker-end': `url(#${markerId})`,
            })
          );

          const maxPillW = Math.max(84, Math.abs(endX - startX) - 8);
          const maxChars = Math.min(30, Math.max(16, Math.floor((maxPillW - 18) / 6.2)));
          const pillText = shortenLabel(`${idx + 1}. ${step.label}`, maxChars);
          const pillW = Math.min(maxPillW, Math.max(78, pillText.length * 6.2 + 18));
          const pillX = Math.max(8, Math.min(svgWidth - pillW - 8, midX - pillW / 2));

          edgeG.appendChild(
            createSvgEl('rect', {
              x: pillX,
              y: y - 17,
              width: pillW,
              height: 21,
              rx: 10.5,
              fill: '#141720',
              stroke: 'rgba(129, 140, 248, 0.38)',
              'stroke-width': '1',
            })
          );
          const lbl = createSvgEl('text', {
            x: pillX + pillW / 2,
            y: y - 3,
            'text-anchor': 'middle',
            fill: '#C7D2FE',
            'font-family': 'JetBrains Mono, monospace',
            'font-size': '10',
          });
          lbl.textContent = pillText;
          edgeG.appendChild(lbl);
        }

        svg.appendChild(edgeG);
        edgeGroups.push(edgeG);
      });
    }

    canvas.appendChild(svg);
    wrap.appendChild(canvas);

    // Interactive step legend (clickable trace below diagram)
    const stepsList = createEl('div', 'hc-diagram-steps');
    const stepButtons = [];

    function highlightStep(activeIdx) {
      edgeGroups.forEach((eg, i) => eg.classList.toggle('is-highlighted', i === activeIdx));
      stepButtons.forEach((sb, i) => sb.classList.toggle('is-active', i === activeIdx));
      const activeStep = steps[activeIdx];
      nodeGroups.forEach((groupList, nodeName) => {
        const hit =
          activeStep && (nodeName === activeStep.source || nodeName === activeStep.target);
        groupList.forEach((ng) => ng.classList.toggle('is-highlighted', Boolean(hit)));
      });
    }

    steps.forEach((step, idx) => {
      const btn = createEl('button', 'hc-diagram-step-btn');
      btn.type = 'button';
      btn.append(
        createEl('span', 'hc-diagram-step-idx', `${idx + 1}`),
        createEl('span', 'hc-diagram-step-node', step.source),
        createEl('span', '', '→'),
        createEl('span', 'hc-diagram-step-node', step.target),
        createEl('span', '', `— ${step.label}`)
      );
      btn.addEventListener('click', () => highlightStep(idx));
      btn.addEventListener('mouseenter', () => highlightStep(idx));
      stepButtons.push(btn);
      stepsList.appendChild(btn);
    });

    wrap.appendChild(stepsList);
    return { element: wrap, steps };
  }

  function renderArchitecture(architectureText) {
    architectureBody.replaceChildren();
    const diagram = buildArchitectureDiagramWidget(state.currentPlan, { compact: true });
    diagram.element.classList.add('mb-3');
    const box = createEl(
      'div',
      'hc-architecture-box',
      architectureText || 'No architecture overview provided.'
    );
    architectureBody.append(diagram.element, box);
  }

  function getMethodClass(method) {
    const upper = String(method || '').trim().toUpperCase();
    if (upper === 'GET') return 'hc-method-get';
    if (upper === 'POST') return 'hc-method-post';
    if (upper === 'PUT' || upper === 'PATCH') return 'hc-method-patch';
    if (upper === 'DELETE') return 'hc-method-delete';
    return 'hc-method-default';
  }

  function renderApis(apis) {
    apisBody.replaceChildren();
    const list = Array.isArray(apis) ? apis : [];
    apisCount.textContent = `${list.length} Routes`;

    if (list.length === 0) {
      apisBody.appendChild(createEl('p', 'mb-0 text-secondary', 'No API endpoints listed.'));
      return;
    }

    const container = createEl('div', 'hc-api-list');
    list.forEach((api) => {
      const item = createEl('div', 'hc-api-item');
      const top = createEl('div', 'hc-api-top');

      const method = String(api?.method || 'GET').toUpperCase();
      const methodBadge = createEl('span', `hc-method-badge ${getMethodClass(method)}`, method);
      const endpoint = createEl('code', 'hc-endpoint-path', api?.endpoint || '/api');
      top.append(methodBadge, endpoint);

      const desc = createEl('p', 'hc-api-desc', api?.description || '');
      item.append(top, desc);
      container.appendChild(item);
    });
    apisBody.appendChild(container);
  }

  function renderDatabaseSchema(tables) {
    databaseBody.replaceChildren();
    const list = Array.isArray(tables) ? tables : [];
    schemaCount.textContent = `${list.length} Tables`;

    if (list.length === 0) {
      databaseBody.appendChild(createEl('p', 'mb-0 text-secondary', 'No database tables listed.'));
      return;
    }

    const container = createEl('div', 'hc-schema-list');
    list.forEach((tbl) => {
      const box = createEl('div', 'hc-table-box');
      const header = createEl('div', 'hc-table-header', tbl?.table || 'table');
      const ul = createEl('ul', 'hc-columns-list');

      const cols = Array.isArray(tbl?.columns) ? tbl.columns : [];
      cols.forEach((col) => {
        ul.appendChild(createEl('li', 'hc-column-item', col));
      });

      box.append(header, ul);
      container.appendChild(box);
    });
    databaseBody.appendChild(container);
  }

  function renderImplementationPlan(steps) {
    planBody.replaceChildren();
    const list = Array.isArray(steps) ? steps : [];
    planTotalTime.textContent = computeTotalTimeLabel(list);

    if (list.length === 0) {
      planBody.appendChild(createEl('p', 'mb-0 text-secondary', 'No steps listed.'));
      return;
    }

    const ol = createEl('ol', 'hc-timeline');
    list.forEach((entry, idx) => {
      const li = createEl('li', 'hc-timeline-step');
      const left = createEl('div', 'hc-step-left');
      const num = createEl('span', 'hc-step-num', idx + 1);
      const text = createEl('span', 'hc-step-text', entry?.step || '');
      left.append(num, text);

      const time = createEl('span', 'hc-time-pill', entry?.time_estimate || 'TBD');
      li.append(left, time);
      ol.appendChild(li);
    });
    planBody.appendChild(ol);
  }

  const SECTION_RENDERERS = {
    features: renderFeatures,
    tech_stack: renderTechStack,
    architecture: renderArchitecture,
    apis: renderApis,
    database_schema: renderDatabaseSchema,
    implementation_plan: renderImplementationPlan,
  };

  function renderFeasibilityBadge(planData) {
    const rawFit = String(planData?.hackathon_fit || '').trim().toLowerCase();
    const reason = String(planData?.hackathon_fit_reason || '').trim();

    feasibilityBadge.className = 'hc-fit-badge';
    if (rawFit === 'easy') {
      feasibilityBadge.textContent = 'Easy Fit';
      feasibilityBadge.classList.add('hc-fit-easy');
    } else if (rawFit === 'moderate') {
      feasibilityBadge.textContent = 'Moderate';
      feasibilityBadge.classList.add('hc-fit-moderate');
    } else if (rawFit === 'ambitious') {
      feasibilityBadge.textContent = 'Ambitious';
      feasibilityBadge.classList.add('hc-fit-ambitious');
    } else {
      feasibilityBadge.classList.add('d-none');
      feasibilityBadge.textContent = '';
      feasibilityBadge.title = '';
      return;
    }

    feasibilityBadge.title = reason;
  }

  function updateDownloadMarkdownButton() {
    if (state.activeHistoryId) {
      downloadMdBtn.href = `/api/export/${encodeURIComponent(state.activeHistoryId)}`;
      downloadMdBtn.classList.remove('d-none');
    } else {
      downloadMdBtn.href = '#';
      downloadMdBtn.classList.add('d-none');
    }
  }

  function closeAllRefineBoxes() {
    document.querySelectorAll('.hc-refine-box').forEach((box) => {
      box.classList.add('d-none');
      const errEl = box.querySelector('.hc-refine-error');
      if (errEl) {
        errEl.classList.add('d-none');
        errEl.textContent = '';
      }
    });
    document.querySelectorAll('.hc-refine-btn').forEach((btn) => {
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  function updateDashboardOverview() {
    const activeIdea = activeIdeaTitle.textContent.trim() || state.lastIdea;
    navActiveProjectLabel.textContent = activeIdea || 'No active blueprint';
    if (!state.currentPlan) return;

    const features = Array.isArray(state.currentPlan.features) ? state.currentPlan.features : [];
    const apis = Array.isArray(state.currentPlan.apis) ? state.currentPlan.apis : [];
    const steps = Array.isArray(state.currentPlan.implementation_plan)
      ? state.currentPlan.implementation_plan
      : [];

    kpiFeatures.textContent = String(features.length);
    kpiApis.textContent = String(apis.length);
    const pct = computeChecklistProgress('implementation_plan', steps.length);
    kpiRoadmapProgress.textContent = `${pct}%`;
  }

  function renderPlan(idea, planData, { scrollToResults = false } = {}) {
    state.currentPlan = planData;
    state.lastIdea = idea;
    activeIdeaTitle.textContent = idea;
    renderFeasibilityBadge(planData);
    updateDownloadMarkdownButton();
    promptPanel.classList.add('d-none');
    closeAllRefineBoxes();

    renderFeatures(planData.features);
    renderTechStack(planData.tech_stack);
    renderArchitecture(planData.architecture);
    renderApis(planData.apis);
    renderDatabaseSchema(planData.database_schema);
    renderImplementationPlan(planData.implementation_plan);
    updateDashboardOverview();

    resultsSection.classList.remove('d-none');
    replayCardAnimations();

    if (state.activeView !== 'dashboard') {
      renderActiveSubView();
    }

    if (scrollToResults) {
      resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderCards(data) {
    const ideaTitle = state.lastIdea || ideaInput.value.trim() || 'Generated Blueprint';
    renderPlan(ideaTitle, data, { scrollToResults: false });
  }

  /* ------------------------------------------------------------------------
     API Calls
     ------------------------------------------------------------------------ */

  function generatePlan(ideaText) {
    const idea = ideaText.trim();
    if (!idea) {
      showError('Please describe your hackathon project idea before generating a plan.');
      ideaInput.focus();
      return;
    }

    if (state.isGenerating) return;
    state.lastIdea = idea;
    state.activeHistoryId = null;
    updateHistoryActiveHighlight();
    setLoadingState(true);

    fetch('/api/generate-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea }),
    })
      .then((res) => res.json())
      .then((data) => {
        console.log('Response:', data);
        setLoadingState(false);

        if (!data || typeof data !== 'object') {
          showError('Kuch gadbad hui, console check karo.');
          return;
        }
        if (data.error) {
          showError(data.error);
          return;
        }

        renderCards(data);
        return loadHistory({ cacheLatestPlan: data });
      })
      .catch((err) => {
        setLoadingState(false);
        console.error('Fetch failed:', err);
        showError(formatActionError(err, 'Could not reach the server. Please try again.'));
      });
  }

  async function loadHistory({ cacheLatestPlan = null } = {}) {
    try {
      const response = await fetch('/api/history');
      if (!response.ok) {
        throw new Error(`Failed to fetch history (${response.status}).`);
      }

      const items = await response.json();
      state.historyItems = Array.isArray(items) ? items : [];

      if (cacheLatestPlan && state.historyItems.length > 0) {
        const newestId = state.historyItems[0].id;
        state.planCache.set(newestId, cacheLatestPlan);
        state.activeHistoryId = newestId;
        updateDownloadMarkdownButton();
      }

      renderHistoryList();
      if (state.activeView === 'projects') {
        renderProjectsView();
      }
    } catch {
      historyList.replaceChildren(
        createEl('div', 'hc-history-empty', 'Unable to load saved history right now.')
      );
    }
  }

  async function openHistoryItem(item) {
    if (state.isGenerating) return;
    hideError();

    ideaInput.value = item.idea;
    updateCharCounter();
    state.lastIdea = item.idea;
    state.activeHistoryId = item.id;
    updateHistoryActiveHighlight();

    // Serve immediately from in-memory cache if previously loaded
    if (state.planCache.has(item.id)) {
      renderPlan(item.idea, state.planCache.get(item.id), { scrollToResults: true });
      return;
    }

    try {
      const response = await fetch(`/api/history/${encodeURIComponent(item.id)}`);
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          payload && payload.error
            ? payload.error
            : `Could not load saved plan (${response.status}).`;
        throw new Error(message);
      }

      state.planCache.set(item.id, payload);
      renderPlan(item.idea, payload, { scrollToResults: true });
    } catch (err) {
      showError(formatActionError(err, 'Unable to load saved plan.'), {
        title: 'Could not load saved plan',
        showRetry: false,
      });
    }
  }

  function createTrashIconSvg() {
    const svg = createSvgEl('svg', {
      width: 15,
      height: 15,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    svg.append(
      createSvgEl('polyline', { points: '3 6 5 6 21 6' }),
      createSvgEl('path', { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' }),
      createSvgEl('path', { d: 'M10 11v6' }),
      createSvgEl('path', { d: 'M14 11v6' }),
      createSvgEl('path', { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' })
    );
    return svg;
  }

  async function deleteHistoryItem(item, triggerBtn) {
    if (state.isGenerating || !item || triggerBtn?.disabled) return;
    hideError();

    if (triggerBtn) {
      triggerBtn.disabled = true;
    }

    try {
      const response = await fetch(`/api/history/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          payload && payload.error
            ? payload.error
            : `Could not delete saved plan (${response.status}).`;
        throw new Error(message);
      }

      state.historyItems = state.historyItems.filter((entry) => entry.id !== item.id);
      state.planCache.delete(item.id);

      if (state.activeHistoryId === item.id) {
        state.activeHistoryId = null;
        updateDownloadMarkdownButton();
      }

      renderHistoryList();
      if (state.activeView === 'projects') {
        renderProjectsView();
      }

      // Refill up to 10 visible items if older plans exist in SQLite
      if (state.historyItems.length >= 9) {
        await loadHistory();
      }
    } catch (err) {
      if (triggerBtn && triggerBtn.isConnected) {
        triggerBtn.disabled = false;
      }
      showError(formatActionError(err, 'Unable to delete saved plan.'), {
        title: 'Could not delete saved plan',
        showRetry: false,
      });
    }
  }

  function updateHistoryActiveHighlight() {
    const buttons = historyList.querySelectorAll('.hc-history-item');
    buttons.forEach((btn) => {
      const id = Number(btn.dataset.planId);
      btn.classList.toggle('is-active', id === state.activeHistoryId);
    });
  }

  function renderHistoryList() {
    const count = state.historyItems.length;
    navHistoryCount.textContent = String(count);
    historyBadgeCount.textContent = String(count);
    sidebarProjectsCount.textContent = String(count);

    historyList.replaceChildren();

    if (count === 0) {
      historyList.appendChild(
        createEl(
          'div',
          'hc-history-empty',
          'No blueprints saved yet. Generate your first hackathon plan above.'
        )
      );
      return;
    }

    state.historyItems.forEach((item) => {
      const row = createEl('div', 'hc-history-item');
      row.dataset.planId = String(item.id);
      if (item.id === state.activeHistoryId) {
        row.classList.add('is-active');
      }

      const openBtn = createEl('button', 'hc-history-open');
      openBtn.type = 'button';

      const content = createEl('div', 'hc-history-content');
      const ideaEl = createEl('div', 'hc-history-idea', item.idea);
      const metaEl = createEl('div', 'hc-history-meta');
      const timeEl = createEl('span', 'hc-history-time', formatTimestamp(item.created_at));
      const statusEl = createEl('span', 'hc-history-status', 'Saved');
      metaEl.append(timeEl, statusEl);
      content.append(ideaEl, metaEl);

      const arrow = createEl('span', 'hc-history-arrow', '→');
      arrow.setAttribute('aria-hidden', 'true');

      openBtn.append(content, arrow);
      openBtn.addEventListener('click', () => openHistoryItem(item));

      const deleteBtn = createEl('button', 'hc-history-delete-btn');
      deleteBtn.type = 'button';
      deleteBtn.title = 'Delete saved plan';
      deleteBtn.setAttribute('aria-label', `Delete saved plan: ${item.idea}`);
      deleteBtn.appendChild(createTrashIconSvg());
      deleteBtn.addEventListener('click', () => deleteHistoryItem(item, deleteBtn));

      row.append(openBtn, deleteBtn);
      historyList.appendChild(row);
    });
  }

  function setHistoryAccordionOpen(open) {
    historyAccordion.classList.toggle('is-open', open);
    historyToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    historyPanel.setAttribute('aria-hidden', open ? 'false' : 'true');
  }

  /* ------------------------------------------------------------------------
     Event Listeners
     ------------------------------------------------------------------------ */

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    generatePlan(ideaInput.value);
  });

  ideaInput.addEventListener('input', updateCharCounter);

  ideaInput.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      generatePlan(ideaInput.value);
    }
  });

  document.querySelectorAll('.hc-chip-btn').forEach((chip) => {
    chip.addEventListener('click', () => {
      ideaInput.value = chip.dataset.idea || '';
      updateCharCounter();
      ideaInput.focus();
    });
  });

  retryBtn.addEventListener('click', () => {
    const ideaToRetry = ideaInput.value.trim() || state.lastIdea;
    generatePlan(ideaToRetry);
  });

  dismissErrorBtn.addEventListener('click', hideError);

  historyToggle.addEventListener('click', () => {
    const willOpen = !historyAccordion.classList.contains('is-open');
    setHistoryAccordionOpen(willOpen);
  });

  navHistoryJump.addEventListener('click', () => {
    switchView('dashboard');
    setHistoryAccordionOpen(true);
    historySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  async function copyTextWithFeedback(text, labelEl, defaultLabel) {
    try {
      await navigator.clipboard.writeText(text);
      labelEl.textContent = 'Copied!';
    } catch {
      labelEl.textContent = 'Copy failed';
    }
    setTimeout(() => {
      labelEl.textContent = defaultLabel;
    }, 1800);
  }

  function setCardRefiningState(formEl, refining) {
    const inputEl = formEl.querySelector('.hc-refine-input');
    const applyBtn = formEl.querySelector('.hc-refine-apply');
    const cancelBtn = formEl.querySelector('.hc-refine-cancel');
    const spinnerEl = formEl.querySelector('.hc-inline-spinner');
    const labelEl = formEl.querySelector('.hc-refine-apply-label');

    inputEl.disabled = refining;
    applyBtn.disabled = refining;
    cancelBtn.disabled = refining;
    spinnerEl.classList.toggle('d-none', !refining);
    labelEl.textContent = refining ? 'Applying...' : 'Apply';
  }

  function flashCardBorder(cardEl) {
    if (!cardEl) return;
    cardEl.classList.remove('hc-card-updated');
    void cardEl.offsetWidth;
    cardEl.classList.add('hc-card-updated');
    setTimeout(() => {
      cardEl.classList.remove('hc-card-updated');
    }, 900);
  }

  copyJsonBtn.addEventListener('click', () => {
    if (!state.currentPlan) return;
    copyTextWithFeedback(
      JSON.stringify(state.currentPlan, null, 2),
      copyJsonLabel,
      'Copy JSON'
    );
  });

  generatePromptBtn.addEventListener('click', async () => {
    if (!state.currentPlan) return;
    const idea = activeIdeaTitle.textContent.trim() || state.lastIdea || ideaInput.value.trim();
    if (!idea) return;

    generatePromptBtn.disabled = true;
    generatePromptLabel.textContent = 'Building Prompt...';

    try {
      const response = await fetch('/api/generate-antigravity-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, plan: state.currentPlan }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload || !payload.prompt_text) {
        const msg = payload && payload.error ? payload.error : 'Could not build prompt.';
        throw new Error(msg);
      }

      promptTextarea.value = payload.prompt_text;
      promptPanel.classList.remove('d-none');
      promptPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      showError(formatActionError(err, 'Could not generate Antigravity prompt.'), {
        title: 'Could not generate prompt',
        showRetry: false,
      });
    } finally {
      generatePromptBtn.disabled = false;
      generatePromptLabel.textContent = 'Generate Antigravity Prompt';
    }
  });

  copyPromptBtn.addEventListener('click', () => {
    if (!promptTextarea.value) return;
    copyTextWithFeedback(promptTextarea.value, copyPromptLabel, 'Copy');
  });

  closePromptPanelBtn.addEventListener('click', () => {
    promptPanel.classList.add('d-none');
  });

  resultsGrid.addEventListener('click', (event) => {
    const refineToggleBtn = event.target.closest('.hc-refine-btn');
    if (refineToggleBtn) {
      const section = refineToggleBtn.dataset.section;
      const formEl = resultsGrid.querySelector(`form[data-refine-form="${section}"]`);
      if (!formEl) return;

      const willOpen = formEl.classList.contains('d-none');
      formEl.classList.toggle('d-none', !willOpen);
      refineToggleBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');

      const errEl = formEl.querySelector('.hc-refine-error');
      if (errEl) {
        errEl.classList.add('d-none');
        errEl.textContent = '';
      }

      if (willOpen) {
        const inputEl = formEl.querySelector('.hc-refine-input');
        if (inputEl) inputEl.focus();
      }
      return;
    }

    const cancelBtn = event.target.closest('.hc-refine-cancel');
    if (cancelBtn) {
      const formEl = cancelBtn.closest('.hc-refine-box');
      if (!formEl) return;
      const section = formEl.dataset.refineForm;
      formEl.classList.add('d-none');
      const toggleBtn = resultsGrid.querySelector(`.hc-refine-btn[data-section="${section}"]`);
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    }
  });

  resultsGrid.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      const inputEl = event.target.closest('.hc-refine-input');
      if (!inputEl) return;
      const formEl = inputEl.closest('form[data-refine-form]');
      if (!formEl) return;
      event.preventDefault();
      formEl.requestSubmit();
    }
  });

  resultsGrid.addEventListener('submit', async (event) => {
    const formEl = event.target.closest('form[data-refine-form]');
    if (!formEl) return;
    event.preventDefault();

    const sectionName = formEl.dataset.refineForm;
    const inputEl = formEl.querySelector('.hc-refine-input');
    const errEl = formEl.querySelector('.hc-refine-error');
    const feedback = inputEl.value.trim();

    if (!state.currentPlan) {
      errEl.textContent = 'Generate or open a blueprint first.';
      errEl.classList.remove('d-none');
      return;
    }

    if (!feedback) {
      errEl.textContent = 'Enter what you want changed.';
      errEl.classList.remove('d-none');
      inputEl.focus();
      return;
    }

    errEl.classList.add('d-none');
    errEl.textContent = '';
    setCardRefiningState(formEl, true);

    try {
      const idea = activeIdeaTitle.textContent.trim() || state.lastIdea || ideaInput.value.trim();
      const currentSection =
        getEffectiveSectionData(sectionName, state.currentPlan, idea) ??
        state.currentPlan[sectionName] ??
        '';
      console.log('Refining section:', sectionName, feedback);
      const response = await fetch('/api/refine-section', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea,
          section_name: sectionName,
          current_section: currentSection,
          feedback,
        }),
      });

      const payload = await response.json().catch(() => null);
      console.log('Refine response:', response.status, payload);
      if (!response.ok || !payload || payload.updated_value === undefined) {
        const msg = payload && payload.error ? payload.error : 'Failed to refine section, try again';
        throw new Error(msg);
      }

      state.currentPlan[sectionName] = payload.updated_value;
      if (sectionName === 'architecture') {
        state.currentPlan.architecture_diagram = [];
      }
      promptPanel.classList.add('d-none');
      if (state.activeHistoryId && state.planCache.has(state.activeHistoryId)) {
        state.planCache.set(state.activeHistoryId, state.currentPlan);
      }

      const renderer = SECTION_RENDERERS[sectionName];
      if (renderer) {
        renderer(payload.updated_value);
      }
      updateDashboardOverview();

      inputEl.value = '';
      formEl.classList.add('d-none');
      const toggleBtn = resultsGrid.querySelector(`.hc-refine-btn[data-section="${sectionName}"]`);
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');

      const cardEl = formEl.closest('.hc-result-card');
      flashCardBorder(cardEl);
    } catch (err) {
      console.error('Refine failed:', err);
      errEl.textContent = err.message || 'Failed to refine section, try again';
      errEl.classList.remove('d-none');
    } finally {
      setCardRefiningState(formEl, false);
    }
  });

  /* ------------------------------------------------------------------------
     Interactive Checklists, SQL DDL & Client Markdown Fallback
     ------------------------------------------------------------------------ */

  function getProjectStorageKey() {
    if (state.activeHistoryId) return `id_${state.activeHistoryId}`;
    const raw = (state.lastIdea || activeIdeaTitle.textContent || 'draft').trim().slice(0, 48);
    return `idea_${raw.replace(/\s+/g, '_')}`;
  }

  function loadChecklistMap(namespace) {
    try {
      const key = `hc_check_${getProjectStorageKey()}_${namespace}`;
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveChecklistItem(namespace, idx, checked) {
    try {
      const key = `hc_check_${getProjectStorageKey()}_${namespace}`;
      const map = loadChecklistMap(namespace);
      map[String(idx)] = Boolean(checked);
      localStorage.setItem(key, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  function computeChecklistProgress(namespace, totalCount) {
    if (!totalCount) return 0;
    const map = loadChecklistMap(namespace);
    let done = 0;
    for (let i = 0; i < totalCount; i += 1) {
      if (map[String(i)]) done += 1;
    }
    return Math.round((done / totalCount) * 100);
  }

  function generateSqlDdl(plan) {
    const tables = Array.isArray(plan?.database_schema) ? plan.database_schema : [];
    if (tables.length === 0) return '-- No database tables defined.';
    return tables
      .map((tbl) => {
        const cols = (Array.isArray(tbl.columns) ? tbl.columns : [])
          .map((c) => {
            const parts = String(c).split(':');
            if (parts.length >= 2) {
              return `  ${parts[0].trim()} ${parts.slice(1).join(':').trim()}`;
            }
            return `  ${String(c).trim()} TEXT`;
          })
          .join(',\n');
        return `CREATE TABLE IF NOT EXISTS ${tbl.table || 'records'} (\n${cols}\n);`;
      })
      .join('\n\n');
  }

  function buildClientMarkdown(idea, plan) {
    const stack = plan?.tech_stack || {};
    const features = (plan?.features || []).map((f) => `- ${f}`).join('\n');
    const apis = (plan?.apis || [])
      .map((a) => `- \`${String(a.method || 'GET').toUpperCase()} ${a.endpoint}\` — ${a.description}`)
      .join('\n');
    const schema = (plan?.database_schema || [])
      .map((t) => `- **${t.table}**: \`${(t.columns || []).join('`, `')}\``)
      .join('\n');
    const roadmap = (plan?.implementation_plan || [])
      .map((s, idx) => `${idx + 1}. ${s.step} *(${s.time_estimate})*`)
      .join('\n');

    return [
      `# Hackathon Blueprint\n\n**Idea:** ${idea}`,
      `## Technical Stack\n\n- **Frontend:** ${stack.frontend || 'N/A'}\n- **Backend:** ${stack.backend || 'N/A'}\n- **Database:** ${stack.database || 'N/A'}\n- **AI:** ${stack.ai || 'N/A'}`,
      `## Features\n\n${features || '- None listed'}`,
      `## Architecture\n\n${plan?.architecture || ''}`,
      `## API Endpoints\n\n${apis || '- None listed'}`,
      `## Database Schema\n\n${schema || '- None listed'}`,
      `## Implementation Plan\n\n${roadmap || '1. None listed'}`,
    ].join('\n\n') + '\n';
  }

  function getEffectiveSectionData(sectionKey, plan, idea) {
    if (!plan) return null;
    if (sectionKey === 'idea_analysis') {
      return plan.idea_analysis || {
        summary: `Focused hackathon MVP blueprint for: ${idea}.`,
        target_audience: 'Early adopters and hackathon demo judges',
        unique_value_prop: (plan.features && plan.features[0]) || 'Streamlined AI-powered workflow',
        key_risks: ['Tight 4-hour build window', 'External API latency during live demo'],
      };
    }
    if (sectionKey === 'problem_validation') {
      return plan.problem_validation || {
        problem_statement: `Users lack a fast, cohesive tool to solve: ${idea}.`,
        pain_points: ['Manual fragmented workflows', 'Slow iteration without structured feedback'],
        existing_alternatives: ['Spreadsheets & manual docs', 'Generic unintegrated tools'],
        validation_signals: ['Immediate time saved in live demo', 'Clear end-to-end user flow'],
      };
    }
    if (sectionKey === 'product_requirements') {
      return plan.product_requirements || {
        functional_requirements: (plan.features || []).map((f, i) => `FR-${i + 1}: ${f}`),
        non_functional_requirements: [
          'Sub-2s local UI transitions and responsive mobile layout',
          'Graceful error recovery when external AI calls fail',
        ],
        success_metrics: ['Complete demo flow end-to-end without crashes', 'Clear value visible in < 60s'],
      };
    }
    if (sectionKey === 'user_stories') {
      if (Array.isArray(plan.user_stories) && plan.user_stories.length > 0) return plan.user_stories;
      return (plan.features || []).slice(0, 3).map((f) => ({
        role: 'Hackathon User',
        goal: f,
        benefit: 'accomplish the core task quickly',
        acceptance_criteria: ['Action completes with clear visual feedback', 'Persists state cleanly'],
      }));
    }
    if (sectionKey === 'folder_structure') {
      if (Array.isArray(plan.folder_structure) && plan.folder_structure.length > 0) return plan.folder_structure;
      return [
        'app.py — Backend REST API and AI integration',
        'database.py — SQLite connection and schema helpers',
        'templates/index.html — Single-page responsive frontend',
        'static/css/style.css — Custom SaaS design system',
        'static/js/app.js — Client controller and interactivity',
      ];
    }
    if (sectionKey === 'team_management') {
      if (Array.isArray(plan.team_management) && plan.team_management.length > 0) return plan.team_management;
      return [
        { role: 'Frontend & UX Lead', focus: 'UI layout & interactive state', deliverables: ['Responsive UI', 'Demo polish'] },
        { role: 'Backend & AI Lead', focus: 'APIs, database & Gemini prompts', deliverables: ['REST endpoints', 'SQLite persistence'] },
        { role: 'QA & Pitch Lead', focus: 'Edge cases & 3-min demo script', deliverables: ['End-to-end QA', 'Pitch deck & video'] },
      ];
    }
    if (sectionKey === 'testing_qa') {
      if (Array.isArray(plan.testing_qa) && plan.testing_qa.length > 0) return plan.testing_qa;
      return [
        { area: 'API', scenario: 'Verify primary workflow endpoints return valid JSON and handle empty inputs', priority: 'P0' },
        { area: 'Persistence', scenario: 'Reload page and confirm SQLite history restores saved records', priority: 'P0' },
        { area: 'Responsive UI', scenario: 'Verify mobile and desktop layouts have zero overlapping controls', priority: 'P1' },
      ];
    }
    if (sectionKey === 'security') {
      if (Array.isArray(plan.security) && plan.security.length > 0) return plan.security;
      return [
        { control: 'Secret Isolation', implementation: 'Load API keys strictly server-side via .env and os.environ' },
        { control: 'Input Validation', implementation: 'Validate payload types, length bounds, and JSON schema on backend' },
        { control: 'Safe Error Responses', implementation: 'Log full stack traces server-side; return generic JSON errors to clients' },
      ];
    }
    if (sectionKey === 'deployment') {
      return plan.deployment || {
        platform: 'Render / Railway',
        build_command: 'pip install -r requirements.txt',
        start_command: 'gunicorn app:app',
        env_vars: ['SERVER_API_KEY'],
        steps: ['Set environment variables in hosting dashboard', 'Deploy main branch', 'Smoke test live endpoints'],
      };
    }
    if (sectionKey === 'cost_estimation') {
      return plan.cost_estimation || {
        monthly_estimate_usd: '$0 / mo (Free Tier)',
        free_tier_viable: true,
        breakdown: [
          { service: 'Gemini API', tier: 'Free / Pay-as-you-go', estimated_cost: '$0/mo' },
          { service: 'Flask Hosting', tier: 'Starter Free Instance', estimated_cost: '$0/mo' },
          { service: 'SQLite Database', tier: 'Embedded Local Storage', estimated_cost: '$0/mo' },
        ],
      };
    }
    return plan[sectionKey];
  }

  /* ------------------------------------------------------------------------
     Sidebar Navigation & View Switcher
     ------------------------------------------------------------------------ */

  function setMobileSidebarOpen(open) {
    appSidebar.classList.toggle('is-open', open);
    sidebarBackdrop.classList.toggle('is-open', open);
    sidebarToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function makeInfoCard(eyebrow, title, bodyNodes) {
    const card = createEl('article', 'hc-card');
    const header = createEl('div', 'hc-card-header');
    const ey = createEl('span', 'hc-artifact-eyebrow', eyebrow);
    const h3 = createEl('h3', 'hc-card-title mb-0', title);
    header.append(ey, h3);

    const body = createEl('div', 'hc-card-body');
    body.append(...bodyNodes);
    card.append(header, body);
    return card;
  }

  function makeBulletList(items) {
    const ul = createEl('ul', 'hc-feature-list');
    (items || []).forEach((txt) => {
      const li = createEl('li', 'hc-feature-item');
      const dot = createEl('span', 'hc-feature-check', '•');
      li.append(dot, createEl('span', '', txt));
      ul.appendChild(li);
    });
    return ul;
  }

  function buildInteractiveChecklist(namespace, items, getLabel, getBadge) {
    const wrapper = createEl('div', 'd-flex flex-column gap-3');
    const map = loadChecklistMap(namespace);

    const progressBox = createEl('div', 'hc-progress-wrap');
    const topRow = createEl('div', 'd-flex align-items-center justify-content-between gap-2');
    const progressTitle = createEl('span', 'hc-command-label', 'Completion Progress');
    const progressPctEl = createEl('span', 'hc-card-badge', '0%');
    topRow.append(progressTitle, progressPctEl);
    const track = createEl('div', 'hc-progress-track');
    const fill = createEl('div', 'hc-progress-fill');
    track.appendChild(fill);
    progressBox.append(topRow, track);

    function syncProgress() {
      const pct = computeChecklistProgress(namespace, items.length);
      progressPctEl.textContent = `${pct}%`;
      fill.style.width = `${pct}%`;
      updateDashboardOverview();
    }

    const listWrap = createEl('div', 'd-flex flex-column gap-2');
    items.forEach((item, idx) => {
      const row = createEl('label', 'hc-check-item');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'hc-check-input';
      checkbox.checked = Boolean(map[String(idx)]);
      row.classList.toggle('is-checked', checkbox.checked);

      const textSpan = createEl('span', 'hc-check-text flex-fill', getLabel(item, idx));
      row.append(checkbox, textSpan);

      if (getBadge) {
        const badgeText = getBadge(item, idx);
        if (badgeText) {
          row.appendChild(createEl('span', 'hc-time-pill', badgeText));
        }
      }

      checkbox.addEventListener('change', () => {
        row.classList.toggle('is-checked', checkbox.checked);
        saveChecklistItem(namespace, idx, checkbox.checked);
        syncProgress();
      });
      listWrap.appendChild(row);
    });

    syncProgress();
    wrapper.append(progressBox, listWrap);
    return wrapper;
  }

  function renderModuleView(sectionKey) {
    const metaIndex = MODULES_META.findIndex((m) => m.key === sectionKey);
    const meta = MODULES_META[metaIndex] || MODULES_META[0];

    moduleEyebrow.textContent = meta.category.toUpperCase();
    moduleTitle.textContent = meta.title;
    moduleSubtitle.textContent = meta.subtitle;

    modulePrevBtn.disabled = metaIndex <= 0;
    moduleNextBtn.disabled = metaIndex >= MODULES_META.length - 1;
    modulePrevBtn.dataset.targetView = metaIndex > 0 ? MODULES_META[metaIndex - 1].key : '';
    moduleNextBtn.dataset.targetView =
      metaIndex < MODULES_META.length - 1 ? MODULES_META[metaIndex + 1].key : '';

    if (!state.currentPlan) {
      moduleEmptyState.classList.remove('d-none');
      moduleActiveShell.classList.add('d-none');
      return;
    }

    moduleEmptyState.classList.add('d-none');
    moduleActiveShell.classList.remove('d-none');
    moduleRefineForm.classList.add('d-none');
    moduleRefineError.classList.add('d-none');
    moduleRefineToggle.setAttribute('aria-expanded', 'false');
    moduleViewBody.replaceChildren();

    const idea = activeIdeaTitle.textContent.trim() || state.lastIdea;
    const data = getEffectiveSectionData(sectionKey, state.currentPlan, idea);

    if (sectionKey === 'idea_analysis') {
      const grid = createEl('div', 'hc-module-grid');
      const fitText = String(state.currentPlan.hackathon_fit || 'moderate').toUpperCase();
      const fitReason = state.currentPlan.hackathon_fit_reason || 'Scoped for hackathon execution.';
      grid.append(
        makeInfoCard('SUMMARY', 'Executive Overview', [
          createEl('p', 'mb-3 text-light', data.summary),
          createEl('div', 'hc-stack-row', ''),
        ]),
        makeInfoCard('POSITIONING', 'Audience & Differentiation', [
          createEl('div', 'hc-stack-list', ''),
        ]),
        makeInfoCard('RISKS', 'Key Execution Risks', [makeBulletList(data.key_risks)]),
        makeInfoCard('FEASIBILITY', `4-Hour Fit: ${fitText}`, [
          createEl('div', 'hc-architecture-box', fitReason),
        ])
      );
      const posList = grid.children[1].querySelector('.hc-stack-list');
      const row1 = createEl('div', 'hc-stack-row');
      row1.append(createEl('div', 'hc-stack-key', 'Target Audience'), createEl('div', 'hc-stack-val', data.target_audience));
      const row2 = createEl('div', 'hc-stack-row');
      row2.append(createEl('div', 'hc-stack-key', 'Unique Value Prop'), createEl('div', 'hc-stack-val', data.unique_value_prop));
      posList.append(row1, row2);
      grid.children[0].querySelector('.hc-stack-row').replaceWith(createEl('div', 'hc-meta-kicker', `Active Idea: ${idea}`));
      moduleViewBody.appendChild(grid);
    } else if (sectionKey === 'problem_validation') {
      const grid = createEl('div', 'hc-module-grid');
      grid.append(
        makeInfoCard('STATEMENT', 'Core Problem', [createEl('div', 'hc-architecture-box', data.problem_statement)]),
        makeInfoCard('FRICTION', 'User Pain Points', [makeBulletList(data.pain_points)]),
        makeInfoCard('LANDSCAPE', 'Existing Alternatives', [makeBulletList(data.existing_alternatives)]),
        makeInfoCard('SIGNALS', 'Validation Signals', [makeBulletList(data.validation_signals)])
      );
      moduleViewBody.appendChild(grid);
    } else if (sectionKey === 'product_requirements') {
      const grid = createEl('div', 'hc-module-grid');
      grid.append(
        makeInfoCard('FR', 'Functional Requirements', [makeBulletList(data.functional_requirements)]),
        makeInfoCard('NFR', 'Non-Functional Requirements', [makeBulletList(data.non_functional_requirements)])
      );
      const metricsCard = makeInfoCard('METRICS', 'Success Metrics', [makeBulletList(data.success_metrics)]);
      metricsCard.style.gridColumn = '1 / -1';
      grid.appendChild(metricsCard);
      moduleViewBody.appendChild(grid);
    } else if (sectionKey === 'features') {
      moduleViewBody.appendChild(
        buildInteractiveChecklist('features', data || [], (item) => item, () => 'MVP')
      );
    } else if (sectionKey === 'user_stories') {
      const grid = createEl('div', 'hc-module-grid');
      (data || []).forEach((story, idx) => {
        const quote = createEl(
          'div',
          'hc-architecture-box mb-3',
          `As a ${story.role}, I want to ${story.goal} so that ${story.benefit}.`
        );
        grid.appendChild(
          makeInfoCard(`STORY ${idx + 1}`, story.role || 'User Story', [
            quote,
            createEl('div', 'hc-stack-key mb-2', 'Acceptance Criteria'),
            makeBulletList(story.acceptance_criteria),
          ])
        );
      });
      moduleViewBody.appendChild(grid);
    } else if (sectionKey === 'tech_stack') {
      const grid = createEl('div', 'hc-module-grid');
      const layers = [
        ['FRONTEND', 'Frontend Layer', data?.frontend],
        ['BACKEND', 'Backend Layer', data?.backend],
        ['DATABASE', 'Database Layer', data?.database],
        ['AI', 'AI / Model Layer', data?.ai],
      ];
      layers.forEach(([ey, title, val]) => {
        grid.appendChild(makeInfoCard(ey, title, [createEl('div', 'hc-stack-val', val || 'Not specified')]));
      });
      moduleViewBody.appendChild(grid);
    } else if (sectionKey === 'architecture') {
      const wrap = createEl('div', 'hc-module-grid-single');
      const diagram = buildArchitectureDiagramWidget(state.currentPlan, { compact: false });
      const mermaidText = buildMermaidDiagram(diagram.steps);
      const copyMermaidBtn = createEl('button', 'hc-ghost-btn mb-3', 'Copy Mermaid Diagram');
      copyMermaidBtn.type = 'button';
      copyMermaidBtn.addEventListener('click', () =>
        copyTextWithFeedback(mermaidText, copyMermaidBtn, 'Copy Mermaid Diagram')
      );

      wrap.append(
        makeInfoCard('DIAGRAM', 'Visual System Flow Diagram', [copyMermaidBtn, diagram.element]),
        makeInfoCard('OVERVIEW', 'Plain-English Architecture Summary', [
          createEl('div', 'hc-architecture-box', data || ''),
        ])
      );
      moduleViewBody.appendChild(wrap);
    } else if (sectionKey === 'database_schema') {
      const wrap = createEl('div', 'hc-module-grid-single');
      const tablesGrid = createEl('div', 'hc-module-grid');
      (data || []).forEach((tbl) => {
        const ul = createEl('ul', 'hc-columns-list px-0');
        (tbl.columns || []).forEach((col) => ul.appendChild(createEl('li', 'hc-column-item', col)));
        tablesGrid.appendChild(makeInfoCard('TABLE', tbl.table || 'table', [ul]));
      });
      const ddl = generateSqlDdl(state.currentPlan);
      const copySqlBtn = createEl('button', 'hc-ghost-btn mb-2', 'Copy SQL DDL');
      copySqlBtn.type = 'button';
      copySqlBtn.addEventListener('click', () => copyTextWithFeedback(ddl, copySqlBtn, 'Copy SQL DDL'));
      const pre = createEl('pre', 'hc-code-block', ddl);
      wrap.append(tablesGrid, makeInfoCard('DDL', 'SQLite Schema Script', [copySqlBtn, pre]));
      moduleViewBody.appendChild(wrap);
    } else if (sectionKey === 'apis') {
      const wrap = createEl('div', 'hc-module-grid-single');
      const tabs = createEl('div', 'hc-filter-tabs');
      const methods = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
      const listContainer = createEl('div', 'hc-module-grid');

      function renderFilteredApis() {
        listContainer.replaceChildren();
        const filtered = (data || []).filter((api) => {
          if (state.activeApiMethodFilter === 'ALL') return true;
          return String(api.method || '').toUpperCase().includes(state.activeApiMethodFilter);
        });
        if (filtered.length === 0) {
          listContainer.appendChild(createEl('div', 'hc-history-empty', 'No endpoints match this HTTP method.'));
          return;
        }
        filtered.forEach((api) => {
          const method = String(api.method || 'GET').toUpperCase();
          const badge = createEl('span', `hc-method-badge ${getMethodClass(method)}`, method);
          const path = createEl('code', 'hc-endpoint-path ms-2', api.endpoint || '/api');
          const top = createEl('div', 'mb-2');
          top.append(badge, path);
          const desc = createEl('p', 'mb-2 text-secondary', api.description || '');
          const curlText = `curl -X ${method} http://127.0.0.1:5000${api.endpoint || '/api'}`;
          const pre = createEl('pre', 'hc-code-block', curlText);
          listContainer.appendChild(makeInfoCard('ENDPOINT', api.endpoint || '/api', [top, desc, pre]));
        });
      }

      methods.forEach((m) => {
        const tab = createEl('button', 'hc-filter-tab', m);
        tab.type = 'button';
        tab.classList.toggle('is-active', state.activeApiMethodFilter === m);
        tab.addEventListener('click', () => {
          state.activeApiMethodFilter = m;
          tabs.querySelectorAll('.hc-filter-tab').forEach((t) => t.classList.remove('is-active'));
          tab.classList.add('is-active');
          renderFilteredApis();
        });
        tabs.appendChild(tab);
      });

      renderFilteredApis();
      wrap.append(tabs, listContainer);
      moduleViewBody.appendChild(wrap);
    } else if (sectionKey === 'folder_structure') {
      const treeText = (data || []).join('\n');
      const copyTreeBtn = createEl('button', 'hc-ghost-btn mb-3', 'Copy Folder Structure');
      copyTreeBtn.type = 'button';
      copyTreeBtn.addEventListener('click', () =>
        copyTextWithFeedback(treeText, copyTreeBtn, 'Copy Folder Structure')
      );
      const pre = createEl('pre', 'hc-code-block', treeText);
      moduleViewBody.appendChild(makeInfoCard('FILESYSTEM', 'Recommended Project Tree', [copyTreeBtn, pre]));
    } else if (sectionKey === 'implementation_plan') {
      moduleViewBody.appendChild(
        buildInteractiveChecklist(
          'implementation_plan',
          data || [],
          (entry, idx) => `${idx + 1}. ${entry.step}`,
          (entry) => entry.time_estimate || 'TBD'
        )
      );
    } else if (sectionKey === 'team_management') {
      const grid = createEl('div', 'hc-module-grid');
      (data || []).forEach((member) => {
        grid.appendChild(
          makeInfoCard('ROLE', member.role || 'Contributor', [
            createEl('div', 'hc-stack-key mb-1', 'Primary Focus'),
            createEl('p', 'mb-3 text-light', member.focus || ''),
            createEl('div', 'hc-stack-key mb-2', 'Key Deliverables'),
            makeBulletList(member.deliverables),
          ])
        );
      });
      moduleViewBody.appendChild(grid);
    } else if (sectionKey === 'testing_qa') {
      moduleViewBody.appendChild(
        buildInteractiveChecklist(
          'testing_qa',
          data || [],
          (tc) => `[${tc.area}] ${tc.scenario}`,
          (tc) => tc.priority || 'P1'
        )
      );
    } else if (sectionKey === 'security') {
      moduleViewBody.appendChild(
        buildInteractiveChecklist(
          'security',
          data || [],
          (item) => `${item.control}: ${item.implementation}`,
          () => 'Control'
        )
      );
    } else if (sectionKey === 'deployment') {
      const wrap = createEl('div', 'hc-module-grid-single');
      const buildCmd = data.build_command || 'pip install -r requirements.txt';
      const startCmd = data.start_command || 'gunicorn app:app';
      const cmdsText = `# Build\n${buildCmd}\n\n# Start\n${startCmd}`;
      const copyCmdBtn = createEl('button', 'hc-ghost-btn mb-2', 'Copy Commands');
      copyCmdBtn.type = 'button';
      copyCmdBtn.addEventListener('click', () => copyTextWithFeedback(cmdsText, copyCmdBtn, 'Copy Commands'));

      const envRow = createEl('div', 'd-flex flex-wrap gap-2 mt-2');
      (data.env_vars || []).forEach((ev) => envRow.appendChild(createEl('span', 'hc-card-badge', ev)));

      wrap.append(
        makeInfoCard('TARGET', `Platform: ${data.platform || 'Render'}`, [
          copyCmdBtn,
          createEl('pre', 'hc-code-block mb-3', cmdsText),
          createEl('div', 'hc-stack-key', 'Required Environment Variables'),
          envRow,
        ]),
        buildInteractiveChecklist('deployment', data.steps || [], (step, i) => `${i + 1}. ${step}`, () => 'Launch')
      );
      moduleViewBody.appendChild(wrap);
    } else if (sectionKey === 'cost_estimation') {
      const wrap = createEl('div', 'hc-module-grid-single');
      const headerCard = makeInfoCard('ESTIMATE', data.monthly_estimate_usd || '$0/mo', [
        createEl(
          'span',
          `hc-fit-badge ${data.free_tier_viable ? 'hc-fit-easy' : 'hc-fit-moderate'}`,
          data.free_tier_viable ? 'Free Tier Viable' : 'Paid Tier Recommended'
        ),
      ]);
      const grid = createEl('div', 'hc-module-grid');
      (data.breakdown || []).forEach((item) => {
        grid.appendChild(
          makeInfoCard(item.tier || 'Tier', item.service || 'Service', [
            createEl('div', 'hc-kpi-value', item.estimated_cost || '$0/mo'),
          ])
        );
      });
      wrap.append(headerCard, grid);
      moduleViewBody.appendChild(wrap);
    }
  }

  function renderProjectsView() {
    projectsGrid.replaceChildren();
    const query = (projectsSearchInput.value || '').trim().toLowerCase();
    const filtered = state.historyItems.filter((item) =>
      String(item.idea || '').toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
      projectsGrid.appendChild(
        createEl(
          'div',
          'hc-history-empty',
          query ? 'No saved projects match your search.' : 'No saved projects yet. Generate one on the Dashboard!'
        )
      );
      return;
    }

    filtered.forEach((item) => {
      const card = createEl('article', 'hc-card');
      const header = createEl('div', 'hc-card-header d-flex align-items-center justify-content-between gap-2');
      const left = createEl('div');
      left.append(
        createEl('span', 'hc-artifact-eyebrow', `PROJECT #${item.id}`),
        createEl('div', 'hc-history-time', formatTimestamp(item.created_at))
      );
      header.append(left, createEl('span', 'hc-history-status', 'Saved'));

      const title = createEl('p', 'hc-card-body text-light mb-3', item.idea);

      const actions = createEl('div', 'd-flex flex-wrap gap-2');
      const openBtn = createEl('button', 'hc-btn-primary hc-btn-sm flex-fill', 'Open Blueprint');
      openBtn.type = 'button';
      openBtn.addEventListener('click', async () => {
        await openHistoryItem(item);
        switchView('dashboard');
      });

      const exportLink = createEl('a', 'hc-ghost-btn text-decoration-none', 'Export .md');
      exportLink.href = `/api/export/${encodeURIComponent(item.id)}`;
      exportLink.setAttribute('download', 'plan.md');

      const deleteBtn = createEl('button', 'hc-ghost-btn hc-project-delete-btn');
      deleteBtn.type = 'button';
      deleteBtn.title = 'Delete saved project';
      deleteBtn.setAttribute('aria-label', `Delete saved project: ${item.idea}`);
      deleteBtn.appendChild(createTrashIconSvg());
      deleteBtn.addEventListener('click', () => deleteHistoryItem(item, deleteBtn));

      actions.append(openBtn, exportLink, deleteBtn);
      card.append(header, title, actions);
      projectsGrid.appendChild(card);
    });
  }

  function renderExportView() {
    if (!state.currentPlan) {
      exportEmptyState.classList.remove('d-none');
      exportGrid.classList.add('d-none');
      exportPreviewPanel.classList.add('d-none');
      return;
    }
    exportEmptyState.classList.add('d-none');
    exportGrid.classList.remove('d-none');
  }

  function renderActiveSubView() {
    if (state.activeView === 'projects') renderProjectsView();
    else if (state.activeView === 'export') renderExportView();
    else if (MODULES_META.some((m) => m.key === state.activeView)) {
      renderModuleView(state.activeView);
    }
  }

  function switchView(viewName) {
    state.activeView = viewName;
    setMobileSidebarOpen(false);

    document.querySelectorAll('.hc-nav-item').forEach((btn) => {
      const isMatch = btn.dataset.view === viewName;
      btn.classList.toggle('is-active', isMatch);
      if (isMatch) {
        const parentDropdown = btn.closest('.hc-sidebar-dropdown');
        if (parentDropdown) {
          parentDropdown.classList.add('is-open');
          const trigger = parentDropdown.querySelector('.hc-sidebar-dropdown-trigger');
          if (trigger) trigger.setAttribute('aria-expanded', 'true');
        }
      }
    });

    const isModule = MODULES_META.some((m) => m.key === viewName);
    viewDashboard.classList.toggle('d-none', viewName !== 'dashboard');
    viewProjects.classList.toggle('d-none', viewName !== 'projects');
    viewModule.classList.toggle('d-none', !isModule);
    viewExport.classList.toggle('d-none', viewName !== 'export');

    renderActiveSubView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Sidebar & Subview Event Listeners
  sidebarToggleBtn.addEventListener('click', () => {
    setMobileSidebarOpen(!appSidebar.classList.contains('is-open'));
  });

  sidebarBackdrop.addEventListener('click', () => setMobileSidebarOpen(false));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && appSidebar.classList.contains('is-open')) {
      setMobileSidebarOpen(false);
    }
  });

  document.querySelectorAll('.hc-sidebar-dropdown-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const dropdown = trigger.closest('.hc-sidebar-dropdown');
      if (!dropdown) return;
      const willOpen = !dropdown.classList.contains('is-open');
      dropdown.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  });

  document.querySelectorAll('.hc-nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.view) switchView(btn.dataset.view);
    });
  });

  document.querySelectorAll('[data-jump-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.jumpView) switchView(btn.dataset.jumpView);
    });
  });

  projectsSearchInput.addEventListener('input', renderProjectsView);

  modulePrevBtn.addEventListener('click', () => {
    if (modulePrevBtn.dataset.targetView) switchView(modulePrevBtn.dataset.targetView);
  });

  moduleNextBtn.addEventListener('click', () => {
    if (moduleNextBtn.dataset.targetView) switchView(moduleNextBtn.dataset.targetView);
  });

  moduleRefineToggle.addEventListener('click', () => {
    const willOpen = moduleRefineForm.classList.contains('d-none');
    moduleRefineForm.classList.toggle('d-none', !willOpen);
    moduleRefineToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    moduleRefineError.classList.add('d-none');
    if (willOpen) moduleRefineInput.focus();
  });

  moduleRefineCancel.addEventListener('click', () => {
    moduleRefineForm.classList.add('d-none');
    moduleRefineToggle.setAttribute('aria-expanded', 'false');
  });

  moduleRefineInput.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      moduleRefineForm.requestSubmit();
    }
  });

  moduleRefineForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!state.currentPlan) {
      moduleRefineError.textContent = 'Generate or open a blueprint first.';
      moduleRefineError.classList.remove('d-none');
      return;
    }
    const sectionName = state.activeView;
    const feedback = moduleRefineInput.value.trim();
    if (!feedback) {
      moduleRefineError.textContent = 'Enter what you want updated in this module.';
      moduleRefineError.classList.remove('d-none');
      moduleRefineInput.focus();
      return;
    }

    moduleRefineError.classList.add('d-none');
    moduleRefineInput.disabled = true;
    moduleRefineApply.disabled = true;
    moduleRefineCancel.disabled = true;
    moduleRefineSpinner.classList.remove('d-none');
    moduleRefineApplyLabel.textContent = 'Refining...';

    try {
      const idea = activeIdeaTitle.textContent.trim() || state.lastIdea;
      const currentVal =
        getEffectiveSectionData(sectionName, state.currentPlan, idea) ??
        state.currentPlan[sectionName] ??
        '';
      console.log('Refining module:', sectionName, feedback);
      const response = await fetch('/api/refine-section', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea,
          section_name: sectionName,
          current_section: currentVal,
          feedback,
        }),
      });
      const payload = await response.json().catch(() => null);
      console.log('Module refine response:', response.status, payload);
      if (!response.ok || !payload || payload.updated_value === undefined) {
        throw new Error((payload && payload.error) || 'Failed to refine module, try again');
      }

      state.currentPlan[sectionName] = payload.updated_value;
      if (sectionName === 'architecture') {
        state.currentPlan.architecture_diagram = [];
      }
      if (state.activeHistoryId && state.planCache.has(state.activeHistoryId)) {
        state.planCache.set(state.activeHistoryId, state.currentPlan);
      }
      if (SECTION_RENDERERS[sectionName]) {
        SECTION_RENDERERS[sectionName](payload.updated_value);
      }
      updateDashboardOverview();
      moduleRefineInput.value = '';
      renderModuleView(sectionName);
    } catch (err) {
      console.error('Module refine failed:', err);
      moduleRefineError.textContent = err.message || 'Failed to refine module, try again';
      moduleRefineError.classList.remove('d-none');
    } finally {
      moduleRefineInput.disabled = false;
      moduleRefineApply.disabled = false;
      moduleRefineCancel.disabled = false;
      moduleRefineSpinner.classList.add('d-none');
      moduleRefineApplyLabel.textContent = 'Apply Refinement';
    }
  });

  // Export Blueprint Hub Actions
  function downloadBlob(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  exportMdAction.addEventListener('click', () => {
    if (!state.currentPlan) return;
    if (state.activeHistoryId) {
      window.location.href = `/api/export/${encodeURIComponent(state.activeHistoryId)}`;
    } else {
      const md = buildClientMarkdown(activeIdeaTitle.textContent.trim() || state.lastIdea, state.currentPlan);
      downloadBlob('plan.md', md, 'text/markdown');
    }
  });

  exportAntigravityAction.addEventListener('click', async () => {
    if (!state.currentPlan) return;
    const idea = activeIdeaTitle.textContent.trim() || state.lastIdea;
    exportAntigravityAction.disabled = true;
    exportAntigravityAction.textContent = 'Generating...';
    try {
      const response = await fetch('/api/generate-antigravity-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, plan: state.currentPlan }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload || !payload.prompt_text) {
        throw new Error('Could not generate prompt.');
      }
      exportPreviewTitle.textContent = 'ANTIGRAVITY PROMPT';
      exportPreviewTextarea.value = payload.prompt_text;
      exportPreviewPanel.classList.remove('d-none');
      await copyTextWithFeedback(payload.prompt_text, exportAntigravityAction, 'Generate & Copy Prompt');
    } catch {
      exportAntigravityAction.textContent = 'Generate & Copy Prompt';
    } finally {
      exportAntigravityAction.disabled = false;
    }
  });

  exportCopyJsonAction.addEventListener('click', () => {
    if (!state.currentPlan) return;
    const jsonText = JSON.stringify(state.currentPlan, null, 2);
    exportPreviewTitle.textContent = 'BLUEPRINT JSON';
    exportPreviewTextarea.value = jsonText;
    exportPreviewPanel.classList.remove('d-none');
    copyTextWithFeedback(jsonText, exportCopyJsonAction, 'Copy JSON');
  });

  exportDlJsonAction.addEventListener('click', () => {
    if (!state.currentPlan) return;
    downloadBlob('blueprint.json', JSON.stringify(state.currentPlan, null, 2), 'application/json');
  });

  exportCopySqlAction.addEventListener('click', () => {
    if (!state.currentPlan) return;
    const ddl = generateSqlDdl(state.currentPlan);
    exportPreviewTitle.textContent = 'SQLITE DDL';
    exportPreviewTextarea.value = ddl;
    exportPreviewPanel.classList.remove('d-none');
    copyTextWithFeedback(ddl, exportCopySqlAction, 'Copy SQL');
  });

  exportCopyTreeAction.addEventListener('click', () => {
    if (!state.currentPlan) return;
    const idea = activeIdeaTitle.textContent.trim() || state.lastIdea;
    const tree = getEffectiveSectionData('folder_structure', state.currentPlan, idea).join('\n');
    exportPreviewTitle.textContent = 'FOLDER STRUCTURE';
    exportPreviewTextarea.value = tree;
    exportPreviewPanel.classList.remove('d-none');
    copyTextWithFeedback(tree, exportCopyTreeAction, 'Copy Tree');
  });

  exportPreviewClose.addEventListener('click', () => {
    exportPreviewPanel.classList.add('d-none');
  });

  // Initialize UI
  updateCharCounter();
  loadHistory();
})();
