/**
 * SAP S/4HANA Fiori Launchpad — Standard Fiori Navigation, Populated Resume Tiles & Bar Chart
 * --------------------------------------------------------------------------------------------
 * 100% data-driven from /data/profile.json, /data/projects.json, and /data/configs/*.json.
 */

(function () {
  "use strict";

  const state = {
    profile: null,
    projects: [],
    configsIndex: [],
    configDetailsCache: {},
    activeView: "home", // "home" | "spro" | "analytics" | "joule" | "hire"
    activeModuleFilter: "All",
    configSearchTerm: "",
    homeBarChart: null,
    appBarChart: null,
    lightboxZoom: 1,
    completedPrereqs: {},
  };

  // =========================================================================
  // HELPERS
  // =========================================================================
  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function resolvePath(path) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    if (path.startsWith("/assets/") || path.startsWith("/data/")) {
      return "." + path;
    }
    return path;
  }

  function getInitials(name) {
    const parts = String(name || "SK").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "SK";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function calculateExperience(startDateStr) {
    const start = new Date(`${startDateStr}T00:00:00`);
    const now = new Date();

    if (Number.isNaN(start.getTime()) || start > now) {
      return { years: 0, months: 0, totalMonths: 0, longText: "0 Months", shortText: "0 Mos" };
    }

    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();

    if (now.getDate() < start.getDate()) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    const totalMonths = years * 12 + months;
    const yrLong = years === 1 ? "Year" : "Years";
    const moLong = months === 1 ? "Month" : "Months";
    const yrShort = years === 1 ? "Yr" : "Yrs";
    const moShort = months === 1 ? "Mo" : "Mos";

    let longText = "";
    let shortText = "";

    if (years > 0 && months > 0) {
      longText = `${years} ${yrLong}, ${months} ${moLong}`;
      shortText = `${years} ${yrShort} ${months} ${moShort}`;
    } else if (years > 0) {
      longText = `${years} ${yrLong}`;
      shortText = `${years} ${yrShort}`;
    } else if (months > 0) {
      longText = `${months} ${moLong}`;
      shortText = `${months} ${moShort}`;
    } else {
      longText = "< 1 Month";
      shortText = "< 1 Mo";
    }

    return { years, months, totalMonths, longText, shortText };
  }

  async function fetchJson(url) {
    const res = await fetch(resolvePath(url), { cache: "no-cache" });
    if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
    return res.json();
  }

  async function loadConfigDetail(slugOrEntry) {
    const entry =
      typeof slugOrEntry === "string"
        ? state.configsIndex.find((item) => item.slug === slugOrEntry)
        : slugOrEntry;

    if (!entry) throw new Error("Configuration entry not found in /data/configs/index.json");
    if (state.configDetailsCache[entry.slug]) return state.configDetailsCache[entry.slug];

    const data = await fetchJson(`./data/configs/${entry.dataFile}`);
    state.configDetailsCache[entry.slug] = data;
    return data;
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById("fioriToast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
  }

  // =========================================================================
  // THEME SWITCHER
  // =========================================================================
  function initTheme() {
    const saved = localStorage.getItem("fiori-quartz-theme");
    const initialTheme = saved === "dark" ? "dark" : "light";
    applyTheme(initialTheme);

    document.getElementById("themeToggleBtn")?.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      const next = current === "dark" ? "light" : "dark";
      applyTheme(next);
      localStorage.setItem("fiori-quartz-theme", next);
      renderAllBarCharts();
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const icon = document.getElementById("themeIcon");
    const label = document.getElementById("themeLabel");
    if (icon && label) {
      if (theme === "dark") {
        icon.textContent = "☀️";
        label.textContent = "Light";
      } else {
        icon.textContent = "🌙";
        label.textContent = "Dark";
      }
    }
  }

  // =========================================================================
  // STANDARD SAP FIORI SHELL BACK & APP NAVIGATION
  // =========================================================================
  const VIEW_TITLES = {
    home: "Home",
    spro: "SAP SPRO Configuration Hub",
    analytics: "Experience & Projects",
    joule: "SAP Joule AI Copilot",
    hire: "Hire Me & Quick Connect",
  };

  function navigateToView(viewName, updateHash = true) {
    const valid = ["home", "spro", "analytics", "joule", "hire"];
    const target = valid.includes(viewName) ? viewName : "home";
    state.activeView = target;

    document.getElementById("homeLaunchpadView").hidden = target !== "home";
    document.getElementById("fioriAnchorBar").hidden = target !== "home";
    document.getElementById("shellBackBtn").hidden = target === "home";

    const candidateName = state.profile?.name || "Santhosh Kumar M";
    document.getElementById("shellAppTitle").textContent = `${VIEW_TITLES[target]} — ${candidateName}`;

    ["spro", "analytics", "joule", "hire"].forEach((v) => {
      const el = document.getElementById(`app-${v}`);
      if (el) el.hidden = target !== v;
    });

    if (target === "analytics") {
      requestAnimationFrame(() => {
        state.appBarChart = renderBarChart("analyticsBarChartCanvas", state.appBarChart);
      });
    } else if (target === "home") {
      requestAnimationFrame(() => {
        state.homeBarChart = renderBarChart("homeBarChartCanvas", state.homeBarChart);
      });
    }

    if (updateHash) {
      const nextHash = target === "home" ? "#home" : `#app/${target}`;
      if (window.location.hash !== nextHash) {
        history.pushState(null, "", nextHash);
      }
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initNavigation() {
    document.querySelectorAll("[data-open-app]").forEach((tile) => {
      tile.addEventListener("click", () => navigateToView(tile.dataset.openApp));
    });

    document.querySelectorAll("[data-back-home]").forEach((btn) => {
      btn.addEventListener("click", () => navigateToView("home"));
    });

    document.getElementById("shellBackBtn")?.addEventListener("click", () => {
      // Standard SAP Fiori Nav-Back behavior
      if (window.location.hash && window.location.hash !== "#home") {
        navigateToView("home");
      } else {
        navigateToView("home");
      }
    });

    document.getElementById("shellHomeBtn")?.addEventListener("click", () => navigateToView("home"));
    document.getElementById("shellJouleBtn")?.addEventListener("click", () => navigateToView("joule"));
    document.getElementById("shellAvatarBtn")?.addEventListener("click", () => navigateToView("hire"));

    window.addEventListener("hashchange", () => {
      const h = window.location.hash;
      if (h.startsWith("#app/")) {
        navigateToView(h.replace("#app/", ""), false);
      } else {
        navigateToView("home", false);
      }
    });

    // Anchor bar tabs active state
    const tabs = Array.from(document.querySelectorAll(".anchor-tab"));
    tabs.forEach((t) => {
      t.addEventListener("click", () => {
        tabs.forEach((x) => x.classList.remove("active"));
        t.classList.add("active");
      });
    });
  }

  // =========================================================================
  // HYDRATE HOME TILES, CATALOG TILES, RESUME SNAPSHOT & HIRE VIEW
  // =========================================================================
  function renderProfileAndResumeTiles() {
    const p = state.profile;
    if (!p) return;

    const exp = calculateExperience(p.careerStartDate);
    const initials = getInitials(p.name);
    const metrics = p.metrics || {};

    // Shell Bar
    document.getElementById("shellAppTitle").textContent = `Home — ${p.name}`;
    document.getElementById("shellExperienceBadge").textContent = exp.shortText;
    document.getElementById("shellAvatarInitials").textContent = initials;

    // Group 1 Core 4 Tiles (Richly Populated from Resume & /data/)
    document.getElementById("homeAvailabilityLabel").textContent = p.availability?.label || "Open to SAP FI / S4HANA Roles";
    document.getElementById("tileSproCount").textContent = String(state.configsIndex.length);
    document.getElementById("homeTenureKpi").textContent = exp.shortText;
    document.getElementById("homeProjectCount").textContent = `${state.projects.length} Projects →`;

    const firstExp = p.experienceHistory?.[0];
    if (firstExp) {
      document.getElementById("tileEmployerSub").textContent = `${firstExp.company} (${firstExp.period})`;
    }
    document.getElementById("tileClientsSummary").textContent = `${metrics.clientsHandled || 4} Clients • ${
      metrics.isoFormatsDesigned || 150
    }+ XML Formats • ${state.projects.length} Case Studies`;
    document.getElementById("tileLocationSub").textContent = `${p.location || "Chennai, India"} • ${p.phone || ""}`;
    document.getElementById("tileSlaKpi").textContent = metrics.slaCompliance || "98%";
    document.getElementById("tileEmailSub").textContent = p.email;

    // Group 3 Resume Snapshot Card
    const resumeCard = document.getElementById("homeResumeCard");
    if (resumeCard) {
      const edu = p.education || {};
      const expBlock = firstExp
        ? `
          <div class="resume-block">
            <div class="resume-block-title">Professional Experience</div>
            <div style="font-size:13px; font-weight:700;">${escapeHtml(firstExp.title)} — ${escapeHtml(
            firstExp.company
          )}</div>
            <div style="font-size:11.5px; color:var(--sap-text-secondary); margin-bottom:6px;">
              ${escapeHtml(firstExp.period)} • ${escapeHtml(firstExp.location)} • Clients: ${escapeHtml(
            (firstExp.clients || []).join(", ")
          )}
            </div>
            <ul class="resume-list">
              ${(firstExp.highlights || []).map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
            </ul>
          </div>`
        : "";

      const eduBlock = edu.degree
        ? `
          <div class="resume-block">
            <div class="resume-block-title">Education</div>
            <div style="font-size:12.5px; font-weight:700;">${escapeHtml(edu.degree)} (${escapeHtml(
            edu.year
          )})</div>
            <div style="font-size:12px; color:var(--sap-text-secondary);">${escapeHtml(edu.institution)}</div>
          </div>`
        : "";

      const skillsBlock = `
        <div class="resume-block">
          <div class="resume-block-title">SAP S/4HANA FI/CO &amp; Treasury Competencies</div>
          <div class="tile-mini-tags">
            ${(p.coreCompetencies || [])
              .concat((p.extendedSkills || []).slice(0, 10))
              .map((s) => `<span class="mini-tag">${escapeHtml(s)}</span>`)
              .join("")}
          </div>
        </div>`;

      resumeCard.innerHTML = `
        <div class="panel-header">
          <div>
            <h3 class="panel-title">${escapeHtml(p.name)} — ${escapeHtml(p.role)}</h3>
            <p class="panel-subtitle">${escapeHtml(p.location)} • ${escapeHtml(exp.longText)} Experience</p>
          </div>
          <button type="button" class="fiori-btn fiori-btn-primary fiori-btn-sm" id="homeOpenHireBtn">
            CV &amp; Connect →
          </button>
        </div>
        ${expBlock}
        ${eduBlock}
        ${skillsBlock}
      `;

      document.getElementById("homeOpenHireBtn")?.addEventListener("click", () => navigateToView("hire"));
    }

    // App View 4: Hire Me & Connect
    document.getElementById("hireAvatarInitials").textContent = initials;
    document.getElementById("hireName").textContent = p.name;
    document.getElementById("hireRole").textContent = p.subtitle || p.role;
    document.getElementById("hireMeta").textContent = `${p.location || "India"} • ${exp.longText} Experience`;
    document.getElementById("hireSummary").textContent = p.summary || "";
    document.getElementById("hireEmailText").textContent = p.email;
    document.getElementById("hirePhoneText").textContent = p.phone || "";
    document.getElementById("hireTenureText").textContent = exp.longText;
    document.getElementById("hireSlaText").textContent = `${metrics.slaCompliance || "98%"} SLA • ${
      p.education?.degree || "B.E. ECE (2023)"
    }`;

    if (p.availability?.label) {
      document.getElementById("hireAvailabilityLabel").textContent = p.availability.label;
    }

    const compWrap = document.getElementById("hireCompetenciesWrap");
    if (compWrap) {
      const allSkills = [...(p.coreCompetencies || []), ...(p.extendedSkills || [])];
      compWrap.innerHTML = allSkills.map((c) => `<span class="fiori-module-tag">${escapeHtml(c)}</span>`).join("");
    }

    const resumeBtn = document.getElementById("resumeBtn");
    if (resumeBtn && p.resumePdfPath) resumeBtn.href = resolvePath(p.resumePdfPath);

    const linkedinBtn = document.getElementById("linkedinBtn");
    if (linkedinBtn && p.linkedinUrl) linkedinBtn.href = p.linkedinUrl;

    const calendlyDirectLink = document.getElementById("calendlyDirectLink");
    if (calendlyDirectLink && p.calendlyUrl) calendlyDirectLink.href = p.calendlyUrl;
    document.getElementById("modalCandidateName").textContent = p.name;
  }

  /**
   * Renders Group 2 on the Home Launchpad: populated quick-access tiles
   * for all SPRO guides + all delivered client projects.
   */
  function renderHomeQuickCatalog() {
    const row = document.getElementById("homeQuickCatalogRow");
    if (!row) return;

    const sproTiles = state.configsIndex
      .map(
        (c) => `
        <button type="button" class="fiori-tile catalog-tile" data-quick-config="${escapeHtml(c.slug)}">
          <div>
            <div class="catalog-badges">
              <span class="fiori-status-chip chip-mono">${escapeHtml(c.tcode)}</span>
              <span class="fiori-status-chip chip-blue">SPRO Guide</span>
            </div>
            <div class="tile-title">${escapeHtml(c.tileTitle || c.title)}</div>
            <p class="tile-subtitle" style="margin-top:3px;">${escapeHtml(c.module)}</p>
          </div>
          <div class="tile-footer">
            <span class="tile-data-line">${escapeHtml(c.status || "Guide")}</span>
            <span class="tile-footer-link">Open Guide →</span>
          </div>
        </button>`
      )
      .join("");

    const projectTiles = state.projects
      .map(
        (proj) => `
        <button type="button" class="fiori-tile catalog-tile" data-quick-project="${escapeHtml(proj.id)}">
          <div>
            <div class="catalog-badges">
              <span class="fiori-status-chip status-positive">Project</span>
              <span class="mini-tag">${escapeHtml(proj.industry)}</span>
            </div>
            <div class="tile-title">${escapeHtml(proj.title)}</div>
            <p class="tile-subtitle" style="margin-top:3px;">Client: ${escapeHtml(proj.client)}</p>
          </div>
          <div class="tile-footer">
            <span class="tile-data-line">${escapeHtml((proj.modules || []).slice(0, 3).join(" • "))}</span>
            <span class="tile-footer-link">Case Study →</span>
          </div>
        </button>`
      )
      .join("");

    row.innerHTML = sproTiles + projectTiles;

    row.querySelectorAll("[data-quick-config]").forEach((btn) => {
      btn.addEventListener("click", () => openConfigModal(btn.dataset.quickConfig));
    });

    row.querySelectorAll("[data-quick-project]").forEach((btn) => {
      btn.addEventListener("click", () => openProjectModal(btn.dataset.quickProject));
    });
  }

  // =========================================================================
  // BAR CHART (REPLACES DONUT CHART ON BOTH HOME & ANALYTICS VIEW)
  // =========================================================================
  function getBarChartConfig() {
    const p = state.profile || {};
    const exp = calculateExperience(p.careerStartDate || "2024-01-01");
    const metrics = p.metrics || { clientsHandled: 4, ticketsResolved: 250, isoFormatsDesigned: 150, slaCompliance: "98%" };
    const slaNum = parseInt(String(metrics.slaCompliance || "98").replace(/\D/g, ""), 10) || 98;
    const projectCount = state.projects.length;

    const labels = [
      "Tickets Resolved (JIRA)",
      "ISO 20022 XML Formats",
      "SLA Compliance (%)",
      "SAP Tenure (Months)",
      "Clients Handled",
      "Delivered Projects",
    ];
    const values = [
      Number(metrics.ticketsResolved) || 250,
      Number(metrics.isoFormatsDesigned) || 150,
      slaNum,
      Math.max(exp.totalMonths, 1),
      Number(metrics.clientsHandled) || 4,
      projectCount,
    ];
    const displayLabels = [
      `${values[0]}+`,
      `${values[1]}+`,
      `${values[2]}%`,
      `${exp.shortText} (${values[3]} Mos)`,
      `${values[4]} Clients`,
      `${values[5]} Projects`,
    ];

    return { labels, values, displayLabels };
  }

  function renderBarChart(canvasId, existingInstance) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;

    const { labels, values, displayLabels } = getBarChartConfig();
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const textColor = isDark ? "#fafafa" : "#32363a";
    const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

    if (existingInstance) {
      existingInstance.destroy();
    }

    if (typeof window.Chart !== "function") {
      // Offline HTML Bar Chart fallback
      const parent = canvas.parentElement;
      if (parent) {
        const maxVal = Math.max(...values, 1);
        parent.innerHTML = labels
          .map((lbl, idx) => {
            const pct = Math.max(8, Math.round((values[idx] / maxVal) * 100));
            return `
              <div style="margin-bottom:8px;">
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:3px;">
                  <span>${escapeHtml(lbl)}</span>
                  <strong>${escapeHtml(displayLabels[idx])}</strong>
                </div>
                <div style="height:10px; background:var(--sap-subtle-bg); border-radius:3px; overflow:hidden;">
                  <div style="width:${pct}%; height:100%; background:#0A6ED1;"></div>
                </div>
              </div>`;
          })
          .join("");
      }
      return null;
    }

    const valueLabelsPlugin = {
      id: "sapBarValueLabels",
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        const meta = chart.getDatasetMeta(0);
        ctx.save();
        ctx.font = "600 11.5px Inter, Arial, sans-serif";
        ctx.fillStyle = textColor;
        ctx.textBaseline = "middle";
        meta.data.forEach((bar, i) => {
          ctx.fillText(displayLabels[i], bar.x + 8, bar.y);
        });
        ctx.restore();
      },
    };

    return new window.Chart(canvas, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "SAP FICO Metrics",
            data: values,
            minBarLength: 14,
            backgroundColor: ["#0A6ED1", "#008FD3", "#107E3E", "#5D36FF", "#E9730C", "#0A6ED1"],
            borderRadius: 3,
            barThickness: 18,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { right: 92 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? "#2c353f" : "#32363a",
            padding: 9,
            callbacks: {
              label: (ctx) => ` ${labels[ctx.dataIndex]}: ${displayLabels[ctx.dataIndex]}`,
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: { color: textColor, font: { size: 11 } },
          },
          y: {
            grid: { display: false },
            ticks: { color: textColor, font: { size: 11.5, weight: "600" } },
          },
        },
      },
      plugins: [valueLabelsPlugin],
    });
  }

  function renderAllBarCharts() {
    if (state.activeView === "home") {
      state.homeBarChart = renderBarChart("homeBarChartCanvas", state.homeBarChart);
    } else if (state.activeView === "analytics") {
      state.appBarChart = renderBarChart("analyticsBarChartCanvas", state.appBarChart);
    }
  }

  // =========================================================================
  // APP VIEW 1: SPRO HUB
  // =========================================================================
  function renderConfigModuleFilters() {
    const container = document.getElementById("configModuleFilters");
    if (!container) return;

    const categories = ["All", ...new Set(state.configsIndex.map((c) => c.category || c.module))];
    container.innerHTML = categories
      .map(
        (cat) => `
        <button type="button" class="filter-pill ${state.activeModuleFilter === cat ? "active" : ""}" data-category="${escapeHtml(cat)}">
          ${escapeHtml(cat)}
        </button>`
      )
      .join("");

    container.querySelectorAll(".filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeModuleFilter = btn.dataset.category;
        renderConfigModuleFilters();
        renderConfigList();
      });
    });
  }

  function renderConfigList() {
    const container = document.getElementById("configListContainer");
    const badge = document.getElementById("sproAppCountBadge");
    if (!container) return;

    if (badge) {
      badge.textContent = `${state.configsIndex.length} ${state.configsIndex.length === 1 ? "Guide" : "Guides"}`;
    }

    const term = state.configSearchTerm.trim().toLowerCase();
    const filtered = state.configsIndex.filter((item) => {
      const catMatch = state.activeModuleFilter === "All" || (item.category || item.module) === state.activeModuleFilter;
      if (!catMatch) return false;
      if (!term) return true;
      const hay = [item.title, item.tileTitle, item.shortTitle, item.tcode, item.module, item.category, item.summary, ...(item.keywords || [])]
        .join(" ")
        .toLowerCase();
      return hay.includes(term);
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div style="padding:14px; color:var(--sap-text-secondary);">No SPRO guides match "${escapeHtml(state.configSearchTerm)}".</div>`;
      return;
    }

    container.innerHTML = filtered
      .map((item) => {
        const isComplete = (item.status || "").toLowerCase().includes("complete");
        return `
          <button type="button" class="spro-guide-card" data-slug="${escapeHtml(item.slug)}">
            <div>
              <div class="spro-guide-badges">
                <span class="fiori-status-chip chip-mono">${escapeHtml(item.tcode)}</span>
                <span class="fiori-status-chip chip-blue">${escapeHtml(item.module)}</span>
                <span class="fiori-status-chip ${isComplete ? "status-positive" : "chip-warning"}">${escapeHtml(item.status || "Guide")}</span>
              </div>
              <div class="spro-guide-title">${escapeHtml(item.title)}</div>
              <div class="spro-guide-summary">${escapeHtml(item.summary)}</div>
            </div>
            <div class="spro-guide-cta">Open SPRO Steps &amp; Screenshots →</div>
          </button>`;
      })
      .join("");

    container.querySelectorAll(".spro-guide-card").forEach((card) => {
      card.addEventListener("click", () => openConfigModal(card.dataset.slug));
    });
  }

  async function openConfigModal(slug) {
    const overlay = document.getElementById("configModalOverlay");
    const body = document.getElementById("configModalBody");
    const titleEl = document.getElementById("configModalTitle");
    const modEl = document.getElementById("configModalModule");
    const tcodeEl = document.getElementById("configModalTcode");

    overlay.hidden = false;
    body.innerHTML = `<div style="padding:16px;">Loading SPRO Object Page from /data/configs/...</div>`;

    try {
      const data = await loadConfigDetail(slug);
      titleEl.textContent = data.title;
      modEl.textContent = data.module;
      tcodeEl.textContent = `T-Code: ${data.primaryTcode}`;

      const tablesHtml = (data.tables || [])
        .map(
          (t) => `
          <div class="table-badge-card">
            <code>${escapeHtml(t.table)}</code>
            <p>${escapeHtml(t.description)}</p>
          </div>`
        )
        .join("");

      const prereqHtml = (data.prerequisites || [])
        .map(
          (pr) => `
          <li>
            <strong>${escapeHtml(pr.label)}</strong>
            <span class="fiori-module-tag">${escapeHtml((pr.tcodes || []).join(", "))}</span>
          </li>`
        )
        .join("");

      const stepsHtml = (data.steps || [])
        .map(
          (step) => `
          <div class="joule-step-card">
            <div class="joule-step-head">
              <div class="joule-step-title">Step ${escapeHtml(step.stepNumber)}: ${escapeHtml(step.title)}</div>
              <span class="fiori-status-chip chip-mono">${escapeHtml(step.tcode)}</span>
            </div>
            ${step.sproPath ? `<div class="spro-path-box">${escapeHtml(step.sproPath)}</div>` : ""}
            <p style="font-size:13px; color:var(--sap-text-secondary); margin: 4px 0 6px;">${escapeHtml(step.description)}</p>
            ${
              step.tables && step.tables.length
                ? `<div style="display:flex; gap:5px; flex-wrap:wrap; margin-bottom:6px;">
                    ${step.tables.map((tb) => `<span class="fiori-module-tag">Table: ${escapeHtml(tb)}</span>`).join("")}
                   </div>`
                : ""
            }
            ${step.notes ? `<div style="font-size:12px; color:var(--sap-blue); font-weight:600;">💡 ${escapeHtml(step.notes)}</div>` : ""}
            ${step.screenshot ? renderScreenshotThumb(step.screenshot, step.caption || step.title) : ""}
          </div>`
        )
        .join("");

      body.innerHTML = `
        <div class="detail-section">
          <h3>Overview &amp; SPRO Path</h3>
          <p style="font-size:13px; color:var(--sap-text-secondary);">${escapeHtml(data.overview)}</p>
          <div class="spro-path-box" style="margin-top:10px;">
            <strong>SPRO Path:</strong> ${escapeHtml(data.sproPath)}
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
            <button type="button" class="fiori-btn fiori-btn-primary fiori-btn-sm" id="modalLaunchJouleBtn">
              ✦ Launch Guided Prerequisite Flow in Joule AI
            </button>
            <button type="button" class="fiori-btn fiori-btn-secondary fiori-btn-sm" id="modalCopySproBtn">
              📋 Copy SPRO Path
            </button>
          </div>
        </div>
        ${tablesHtml ? `<div class="detail-section"><h3>SAP Database Tables</h3><div class="tables-grid">${tablesHtml}</div></div>` : ""}
        ${prereqHtml ? `<div class="detail-section"><h3>Mandatory Prerequisites (${data.prerequisites.length})</h3><ol class="detail-list">${prereqHtml}</ol></div>` : ""}
        <div class="detail-section">
          <h3>Step-by-Step Configuration &amp; Sandbox Screenshots</h3>
          <div class="joule-step-list">${stepsHtml}</div>
        </div>
      `;

      document.getElementById("modalCopySproBtn")?.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(data.sproPath);
          showToast("SPRO path copied to clipboard!");
        } catch {
          showToast("Copy unavailable in this browser context.");
        }
      });

      document.getElementById("modalLaunchJouleBtn")?.addEventListener("click", () => {
        overlay.hidden = true;
        navigateToView("joule");
        startJouleTopicFlow(data.slug, `How to configure ${data.shortTitle || data.primaryTcode}?`);
      });

      bindScreenshotThumbs(body);
    } catch (err) {
      body.innerHTML = `<div style="padding:16px;">Error loading guide: ${escapeHtml(err.message)}</div>`;
    }
  }

  function initSproHub() {
    document.getElementById("configSearchInput")?.addEventListener("input", (e) => {
      state.configSearchTerm = e.target.value;
      renderConfigList();
    });

    const overlay = document.getElementById("configModalOverlay");
    document.getElementById("closeConfigModalBtn")?.addEventListener("click", () => {
      overlay.hidden = true;
    });
    overlay?.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.hidden = true;
    });
  }

  // =========================================================================
  // APP VIEW 2: ANALYTICS & PROJECTS
  // =========================================================================
  function renderAnalyticsView() {
    const p = state.profile;
    if (!p) return;

    const exp = calculateExperience(p.careerStartDate);
    const metrics = p.metrics || { clientsHandled: 4, ticketsResolved: 250, isoFormatsDesigned: 150, slaCompliance: "98%" };
    const projectCount = state.projects.length;

    document.getElementById("analyticsSlaBadge").textContent = `${metrics.slaCompliance} SLA`;
    document.getElementById("analyticsExpChip").textContent = exp.shortText;
    document.getElementById("projectCountBadge").textContent = `${projectCount} ${projectCount === 1 ? "Project" : "Projects"}`;

    const kpiGrid = document.getElementById("analyticsKpiGrid");
    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="kpi-stat-card">
          <span class="kpi-stat-label">SAP S/4HANA Tenure</span>
          <div class="kpi-stat-value" style="color:var(--sap-blue);">${escapeHtml(exp.shortText)}</div>
        </div>
        <div class="kpi-stat-card">
          <span class="kpi-stat-label">Clients Handled</span>
          <div class="kpi-stat-value" style="color:var(--sap-blue);">${escapeHtml(metrics.clientsHandled)}</div>
        </div>
        <div class="kpi-stat-card">
          <span class="kpi-stat-label">Tickets Resolved (JIRA)</span>
          <div class="kpi-stat-value" style="color:var(--sap-positive);">${escapeHtml(metrics.ticketsResolved)}+</div>
        </div>
        <div class="kpi-stat-card">
          <span class="kpi-stat-label">ISO 20022 XML Formats</span>
          <div class="kpi-stat-value" style="color:var(--sap-blue);">${escapeHtml(metrics.isoFormatsDesigned || 150)}+</div>
        </div>
        <div class="kpi-stat-card">
          <span class="kpi-stat-label">SLA Compliance</span>
          <div class="kpi-stat-value" style="color:var(--sap-positive);">${escapeHtml(metrics.slaCompliance)}</div>
        </div>
      `;
    }

    const projGrid = document.getElementById("projectsGrid");
    if (projGrid) {
      projGrid.innerHTML = state.projects
        .map(
          (proj) => `
          <button type="button" class="project-card" data-project-id="${escapeHtml(proj.id)}">
            <div>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <span class="fiori-status-chip chip-blue">${escapeHtml(proj.industry)}</span>
                <span class="fiori-status-chip chip-neutral">${escapeHtml(proj.projectType)}</span>
              </div>
              <div class="project-card-title" style="margin-top:8px;">${escapeHtml(proj.title)}</div>
              <div class="project-card-client">Client: ${escapeHtml(proj.client || "Enterprise")}</div>
            </div>
            <div class="project-modules-wrap">
              ${(proj.modules || []).slice(0, 5).map((m) => `<span class="fiori-module-tag">${escapeHtml(m)}</span>`).join("")}
            </div>
          </button>`
        )
        .join("");

      projGrid.querySelectorAll(".project-card").forEach((card) => {
        card.addEventListener("click", () => openProjectModal(card.dataset.projectId));
      });
    }
  }

  function openProjectModal(projectId) {
    const proj = state.projects.find((p) => p.id === projectId);
    if (!proj) return;

    const overlay = document.getElementById("projectModalOverlay");
    document.getElementById("projectModalTitle").textContent = proj.title;
    document.getElementById("projectModalType").textContent = proj.projectType;
    document.getElementById("projectModalIndustry").textContent = proj.industry;

    const body = document.getElementById("projectModalBody");
    body.innerHTML = `
      <div class="detail-section">
        <h3>Client &amp; Scope</h3>
        <p style="font-size:13px; color:var(--sap-text-primary); font-weight:600; margin-bottom:4px;">
          ${escapeHtml(proj.client || "")} ${proj.duration ? `• ${escapeHtml(proj.duration)}` : ""}
        </p>
        <p style="font-size:13px; color:var(--sap-text-secondary);">${escapeHtml(proj.summary)}</p>
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:10px;">
          ${(proj.modules || []).map((m) => `<span class="fiori-status-chip chip-blue">${escapeHtml(m)}</span>`).join("")}
        </div>
      </div>
      ${
        proj.challenges && proj.challenges.length
          ? `<div class="detail-section"><h3>Business Challenges</h3><ul class="detail-list">${proj.challenges
              .map((c) => `<li>${escapeHtml(c)}</li>`)
              .join("")}</ul></div>`
          : ""
      }
      <div class="detail-section">
        <h3>SPRO Solutions &amp; Key Achievements</h3>
        <ul class="detail-list">${(proj.keyAchievements || []).map((a) => `<li>${escapeHtml(a)}</li>`).join("")}</ul>
      </div>
      <div class="detail-section">
        <h3>SAP T-Codes Used</h3>
        <div style="display:flex; flex-wrap:wrap; gap:6px;">
          ${(proj.tcodesUsed || []).map((tc) => `<span class="fiori-status-chip chip-mono">${escapeHtml(tc)}</span>`).join("")}
        </div>
      </div>
    `;

    overlay.hidden = false;
  }

  function initProjectModal() {
    const overlay = document.getElementById("projectModalOverlay");
    document.getElementById("closeProjectModalBtn")?.addEventListener("click", () => {
      overlay.hidden = true;
    });
    overlay?.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.hidden = true;
    });
  }

  // =========================================================================
  // SCREENSHOT LIGHTBOX
  // =========================================================================
  function renderScreenshotThumb(src, caption) {
    const resolved = resolvePath(src);
    return `
      <button type="button" class="screenshot-thumb-btn" data-src="${escapeHtml(resolved)}" data-caption="${escapeHtml(caption)}" title="Click to zoom sandbox screenshot">
        <img src="${escapeHtml(resolved)}" alt="${escapeHtml(caption)}" loading="lazy" />
        <div class="screenshot-caption-bar">
          <span>${escapeHtml(caption)}</span>
          <span class="fiori-status-chip chip-blue">🔍 Zoom</span>
        </div>
      </button>
    `;
  }

  function bindScreenshotThumbs(rootEl) {
    rootEl.querySelectorAll(".screenshot-thumb-btn").forEach((btn) => {
      btn.addEventListener("click", () => openLightbox(btn.dataset.src, btn.dataset.caption));
    });
  }

  function openLightbox(src, caption) {
    const overlay = document.getElementById("lightboxOverlay");
    const img = document.getElementById("lightboxImage");
    const cap = document.getElementById("lightboxCaption");
    state.lightboxZoom = 1;
    img.src = src;
    img.style.transform = "scale(1)";
    cap.textContent = caption || "SAP S/4HANA Sandbox Screenshot";
    document.getElementById("zoomPercentLabel").textContent = "100%";
    overlay.hidden = false;
  }

  function initLightbox() {
    const overlay = document.getElementById("lightboxOverlay");
    const img = document.getElementById("lightboxImage");
    const pct = document.getElementById("zoomPercentLabel");

    const updateZoom = (next) => {
      state.lightboxZoom = Math.min(2.4, Math.max(0.6, next));
      img.style.transform = `scale(${state.lightboxZoom})`;
      pct.textContent = `${Math.round(state.lightboxZoom * 100)}%`;
    };

    document.getElementById("zoomInBtn")?.addEventListener("click", () => updateZoom(state.lightboxZoom + 0.25));
    document.getElementById("zoomOutBtn")?.addEventListener("click", () => updateZoom(state.lightboxZoom - 0.25));
    document.getElementById("zoomResetBtn")?.addEventListener("click", () => updateZoom(1));
    document.getElementById("closeLightboxBtn")?.addEventListener("click", () => {
      overlay.hidden = true;
    });
    overlay?.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.hidden = true;
    });
  }

  // =========================================================================
  // APP VIEW 3: SAP JOULE AI COPILOT
  // =========================================================================
  function appendChatMessage(role, htmlContent) {
    const stream = document.getElementById("jouleChatStream");
    if (!stream) return null;
    const msgDiv = document.createElement("div");
    msgDiv.className = `chat-msg ${role}`;
    msgDiv.innerHTML = `<div class="chat-bubble">${htmlContent}</div>`;
    stream.appendChild(msgDiv);
    bindScreenshotThumbs(msgDiv);
    stream.scrollTop = stream.scrollHeight;
    return msgDiv;
  }

  function getCompletedSet(slug) {
    if (!state.completedPrereqs[slug]) state.completedPrereqs[slug] = new Set();
    return state.completedPrereqs[slug];
  }

  function resetJouleChat() {
    const stream = document.getElementById("jouleChatStream");
    if (!stream) return;
    stream.innerHTML = "";

    const configNames = state.configsIndex
      .map((c) => `<strong>${escapeHtml(c.tcode)}</strong> (${escapeHtml(c.shortTitle || c.title)})`)
      .join(" • ");

    appendChatMessage(
      "assistant",
      `
      <p>Hello! I'm <strong>SAP Joule FI Copilot</strong>, powered live by your SPRO blueprints in <code>/data/configs/</code>.</p>
      <p style="margin-top:6px; font-size:12.5px; color:var(--sap-text-secondary);">
        Ask <em>"How to configure BP?"</em> (or click a starter prompt above) to check mandatory prerequisites, drill into sub-guides like <strong>GL (FS00)</strong> or <strong>Company Code (OX02)</strong>, and zoom into sandbox screenshots.
      </p>
      <div style="margin-top:8px; font-size:12px; color:var(--sap-blue);">Registered Guides: ${configNames || "None"}</div>
      `
    );
  }

  function renderAllConfigurationsInJoule() {
    const cardsHtml = state.configsIndex
      .map(
        (item) => `
        <div class="prereq-item" style="flex-wrap:wrap;">
          <div>
            <span class="fiori-status-chip chip-mono">${escapeHtml(item.tcode)}</span>
            <strong style="margin-left:6px;">${escapeHtml(item.title)}</strong>
            <div style="font-size:11.5px; color:var(--sap-text-secondary); margin-top:3px;">${escapeHtml(item.summary)}</div>
          </div>
          <div style="display:flex; gap:6px; margin-top:6px;">
            <button type="button" class="fiori-btn fiori-btn-primary fiori-btn-sm joule-start-guide-btn" data-slug="${escapeHtml(item.slug)}">▶ Start Guided Flow</button>
            <button type="button" class="fiori-btn fiori-btn-secondary fiori-btn-sm joule-open-reader-btn" data-slug="${escapeHtml(item.slug)}">📖 Open Object Page</button>
          </div>
        </div>`
      )
      .join("");

    const msgEl = appendChatMessage(
      "assistant",
      `<p>Here are all <strong>${state.configsIndex.length} SPRO configurations</strong> registered in <code>/data/configs/index.json</code>:</p>
       <div class="joule-card"><div class="prereq-checklist">${cardsHtml}</div></div>`
    );

    msgEl?.querySelectorAll(".joule-start-guide-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const entry = state.configsIndex.find((c) => c.slug === btn.dataset.slug);
        startJouleTopicFlow(btn.dataset.slug, `How to configure ${entry?.shortTitle || btn.dataset.slug}?`);
      });
    });

    msgEl?.querySelectorAll(".joule-open-reader-btn").forEach((btn) => {
      btn.addEventListener("click", () => openConfigModal(btn.dataset.slug));
    });
  }

  function renderPrerequisitesChecklist(topicData) {
    const completedSet = getCompletedSet(topicData.slug);
    const prereqs = topicData.prerequisites || [];

    const checklistHtml = prereqs
      .map((pr, idx) => {
        const isDone = completedSet.has(pr.id);
        return `
          <li class="prereq-item ${isDone ? "done" : ""}">
            <div class="prereq-item-left">
              <span class="prereq-num">${isDone ? "✓" : idx + 1}</span>
              <span>${escapeHtml(pr.label)}</span>
            </div>
            <span class="fiori-module-tag">${escapeHtml((pr.tcodes || []).join(" / "))}</span>
          </li>`;
      })
      .join("");

    const pillsHtml = prereqs
      .map((pr) => {
        const isDone = completedSet.has(pr.id);
        return `
          <button type="button" class="prereq-action-pill ${isDone ? "done" : ""}" data-prereq-id="${escapeHtml(pr.id)}">
            ${isDone ? "✓ " : "⚙️ "}${escapeHtml(pr.buttonLabel)}
          </button>`;
      })
      .join("");

    const msgEl = appendChatMessage(
      "assistant",
      `
      <p>Before configuring <strong>${escapeHtml(topicData.title)}</strong> (<code>${escapeHtml(topicData.primaryTcode)}</code>), verify these <strong>Mandatory Prerequisites</strong>:</p>
      <div class="joule-card">
        <div class="joule-card-header">
          <span class="joule-card-title">📋 Mandatory Prerequisites Checklist</span>
          <span class="fiori-status-chip chip-blue">${completedSet.size}/${prereqs.length} Verified</span>
        </div>
        <ol class="prereq-checklist">${checklistHtml}</ol>
        <div class="joule-action-section">
          <button type="button" class="fiori-btn joule-btn-proceed" data-action="complete-all">✅ Completed All Prerequisites</button>
          <div class="missed-header">⚠️ Missed a Prerequisite? Click any item to configure it:</div>
          <div class="prereq-pills-wrap">${pillsHtml}</div>
        </div>
      </div>
      `
    );

    msgEl?.querySelector('[data-action="complete-all"]')?.addEventListener("click", () => {
      prereqs.forEach((pr) => completedSet.add(pr.id));
      appendChatMessage("user", "✅ Completed All Prerequisites");
      renderMainConfigSteps(topicData);
    });

    msgEl?.querySelectorAll(".prereq-action-pill").forEach((pillBtn) => {
      pillBtn.addEventListener("click", () => {
        const prereq = prereqs.find((p) => p.id === pillBtn.dataset.prereqId);
        if (prereq) {
          appendChatMessage("user", `Configure prerequisite: ${prereq.buttonLabel}`);
          renderPrerequisiteSubGuide(topicData, prereq);
        }
      });
    });
  }

  function renderPrerequisiteSubGuide(topicData, prereq) {
    const sub = prereq.subGuide;
    if (!sub) {
      renderMainConfigSteps(topicData);
      return;
    }

    const shortPrereq = prereq.shortName || prereq.buttonLabel;
    const shortTopic = topicData.shortTitle || topicData.primaryTcode;

    const stepsHtml = (sub.steps || [])
      .map(
        (st) => `
        <div class="joule-step-card">
          <div class="joule-step-head">
            <span class="joule-step-title">Step ${escapeHtml(st.stepNumber)}: ${escapeHtml(st.title)}</span>
            <span class="fiori-status-chip chip-mono">${escapeHtml(st.tcode)}</span>
          </div>
          ${st.sproPath ? `<div class="spro-path-box">${escapeHtml(st.sproPath)}</div>` : ""}
          <p style="font-size:12.5px; color:var(--sap-text-secondary); margin: 4px 0;">${escapeHtml(st.description)}</p>
          ${st.table ? `<span class="fiori-module-tag">Table: ${escapeHtml(st.table)}</span>` : ""}
          ${st.screenshot ? renderScreenshotThumb(st.screenshot, st.caption || st.title) : ""}
        </div>`
      )
      .join("");

    const msgEl = appendChatMessage(
      "assistant",
      `
      <p>Here is the complete <strong>${escapeHtml(sub.title)}</strong> sub-guide:</p>
      <div class="joule-card">
        <div class="joule-card-header">
          <span class="joule-card-title">${escapeHtml(sub.title)}</span>
          <span class="fiori-status-chip chip-mono">${escapeHtml((sub.tcodes || []).join(" / "))}</span>
        </div>
        <p style="font-size:12.5px; color:var(--sap-text-secondary); margin-bottom:6px;">${escapeHtml(sub.summary)}</p>
        <div class="spro-path-box">${escapeHtml(sub.sproPath)}</div>
        ${
          sub.tables && sub.tables.length
            ? `<div style="display:flex; flex-wrap:wrap; gap:5px; margin:6px 0;">
                 ${sub.tables.map((t) => `<span class="fiori-module-tag">${escapeHtml(t.table)}: ${escapeHtml(t.description)}</span>`).join("")}
               </div>`
            : ""
        }
        <div class="joule-step-list">${stepsHtml}</div>
        <div class="subguide-nav-row">
          <button type="button" class="fiori-btn fiori-btn-secondary fiori-btn-sm" data-nav="back-prereqs">⬅️ Back to Prerequisites</button>
          <button type="button" class="fiori-btn joule-btn-proceed fiori-btn-sm" data-nav="proceed-main" style="width:auto; flex:1;">
            ✅ Completed ${escapeHtml(shortPrereq)} — Proceed to ${escapeHtml(shortTopic)}
          </button>
        </div>
      </div>
      `
    );

    msgEl?.querySelector('[data-nav="back-prereqs"]')?.addEventListener("click", () => {
      appendChatMessage("user", "⬅️ Back to Prerequisites");
      renderPrerequisitesChecklist(topicData);
    });

    msgEl?.querySelector('[data-nav="proceed-main"]')?.addEventListener("click", () => {
      getCompletedSet(topicData.slug).add(prereq.id);
      appendChatMessage("user", `✅ Completed ${shortPrereq} — Proceed to ${shortTopic}`);
      renderMainConfigSteps(topicData);
    });
  }

  function renderMainConfigSteps(topicData) {
    const stepsHtml = (topicData.steps || [])
      .map(
        (st) => `
        <div class="joule-step-card">
          <div class="joule-step-head">
            <span class="joule-step-title">Step ${escapeHtml(st.stepNumber)}: ${escapeHtml(st.title)}</span>
            <span class="fiori-status-chip chip-mono">${escapeHtml(st.tcode)}</span>
          </div>
          ${st.sproPath ? `<div class="spro-path-box">${escapeHtml(st.sproPath)}</div>` : ""}
          <p style="font-size:12.5px; color:var(--sap-text-secondary); margin:4px 0;">${escapeHtml(st.description)}</p>
          ${
            st.tables && st.tables.length
              ? `<div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:4px;">
                   ${st.tables.map((tb) => `<span class="fiori-module-tag">Table: ${escapeHtml(tb)}</span>`).join("")}
                 </div>`
              : ""
          }
          ${st.notes ? `<div style="font-size:12px; color:var(--sap-blue); margin-top:5px;">💡 ${escapeHtml(st.notes)}</div>` : ""}
          ${st.screenshot ? renderScreenshotThumb(st.screenshot, st.caption || st.title) : ""}
        </div>`
      )
      .join("");

    const msgEl = appendChatMessage(
      "assistant",
      `
      <p>Proceeding with <strong>${escapeHtml(topicData.title)}</strong> — Step-by-Step S/4HANA Configuration:</p>
      <div class="joule-card">
        <div class="joule-card-header">
          <span class="joule-card-title">🛠️ ${escapeHtml(topicData.title)}</span>
          <span class="fiori-status-chip status-positive">${escapeHtml(topicData.steps.length)} Steps</span>
        </div>
        <div class="spro-path-box">${escapeHtml(topicData.sproPath)}</div>
        <div class="joule-step-list">${stepsHtml}</div>
        <div class="subguide-nav-row">
          ${
            topicData.prerequisites && topicData.prerequisites.length
              ? `<button type="button" class="fiori-btn fiori-btn-secondary fiori-btn-sm" data-nav="review-prereqs">📋 Review Prerequisites Checklist</button>`
              : ""
          }
          <button type="button" class="fiori-btn fiori-btn-primary fiori-btn-sm" data-nav="open-object-page">📖 Open Full Object Page</button>
        </div>
      </div>
      `
    );

    msgEl?.querySelector('[data-nav="review-prereqs"]')?.addEventListener("click", () => renderPrerequisitesChecklist(topicData));
    msgEl?.querySelector('[data-nav="open-object-page"]')?.addEventListener("click", () => openConfigModal(topicData.slug));
  }

  async function startJouleTopicFlow(slug, userPromptText, directPrereqId = null) {
    if (userPromptText) appendChatMessage("user", escapeHtml(userPromptText));

    try {
      const topicData = await loadConfigDetail(slug);
      if (directPrereqId) {
        const found = (topicData.prerequisites || []).find((p) => p.id === directPrereqId);
        if (found) {
          renderPrerequisiteSubGuide(topicData, found);
          return;
        }
      }

      if (topicData.prerequisites && topicData.prerequisites.length > 0) {
        renderPrerequisitesChecklist(topicData);
      } else {
        renderMainConfigSteps(topicData);
      }
    } catch (err) {
      appendChatMessage("assistant", `<p>Unable to load guide: ${escapeHtml(err.message)}</p>`);
    }
  }

  async function handleJouleUserInput(rawText) {
    const query = rawText.trim();
    if (!query) return;
    const lower = query.toLowerCase();

    if (lower.includes("show all") || lower.includes("all config") || lower.includes("list config") || lower === "help") {
      appendChatMessage("user", escapeHtml(query));
      renderAllConfigurationsInJoule();
      return;
    }

    const prereqKeywordMap = [
      { terms: ["fs00", "obd4", "ob53", "recon", "gl account", "general ledger", "missed gl"], slug: "bp", prereqId: "gl-recon-accounts" },
      { terms: ["ox02", "ox15", "ox16", "company code"], slug: "bp", prereqId: "company-code" },
      { terms: ["obc4", "obc5", "field status"], slug: "bp", prereqId: "field-status-variant" },
      { terms: ["ob29", "obbo", "ob52", "fiscal year", "posting period"], slug: "bp", prereqId: "fyv-posting-period" },
      { terms: ["ob38", "ox19", "ox06", "credit control", "controlling area"], slug: "bp", prereqId: "credit-co-area" },
      { terms: ["bucf", "number range", "bp grouping"], slug: "bp", prereqId: "bp-number-ranges" },
    ];

    for (const rule of prereqKeywordMap) {
      if (rule.terms.some((t) => lower.includes(t)) && !lower.includes("how to create bp") && !lower.includes("configure bp")) {
        await startJouleTopicFlow(rule.slug, query, rule.prereqId);
        return;
      }
    }

    const matchedEntry = state.configsIndex.find((entry) => {
      const tokens = [entry.slug, entry.tcode, entry.title, entry.shortTitle, ...(entry.keywords || [])]
        .filter(Boolean)
        .map((s) => s.toLowerCase());
      return tokens.some((token) => lower.includes(token));
    });

    if (matchedEntry) {
      await startJouleTopicFlow(matchedEntry.slug, query);
      return;
    }

    appendChatMessage("user", escapeHtml(query));
    renderAllConfigurationsInJoule();
  }

  function initJouleCopilot() {
    resetJouleChat();

    document.querySelectorAll(".prompt-chip").forEach((chip) => {
      chip.addEventListener("click", () => handleJouleUserInput(chip.dataset.prompt || chip.textContent));
    });

    document.getElementById("jouleResetBtn")?.addEventListener("click", resetJouleChat);

    document.getElementById("jouleInputForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("jouleInput");
      const val = input.value;
      input.value = "";
      handleJouleUserInput(val);
    });
  }

  // =========================================================================
  // HIRE ACTIONS & SHELL GLOBAL SEARCH (Ctrl+K)
  // =========================================================================
  function initHireActions() {
    document.getElementById("resumeBtn")?.addEventListener("click", () => {
      showToast("Downloading Resume PDF...");
    });

    document.getElementById("copyEmailBtn")?.addEventListener("click", async () => {
      const email = state.profile?.email;
      if (!email) return;
      try {
        await navigator.clipboard.writeText(email);
        showToast("Copied to clipboard!");
      } catch {
        const tmp = document.createElement("input");
        tmp.value = email;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
        showToast("Copied to clipboard!");
      }
    });

    const interviewOverlay = document.getElementById("interviewModalOverlay");
    document.getElementById("scheduleInterviewBtn")?.addEventListener("click", () => {
      interviewOverlay.hidden = false;
    });
    document.getElementById("closeInterviewModalBtn")?.addEventListener("click", () => {
      interviewOverlay.hidden = true;
    });
    interviewOverlay?.addEventListener("click", (e) => {
      if (e.target === interviewOverlay) interviewOverlay.hidden = true;
    });

    document.getElementById("quickInterviewForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const recruiter = document.getElementById("recruiterNameInput").value.trim();
      const slot = document.getElementById("preferredSlotInput").value.trim();
      const topic = document.getElementById("interviewTopicInput").value.trim();
      const email = state.profile?.email || "";

      const subject = encodeURIComponent(`Interview Request: ${topic}`);
      const body = encodeURIComponent(
        `Hi ${state.profile?.name || "Santhosh"},\n\nI would like to schedule an interview regarding: ${topic}.\nRequested By: ${recruiter}\nPreferred Date & Time: ${slot}\n\nBest regards,\n${recruiter}`
      );
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
      interviewOverlay.hidden = true;
      showToast("Opening email client with interview request...");
    });
  }

  function initGlobalSearch() {
    const popover = document.getElementById("shellSearchBarPopover");
    const input = document.getElementById("globalSearchInput");
    const resultsBox = document.getElementById("globalSearchResults");
    if (!popover || !input || !resultsBox) return;

    const openSearch = () => {
      popover.hidden = false;
      input.focus();
    };
    const closeSearch = () => {
      popover.hidden = true;
      resultsBox.hidden = true;
      input.value = "";
    };

    document.getElementById("shellSearchToggleBtn")?.addEventListener("click", () => {
      if (popover.hidden) openSearch();
      else closeSearch();
    });
    document.getElementById("closeShellSearchBtn")?.addEventListener("click", closeSearch);

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      } else if (e.key === "Escape") {
        closeSearch();
        document.getElementById("configModalOverlay").hidden = true;
        document.getElementById("projectModalOverlay").hidden = true;
        document.getElementById("interviewModalOverlay").hidden = true;
        document.getElementById("lightboxOverlay").hidden = true;
      }
    });

    input.addEventListener("input", () => {
      const term = input.value.trim().toLowerCase();
      if (!term) {
        resultsBox.hidden = true;
        resultsBox.innerHTML = "";
        return;
      }

      const configHits = state.configsIndex
        .filter((c) => [c.title, c.tcode, c.module, c.summary, ...(c.keywords || [])].join(" ").toLowerCase().includes(term))
        .map((c) => ({
          type: "SPRO Guide",
          title: `${c.tcode} — ${c.title}`,
          meta: c.module,
          action: () => openConfigModal(c.slug),
        }));

      const projectHits = state.projects
        .filter((p) => [p.title, p.client, p.industry, ...(p.modules || []), ...(p.tcodesUsed || [])].join(" ").toLowerCase().includes(term))
        .map((p) => ({
          type: "Project",
          title: p.title,
          meta: `${p.client} • ${p.industry}`,
          action: () => openProjectModal(p.id),
        }));

      const hits = [...configHits, ...projectHits].slice(0, 8);
      if (hits.length === 0) {
        resultsBox.innerHTML = `
          <button type="button" class="search-result-item" data-ask-joule="true">
            <div>
              <div class="search-result-title">Ask SAP Joule: "${escapeHtml(input.value)}"</div>
              <div class="search-result-meta">Open Joule AI Copilot</div>
            </div>
            <span class="fiori-status-chip chip-blue">Joule AI</span>
          </button>`;
        resultsBox.hidden = false;
        resultsBox.querySelector("[data-ask-joule]")?.addEventListener("click", () => {
          const val = input.value;
          closeSearch();
          navigateToView("joule");
          handleJouleUserInput(val);
        });
        return;
      }

      resultsBox.innerHTML = hits
        .map(
          (h, i) => `
          <button type="button" class="search-result-item" data-hit-idx="${i}">
            <div>
              <div class="search-result-title">${escapeHtml(h.title)}</div>
              <div class="search-result-meta">${escapeHtml(h.meta)}</div>
            </div>
            <span class="fiori-status-chip ${h.type === "Project" ? "status-positive" : "chip-blue"}">${escapeHtml(h.type)}</span>
          </button>`
        )
        .join("");

      resultsBox.hidden = false;
      resultsBox.querySelectorAll("[data-hit-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const hit = hits[Number(btn.dataset.hitIdx)];
          closeSearch();
          hit?.action();
        });
      });
    });
  }

  // =========================================================================
  // BOOTSTRAP
  // =========================================================================
  async function initApp() {
    initTheme();
    initNavigation();
    initSproHub();
    initProjectModal();
    initLightbox();
    initHireActions();
    initGlobalSearch();

    try {
      const [profile, projects, configsIndex] = await Promise.all([
        fetchJson("./data/profile.json"),
        fetchJson("./data/projects.json"),
        fetchJson("./data/configs/index.json"),
      ]);

      state.profile = profile;
      state.projects = Array.isArray(projects) ? projects : [];
      state.configsIndex = Array.isArray(configsIndex) ? configsIndex : [];

      renderProfileAndResumeTiles();
      renderHomeQuickCatalog();
      renderConfigModuleFilters();
      renderConfigList();
      renderAnalyticsView();
      initJouleCopilot();

      const initialHash = window.location.hash;
      if (initialHash.startsWith("#app/")) {
        navigateToView(initialHash.replace("#app/", ""), false);
      } else {
        navigateToView("home", false);
      }
    } catch (err) {
      console.error("Bootstrap error:", err);
      showToast("Error loading /data/ JSON files. Open via http://localhost:8080/.");
    }
  }

  document.addEventListener("DOMContentLoaded", initApp);
})();
