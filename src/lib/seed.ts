import { addDays } from "./dates";
import type { IsoDate, Person, Portfolio, Priority, Project, Stage, Task, TaskStatus } from "./types";

/**
 * Marlow and Pine is a fictional London studio. Dates are offsets from the report day
 * so overdue work stays overdue whenever the demo is opened.
 */

interface TaskDraft {
  id: string;
  name: string;
  stage: string;
  owner: string;
  status: TaskStatus;
  priority?: Priority;
  due?: number;
  started?: number;
  completed?: number;
  blocked?: number;
  blockedBy?: string[];
  critical?: boolean;
}

interface ProjectDraft {
  id: string;
  name: string;
  client: string;
  summary: string;
  owner: string;
  start: number;
  due: number;
  current: string;
  stages: string[];
  tasks: TaskDraft[];
}

const PEOPLE: Person[] = [
  { id: "amira", name: "Amira Shah", role: "Delivery lead" },
  { id: "jonah", name: "Jonah Ellis", role: "Design" },
  { id: "priya", name: "Priya Raman", role: "Engineering" },
  { id: "leo", name: "Leo Okonkwo", role: "Engineering" },
  { id: "hannah", name: "Hannah Berg", role: "Marketing" },
  { id: "samir", name: "Samir Adeyemi", role: "Data" },
  { id: "noor", name: "Noor Elbaz", role: "Security" },
  { id: "elise", name: "Elise Martin", role: "Producer" },
];

const PROJECTS: ProjectDraft[] = [
  {
    id: "website-redesign",
    name: "Website Redesign",
    client: "Northwind Bank",
    summary: "A calmer public site for the retail bank, with templates the marketing team can publish.",
    owner: "jonah",
    start: -36,
    due: 40,
    current: "build",
    stages: ["Discover", "Design", "Build", "Review"],
    tasks: [
      { id: "web-discovery", name: "Discovery workshop", stage: "discover", owner: "jonah", status: "done", completed: -30 },
      { id: "web-sitemap", name: "Sitemap and structure", stage: "discover", owner: "jonah", status: "done", completed: -24 },
      { id: "web-visual", name: "Visual design", stage: "design", owner: "jonah", status: "done", completed: -14 },
      { id: "web-home", name: "Homepage build", stage: "build", owner: "priya", status: "done", priority: "high", completed: -4 },
      { id: "web-templates", name: "Template build", stage: "build", owner: "leo", status: "done", completed: -2 },
      { id: "web-content", name: "Content entry", stage: "build", owner: "hannah", status: "in_progress", started: -3, due: 12 },
      { id: "web-footer", name: "Footer legal links", stage: "build", owner: "jonah", status: "todo", priority: "low", due: -1 },
      { id: "web-qa", name: "QA pass", stage: "review", owner: "elise", status: "todo", due: 28 },
    ],
  },
  {
    id: "mobile-app",
    name: "Mobile App Launch",
    client: "Harbor Fitness",
    summary: "The first public release of the member app, including payments and a store listing.",
    owner: "priya",
    start: -60,
    due: 12,
    current: "beta",
    stages: ["Spec", "Build", "Beta", "Release"],
    tasks: [
      { id: "app-spec", name: "Product spec", stage: "spec", owner: "priya", status: "done", completed: -48 },
      { id: "app-flows", name: "Flow design", stage: "spec", owner: "jonah", status: "done", completed: -36 },
      { id: "app-core", name: "Core flows", stage: "build", owner: "priya", status: "done", completed: -22 },
      { id: "app-accounts", name: "Account screens", stage: "build", owner: "leo", status: "done", completed: -14 },
      { id: "app-push", name: "Push notifications", stage: "build", owner: "leo", status: "done", completed: -5 },
      { id: "app-beta", name: "Beta script", stage: "beta", owner: "hannah", status: "in_progress", priority: "medium", started: -10, due: -4 },
      { id: "app-devices", name: "Device lab", stage: "beta", owner: "priya", status: "in_progress", priority: "high", started: -6, due: -2 },
      { id: "app-store", name: "Store listing", stage: "release", owner: "elise", status: "todo", due: 10 },
    ],
  },
  {
    id: "crm-integration",
    name: "CRM Integration",
    client: "Fieldnote Legal",
    summary: "Sync contacts and matters from the legacy system into the new client workspace.",
    owner: "leo",
    start: -55,
    due: 8,
    current: "build",
    stages: ["Map", "Build", "Validate", "Cutover"],
    tasks: [
      { id: "crm-map", name: "Field map", stage: "map", owner: "leo", status: "done", completed: -40 },
      { id: "crm-auth", name: "Auth connection", stage: "map", owner: "leo", status: "done", completed: -30 },
      {
        id: "crm-contacts",
        name: "Contact sync",
        stage: "build",
        owner: "leo",
        status: "blocked",
        priority: "high",
        critical: true,
        started: -20,
        blocked: -9,
        due: -8,
      },
      {
        id: "crm-matters",
        name: "Matter sync",
        stage: "build",
        owner: "leo",
        status: "blocked",
        priority: "high",
        critical: true,
        started: -16,
        blocked: -6,
        due: -6,
        blockedBy: ["crm-contacts"],
      },
      {
        id: "crm-notes",
        name: "Notes sync",
        stage: "build",
        owner: "leo",
        status: "todo",
        priority: "medium",
        critical: true,
        due: -3,
        blockedBy: ["crm-matters"],
      },
      { id: "crm-training", name: "Team training", stage: "validate", owner: "amira", status: "todo", due: 6 },
      { id: "crm-cutover", name: "Cutover plan", stage: "cutover", owner: "leo", status: "todo", due: 8 },
    ],
  },
  {
    id: "marketing-campaign",
    name: "Marketing Campaign",
    client: "Lumen Tea",
    summary: "The spring launch campaign: landing page, email series, and a small paid test.",
    owner: "hannah",
    start: -18,
    due: 28,
    current: "create",
    stages: ["Plan", "Create", "Launch"],
    tasks: [
      { id: "mkt-brief", name: "Campaign brief", stage: "plan", owner: "hannah", status: "done", completed: -14 },
      { id: "mkt-audience", name: "Audience list", stage: "plan", owner: "hannah", status: "done", completed: -8 },
      { id: "mkt-plan", name: "Channel plan", stage: "plan", owner: "hannah", status: "done", completed: -3 },
      { id: "mkt-landing", name: "Landing page", stage: "create", owner: "jonah", status: "in_progress", started: -2, due: 8 },
      { id: "mkt-email", name: "Email series", stage: "create", owner: "hannah", status: "in_progress", started: -2, due: 12 },
      { id: "mkt-ads", name: "Paid ads", stage: "launch", owner: "hannah", status: "todo", due: 18 },
      { id: "mkt-results", name: "Results report", stage: "launch", owner: "hannah", status: "todo", due: 26 },
    ],
  },
  {
    id: "product-enhancements",
    name: "Product Enhancements",
    client: "Marlow and Pine",
    summary: "The next pass on the client portal: clearer flows and empty states.",
    owner: "amira",
    start: -42,
    due: 20,
    current: "design",
    stages: ["Research", "Design", "Build", "Ship"],
    tasks: [
      { id: "por-interviews", name: "User interviews", stage: "research", owner: "amira", status: "done", completed: -30 },
      { id: "por-notes", name: "Competitive notes", stage: "research", owner: "jonah", status: "done", completed: -22 },
      { id: "por-findings", name: "Research findings", stage: "research", owner: "amira", status: "done", completed: -16 },
      { id: "por-readout", name: "Readout", stage: "research", owner: "amira", status: "done", completed: -16 },
      { id: "por-flows", name: "User flows", stage: "design", owner: "jonah", status: "in_progress", started: -15, due: 4 },
      { id: "por-kit", name: "Interface kit", stage: "design", owner: "jonah", status: "todo", due: 8 },
      { id: "por-empty", name: "Empty states", stage: "design", owner: "jonah", status: "todo", priority: "medium", due: -2 },
      { id: "por-api", name: "API hooks", stage: "build", owner: "priya", status: "todo", due: 14 },
      { id: "por-notes-release", name: "Release notes", stage: "ship", owner: "amira", status: "todo", due: 18 },
    ],
  },
  {
    id: "data-migration",
    name: "Data Migration",
    client: "In house finance",
    summary: "Move the billing ledger into the new warehouse and reconcile the first month.",
    owner: "samir",
    start: -50,
    due: 5,
    current: "load",
    stages: ["Extract", "Transform", "Load", "Reconcile"],
    tasks: [
      { id: "mig-extract", name: "Source extract", stage: "extract", owner: "samir", status: "done", completed: -40 },
      { id: "mig-mapping", name: "Field mapping", stage: "transform", owner: "samir", status: "done", completed: -28 },
      { id: "mig-cleanse", name: "Data cleanse", stage: "transform", owner: "samir", status: "done", completed: -18 },
      {
        id: "mig-trial",
        name: "Trial load",
        stage: "load",
        owner: "samir",
        status: "blocked",
        priority: "high",
        critical: true,
        started: -20,
        blocked: -12,
        due: -10,
      },
      {
        id: "mig-exceptions",
        name: "Exception queue",
        stage: "load",
        owner: "amira",
        status: "in_progress",
        priority: "high",
        started: -3,
        due: -6,
      },
      {
        id: "mig-reconcile",
        name: "Reconciliation",
        stage: "reconcile",
        owner: "samir",
        status: "todo",
        due: 2,
        blockedBy: ["mig-trial"],
      },
      { id: "mig-signoff", name: "Sign off", stage: "reconcile", owner: "amira", status: "todo", due: 5 },
    ],
  },
  {
    id: "security-compliance",
    name: "Security and Compliance",
    client: "Studio operations",
    summary: "Collect the evidence for the first SOC 2 observation window.",
    owner: "noor",
    start: -28,
    due: 36,
    current: "collect",
    stages: ["Scope", "Collect", "Review"],
    tasks: [
      { id: "sec-scope", name: "Control scope", stage: "scope", owner: "noor", status: "done", completed: -22 },
      { id: "sec-list", name: "Evidence list", stage: "scope", owner: "noor", status: "done", completed: -16 },
      { id: "sec-policy", name: "Policy review", stage: "collect", owner: "noor", status: "done", completed: -4 },
      { id: "sec-access", name: "Access sample", stage: "collect", owner: "noor", status: "in_progress", started: -3, due: 8 },
      { id: "sec-vendor", name: "Vendor review", stage: "collect", owner: "noor", status: "todo", due: 16 },
      { id: "sec-draft", name: "Report draft", stage: "review", owner: "noor", status: "todo", due: 30 },
    ],
  },
  {
    id: "brand-film",
    name: "Brand Film",
    client: "Studio reel",
    summary: "A short film for the studio site. Story is agreed. The shoot is still ahead.",
    owner: "elise",
    start: -14,
    due: 32,
    current: "story",
    stages: ["Story", "Shoot", "Edit"],
    tasks: [
      { id: "film-treatment", name: "Treatment", stage: "story", owner: "elise", status: "done", completed: -4 },
      { id: "film-shots", name: "Shot list", stage: "story", owner: "elise", status: "in_progress", started: -2, due: 6 },
      { id: "film-crew", name: "Crew booking", stage: "shoot", owner: "elise", status: "todo", due: 12 },
      { id: "film-edit", name: "Assembly edit", stage: "edit", owner: "jonah", status: "todo", due: 26 },
    ],
  },
  {
    id: "partner-onboarding",
    name: "Partner Onboarding",
    client: "Partner team",
    summary: "A shorter path for new delivery partners, from welcome through first value.",
    owner: "amira",
    start: -30,
    due: 10,
    current: "setup",
    stages: ["Define", "Setup", "Prove"],
    tasks: [
      { id: "par-list", name: "Partner list", stage: "define", owner: "elise", status: "done", completed: -20 },
      { id: "par-kickoff", name: "Kickoff notes", stage: "define", owner: "elise", status: "done", completed: -12 },
      { id: "par-welcome", name: "Welcome sequence", stage: "setup", owner: "amira", status: "in_progress", started: -6, due: 4 },
      { id: "par-access", name: "Access setup", stage: "setup", owner: "amira", status: "in_progress", priority: "high", started: -9, due: -5 },
      { id: "par-value", name: "First value check", stage: "prove", owner: "amira", status: "todo", priority: "high", due: 8 },
      { id: "par-retro", name: "Retro", stage: "prove", owner: "elise", status: "todo", due: 14 },
    ],
  },
  {
    id: "team-handbook",
    name: "Team Handbook",
    client: "People team",
    summary: "A short handbook for new producers: roles, tools, and how a project starts.",
    owner: "elise",
    start: -10,
    due: 20,
    current: "write",
    stages: ["Outline", "Write", "Publish"],
    tasks: [
      { id: "hand-outline", name: "Handbook outline", stage: "outline", owner: "elise", status: "done", completed: -6 },
      { id: "hand-roles", name: "Role guides", stage: "write", owner: "elise", status: "done", completed: -2 },
      { id: "hand-tools", name: "Tooling notes", stage: "write", owner: "leo", status: "in_progress", started: -1, due: 8 },
      { id: "hand-publish", name: "Publish page", stage: "publish", owner: "hannah", status: "todo", due: 18 },
    ],
  },
];

function stageId(projectId: string, name: string): string {
  return `${projectId}-${name.toLowerCase().replace(/\s+/g, "")}`;
}

export function buildSeedPortfolio(asOf: IsoDate): Portfolio {
  const projects: Project[] = [];
  const tasks: Task[] = [];

  for (const draft of PROJECTS) {
    const stages: Stage[] = draft.stages.map((name, order) => ({
      id: stageId(draft.id, name),
      name,
      order,
    }));
    projects.push({
      id: draft.id,
      name: draft.name,
      client: draft.client,
      summary: draft.summary,
      ownerId: draft.owner,
      startDate: addDays(asOf, draft.start),
      dueDate: addDays(asOf, draft.due),
      stages,
      currentStageId: stageId(draft.id, draft.current),
    });
    for (const task of draft.tasks) {
      tasks.push({
        id: task.id,
        projectId: draft.id,
        name: task.name,
        status: task.status,
        priority: task.priority ?? "medium",
        ownerId: task.owner,
        stageId: stageId(draft.id, task.stage),
        dueDate: task.due === undefined ? null : addDays(asOf, task.due),
        startedOn: task.started === undefined ? null : addDays(asOf, task.started),
        completedOn: task.completed === undefined ? null : addDays(asOf, task.completed),
        blockedSince: task.blocked === undefined ? null : addDays(asOf, task.blocked),
        blockedBy: task.blockedBy ?? [],
        criticalPath: task.critical ?? false,
      });
    }
  }

  return {
    studio: "Marlow and Pine",
    people: PEOPLE,
    projects,
    tasks,
  };
}
