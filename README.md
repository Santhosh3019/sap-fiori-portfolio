# SAP S/4HANA FI Functional Consultant — Fiori Launchpad Portfolio

A production-ready, 100% data-driven personal portfolio web application styled after the **SAP Fiori Launchpad (SAP Horizon Light & Horizon Dark)** design system.

Zero backend servers and zero build steps required — push directly to **GitHub Pages**, **Netlify**, or **Vercel**, and manage your entire portfolio, experience calculator, project case studies, and SAP Joule AI configuration flows simply by editing JSON files in `/data/`.

---

## Folder Structure

```text
├── index.html                  # SAP Fiori Launchpad shell & 2x2 Bento layout
├── styles.css                  # SAP Horizon Light & Dark theme variables + responsive grid
├── app.js                      # Dynamic loader, experience calculator, Chart.js, GSAP & Joule AI engine
├── README.md                   # Maintenance & GitHub deployment guide
├── assets/
│   ├── resume.pdf              # Drop your exported PDF resume here
│   └── screenshots/
│       ├── bp/                 # Sandbox screenshots for Business Partner & prerequisites
│       ├── f110/               # Sandbox screenshots for F110 & DMEEX
│       └── ot83/               # Sandbox screenshots for OT83 EBS
└── data/
    ├── profile.json            # Personal details, URLs, careerStartDate & KPI metrics
    ├── projects.json           # Project case studies rendered in Tile 2
    └── configs/
        ├── index.json          # Registry of all SPRO configuration guides
        ├── bp.json             # Complete Business Partner (BP) + 6 prerequisite sub-guides
        ├── f110.json           # F110 & DMEEX starter/template guide
        └── ot83.json           # OT83 Electronic Bank Statement starter/template guide
```

---

## 1. Updating Your Profile, Dates & Resume (`/assets/resume.pdf` + `/data/profile.json`)

1. **Add Your Resume PDF:**
   - Export your latest resume as a PDF and save it at:
     ```text
     /assets/resume.pdf
     ```
   - The **Download Resume (PDF)** button in Tile 4 automatically links to `resumePdfPath` defined in `/data/profile.json` (`"./assets/resume.pdf"`).

2. **Update `/data/profile.json`:**
   - Edit `name`, `role`, `location`, `email`, `linkedinUrl`, `calendlyUrl`, and `availability.label`.
   - Set `careerStartDate` in `"YYYY-MM-DD"` format (e.g., `"2024-01-01"`).
     - The built-in `calculateExperience()` function automatically calculates your exact tenure up to today's live date (`new Date()`) and updates the **Top Shell Bar**, **Donut Chart Center**, and **Hire Me Tile** every month without manual edits.
   - Update `metrics` (`clientsHandled`, `ticketsResolved`, `slaCompliance`). Note: `Completed Projects` is automatically counted from `/data/projects.json`.

---

## 2. Adding a 4th or 5th Project (`/data/projects.json`)

Whenever you finish a new SAP S/4HANA project, simply append a new JSON object to the array in `/data/projects.json` and push to GitHub:

```json
[
  ...existing projects...,
  {
    "id": "asset-accounting-s4hana-rollout",
    "title": "S/4HANA New Asset Accounting (FI-AA) Rollout",
    "client": "Global Manufacturing Client",
    "industry": "Automotive Manufacturing",
    "projectType": "Rollout",
    "duration": "6 Months • Europe",
    "modules": ["FI-AA", "FI-GL", "New GL", "FAGL_FCV"],
    "summary": "Delivered S/4HANA New Asset Accounting configuration across 4 company codes with parallel valuation ledgers.",
    "challenges": [
      "Legacy depreciation areas out of sync with IFRS parallel ledger requirements."
    ],
    "keyAchievements": [
      "Configured Chart of Depreciation, Asset Classes (OAOA), and Account Determination (AO90).",
      "Validated periodic depreciation runs (AFAB) and asset year-end carryforward (FAGLGVTR)."
    ],
    "tcodesUsed": ["OAOA", "AO90", "AS01", "AFAB", "AW01N"]
  }
]
```

**What happens automatically:**
- Tile 2 renders a new interactive **Project Card** with Industry tag and Module pills.
- The **Completed Projects** counter and Donut Chart update dynamically.
- Clicking the new card opens the **Project Case Study Modal** with challenges, achievements, and T-codes.
- The Top Shell Bar **Quick-Jump Search (`Ctrl+K`)** indexes the new project immediately.

---

## 3. Adding a New SPRO Configuration Guide + Screenshots (`/data/configs/`)

Any new configuration guide you add automatically populates **Tile 1 (SAP SPRO Configuration Hub)** AND **Tile 3 (SAP Joule AI Copilot)** — including the interactive prerequisite checklist and sub-guide drill-down buttons!

### Step 1: Add Your Sandbox Screenshots
Create a folder under `/assets/screenshots/[topic-slug]/` (for example, `/assets/screenshots/obyc/`) and drop your `.png`, `.jpg`, `.webp`, or `.svg` sandbox screenshots inside.

### Step 2: Create `/data/configs/[topic-slug].json`
Create a JSON file (for example, `/data/configs/obyc.json`) following this schema:

```json
{
  "slug": "obyc",
  "title": "MM-FI Automatic Account Determination (OBYC)",
  "shortTitle": "OBYC Config",
  "module": "FI-MM (P2P)",
  "primaryTcode": "OBYC",
  "sproPath": "SPRO -> Materials Management -> Valuation and Account Assignment -> Account Determination -> Configure Automatic Postings",
  "overview": "Controls automatic GL postings during MIGO goods receipt and MIRO invoice verification.",
  "tables": [
    { "table": "T030", "description": "Standard Accounts Table (Transaction Keys BSX, WRX, PRD)" }
  ],
  "prerequisites": [
    {
      "id": "obyc-gl-accounts",
      "order": 1,
      "label": "Create Inventory & GR/IR Clearing GL Accounts (FS00)",
      "buttonLabel": "Configure GR/IR GL (FS00)",
      "shortName": "GR/IR GL",
      "tcodes": ["FS00"],
      "subGuide": {
        "title": "Create Inventory & GR/IR Clearing Accounts (FS00)",
        "summary": "Create Inventory BS account and GR/IR Clearing account with Open Item Management.",
        "sproPath": "SAP Easy Access -> Financial Accounting -> General Ledger -> FS00",
        "tcodes": ["FS00"],
        "tables": [{ "table": "SKB1", "description": "Company Code GL Segment" }],
        "steps": [
          {
            "stepNumber": 1,
            "title": "Create GR/IR Account with Open Item Management",
            "tcode": "FS00",
            "sproPath": "FS00 -> Control Data",
            "description": "Enable Open Item Management and Post Automatically Only for GR/IR GL.",
            "table": "SKB1",
            "screenshot": "./assets/screenshots/obyc/grir-fs00.png",
            "caption": "FS00: GR/IR Clearing GL Setup"
          }
        ]
      }
    }
  ],
  "steps": [
    {
      "stepNumber": 1,
      "title": "Assign Valuation Class to BSX & WRX Transaction Keys",
      "tcode": "OBYC",
      "sproPath": "SPRO -> Valuation and Account Assignment -> Configure Automatic Postings",
      "description": "Map Valuation Class 3000 (Raw Materials) to Inventory GL under BSX and GR/IR GL under WRX.",
      "tables": ["T030"],
      "notes": "Test end-to-end with ME21N -> MIGO -> MIRO.",
      "screenshot": "./assets/screenshots/obyc/obyc-bsx-wrx.png",
      "caption": "OBYC: Transaction Keys BSX and WRX Mapping"
    }
  ]
}
```

### Step 3: Register the Guide in `/data/configs/index.json`
Add an entry to `/data/configs/index.json`:

```json
{
  "slug": "obyc",
  "title": "MM-FI Automatic Account Determination (OBYC)",
  "shortTitle": "OBYC Config",
  "module": "FI-MM",
  "tcode": "OBYC",
  "category": "FI-MM Integration",
  "status": "Complete Guide",
  "summary": "Automatic GL determination for BSX, WRX, GBB, and PRD transaction keys.",
  "keywords": ["obyc", "bsx", "wrx", "mm-fi", "p2p", "valuation class"],
  "dataFile": "obyc.json"
}
```

### Step 4: Push to GitHub
Commit and push `/data/configs/obyc.json`, `/data/configs/index.json`, and `/assets/screenshots/obyc/`.
- **Tile 1** displays the new guide and module filter pill automatically.
- **SAP Joule AI Copilot** automatically recognizes `"How to configure OBYC?"` or `"OBYC"`, displays its interactive Prerequisites Checklist, enables clickable sub-guide drilldowns, and renders zoomable screenshots.

---

## Local Testing & Deployment

Because browsers block `fetch()` calls over `file://` URLs, preview locally using any static web server:

```bash
# Option 1: Node.js
npx serve .

# Option 2: VS Code
# Install "Live Server" extension and click "Go Live"
```

### Deploying to GitHub Pages
1. Push this repository to GitHub (`main` branch).
2. Open **Settings -> Pages -> Deploy from a branch -> `main` / `(root)`**.
3. Your live Fiori Launchpad portfolio will be available at `https://<your-username>.github.io/<repo-name>/`.
