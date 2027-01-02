
import { WHEEL_AREAS, wheelSvg, wheelAverage } from "./wheel.js";
import { initNav, renderFavs, openFor, setBadges } from "./nav.js";
import { mountReflect, renderReflectPage, reflectPrintParts, reflectPrintHtml, stepMonthKey } from "./reflect.js";
import { mountPrint, openPrint } from "./print.js";
import { erminaHtml, loadErmina, refreshErmina, mountErmina } from "./ermina.js";
import { homeHtml, loadHome, refreshHome, mountHome, toggleDailyChore, dailyChoresOn } from "./home.js";
import { listsPageHtml, loadLists, refreshLists, mountLists, allLists } from "./lists.js";
import { travelHtml, loadTravel, refreshTravel, mountTravel, allTrips } from "./travel.js";
import { loadHealth, refreshHealth, mountHealth, renderFitness, renderNutrition, workoutOn, mealsOn, workoutLabel, toggleWorkoutDone, healthWeekData, healthWeekStart, HEALTH_SLOTS, fmtWorkoutTime } from "./health.js";
import { initSync, refreshCalendars, refreshOne, syncedOccurrences, calendarStatus, forgetCalendar, CAL_COLORS, normalizeUrl } from "./sync.js";
import { pushSupported, isStandalone, registerSW, deviceStatus, enablePush, disablePush, sendTest, NOTIFY_DEFAULTS } from "./notify.js";
import { configured, sb, currentUser, signIn, signOut, sendReset, setPassword, loadDoc, saveDoc, isNewer } from "./db.js";
import { mountSections, sectionRoutes, dashboardSectionsCard } from "./sections.js";
import { loadMoney, refreshMoney, linkedSaved, isLinkedFund, moneyOnDate } from "./money.js";
import { initInk, inkBlock, mountInk, deleteInkPage } from "./ink.js";
import { loadContent, contentPosts, markContentPosted, onContentChange } from "./content-data.js";
import * as D from "./daily.js";
import { mountCodes, renderCodesPage, codesSummary } from "./etsycodes.js";
import { mountMbm, loadMbm, renderMbmPage, ordersDueOn, mbmSummary as mbmSummaryApp, mbmDetail } from "./mbm.js";
import { mountNotebooks, renderNotebooks, migrateNotebooks, resetNotebookView } from "./notebooks.js";


  const LEGACY_KEY = "ermina-2027-vision-hub-v1";
  let CACHE_KEY = "mina-hq-vision-cache";
  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const LIFE_CATEGORIES = [
    "Career & Learning",
    "Made by Mina",
    "Money & Savings",
    "Home",
    "Wellness",
    "Relationships",
    "Travel"
  ];
  const BRANDS = ["EndoChat", "Master The Material", "IB Unity", "Mina Tutors Me", "Bossy Fit By Mina", "Moments of Mina"];
  const CATEGORIES = [...LIFE_CATEGORIES, ...BRANDS];
  const HIDDEN_BRANDS = ["Bossy Fit By Mina"];
  const CURRICULUM_BRANDS = ["IB Unity", "Master The Material", "Mina Tutors Me"];
  const VISIBLE_BRANDS = BRANDS.filter(b => !HIDDEN_BRANDS.includes(b));
  const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
  const GOAL_STATUSES = [["notstarted", "Not started"], ["active", "In progress"], ["onhold", "On hold"], ["complete", "Done"]];
  const EVENT_CATEGORIES = [...CATEGORIES, "Content", "Personal"];
  const TODAY = new Date();
  const RANGE_START_YEAR = TODAY.getFullYear();
  const RANGE_END_YEAR = Math.max(TODAY.getFullYear() + 1, 2027);
  const RANGE_START = new Date(RANGE_START_YEAR, 0, 1, 12);
  const RANGE_END = new Date(RANGE_END_YEAR, 11, 31, 12);
  const RANGE_START_KEY = `${RANGE_START_YEAR}-01-01`;
  const RANGE_END_KEY = `${RANGE_END_YEAR}-12-31`;
  const SPRINT_PHASES = {
    foundation: { day: 30, range: "Days 1–30", title: "Foundation", prompt: "Clarify the outcomes, build the routines, and make starting easy." },
    momentum: { day: 60, range: "Days 31–60", title: "Momentum", prompt: "Repeat what works, remove friction, and complete visible milestones." },
    mastery: { day: 90, range: "Days 61–90", title: "Mastery", prompt: "Finish strong, measure the change, and carry the lessons forward." }
  };

  const categoryMeta = {
    "Career & Learning": { icon: "✧", route: "career", short: "Career" },
    "Made by Mina": { icon: "◆", route: "business", short: "Business" },
    "Money & Savings": { icon: "◈", route: "money", short: "Money" },
    "Home": { icon: "⌂", route: "home", short: "Home" },
    "Wellness": { icon: "☼", route: "wellness", short: "Wellness" },
    "Relationships": { icon: "♥", route: "relationships", short: "Relationships" },
    "Travel": { icon: "✈", route: "travel", short: "Travel" },
    "EndoChat": { icon: "🎙", route: "brands", short: "EndoChat", brand: true },
    "Master The Material": { icon: "▲", route: "brands", short: "MTM", brand: true },
    "IB Unity": { icon: "◉", route: "brands", short: "IB Unity", brand: true },
    "Mina Tutors Me": { icon: "∑", route: "brands", short: "Tutoring", brand: true },
    "Bossy Fit By Mina": { icon: "✦", route: "brands", short: "Bossy Fit", brand: true },
    "Moments of Mina": { icon: "✿", route: "brands", short: "Moments", brand: true }
  };

  const starterData = {
    version: 1,
    profile: {
      name: "Ermina",
      year: 2027,
      theme: "Expansion",
      affirmation: "I can build a bigger life without abandoning my peace.",
      visionStatement: "Lead with purpose, grow what I own, protect my well-being, and make room for a life that feels good while I am living it."
    },
    settings: {
      currency: "USD",
      theme: "sage"
    },
    goals: [
      {
        id: "goal-leadership",
        title: "Step into district leadership or an assistant principal role",
        category: "Career & Learning",
        why: "Expand my impact and move into the level of leadership I have been preparing for.",
        deadline: "2027-12-15",
        measure: "Accept a leadership role or reach the final interview stage",
        nextAction: "Refresh my leadership portfolio and target application materials",
        progress: 10,
        status: "active"
      },
      {
        id: "goal-certification",
        title: "Renew my Florida educator certification",
        category: "Career & Learning",
        why: "Keep every professional option open and protect the credentials behind my next move.",
        deadline: "2027-06-30",
        measure: "Renewal approved and documented",
        nextAction: "Confirm requirements, credits, fees, and submission dates",
        progress: 20,
        status: "active"
      },
      {
        id: "goal-coursera",
        title: "Complete four professional certificates",
        category: "Career & Learning",
        why: "Build skills that support district leadership, training, and educational innovation.",
        deadline: "2027-12-31",
        measure: "Four certificates completed",
        nextAction: "Choose certificate number one and block the first study session",
        progress: 0,
        status: "active"
      },
      {
        id: "goal-business",
        title: "Grow Made by Mina to $2,000 in monthly revenue",
        category: "Made by Mina",
        why: "Turn my creativity into reliable income and a business that can scale without draining me.",
        deadline: "2027-10-31",
        measure: "$2,000 revenue in one month",
        nextAction: "Publish the first 20 Etsy listings and set a repeatable production schedule",
        progress: 15,
        status: "active"
      },
      {
        id: "goal-savings",
        title: "Build $10,000 in savings",
        category: "Money & Savings",
        why: "Create breathing room for opportunities, home needs, and real rest.",
        deadline: "2027-12-31",
        measure: "$10,000 saved",
        nextAction: "Set the monthly savings amount and automate the first transfer",
        progress: 0,
        status: "active"
      },
      {
        id: "goal-home",
        title: "Finish home renovations and prepare the rental space",
        category: "Home",
        why: "Make the home work better for me now while creating future income.",
        deadline: "2027-08-31",
        measure: "Renovations complete and rental space tenant-ready",
        nextAction: "List the remaining work room by room with cost and priority",
        progress: 10,
        status: "active"
      },
      {
        id: "goal-selfcare",
        title: "Schedule self-care twice every month",
        category: "Wellness",
        why: "Treat restoration as part of the plan instead of something I earn after exhaustion.",
        deadline: "2027-12-31",
        measure: "24 self-care appointments or activities completed",
        nextAction: "Choose and schedule January's two self-care dates",
        progress: 0,
        status: "active"
      },
      {
        id: "goal-relationships",
        title: "Plan one meaningful relationship activity each month",
        category: "Relationships",
        why: "Keep the people I love connected to the life I am building.",
        deadline: "2027-12-31",
        measure: "12 intentional activities completed",
        nextAction: "Choose January's person, activity, and date",
        progress: 0,
        status: "active"
      },
      {
        id: "goal-travel",
        title: "Take two trips, including one new destination",
        category: "Travel",
        why: "Make space for joy, discovery, and memories outside my normal routine.",
        deadline: "2027-11-30",
        measure: "Two trips completed and one new place visited",
        nextAction: "Shortlist three possible destinations and estimate each budget",
        progress: 0,
        status: "active"
      },
      {
        id: "goal-journal",
        title: "Journal three times each week",
        category: "Wellness",
        why: "Stay connected to what I feel, what I need, and what is changing.",
        deadline: "2027-12-31",
        measure: "Three entries in a typical week",
        nextAction: "Choose three low-pressure journal windows for the first week",
        progress: 0,
        status: "active"
      }
    ],
    ninetyDay: {
      cycleName: "Q1: Build the Foundation",
      startDate: "2027-01-04",
      vision: "Create visible momentum in leadership, Made by Mina, money, home, and wellness without abandoning my peace.",
      why: "A focused 90-day season will turn the year's biggest intentions into repeatable systems and measurable progress.",
      reward: "Plan a restorative weekend or special experience that feels like celebration, not recovery.",
      accountability: "Complete a 20-minute Sunday review: celebrate the win, update the numbers, and choose the next three moves.",
      phases: {
        foundation: {
          focus: "Choose the few outcomes that matter most and build a calm structure around them.",
          milestone: "My top three outcomes, starting numbers, and weekly focus blocks are clearly defined.",
          success: "I know what I am pursuing, when I will work on it, and how progress will be measured.",
          actions: [
            { id: "sprint-f-1", title: "Choose the three outcomes that will define this cycle", done: false },
            { id: "sprint-f-2", title: "Schedule three recurring weekly focus blocks", done: false },
            { id: "sprint-f-3", title: "Record starting numbers for business, savings, and learning", done: false },
            { id: "sprint-f-4", title: "Place every first milestone and review date on the calendar", done: false }
          ]
        },
        momentum: {
          focus: "Turn the new structure into consistency and complete the first meaningful milestones.",
          milestone: "At least one major goal has a visible result and the core weekly rhythm feels repeatable.",
          success: "I am moving from planning into proof through completed work, updated numbers, and fewer bottlenecks.",
          actions: [
            { id: "sprint-m-1", title: "Complete the first meaningful professional or business milestone", done: false },
            { id: "sprint-m-2", title: "Review progress data and adjust the weekly plan", done: false },
            { id: "sprint-m-3", title: "Remove one repeated obstacle from the routine", done: false },
            { id: "sprint-m-4", title: "Protect the savings, self-care, and relationship commitments", done: false }
          ]
        },
        mastery: {
          focus: "Close the priority outcomes, document the lessons, and prepare the next focused season.",
          milestone: "The cycle ends with completed outcomes, a clear review, and a thoughtful next step.",
          success: "I can name what changed, what worked, what needs to stop, and what deserves another 90 days.",
          actions: [
            { id: "sprint-x-1", title: "Finish or intentionally close the highest-priority outcome", done: false },
            { id: "sprint-x-2", title: "Compare final results with the original success measures", done: false },
            { id: "sprint-x-3", title: "Record the strongest lesson and the system worth keeping", done: false },
            { id: "sprint-x-4", title: "Celebrate the cycle and choose the next 90-day focus", done: false }
          ]
        }
      },
      weeks: [
        { id: "sprint-week-1", focus: "Choose the top three outcomes", win: "", done: false },
        { id: "sprint-week-2", focus: "Build routines and calendar blocks", win: "", done: false },
        { id: "sprint-week-3", focus: "Take the first visible action", win: "", done: false },
        { id: "sprint-week-4", focus: "Review the foundation and adjust", win: "", done: false },
        { id: "sprint-week-5", focus: "Deepen consistency", win: "", done: false },
        { id: "sprint-week-6", focus: "Complete one meaningful milestone", win: "", done: false },
        { id: "sprint-week-7", focus: "Remove a repeated bottleneck", win: "", done: false },
        { id: "sprint-week-8", focus: "Review momentum and recalibrate", win: "", done: false },
        { id: "sprint-week-9", focus: "Finish the hardest priority", win: "", done: false },
        { id: "sprint-week-10", focus: "Measure what changed", win: "", done: false },
        { id: "sprint-week-11", focus: "Close loose ends", win: "", done: false },
        { id: "sprint-week-12", focus: "Celebrate, reflect, and choose what comes next", win: "", done: false }
      ]
    },
    events: [],
    funds: [
      { id: "fund-peace", name: "Peace-of-mind savings", target: 5000, saved: 0, deadline: "2027-12-31", priority: "High" },
      { id: "fund-business", name: "Made by Mina growth", target: 3000, saved: 0, deadline: "2027-10-31", priority: "Medium" },
      { id: "fund-travel", name: "Travel and joy", target: 2000, saved: 0, deadline: "2027-11-30", priority: "Medium" }
    ],
    vision: {
      "Career & Learning": { icon: "✧", title: "Lead at the next level", intention: "Move into district or school leadership while protecting the parts of education that matter most to me." },
      "Made by Mina": { icon: "◆", title: "Create profitable consistency", intention: "Build a dependable product rhythm, grow the Etsy shop, and reach $2,000 in monthly revenue." },
      "Money & Savings": { icon: "◈", title: "Choose financial breathing room", intention: "Save $10,000 and make decisions from stability instead of urgency." },
      "Home": { icon: "⌂", title: "Make home support the future", intention: "Complete the renovations and prepare a comfortable, income-producing rental space." },
      "Wellness": { icon: "☼", title: "Protect the woman doing the work", intention: "Practice consistent self-care, journal often, and make rest part of the system." },
      "Relationships": { icon: "♥", title: "Stay connected on purpose", intention: "Create one meaningful shared experience every month." },
      "Travel": { icon: "✈", title: "Go somewhere new", intention: "Take two trips, try one new destination, and make memories that feel expansive." }
    },
    milestones: {
      career: [
        { id: "career-1", title: "Refresh leadership portfolio", done: false },
        { id: "career-2", title: "Renew educator certification", done: false },
        { id: "career-3", title: "Complete certificate 1 of 4", done: false },
        { id: "career-4", title: "Submit first targeted leadership application", done: false }
      ],
      business: [
        { id: "business-1", title: "Publish 20 strong Etsy listings", done: false },
        { id: "business-2", title: "Finalize VIPierre card, keychain, and badge reel", done: false },
        { id: "business-3", title: "Create a weekly production rhythm", done: false },
        { id: "business-4", title: "Reach the first $1,000 month", done: false }
      ],
      home: [
        { id: "home-1", title: "Create the room-by-room renovation list", done: false },
        { id: "home-2", title: "Set the materials and labor budget", done: false },
        { id: "home-3", title: "Complete the highest-priority repairs", done: false },
        { id: "home-4", title: "Prepare the rental space for a tenant", done: false }
      ],
      wellness: [
        { id: "wellness-1", title: "Schedule January's two self-care dates", done: false },
        { id: "wellness-2", title: "Choose three weekly journal windows", done: false },
        { id: "wellness-3", title: "Create a low-energy version of each core habit", done: false },
        { id: "wellness-4", title: "Protect one reset block each week", done: false }
      ],
      relationships: [
        { id: "relationships-1", title: "Plan January's connection activity", done: false },
        { id: "relationships-2", title: "Create a list of easy, meaningful activities", done: false },
        { id: "relationships-3", title: "Celebrate an important person intentionally", done: false },
        { id: "relationships-4", title: "Complete six monthly connection dates", done: false }
      ],
      travel: [
        { id: "travel-1", title: "Choose three destination options", done: false },
        { id: "travel-2", title: "Set the travel budget", done: false },
        { id: "travel-3", title: "Book trip one", done: false },
        { id: "travel-4", title: "Visit one destination that is new to me", done: false }
      ]
    },
    habits: [
      { id: "habit-journal", name: "Journal", target: "3 times this week", mini: "Write three honest sentences", checks: [false, false, false, false, false, false, false] },
      { id: "habit-business", name: "Made by Mina focus block", target: "3 times this week", mini: "Spend 10 minutes on one product", checks: [false, false, false, false, false, false, false] },
      { id: "habit-reset", name: "Reset the space", target: "4 times this week", mini: "Put away five things", checks: [false, false, false, false, false, false, false] },
      { id: "habit-rest", name: "Intentional rest", target: "2 times this week", mini: "Take 15 minutes without a task", checks: [false, false, false, false, false, false, false] }
    ],
    reflections: {
      monthly: {},
      quarterly: {
        Q1: { win: "", lesson: "", next: "" },
        Q2: { win: "", lesson: "", next: "" },
        Q3: { win: "", lesson: "", next: "" },
        Q4: { win: "", lesson: "", next: "" }
      },
      review: { proud: "", changed: "", released: "", carried: "" }
    },
    quarters: {
      Q1: [
        { id: "q1-1", title: "Launch a consistent Made by Mina listing rhythm", done: false },
        { id: "q1-2", title: "Choose and begin the first certificate", done: false },
        { id: "q1-3", title: "Complete the home renovation scope and budget", done: false }
      ],
      Q2: [
        { id: "q2-1", title: "Submit educator certification renewal", done: false },
        { id: "q2-2", title: "Complete certificate 2 of 4", done: false },
        { id: "q2-3", title: "Reach a steady $1,000 Made by Mina month", done: false }
      ],
      Q3: [
        { id: "q3-1", title: "Finish priority home renovations", done: false },
        { id: "q3-2", title: "Take or book the first trip", done: false },
        { id: "q3-3", title: "Apply for targeted leadership roles", done: false }
      ],
      Q4: [
        { id: "q4-1", title: "Reach a $2,000 Made by Mina month", done: false },
        { id: "q4-2", title: "Complete certificates 3 and 4", done: false },
        { id: "q4-3", title: "Reach the $10,000 savings target", done: false }
      ]
    }
  };

  const app = document.getElementById("app");
  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalForm = document.getElementById("modal-form");
  const modalTitle = document.getElementById("modal-title");
  const modalKicker = document.getElementById("modal-kicker");
  const toast = document.getElementById("toast");
  const sidebar = document.getElementById("sidebar");
  const sidebarOverlay = document.getElementById("sidebar-overlay");
  const backupFile = document.getElementById("backup-file");
  const saveStatus = document.getElementById("save-status");

  let state = clone(starterData);
  let currentUserId = null;
  let currentRoute = validRoute(location.hash.slice(1)) ? location.hash.slice(1) : "today";
  let goalFilter = "All";
  let goalQuarter = "All";
  let goalView = (() => { try { return localStorage.getItem("mina-hq-goal-view") || "cards"; } catch (_) { return "cards"; } })();
  let goalDetailId = null;
  let brandTab = BRANDS[0];
  let selectedMonth = "January";
  let calendarYear = TODAY.getFullYear();
  let calendarMonth = TODAY.getMonth();
  let calendarView = "month";
  let wheelQuarter = "";
  let weekKey = "";
  let todayMode = (() => { try { return localStorage.getItem("mina-hq-today-mode") === "week" ? "week" : "day"; } catch (_) { return "day"; } })();
  let pushState = "";
  let wheelCompare = {};
  let dayKey = "";
  let inkQuarter = "Q1";
  let endoCache = null, endoLoading = false, endoLoadedAt = 0;
  let calendarFilter = "All";
  let calendarAgendaDate = "";
  let activeModalSubmit = null;
  let lastFocused = null;
  let toastTimer = null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function readCache(key = CACHE_KEY) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && Array.isArray(saved.goals) && Array.isArray(saved.habits)) {
        return mergeDefaults(saved);
      }
    } catch (error) {
      console.warn("Could not read saved data", error);
    }
    return null;
  }

  function mergeDefaults(saved) {
    const base = clone(starterData);
    const savedSprint = saved.ninetyDay || {};
    const sprintPhases = Object.fromEntries(Object.keys(SPRINT_PHASES).map(key => {
      const basePhase = base.ninetyDay.phases[key];
      const savedPhase = savedSprint.phases?.[key] || {};
      return [key, {
        ...basePhase,
        ...savedPhase,
        actions: Array.isArray(savedPhase.actions) ? savedPhase.actions : basePhase.actions
      }];
    }));
    const sprintWeeks = base.ninetyDay.weeks.map((week, index) => ({
      ...week,
      ...(savedSprint.weeks?.[index] || {})
    }));
    return {
      ...base,
      ...saved,
      profile: { ...base.profile, ...(saved.profile || {}) },
      settings: { ...base.settings, ...(saved.settings || {}) },
      events: Array.isArray(saved.events) ? saved.events : base.events,
      ninetyDay: {
        ...base.ninetyDay,
        ...savedSprint,
        phases: sprintPhases,
        weeks: sprintWeeks
      },
      vision: { ...base.vision, ...(saved.vision || {}) },
      milestones: { ...base.milestones, ...(saved.milestones || {}) },
      reflections: {
        ...base.reflections,
        ...(saved.reflections || {}),
        monthly: { ...base.reflections.monthly, ...(saved.reflections?.monthly || {}) },
        quarterly: { ...base.reflections.quarterly, ...(saved.reflections?.quarterly || {}) },
        review: { ...base.reflections.review, ...(saved.reflections?.review || {}) }
      },
      quarters: { ...base.quarters, ...(saved.quarters || {}) },
      days: saved.days && typeof saved.days === "object" ? saved.days : {},
      notebooks: migrateNotebooks(saved),
      goals: (Array.isArray(saved.goals) ? saved.goals : base.goals).map(goal => ({ ...goal, steps: Array.isArray(goal.steps) ? goal.steps : [] }))
    };
  }

  // ---- Saving: instant copy on this device, then synced to your private database ----
  let syncTimer = null;
  let retryTimer = null;
  let syncing = false;
  let syncAgain = false;
  let dirty = false;
  let remoteUpdatedAt = "";

  function setStatus(kind) {
    const text = { synced: "Synced", saving: "Saving…", offline: "Offline · saved on this device, will sync" }[kind] || kind;
    saveStatus.innerHTML = `<span class="dot-${kind}"></span> ${e(text)}`;
  }

  function writeCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(state)); } catch (error) { /* storage full or blocked */ }
  }

  function scheduleSync() {
    dirty = true;
    setStatus("saving");
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushNow, 700);
    scheduleSnapshot();
  }

  async function pushNow() {
    if (syncing) { syncAgain = true; return; }
    syncing = true;
    dirty = false;
    clearTimeout(retryTimer);
    try {
      remoteUpdatedAt = await saveDoc("vision", state);
      setStatus(dirty ? "saving" : "synced");
    } catch (error) {
      dirty = true;
      if (String(error?.message || "").includes("Signed out")) { showAuth("You were signed out. Sign in again to keep syncing."); }
      else { setStatus("offline"); retryTimer = setTimeout(pushNow, 15000); }
    } finally {
      syncing = false;
      if (syncAgain) { syncAgain = false; pushNow(); }
    }
  }

  function saveData(message = "Saved") {
    writeCache();
    scheduleSync();
    if (message) showToast(message);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
  }

  function e(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function uid(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function validRoute(route) {
    return ["dashboard", "vision", "goals", "ninety", "calendar", "money", "career", "business", "home", "wellness", "relationships", "travel", "lists", "habits", "monthly", "quarterly", "review", "settings", "brands", "today", "week", "notebook", "fitness", "nutrition", "selfcare", "curriculum", "etsy", ...Object.keys(sectionRoutes)].includes(route);
  }

  function navigate(route) {
    if (!validRoute(route)) route = "dashboard";
    if (route !== "goals") goalDetailId = null;
    if (route === "today" || route === "week") dayKey = toDateKey(new Date());
    if (route !== "notebook") resetNotebookView();
    currentRoute = route;
    if (location.hash !== `#${route}`) history.pushState(null, "", `#${route}`);
    render();
    closeSidebar();
    document.getElementById("main-content").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function sparkleLevel() {
    try { const v = localStorage.getItem("mina-hq-sparkle"); return ["full", "subtle", "off"].includes(v) ? v : "full"; } catch (_) { return "full"; }
  }

  // ---------- Sparkle bursts ----------
  function sparkleBurst(x, y, big = false) {
    const level = sparkleLevel();
    if (level === "off" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const n = level === "subtle" ? 8 : big ? 46 : 18;
    const box = document.createElement("div");
    box.className = "burst";
    box.style.left = `${x}px`; box.style.top = `${y}px`;
    const glyphs = ["✦", "✧", "•", "✦", "❋", "•"];
    const colors = ["#e9c77e", "#f6dc9c", "#e58fab", "#ffffff", "#c9a15b", "#f2b8ca"];
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i");
      const ang = (Math.PI * 2 * i) / n + Math.random() * 0.6;
      const dist = (big ? 120 : 46) + Math.random() * (big ? 160 : 40);
      p.textContent = glyphs[i % glyphs.length];
      p.style.color = colors[i % colors.length];
      p.style.fontSize = `${(big ? 14 : 10) + Math.random() * (big ? 16 : 9)}px`;
      p.style.setProperty("--x", `${Math.cos(ang) * dist}px`);
      p.style.setProperty("--y", `${Math.sin(ang) * dist}px`);
      p.style.setProperty("--r", `${Math.round(Math.random() * 240 - 120)}deg`);
      p.style.setProperty("--s", (0.6 + Math.random() * 0.8).toFixed(2));
      p.style.setProperty("--dur", `${(big ? 1100 : 700) + Math.random() * 400}ms`);
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), big ? 1700 : 1200);
  }
  function burstAt(el, big = false) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    sparkleBurst(r.left + r.width / 2, r.top + r.height / 2, big);
  }

  function setTheme() {
    document.body.classList.remove("theme-berry", "theme-ocean", "calm-mode", "sparkle-full", "sparkle-subtle", "sparkle-off");
    if (state.settings.calm) delete state.settings.calm;
    document.body.classList.add(`sparkle-${sparkleLevel()}`);
  }

  function money(value) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: state.settings.currency || "USD",
      maximumFractionDigits: 0
    }).format(Number(value) || 0);
  }

  function formatDate(value) {
    if (!value) return "No deadline";
    const date = new Date(`${value}T12:00:00`);
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
  }

  function parseDateKey(value) {
    const [year, month, day] = String(value || "").split("-").map(Number);
    return new Date(year || 2027, (month || 1) - 1, day || 1, 12);
  }

  function toDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function categoryClass(category) {
    const classes = {
      "Career & Learning": "career",
      "Made by Mina": "business",
      "Money & Savings": "money",
      "Home": "home",
      "Wellness": "wellness",
      "Relationships": "relationships",
      "Travel": "travel",
      "Personal": "personal"
    };
    if (BRANDS.includes(category)) return "brand";
    if (category === "Content") return "content";
    return classes[category] || "personal";
  }

  function expandCalendarEvent(event) {
    if (!event?.date) return [];
    const start = parseDateKey(event.date);
    const endOfYear = RANGE_END;
    const occurrences = [];
    const addOccurrence = date => {
      if (date < RANGE_START || date > RANGE_END) return;
      const occurrenceDate = toDateKey(date);
      occurrences.push({ ...event, occurrenceDate, source: "custom", occurrenceId: `${event.id}-${occurrenceDate}` });
    };

    if (event.recurrence === "weekly") {
      const cursor = new Date(start);
      while (cursor <= endOfYear) {
        addOccurrence(cursor);
        cursor.setDate(cursor.getDate() + 7);
      }
    } else if (event.recurrence === "monthly") {
      const day = start.getDate();
      for (let y = start.getFullYear(), m = start.getMonth(); y < RANGE_END_YEAR || (y === RANGE_END_YEAR && m < 12);) {
        const lastDay = new Date(y, m + 1, 0, 12).getDate();
        addOccurrence(new Date(y, m, Math.min(day, lastDay), 12));
        m += 1;
        if (m > 11) { m = 0; y += 1; }
      }
    } else {
      addOccurrence(start);
    }
    return occurrences;
  }

  function getCalendarEvents() {
    const goalEvents = state.goals
      .filter(goal => goal.deadline)
      .map(goal => ({
        id: `deadline-${goal.id}`,
        goalId: goal.id,
        title: goal.title,
        date: goal.deadline,
        occurrenceDate: goal.deadline,
        category: goal.category,
        notes: goal.nextAction,
        source: "goal",
        completed: goalDone(goal),
        occurrenceId: `deadline-${goal.id}`
      }));
    const customEvents = (state.events || []).flatMap(expandCalendarEvent);
    const contentEvents = (contentPosts() || []).map(post => ({
      id: post.id,
      title: `${post.icon} ${post.title}`,
      date: post.date,
      occurrenceDate: post.date,
      time: post.time,
      category: "Content",
      notes: `${post.brandName} · ${post.status}${post.platforms.length ? " · " + post.platforms.join(", ") : ""}`,
      source: post.source,
      href: post.href,
      completed: post.status === "Posted",
      occurrenceId: `content-${post.id}`
    }));
    const syncedEvents = syncedOccurrences(RANGE_START_KEY, RANGE_END_KEY).map(o => ({
      id: o.id, title: o.title, date: o.date, occurrenceDate: o.date, time: o.time, endTime: o.endTime,
      category: "Synced", notes: [o.calName, o.location].filter(Boolean).join(" · "), source: "synced",
      color: o.color, calName: o.calName, calId: o.calId, allDay: o.allDay, location: o.location, occurrenceId: o.id
    }));
    return [...goalEvents, ...customEvents, ...contentEvents, ...syncedEvents]
      .filter(event => event.occurrenceDate && event.occurrenceDate >= RANGE_START_KEY && event.occurrenceDate <= RANGE_END_KEY)
      .sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate) || String(a.time || "").localeCompare(String(b.time || "")));
  }

  function visibleCalendarEvents() {
    const events = getCalendarEvents();
    return calendarFilter === "All" ? events : events.filter(event => event.category === calendarFilter);
  }

  function compactEventDate(value) {
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(parseDateKey(value));
  }

  function addDaysKey(value, amount) {
    const date = parseDateKey(value);
    date.setDate(date.getDate() + Number(amount || 0));
    return toDateKey(date);
  }

  function sprintStats() {
    const sprint = state.ninetyDay;
    const phaseProgress = {};
    let actionTotal = 0;
    let actionDone = 0;

    Object.keys(SPRINT_PHASES).forEach(key => {
      const actions = sprint.phases[key].actions || [];
      const done = actions.filter(action => action.done).length;
      actionTotal += actions.length;
      actionDone += done;
      phaseProgress[key] = actions.length ? Math.round((done / actions.length) * 100) : 0;
    });

    const weeksDone = sprint.weeks.filter(week => week.done).length;
    const totalItems = actionTotal + sprint.weeks.length;
    const completedItems = actionDone + weeksDone;
    const overall = totalItems ? Math.round((completedItems / totalItems) * 100) : 0;
    const start = parseDateKey(sprint.startDate);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const rawDay = Math.floor((today - start) / 86400000) + 1;
    const day = Math.max(0, Math.min(90, rawDay));
    const currentKey = rawDay > 60 ? "mastery" : rawDay > 30 ? "momentum" : "foundation";
    const status = rawDay < 1 ? `Starts ${formatDate(sprint.startDate)}` : rawDay > 90 ? "Cycle complete" : `Day ${rawDay} of 90`;

    return {
      overall,
      actionTotal,
      actionDone,
      weeksDone,
      phaseProgress,
      currentKey,
      day,
      daysRemaining: rawDay < 1 ? 90 : Math.max(0, 90 - rawDay),
      status,
      endDate: addDaysKey(sprint.startDate, 89)
    };
  }

  // A fund linked to the Money section's Savings account shows that balance.
  function fundSaved(fund) {
    const linked = fund ? linkedSaved(fund.id) : null;
    return linked === null ? Number(fund?.saved || 0) : linked;
  }

  function progressBar(value) {
    const safe = Math.max(0, Math.min(100, Number(value) || 0));
    return `<div class="progress-track" aria-label="${safe}% complete"><div class="progress-fill" style="width:${safe}%"></div></div>`;
  }

  function pageIntro(kicker, title, subtitle, action = "") {
    return `
      <header class="page-intro">
        <div>
          <p class="section-kicker">${e(kicker)}</p>
          <h2 class="page-title">${title}</h2>
          <p class="page-subtitle">${e(subtitle)}</p>
        </div>
        ${action}
      </header>`;
  }

  function categoryProgress(category) {
    const list = Array.isArray(category) ? category : [category];
    const goals = state.goals.filter(goal => list.includes(goal.category));
    if (!goals.length) return 0;
    return Math.round(goals.reduce((total, goal) => total + goalProgress(goal), 0) / goals.length);
  }

  // ---------- Goals: steps, quarters, status ----------
  function goalSteps(goal) { return Array.isArray(goal.steps) ? goal.steps : []; }
  function goalProgress(goal) {
    const steps = goalSteps(goal);
    if (steps.length) return Math.round(steps.filter(step => step.done).length / steps.length * 100);
    return Math.max(0, Math.min(100, Number(goal.progress) || 0));
  }
  function goalDone(goal) { return goal.status === "complete" || goalProgress(goal) >= 100; }
  function goalStatus(goal) { return goalDone(goal) ? "complete" : (goal.status === "complete" ? "active" : (goal.status || "active")); }
  function statusLabel(key) { return (GOAL_STATUSES.find(item => item[0] === key) || GOAL_STATUSES[1])[1]; }
  function planYear() { return Number(state.profile?.year) || 2027; }
  function quarterOfDate(value) {
    if (!value) return "";
    const date = parseDateKey(value);
    if (date.getFullYear() !== planYear()) return "";
    return QUARTERS[Math.floor(date.getMonth() / 3)];
  }
  function currentQuarter() {
    const now = new Date();
    return now.getFullYear() === planYear() ? QUARTERS[Math.floor(now.getMonth() / 3)] : (now.getFullYear() < planYear() ? "Q1" : "Q4");
  }
  function stepQuarter(step) { return step.quarter || quarterOfDate(step.due) || ""; }
  function quarterStats(goal, quarter) {
    const steps = goalSteps(goal).filter(step => stepQuarter(step) === quarter);
    return { total: steps.length, done: steps.filter(step => step.done).length };
  }

  function render() {
    setTheme();
    if (currentRoute === "week") { todayMode = "week"; weekKey = mondayOf(toDateKey(new Date())); currentRoute = "today"; }
    document.querySelectorAll(".nav-item").forEach(button => {
      const isBrandSub = Boolean(button.dataset.brand);
      if (currentRoute === "brands" && button.dataset.route === "brands" && !isBrandSub) { button.classList.toggle("active", !["Moments of Mina"].includes(brandTab)); return; }
      const on = button.dataset.route === currentRoute && (!isBrandSub || button.dataset.brand === brandTab);
      button.classList.toggle("active", on);
    });
    openFor(currentRoute, currentRoute === "brands" ? brandTab : "");
    try { setBadges(navBadges()); } catch (err) { console.warn("badges", err); }

    const routes = {
      dashboard: renderDashboard,
      vision: renderVision,
      goals: renderGoals,
      ninety: renderNinetyDay,
      calendar: renderCalendar,
      career: () => renderFocusPage("career"),
      business: () => renderMbmPage(renderFocusPage("business", true), focusData("business")),
      home: () => renderFocusPage("home"),
      wellness: () => renderFocusPage("wellness"),
      relationships: () => renderFocusPage("relationships"),
      travel: () => renderFocusPage("travel"),
      lists: () => renderListsPage(),
      habits: () => renderFocusPage("selfcare"),
      selfcare: () => renderFocusPage("selfcare"),
      fitness: () => renderFocusPage("fitness"),
      nutrition: () => renderFocusPage("nutrition"),
      curriculum: () => renderBrands("curriculum"),
      brands: renderBrands,
      today: () => renderDayPage("today"),
      notebook: renderNotebooks,
      monthly: () => renderReflectPage("m"),
      quarterly: () => renderReflectPage("q"),
      review: renderReview,
      settings: renderSettings,
      etsy: renderCodesPage,
      ...sectionRoutes
    };
    if (EMBED_ROUTES[currentRoute]) { showEmbed(currentRoute); } else hideEmbed();
    let html = (routes[currentRoute] || renderDashboard)();
    if (EMBED_ROUTES[currentRoute]) html = embedHeader(currentRoute);
    if (COVER_ROUTES.includes(currentRoute)) { const cover = coverHtml(currentRoute); html = html.replace(/<section class="page[^"]*">/, m => m + cover); }
    if (["money", "today", "calendar", "lists"].includes(currentRoute)) html = html.replace(/<section class="page[^"]*">/, m => m + `<div class="print-float"><button class="btn btn-secondary btn-small" data-action="print-page" type="button">🖨 Print</button></div>`);
    app.innerHTML = html;
    mountInk(app);
  }

  function legacyFound() {
    const legacy = readCache(LEGACY_KEY);
    return Boolean(legacy && !state.meta?.imported);
  }

  function importBanner() {
    if (state.meta?.imported || state.meta?.bannerDismissed) return "";
    return `
      <section class="import-banner">
        <div><p class="section-kicker">WELCOME TO MINA HQ</p><h3 class="card-title">Bring over your Vision Hub data</h3><p class="card-subtitle">You're seeing the starter plan. In your Vision Hub file, tap Settings & Backup → Export backup, then choose that file here.</p></div>
        <div class="inline-actions">
          <button class="btn btn-primary btn-small" data-action="import-backup" type="button">↑ Choose backup file</button>
          ${legacyFound() ? `<button class="btn btn-soft btn-small" data-action="use-legacy" type="button">Use data found in this browser</button>` : ""}
          <button class="btn btn-secondary btn-small" data-action="dismiss-banner" type="button">Keep the starter plan</button>
        </div>
      </section>`;
  }

  function renderDashboard() {
    const completed = state.goals.filter(goalDone).length;
    const saved = state.funds.reduce((total, fund) => total + fundSaved(fund), 0);
    const target = state.funds.reduce((total, fund) => total + Number(fund.target || 0), 0);
    const checkIns = state.habits.reduce((total, habit) => total + D.habitWeekProgress(habit).done, 0);
    const nextGoals = [...state.goals]
      .filter(goal => !goalDone(goal) && goalStatus(goal) !== "onhold")
      .sort((a, b) => String(a.deadline).localeCompare(String(b.deadline)))
      .slice(0, 4);
    const nextMilestone = nextGoals[0];
    const today = new Date();
    const calendarStart = toDateKey(today);
    const upcomingEvents = getCalendarEvents().filter(event => event.occurrenceDate >= calendarStart).slice(0, 5);
    const sprint = sprintStats();

    const pulse = [...LIFE_CATEGORIES.map(category => [categoryMeta[category].icon + " " + categoryMeta[category].short, categoryProgress(category)]), ["✦ Brands", categoryProgress(BRANDS)]].map(([label, progress]) => `
        <div>
          <div class="progress-label"><span>${e(label)}</span><span>${progress}%</span></div>
          ${progressBar(progress)}
        </div>`).join("");

    const nextItems = nextGoals.map(goal => {
      const meta = categoryMeta[goal.category] || { icon: "◎" };
      return `
        <article class="next-item click-row" data-action="open-goal" data-id="${e(goal.id)}">
          <div class="next-icon">${meta.icon}</div>
          <div><h4>${e(goal.title)}</h4><p>${e(goal.nextAction)}</p></div>
          <span class="date-chip">${e(formatDate(goal.deadline).replace(", 2027", ""))}</span>
        </article>`;
    }).join("");
    const upcomingItems = upcomingEvents.map(event => `
      <article class="upcoming-item">
        <div class="upcoming-date"><strong>${e(parseDateKey(event.occurrenceDate).getDate())}</strong><span>${e(MONTHS[parseDateKey(event.occurrenceDate).getMonth()].slice(0, 3))}</span></div>
        <span class="event-dot cat-${categoryClass(event.category)}" aria-hidden="true"></span>
        <div><h4>${e(event.title)}</h4><p>${event.source === "goal" ? "Goal deadline" : e(event.time ? `${event.time} · ${event.category}` : event.category)}</p></div>
      </article>`).join("");

    return `
      <section class="page">
        <div class="hero ${state.profile.bannerImage && imgUrl(state.profile.bannerImage) ? "has-photo" : ""}" ${state.profile.bannerImage && imgUrl(state.profile.bannerImage) ? `style="--hero-photo:url('${e(imgUrl(state.profile.bannerImage))}')"` : ""}>
          <div class="hero-glitter" aria-hidden="true"></div>
          ${[[8, 14, 0], [22, 70, .7], [48, 8, 1.3], [62, 82, .4], [78, 22, 1.8], [90, 64, 1.1], [35, 40, 2.1], [70, 48, .2]].map(([l, t, d], i) => `<span class="twinkle" aria-hidden="true" style="left:${l}%;top:${t}%;animation-delay:${d}s;font-size:${[14, 22, 12, 18, 26, 13, 16, 20][i]}px">✦</span>`).join("")}
          <button class="hero-photo-btn" data-action="banner-photo" type="button">📷 ${state.profile.bannerImage ? "Change photo" : "Add banner photo"}</button>
          <div class="hero-copy">
            <p class="section-kicker">THE YEAR STARTS WITH YOU</p>
            <h2>Build 2027 around the life <em>you actually want.</em></h2>
            <p>Career, business, money, home, wellness, relationships, and joy. One calm place to turn your big vision into the next doable move.</p>
            <div class="button-row">
              <button class="btn btn-primary" data-route="vision" type="button">♡ Open your vision</button>
              <button class="btn btn-secondary" data-action="add-goal" type="button">＋ Add a goal</button>
            </div>
          </div>
          <div class="hero-seal">Dream it.<br />Plan it.<br />Live it.</div>
        </div>

        ${importBanner()}
        ${dashboardSectionsCard()}
        ${dashboardWeekCard()}

        <div class="metric-grid">
          <article class="metric-card"><p class="metric-label">Goals in motion</p><p class="metric-value">${completed}/${state.goals.length}</p><p class="metric-detail">${completed} complete · ${state.goals.length - completed} still growing</p></article>
          <article class="metric-card"><p class="metric-label">Savings funded</p><p class="metric-value">${e(money(saved))}</p><p class="metric-detail">${e(money(Math.max(0, target - saved)))} remaining toward your funds</p></article>
          <article class="metric-card"><p class="metric-label">Habit check-ins</p><p class="metric-value">${checkIns}</p><p class="metric-detail">This week's moments of showing up</p></article>
          <article class="metric-card"><p class="metric-label">Next milestone</p><p class="metric-value">${nextMilestone ? e(formatDate(nextMilestone.deadline).split(",")[0]) : "Done"}</p><p class="metric-detail">${nextMilestone ? e(nextMilestone.title) : "Every current goal is complete"}</p></article>
        </div>

        <div class="dashboard-grid">
          <section class="content-card">
            <div class="card-header">
              <div><p class="section-kicker">NEXT BEST MOVES</p><h3 class="card-title">One thing at a time</h3></div>
              <button class="btn btn-secondary btn-small" data-route="goals" type="button">View all goals</button>
            </div>
            <div class="next-list">${nextItems || `<div class="empty-state"><div><div class="empty-icon">✓</div><h3>Everything is complete</h3><p>Take a moment to celebrate before choosing what comes next.</p></div></div>`}</div>
          </section>

          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">YOUR 2027 PULSE</p><h3 class="card-title">Whole-life progress</h3></div><span class="soft-chip">Self-rated</span></div>
            <div class="progress-stack">${pulse}</div>
          </section>
        </div>

        <div class="two-col" style="margin-top:18px">
          <section class="quote-card">
            <blockquote>“${e(state.profile.affirmation)}”</blockquote>
            <p>Your 2027 affirmation · edit it anytime in your vision</p>
          </section>
          <section class="content-card">
            <p class="section-kicker">MONEY MEETS REAL LIFE</p>
            <h3 class="card-title">Fund the freedom</h3>
            <p class="card-subtitle">Your savings plan is about choices, not perfection.</p>
            <div style="margin-top:18px">
              <div class="progress-label"><span>${e(state.funds[0]?.name || "Savings")}</span><span>${e(money(fundSaved(state.funds[0])))} / ${e(money(state.funds[0]?.target || 0))}</span></div>
              ${progressBar(state.funds[0]?.target ? (fundSaved(state.funds[0]) / state.funds[0].target) * 100 : 0)}
            </div>
            <button class="btn btn-soft btn-small" data-route="money" type="button" style="margin-top:16px">Open savings plan</button>
          </section>
        </div>
        <section class="content-card sprint-dashboard-card" style="margin-top:18px">
          <div class="card-header">
            <div><p class="section-kicker">YOUR NEXT 90 DAYS</p><h3 class="card-title">${e(state.ninetyDay.cycleName)}</h3><p class="card-subtitle">${e(state.ninetyDay.vision)}</p></div>
            <button class="btn btn-primary btn-small" data-route="ninety" type="button">Open 30·60·90 plan</button>
          </div>
          <div class="sprint-dashboard-body">
            <div class="sprint-dashboard-progress"><strong>${sprint.overall}%</strong><span>overall progress</span>${progressBar(sprint.overall)}</div>
            ${Object.entries(SPRINT_PHASES).map(([key, phase]) => `<div class="sprint-dashboard-phase phase-${key}"><span>${phase.range}</span><strong>${phase.title}</strong><small>${sprint.phaseProgress[key]}% complete</small></div>`).join("")}
          </div>
        </section>
        <section class="content-card dashboard-calendar-card" style="margin-top:18px">
          <div class="card-header">
            <div><p class="section-kicker">COMING UP</p><h3 class="card-title">Your calendar</h3><p class="card-subtitle">Goal deadlines and the moments you add yourself.</p></div>
            <div class="inline-actions"><button class="btn btn-secondary btn-small" data-action="add-event" type="button">＋ Add event</button><button class="btn btn-soft btn-small" data-route="calendar" type="button">Open calendar</button></div>
          </div>
          <div class="upcoming-grid">${upcomingItems || `<div class="empty-state"><div><div class="empty-icon">▦</div><h3>Your calendar is open</h3><p>Add an event or give a goal a deadline to see it here.</p></div></div>`}</div>
        </section>
      </section>`;
  }

  function renderVision() {
    const plans = [
      { title: "Weekly plan", body: "This week's top three, to-dos, and review.", icon: "☀", action: 'data-action="open-week"' },
      { title: "Monthly reflection", body: "Plan the month, then reflect on how it went.", icon: "☾", action: 'data-route="monthly"' },
      { title: "Quarterly reflection", body: "Zoom out on the quarter and adjust course.", icon: "✺", action: 'data-route="quarterly"' },
      { title: "Annual reflection", body: "Look back on 2027 and carry forward what matters.", icon: "❀", action: 'data-route="review"' }
    ];
    return `
      <section class="page">
        ${pageIntro("YOUR YEAR, YOUR WAY", "Your 2027 vision ♡", "Your goals and action plans, and your weekly, monthly, quarterly, and annual plans, in one place.", "")}

        <div class="quote-card" style="margin-bottom:18px">
          <p class="section-kicker">YOUR WORD FOR 2027</p>
          <blockquote>${e(state.profile.theme)}</blockquote>
          <p>${e(state.profile.visionStatement)}</p>
        </div>

        ${renderGoals(true)}

        <section class="content-card" style="margin-top:18px">
          <p class="section-kicker">PLAN AND REFLECT</p>
          <div class="vision-grid">
            ${plans.map(plan => `
              <button class="vision-card" ${plan.action} type="button">
                <div class="vision-icon">${plan.icon}</div>
                <h3>${e(plan.title)}</h3>
                <p>${e(plan.body)}</p>
              </button>`).join("")}
          </div>
        </section>
      </section>`;
  }

  function goalCategorySelect() {
    const opt = value => `<option value="${e(value)}" ${goalFilter === value ? "selected" : ""}>${e(value === "All" ? "All areas" : value === "Brands" ? "All brands" : value)}</option>`;
    return `<select class="select-control goal-select" id="goal-filter" aria-label="Filter by area">${opt("All")}<optgroup label="Life">${LIFE_CATEGORIES.map(opt).join("")}</optgroup><optgroup label="Brands">${opt("Brands")}${BRANDS.map(opt).join("")}</optgroup></select>`;
  }

  function filteredGoals() {
    let list = state.goals;
    if (goalFilter === "Brands") list = list.filter(goal => BRANDS.includes(goal.category));
    else if (goalFilter !== "All") list = list.filter(goal => goal.category === goalFilter);
    if (goalQuarter !== "All") list = list.filter(goal => goalSteps(goal).some(step => stepQuarter(step) === goalQuarter) || quarterOfDate(goal.deadline) === goalQuarter);
    return list;
  }

  function quarterFocusCard() {
    const q = goalQuarter === "All" ? currentQuarter() : goalQuarter;
    const due = [];
    state.goals.forEach(goal => goalSteps(goal).forEach(step => { if (stepQuarter(step) === q && !step.done) due.push({ goal, step }); }));
    due.sort((a, b) => String(a.step.due || "9").localeCompare(String(b.step.due || "9")));
    const all = state.goals.reduce((acc, goal) => { const st = quarterStats(goal, q); acc.total += st.total; acc.done += st.done; return acc; }, { total: 0, done: 0 });
    const pct = all.total ? Math.round(all.done / all.total * 100) : 0;
    return `
      <section class="content-card goal-quarter-card">
        <div class="card-header"><div><p class="section-kicker">${q} ${planYear()}${q === currentQuarter() ? " · THIS QUARTER" : ""}</p><h3 class="card-title">Action steps due in ${q}</h3></div><span class="soft-chip">${all.done}/${all.total} done</span></div>
        ${progressBar(pct)}
        <div class="compact-list" style="margin-top:12px">${due.slice(0, 6).map(({ goal, step }) => `
          <article class="compact-item">
            <button class="milestone-check" data-action="toggle-step" data-goal="${e(goal.id)}" data-id="${e(step.id)}" type="button" aria-label="Mark action step done"></button>
            <div class="click-row" data-action="open-goal" data-id="${e(goal.id)}"><h4>${e(step.title)}</h4><p>${e(goal.title)}${step.due ? ` · due ${e(formatDate(step.due).replace(`, ${planYear()}`, ""))}` : ""}</p></div>
          </article>`).join("") || `<div class="empty-state compact"><div><p>Nothing open for ${q}. Open a goal and tag its action steps with a quarter.</p></div></div>`}</div>
        ${due.length > 6 ? `<p class="habit-footnote">+ ${due.length - 6} more open action steps in ${q}</p>` : ""}
      </section>`;
  }

  function renderGoals(embedded = false) {
    if (goalDetailId && state.goals.some(goal => goal.id === goalDetailId)) return renderGoalDetail(goalDetailId);
    goalDetailId = null;
    const visibleGoals = filteredGoals();
    const views = [["cards", "Cards"], ["board", "Board"], ["timeline", "Timeline"]].map(([key, label]) => `<button class="calendar-view-button ${goalView === key ? "active" : ""}" data-action="goal-view" data-view="${key}" type="button" aria-pressed="${goalView === key}">${label}</button>`).join("");
    const quarters = ["All", ...QUARTERS].map(q => `<button class="filter-button ${goalQuarter === q ? "active" : ""}" data-action="goal-quarter" data-quarter="${q}" type="button">${q === "All" ? "All year" : q}</button>`).join("");
    let body = "";
    if (goalView === "board") body = goalBoard(visibleGoals);
    else if (goalView === "timeline") body = goalTimeline(visibleGoals);
    else body = `<div class="goals-grid">${visibleGoals.map(goalCard).join("") || `<div class="empty-state" style="grid-column:1/-1"><div><div class="empty-icon">◎</div><h3>No goals here yet</h3><p>Add one goal with a clear reason and first step.</p><button class="btn btn-primary" data-action="add-goal" data-category="${e(BRANDS.includes(goalFilter) || LIFE_CATEGORIES.includes(goalFilter) ? goalFilter : "")}" type="button">Add a goal</button></div></div>`}</div>`;

    return `
      <${embedded ? "div" : "section"} class="${embedded ? "vision-sub" : "page"}">
        ${pageIntro("BIG DREAMS, DOABLE STEPS", "Goals & action plans ✨", "Break each goal into action steps, tag them by quarter, and check them off as you go. Progress fills in on its own.", `<div class="inline-actions"><button class="btn btn-secondary" data-action="print-page" type="button">🖨 Print</button><button class="btn btn-primary" data-action="add-goal" data-category="${e(BRANDS.includes(goalFilter) || LIFE_CATEGORIES.includes(goalFilter) ? goalFilter : "")}" type="button">＋ New goal</button></div>`)}
        ${quarterFocusCard()}
        <div class="goal-toolbar">
          <div class="filter-row">${goalCategorySelect()}${quarters}</div>
          <div class="calendar-view-toggle" role="group" aria-label="Goal view">${views}</div>
        </div>
        <p class="goal-count"><span class="soft-chip">${visibleGoals.length} goal${visibleGoals.length === 1 ? "" : "s"} shown</span></p>
        ${body}
      </${embedded ? "div" : "section"}>`;
  }

  function goalBoard(goals) {
    const cols = GOAL_STATUSES.map(([key, label]) => {
      const list = goals.filter(goal => goalStatus(goal) === key);
      return `
        <div class="goal-col" data-goal-col="${key}">
          <h4>${e(label)}<span>${list.length}</span></h4>
          ${list.map(goal => {
            const meta = categoryMeta[goal.category] || { icon: "◎" };
            const p = goalProgress(goal);
            return `<article class="goal-bcard" draggable="true" data-goal-card="${e(goal.id)}" data-action="open-goal" data-id="${e(goal.id)}">
              <small>${meta.icon} ${e(goal.category)}</small>
              <b>${e(goal.title)}</b>
              ${progressBar(p)}
              <small>${p}% · due ${e(formatDate(goal.deadline))}</small>
              ${actionChecklist(goal, 3, true)}
              <select class="select-control goal-status-select" data-goal-status="${e(goal.id)}" aria-label="Status">${GOAL_STATUSES.map(([k, l]) => `<option value="${k}" ${k === key ? "selected" : ""}>${l}</option>`).join("")}</select>
            </article>`;
          }).join("") || `<p class="goal-col-empty">Drop goals here</p>`}
        </div>`;
    }).join("");
    return `<p class="habit-footnote" style="margin:0 0 10px">Drag a card to another column on a computer, or change its status with the menu on the card.</p><div class="goal-board">${cols}</div>`;
  }

  function goalTimeline(goals) {
    const year = planYear();
    const cq = currentQuarter();
    const head = `<div class="tl-row tl-head"><div class="tl-goal">Goal</div>${QUARTERS.map(q => `<div class="tl-q ${q === cq && new Date().getFullYear() === year ? "now" : ""}">${q}<small>${["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"][QUARTERS.indexOf(q)]}</small></div>`).join("")}</div>`;
    const sorted = [...goals].sort((a, b) => String(a.deadline || "9").localeCompare(String(b.deadline || "9")));
    const rows = sorted.map(goal => {
      const meta = categoryMeta[goal.category] || { icon: "◎" };
      const dq = quarterOfDate(goal.deadline);
      return `<div class="tl-row">
        <div class="tl-goal click-row" data-action="open-goal" data-id="${e(goal.id)}"><b>${meta.icon} ${e(goal.title)}</b><small>${goalProgress(goal)}% · ${e(statusLabel(goalStatus(goal)))}</small></div>
        ${QUARTERS.map(q => {
          const st = quarterStats(goal, q);
          const pct = st.total ? Math.round(st.done / st.total * 100) : 0;
          return `<div class="tl-cell ${st.total ? "has" : ""} ${st.total && st.done === st.total ? "full" : ""}">${st.total ? `<span class="tl-bar"><i style="width:${pct}%"></i></span><small>${st.done}/${st.total} action steps</small>` : ""}${dq === q ? `<span class="tl-flag" title="Deadline ${e(formatDate(goal.deadline))}">🏁 ${e(formatDate(goal.deadline).replace(`, ${year}`, ""))}</span>` : ""}</div>`;
        }).join("")}
      </div>`;
    }).join("");
    return `<div class="goal-timeline">${head}${rows || `<div class="empty-state"><div><p>No goals to show.</p></div></div>`}</div>
      <p class="habit-footnote">Each cell shows the action steps tagged for that quarter. 🏁 marks the goal's deadline. Deadlines outside ${year} don't show a flag.</p>`;
  }

  function renderGoalDetail(id) {
    const goal = state.goals.find(item => item.id === id);
    const meta = categoryMeta[goal.category] || { icon: "◎" };
    const p = goalProgress(goal);
    const steps = goalSteps(goal);
    const status = goalStatus(goal);
    const groups = [...QUARTERS, ""].map(q => {
      const list = steps.filter(step => stepQuarter(step) === q).sort((a, b) => String(a.due || "9").localeCompare(String(b.due || "9")));
      if (!list.length && !q) return "";
      const st = { total: list.length, done: list.filter(step => step.done).length };
      return `
        <section class="content-card step-group ${q && q === currentQuarter() ? "is-current" : ""}">
          <div class="card-header"><div><p class="section-kicker">${q ? `${q} ${planYear()}${q === currentQuarter() ? " · THIS QUARTER" : ""}` : "NO QUARTER YET"}</p><h3 class="card-title">${q ? ["January – March", "April – June", "July – September", "October – December"][QUARTERS.indexOf(q)] : "Unscheduled action steps"}</h3></div><span class="soft-chip">${st.done}/${st.total}</span></div>
          ${st.total ? progressBar(Math.round(st.done / st.total * 100)) : ""}
          <div class="step-list">${list.map(step => `
            <div class="step-item ${step.done ? "done" : ""}">
              <button class="milestone-check ${step.done ? "checked" : ""}" data-action="toggle-step" data-goal="${e(goal.id)}" data-id="${e(step.id)}" type="button" aria-label="${step.done ? "Mark not done" : "Mark done"}">${step.done ? "✓" : ""}</button>
              <div class="step-copy"><strong>${e(step.title)}</strong>${step.due ? `<span>Due ${e(formatDate(step.due))}</span>` : ""}${step.notes ? `<span>${e(step.notes)}</span>` : ""}</div>
              <button class="icon-text-button" data-action="edit-step" data-goal="${e(goal.id)}" data-id="${e(step.id)}" type="button">Edit</button>
            </div>`).join("") || `<p class="goal-col-empty">No action steps in ${q} yet.</p>`}</div>
          ${q ? `<button class="btn btn-soft btn-small" data-action="add-step" data-goal="${e(goal.id)}" data-quarter="${q}" type="button" style="margin-top:10px">＋ Add ${q} action step</button>` : ""}
        </section>`;
    }).join("");

    return `
      <section class="page">
        <button class="icon-text-button back-link" data-action="close-goal" type="button">← All goals</button>
        <section class="content-card goal-detail-head">
          <div class="goal-detail-top">
            <div style="flex:1;min-width:220px">
              <div class="status-row"><span class="category-chip">${meta.icon} ${e(goal.category)}</span><span class="date-chip">Due ${e(formatDate(goal.deadline))}</span></div>
              <h2 class="goal-detail-title">${e(goal.title)}</h2>
              <p>${e(goal.why || "")}</p>
            </div>
            <div class="sprint-hero-meter goal-meter" style="--sprint-progress:${p * 3.6}deg"><div><strong>${p}%</strong><span>${steps.length ? "from action steps" : "manual"}</span></div></div>
          </div>
          <div class="sprint-plan-grid">
            <div class="sprint-plan-block"><span>Measure of success</span><p>${e(goal.measure || "—")}</p></div>
            <div class="sprint-plan-block"><span>Next best step</span><p>${e(goal.nextAction || "—")}</p></div>
            <div class="sprint-plan-block"><span>Status</span><select class="select-control" data-goal-status="${e(goal.id)}" aria-label="Status">${GOAL_STATUSES.map(([k, l]) => `<option value="${k}" ${k === status ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          </div>
          <div class="quarter-strip">${QUARTERS.map(q => { const st = quarterStats(goal, q); return `<div class="${q === currentQuarter() ? "now" : ""}"><span>${q}</span><strong>${st.total ? `${st.done}/${st.total}` : "—"}</strong>${progressBar(st.total ? st.done / st.total * 100 : 0)}</div>`; }).join("")}</div>
          <div class="inline-actions" style="margin-top:14px">
            <button class="btn btn-primary btn-small" data-action="add-step" data-goal="${e(goal.id)}" data-quarter="${currentQuarter()}" type="button">＋ Add action step</button>
            <button class="btn btn-secondary btn-small" data-action="edit-goal" data-id="${e(goal.id)}" type="button">Edit goal</button>
            <button class="btn btn-soft btn-small" data-action="print-goal" data-id="${e(goal.id)}" type="button">🖨 Print</button>
            <button class="btn btn-soft btn-small" data-action="delete-goal" data-id="${e(goal.id)}" type="button">Delete</button>
          </div>
          ${steps.length ? "" : `<p class="habit-footnote">Add action steps and the progress fills in on its own. Until then, it uses the % you set when editing the goal.</p>`}
        </section>
        <div class="step-groups">${groups}</div>
      </section>`;
  }

  function renderBrands(mode = "all") {
    const list = mode === "curriculum" ? CURRICULUM_BRANDS : VISIBLE_BRANDS;
    if (!list.includes(brandTab)) brandTab = list[0];
    const tabs = list.map(brand => {
      const goals = state.goals.filter(goal => goal.category === brand);
      return `<button class="filter-button ${brandTab === brand ? "active" : ""}" data-action="brand-tab" data-brand="${e(brand)}" type="button">${categoryMeta[brand].icon} ${e(brand)} <span class="tab-count">${goals.length}</span></button>`;
    }).join("");
    const goals = state.goals.filter(goal => goal.category === brandTab);
    const q = currentQuarter();
    const qSteps = [];
    goals.forEach(goal => goalSteps(goal).forEach(step => { if (stepQuarter(step) === q) qSteps.push({ goal, step }); }));
    const overview = list.map(brand => {
      const p = categoryProgress(brand); const n = state.goals.filter(goal => goal.category === brand).length;
      return `<button class="brand-mini ${brand === brandTab ? "active" : ""}" data-action="brand-tab" data-brand="${e(brand)}" type="button"><span>${categoryMeta[brand].icon}</span><b>${e(categoryMeta[brand].short)}</b><small>${n ? `${n} goal${n === 1 ? "" : "s"} · ${p}%` : "No goals yet"}</small>${progressBar(p)}</button>`;
    }).join("");
    return `
      <section class="page">
        ${mode === "curriculum" ? pageIntro("TEACH WHAT YOU KNOW", "Curriculum Development ✎", "IB Unity, Master The Material and Mina Tutors Me: goals and action steps for each.", `<button class="btn btn-primary" data-action="add-goal" data-category="${e(brandTab)}" type="button">＋ ${e(categoryMeta[brandTab].short)} goal</button>`) : pageIntro("GROW WHAT YOU OWN", "Brands ✦", "Goals for each of your brands, broken into action steps by quarter.", `<button class="btn btn-primary" data-action="add-goal" data-category="${e(brandTab)}" type="button">＋ ${e(categoryMeta[brandTab].short)} goal</button>`)}
        <div class="brand-overview">${overview}</div>
        <div class="filter-row brand-tabs">${tabs}</div>
        <div class="two-col" style="margin-top:14px">
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">${e(brandTab.toUpperCase())}</p><h3 class="card-title">Goals</h3></div><span class="soft-chip">${categoryProgress(brandTab)}% overall</span></div>
            <div class="goals-grid single">${goals.map(goalCard).join("") || `<div class="empty-state"><div><div class="empty-icon">${categoryMeta[brandTab].icon}</div><h3>No ${e(brandTab)} goals yet</h3><p>Add one clear result for this brand, then break it into quarterly steps.</p><button class="btn btn-primary" data-action="add-goal" data-category="${e(brandTab)}" type="button">Add a goal</button></div></div>`}</div>
          </section>
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">${q} ${planYear()}</p><h3 class="card-title">This quarter's action steps</h3></div><span class="soft-chip">${qSteps.filter(x => x.step.done).length}/${qSteps.length}</span></div>
            <div class="step-list">${qSteps.map(({ goal, step }) => `
              <div class="step-item ${step.done ? "done" : ""}">
                <button class="milestone-check ${step.done ? "checked" : ""}" data-action="toggle-step" data-goal="${e(goal.id)}" data-id="${e(step.id)}" type="button" aria-label="Toggle action step">${step.done ? "✓" : ""}</button>
                <div class="step-copy click-row" data-action="open-goal" data-id="${e(goal.id)}"><strong>${e(step.title)}</strong><span>${e(goal.title)}${step.due ? ` · due ${e(formatDate(step.due))}` : ""}</span></div>
              </div>`).join("") || `<p class="goal-col-empty">No ${q} action steps for ${e(brandTab)} yet.</p>`}</div>
          </section>
        </div>
      </section>`;
  }

  function renderNinetyDay() {
    const sprint = sprintStats();
    const phaseCards = Object.entries(SPRINT_PHASES).map(([key, meta]) => {
      const phase = state.ninetyDay.phases[key];
      const actions = phase.actions.map(action => `
        <div class="sprint-action-item ${action.done ? "done" : ""}">
          <button class="sprint-action-check" data-action="toggle-sprint-action" data-phase="${key}" data-id="${e(action.id)}" type="button" aria-label="${action.done ? "Reopen" : "Complete"} ${e(action.title)}">${action.done ? "✓" : ""}</button>
          <button class="sprint-action-title" data-action="edit-sprint-action" data-phase="${key}" data-id="${e(action.id)}" type="button">${e(action.title)}</button>
          <button class="icon-text-button" data-action="delete-sprint-action" data-phase="${key}" data-id="${e(action.id)}" type="button">Delete</button>
        </div>`).join("");

      return `
        <article class="sprint-phase-card phase-${key} ${sprint.currentKey === key ? "is-current" : ""}">
          <div class="sprint-phase-head">
            <div class="sprint-phase-number"><strong>${meta.day}</strong><span>days</span></div>
            <div><p class="section-kicker">${e(meta.range)}</p><h3>${e(meta.title)}</h3><p>${e(meta.prompt)}</p></div>
            <button class="btn btn-secondary btn-small" data-action="edit-sprint-phase" data-phase="${key}" type="button">Edit phase</button>
          </div>
          <div class="sprint-phase-progress"><div><span>Phase progress</span><strong>${sprint.phaseProgress[key]}%</strong></div>${progressBar(sprint.phaseProgress[key])}</div>
          <div class="sprint-plan-grid">
            <div class="sprint-plan-block"><span>Focus</span><p>${e(phase.focus)}</p></div>
            <div class="sprint-plan-block"><span>Milestone</span><p>${e(phase.milestone)}</p></div>
            <div class="sprint-plan-block"><span>Success looks like</span><p>${e(phase.success)}</p></div>
          </div>
          <div class="sprint-actions-head"><div><p class="section-kicker">ACTION STEPS</p><h4>Make the phase move</h4></div><button class="btn btn-soft btn-small" data-action="add-sprint-action" data-phase="${key}" type="button">＋ Add action</button></div>
          <div class="sprint-action-list">${actions || `<div class="empty-state compact"><div><p>Add the first action that will move this phase forward.</p></div></div>`}</div>
        </article>`;
    }).join("");

    const weekCards = state.ninetyDay.weeks.map((week, index) => {
      const phaseKey = index < 4 ? "foundation" : index < 8 ? "momentum" : "mastery";
      return `
        <article class="sprint-week-card phase-${phaseKey} ${week.done ? "done" : ""}">
          <div class="sprint-week-top"><span>Week ${index + 1}</span><button class="sprint-week-check" data-action="toggle-sprint-week" data-week="${index}" type="button" aria-label="${week.done ? "Reopen" : "Complete"} week ${index + 1}">${week.done ? "✓" : ""}</button></div>
          <strong>${e(week.focus)}</strong>
          <p>${week.win ? e(week.win) : "Add the win, lesson, or checkpoint you want to remember."}</p>
          <button class="icon-text-button" data-action="edit-sprint-week" data-week="${index}" type="button">Edit weekly focus</button>
        </article>`;
    }).join("");

    return `
      <section class="page">
        ${pageIntro("FOCUS THE NEXT SEASON", "Your 30·60·90 plan ◐", "Turn the year into one focused 90-day cycle with clear phases, weekly action, and visible proof of progress.", `<div class="inline-actions"><button class="btn btn-secondary" data-action="print-page" type="button">🖨 Print</button><button class="btn btn-primary" data-action="edit-sprint-cycle" type="button">Edit cycle</button></div>`)}

        <section class="sprint-hero">
          <div class="sprint-hero-copy">
            <div class="sprint-status-row"><span class="sprint-status">${e(sprint.status)}</span><span>${e(formatDate(state.ninetyDay.startDate))} – ${e(formatDate(sprint.endDate))}</span></div>
            <p class="section-kicker">THE 90-DAY NORTH STAR</p>
            <h3>${e(state.ninetyDay.cycleName)}</h3>
            <p>${e(state.ninetyDay.vision)}</p>
            <div class="sprint-why"><span>Why this matters</span><p>${e(state.ninetyDay.why)}</p></div>
          </div>
          <div class="sprint-hero-meter" style="--sprint-progress:${sprint.overall * 3.6}deg"><div><strong>${sprint.overall}%</strong><span>complete</span></div></div>
        </section>

        <div class="sprint-metric-grid">
          <article class="metric-card"><p class="metric-label">Cycle progress</p><p class="metric-value">${sprint.overall}%</p><p class="metric-detail">Actions and weekly reviews combined</p></article>
          <article class="metric-card"><p class="metric-label">Current phase</p><p class="metric-value">${e(SPRINT_PHASES[sprint.currentKey].title)}</p><p class="metric-detail">${e(SPRINT_PHASES[sprint.currentKey].range)}</p></article>
          <article class="metric-card"><p class="metric-label">Actions complete</p><p class="metric-value">${sprint.actionDone}/${sprint.actionTotal}</p><p class="metric-detail">The concrete moves behind the plan</p></article>
          <article class="metric-card"><p class="metric-label">Weekly reviews</p><p class="metric-value">${sprint.weeksDone}/12</p><p class="metric-detail">${sprint.daysRemaining} days remaining in this cycle</p></article>
        </div>

        <div class="sprint-phase-timeline" aria-label="90-day phase timeline">
          ${Object.entries(SPRINT_PHASES).map(([key, phase]) => `<div class="phase-${key} ${sprint.currentKey === key ? "active" : ""}"><span>${phase.day}</span><strong>${phase.title}</strong><small>${phase.range}</small></div>`).join("")}
        </div>

        <div class="sprint-phase-stack">${phaseCards}</div>

        <section class="content-card sprint-week-section">
          <div class="card-header"><div><p class="section-kicker">12-WEEK ACTION PLAN</p><h3 class="card-title">Plan the week, then record the proof</h3><p class="card-subtitle">Each four-week block supports one phase of the cycle.</p></div><span class="soft-chip">${sprint.weeksDone} of 12 reviewed</span></div>
          <div class="sprint-week-grid">${weekCards}</div>
        </section>

        <div class="two-col sprint-closing-grid">
          <section class="quote-card"><p class="section-kicker">ACCOUNTABILITY RHYTHM</p><blockquote>“${e(state.ninetyDay.accountability)}”</blockquote><button class="btn btn-secondary btn-small" data-action="edit-sprint-cycle" type="button">Edit accountability</button></section>
          <section class="content-card sprint-reward-card"><p class="section-kicker">CELEBRATION & REWARD</p><h3 class="card-title">Finish with something worth enjoying</h3><p>${e(state.ninetyDay.reward)}</p><button class="btn btn-soft btn-small" data-action="edit-sprint-cycle" type="button">Edit reward</button></section>
        </div>
      </section>`;
  }

  // Checkable action-step list used on goal cards, board cards and life-area pages.
  function actionChecklist(goal, limit = 5, compact = false) {
    const steps = goalSteps(goal);
    const open = steps.filter(step => !step.done).sort((x, y) => String(x.due || "9").localeCompare(String(y.due || "9")));
    const done = steps.filter(step => step.done);
    const today = toDateKey(new Date());
    const rows = open.slice(0, limit).map(step => `
      <div class="ac-row">
        <button class="milestone-check" data-action="toggle-step" data-goal="${e(goal.id)}" data-id="${e(step.id)}" type="button" aria-label="Mark “${e(step.title)}” done"></button>
        <span class="ac-title">${e(step.title)}${step.due ? ` <small class="${step.due < today ? "late" : ""}">${step.due < today ? "overdue · " : ""}${e(formatDate(step.due).replace(/, \d{4}$/, ""))}</small>` : step.quarter ? ` <small>${e(step.quarter)}</small>` : ""}</span>
      </div>`).join("");
    const more = open.length > limit ? `<button class="ac-more" data-action="open-goal" data-id="${e(goal.id)}" type="button">+ ${open.length - limit} more</button>` : "";
    const doneLine = done.length ? `<span class="ac-done">✓ ${done.length} done</span>` : "";
    if (!steps.length) return `<div class="ac-list ${compact ? "compact" : ""}"><p class="ac-label">Action steps</p><p class="ac-empty">${goal.nextAction ? `Next: ${e(goal.nextAction)}` : "No action steps yet."}</p><button class="ac-add" data-action="add-step" data-goal="${e(goal.id)}" data-quarter="${currentQuarter()}" type="button">＋ Add action step</button></div>`;
    return `<div class="ac-list ${compact ? "compact" : ""}"><p class="ac-label">Action steps</p>${rows || `<p class="ac-empty">All action steps done 🎉</p>`}<div class="ac-foot">${more}${doneLine}<button class="ac-add" data-action="add-step" data-goal="${e(goal.id)}" data-quarter="${currentQuarter()}" type="button">＋ Add</button></div></div>`;
  }

  function goalCard(goal) {
    const meta = categoryMeta[goal.category] || { icon: "◎" };
    const complete = goalDone(goal);
    const status = goalStatus(goal);
    const p = goalProgress(goal);
    const steps = goalSteps(goal);
    const doneSteps = steps.filter(step => step.done).length;
    return `
      <article class="goal-card ${complete ? "complete" : ""} status-${status}" id="goal-${e(goal.id)}">
        <div class="card-header">
          <span class="category-chip">${meta.icon} ${e(goal.category)}</span>
          <span class="status-chip ${complete ? "done" : ""}">${e(statusLabel(status))}</span>
        </div>
        <h3 class="click-row" data-action="open-goal" data-id="${e(goal.id)}">${e(goal.title)}</h3>
        ${goal.why ? `<p>${e(goal.why)}</p>` : ""}
        <div class="goal-meta"><span class="date-chip">Due ${e(formatDate(goal.deadline))}</span>${steps.length ? `<span class="soft-chip">${doneSteps}/${steps.length} action steps</span>` : ""}${goal.measure ? `<span class="soft-chip">${e(goal.measure)}</span>` : ""}</div>
        <div class="goal-progress-row"><div>${progressBar(p)}</div><strong>${p}%</strong></div>
        <div class="goal-quarters">${QUARTERS.map(q => { const st = quarterStats(goal, q); return `<span class="${st.total ? (st.done === st.total ? "full" : "has") : ""} ${q === currentQuarter() ? "now" : ""}" title="${q}: ${st.done}/${st.total} action steps">${q}${st.total ? ` ${st.done}/${st.total}` : ""}</span>`; }).join("")}</div>
        ${actionChecklist(goal, 5)}
        <div class="goal-actions">
          <button class="icon-text-button" data-action="open-goal" data-id="${e(goal.id)}" type="button">Open</button>
          <button class="icon-text-button" data-action="edit-goal" data-id="${e(goal.id)}" type="button">Edit</button>
          <button class="icon-text-button" data-action="toggle-goal" data-id="${e(goal.id)}" type="button">${complete ? "Reopen" : "Mark complete"}</button>
        </div>
      </article>`;
  }

  function renderFundsBody() {
    const totalTarget = state.funds.reduce((sum, fund) => sum + Number(fund.target || 0), 0);
    const totalSaved = state.funds.reduce((sum, fund) => sum + fundSaved(fund), 0);
    const remaining = Math.max(0, totalTarget - totalSaved);
    const funds = state.funds.map(fund => {
      const saved = fundSaved(fund);
      const linked = isLinkedFund(fund.id);
      const percentage = fund.target ? Math.round((saved / fund.target) * 100) : 0;
      const months = Math.max(1, Math.ceil((new Date(`${fund.deadline}T12:00:00`) - new Date()) / (1000 * 60 * 60 * 24 * 30.4)));
      const monthly = Math.max(0, (fund.target - saved) / months);
      return `
        <article class="fund-card">
          <div class="card-header"><span class="category-chip">${e(fund.priority)} priority</span><button class="icon-text-button" data-action="edit-fund" data-id="${e(fund.id)}" type="button">Edit</button></div>
          <h3 class="card-title" style="margin-top:12px">${e(fund.name)}</h3>
          <div class="fund-amount">${e(money(saved))}<span>of ${e(money(fund.target))}</span></div>
          ${progressBar(percentage)}
          <div class="fund-stats"><div class="fund-stat"><span>Remaining</span><strong>${e(money(Math.max(0, fund.target - saved)))}</strong></div><div class="fund-stat"><span>Monthly pace</span><strong>${e(money(monthly))}</strong></div></div>
          ${linked ? `<p class="linked-note">Linked to your Savings account in Weekly Plan</p>` : `<button class="btn btn-soft btn-small" data-action="add-contribution" data-id="${e(fund.id)}" type="button" style="margin-top:14px">＋ Add contribution</button>`}
        </article>`;
    }).join("");

    return `
        <div class="inline-actions" style="justify-content:flex-end;margin-bottom:14px"><button class="btn btn-primary btn-small" data-action="add-fund" type="button">＋ New savings fund</button></div>
        <div class="money-summary">
          <article class="money-total"><p class="metric-label">Target across funds</p><strong>${e(money(totalTarget))}</strong><p>The full savings plan</p></article>
          <article class="money-total"><p class="metric-label">Saved so far</p><strong>${e(money(totalSaved))}</strong><p>Across all funds</p></article>
          <article class="money-total"><p class="metric-label">Remaining gap</p><strong>${e(money(remaining))}</strong><p>Still left to fund</p></article>
        </div>
        <div class="fund-list">${funds || `<div class="empty-state" style="grid-column:1/-1"><div><div class="empty-icon">◈</div><h3>Your first fund starts here</h3><p>Name what you are saving for and give it a realistic target.</p></div></div>`}</div>`;
  }

  // ---------- Daily planner ----------
  function dayRecord(key, create = false) {
    if (!state.days) state.days = {};
    if (!state.days[key] && create) state.days[key] = { top3: ["", "", ""], top3done: [false, false, false], todos: [], checklist: [], notes: "", gratitude: "", win: "", tomorrow: "", mood: 0, energy: 0 };
    const rec = state.days[key];
    if (rec) { rec.top3 = rec.top3 || ["", "", ""]; rec.top3done = rec.top3done || [false, false, false]; rec.todos = rec.todos || []; rec.checklist = rec.checklist || []; }
    return rec || { top3: ["", "", ""], top3done: [false, false, false], todos: [], checklist: [], notes: "", gratitude: "", win: "", tomorrow: "", mood: 0, energy: 0 };
  }
  function shiftKey(key, n) { const d = parseDateKey(key); d.setDate(d.getDate() + n); return toDateKey(d); }
  function longDate(key) { return parseDateKey(key).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }); }
  function weekdayIndexMon(key) { return (parseDateKey(key).getDay() + 6) % 7; }
  function inThisWeek(key) {
    const now = new Date(); const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7), 12);
    const d = parseDateKey(key); return d >= monday && d < new Date(monday.getTime() + 7 * 864e5);
  }

  async function loadEndo(force = false) {
    if (endoLoading || (!force && endoCache && Date.now() - endoLoadedAt < 5 * 60 * 1000)) return;
    endoLoading = true;
    try {
      const { data, error } = await sb.from("hq_endochat").select("coll,id,data").in("coll", ["tasks", "episodes", "sessions", "posts"]);
      if (error) throw error;
      endoCache = data || [];
      endoLoadedAt = Date.now();
      if (appOpen && (currentRoute === "today" || (currentRoute === "calendar" && calendarView === "day"))) render();
    } catch (_) { endoCache = endoCache || []; }
    finally { endoLoading = false; }
  }
  function endoOnDate(key) {
    if (!endoCache) return null;
    const out = [];
    endoCache.forEach(({ coll, id, data: d }) => {
      if (!d) return;
      if (coll === "tasks" && d.due === key) out.push({ icon: d.done ? "✓" : "☐", title: d.title, detail: `Launch task · ${d.phase || ""}`, href: "endochat.html#launch", done: d.done });
      if (coll === "episodes" && d.release === key) out.push({ icon: "🚀", title: `Release ${d.season} · Ep ${d.num}: ${d.title}`, detail: d.status || "", href: `endochat.html#ep-${id}` });
      if (coll === "episodes" && d.recordDate === key) out.push({ icon: "🎙", title: `Record ${d.season} · Ep ${d.num}`, detail: d.title, href: `endochat.html#ep-${id}` });
      if (coll === "sessions" && d.date === key) out.push({ icon: "🎙", title: d.title || "Recording session", detail: d.completed ? "Recorded" : `${(d.episodeIds || []).length} episodes`, href: "endochat.html#recording" });
      if (coll === "posts" && d.date === key) out.push({ icon: "📣", title: d.title || "Post", detail: `${d.platform || ""}${d.time ? " · " + d.time : ""} · ${d.approval || "Draft"}`, href: "endochat.html#marketing" });
    });
    return out;
  }

  function renderDayPage() {
    const toggle = `<div class="calendar-view-toggle today-toggle" role="group" aria-label="Day or week">${[["day", "Day"], ["week", "Week"]].map(([k, l]) => `<button class="calendar-view-button ${todayMode === k ? "active" : ""}" data-action="today-mode" data-mode="${k}" type="button" aria-pressed="${todayMode === k}">${l}</button>`).join("")}</div>`;
    const week = todayMode === "week";
    return `
      <section class="page">
        ${pageIntro(week ? "ONE WEEK AT A TIME" : "ONE DAY AT A TIME", week ? "This week ☀" : "Today ☀", week ? "Your weekly priorities, to-dos and review, with every day of the week laid out." : "Your priorities and to-dos, with everything else in Mina HQ that lands on this day.", `<div class="inline-actions">${toggle}${week ? `<button class="btn btn-secondary" data-action="print-page" type="button">🖨 Print</button>` : ""}<button class="btn btn-primary" data-action="add-event-on-date" data-date="${e(dayKey || toDateKey(new Date()))}" type="button">＋ Add event</button></div>`)}
        ${week ? renderWeekBody("today") : renderDayBody("today")}
      </section>`;
  }

  // ---------- Weekly view ----------
  function mondayOf(key) { return shiftKey(key, -weekdayIndexMon(key)); }
  function weekRecord(key, create = false) {
    if (!state.weeks) state.weeks = {};
    const blank = () => ({ top3: ["", "", ""], top3done: [false, false, false], todos: [], wins: "", lessons: "", next: "" });
    if (!state.weeks[key] && create) state.weeks[key] = blank();
    const rec = state.weeks[key] || blank();
    rec.top3 = rec.top3 || ["", "", ""]; rec.top3done = rec.top3done || [false, false, false]; rec.todos = rec.todos || [];
    return rec;
  }
  // Everything in HQ that lands on one day (shared by Week, Dashboard and the widget/notification snapshot).
  function navBadges() {
    const todayKey = toDateKey(new Date());
    const rec = state.days?.[todayKey];
    let today = 0, overdue = 0;
    if (rec) today += (rec.top3 || []).filter((t, i) => t && !(rec.top3done || [])[i]).length + (rec.todos || []).filter(t => !t.done).length;
    state.goals.forEach(goal => goalSteps(goal).forEach(step => { if (!step.done && step.due === todayKey) today++; if (!step.done && step.due && step.due < todayKey) overdue++; }));
    const w = workoutOn(todayKey); if (w && !w.done && w.type !== "Rest day") today++;
    const events = getCalendarEvents().filter(ev => ev.occurrenceDate === todayKey && ["custom", "synced", undefined].includes(ev.source)).length;
    const bills = (moneyOnDate(todayKey) || []).filter(r => r.manual && !r.done && r.kind !== "income").length;
    const s = mbmSummaryApp ? (() => { try { return mbmSummaryApp(); } catch (_) { return null; } })() : null;
    const ordersToday = (ordersDueOn(todayKey) || []).filter(o => o.status !== "Done" && o.status !== "Shipped").length;
    const posts = (contentPosts() || []).filter(p => p.date === todayKey && p.status !== "Posted").length;
    return { today, calendar: events, goals: overdue, money: bills, business: ordersToday + (s?.overdue || 0), content: posts };
  }
  function calOpt(calId, opt) { const cal = (state.calendars || []).find(c => c.id === calId); return cal ? cal[opt] : undefined; }
  function collectDay(key, todayKey = toDateKey(new Date()), forWeek = false) {
    const events = getCalendarEvents().filter(ev => ev.occurrenceDate === key && ["custom", "synced", undefined].includes(ev.source) && !(forWeek && ev.source === "synced" && calOpt(ev.calId, "week") === false));
    const deadlines = state.goals.filter(goal => goal.deadline === key && !goalDone(goal));
    const steps = [];
    state.goals.forEach(goal => goalSteps(goal).forEach(step => {
      if (step.due === key || (key === todayKey && step.due && step.due < key && !step.done)) steps.push({ goal, step, late: step.due < key });
    }));
    const content = contentPosts();
    const posts = content ? content.filter(p => p.date === key) : [];
    const orders = ordersDueOn(key) || [];
    const bills = moneyOnDate(key);
    const rec = state.days?.[key];
    return { key, events, deadlines, steps, posts, orders, bills: bills || [], day: rec ? dayRecord(key) : null, workout: workoutOn(key), meals: mealsOn(key) };
  }
  function weekRange(start) { return Array.from({ length: 7 }, (_, i) => shiftKey(start, i)); }
  function shortDay(key) { return parseDateKey(key).toLocaleDateString("en-US", { weekday: "short" }); }
  function weekLabel(start) {
    const end = shiftKey(start, 6);
    const a = parseDateKey(start), b = parseDateKey(end);
    const mon = d => MONTHS[d.getMonth()].slice(0, 3);
    if (a.getFullYear() !== b.getFullYear()) return `${mon(a)} ${a.getDate()}, ${a.getFullYear()} – ${mon(b)} ${b.getDate()}, ${b.getFullYear()}`;
    return a.getMonth() === b.getMonth() ? `${mon(a)} ${a.getDate()} – ${b.getDate()}, ${b.getFullYear()}` : `${mon(a)} ${a.getDate()} – ${mon(b)} ${b.getDate()}, ${b.getFullYear()}`;
  }

  function renderWeekBody(where = "today") {
    const todayKey = toDateKey(new Date());
    if (!weekKey) weekKey = mondayOf(dayKey || todayKey);
    const start = weekKey;
    const days = weekRange(start);
    const rec = weekRecord(start);
    loadEndo();
    const thisWeek = start === mondayOf(todayKey);

    const cols = days.map(key => {
      const d = collectDay(key, todayKey, true);
      const rows = [];
      d.events.forEach(ev => rows.push(ev.source === "synced"
        ? `<div class="wk-item" data-action="synced-info" data-id="${e(ev.id)}"><i style="background:${e(ev.color)}"></i><span>${ev.time ? `<b>${e(formatEventTime(ev.time))}</b> ` : ""}${e(ev.title)}</span></div>`
        : `<div class="wk-item" data-action="edit-event" data-id="${e(ev.id)}"><i class="cat-${categoryClass(ev.category)}"></i><span>${ev.time ? `<b>${e(formatEventTime(ev.time))}</b> ` : ""}${e(ev.title)}</span></div>`));
      if (d.workout) rows.push(`<div class="wk-item ${d.workout.done ? "done" : ""}">${d.workout.type !== "Rest day" ? `<button class="milestone-check sm ${d.workout.done ? "checked" : ""}" data-action="workout-toggle" data-date="${e(key)}" type="button" aria-label="Mark workout done">${d.workout.done ? "✓" : ""}</button>` : "<em>😌</em>"}<span class="click-row" data-route="fitness">💪 ${e(workoutLabel(d.workout))}</span></div>`);
      d.deadlines.forEach(goal => rows.push(`<div class="wk-item" data-action="open-goal" data-id="${e(goal.id)}"><em>🏁</em><span>${e(goal.title)}</span></div>`));
      d.steps.filter(x => !x.late).forEach(({ goal, step }) => rows.push(`<div class="wk-item ${step.done ? "done" : ""}"><button class="milestone-check sm ${step.done ? "checked" : ""}" data-action="toggle-step" data-goal="${e(goal.id)}" data-id="${e(step.id)}" type="button" aria-label="Toggle action step">${step.done ? "✓" : ""}</button><span class="click-row" data-action="open-goal" data-id="${e(goal.id)}">${e(step.title)}</span></div>`));
      d.bills.forEach(r => rows.push(`<div class="wk-item ${r.done ? "done" : ""}" data-route="money"><em>${r.kind === "income" ? "＋" : r.kind === "transfer" ? "⇄" : "◈"}</em><span>${e(r.name)}</span></div>`));
      d.orders.forEach(o => rows.push(`<div class="wk-item ${o.status === "Done" || o.status === "Shipped" ? "done" : ""}" data-route="business"><em>🧾</em><span>${e(o.item || "Order")}${o.client ? ` · ${e(o.client)}` : ""}</span></div>`));
      d.posts.forEach(p => rows.push(`<a class="wk-item ${p.status === "Posted" ? "done" : ""}" href="${e(p.href)}"><em>${p.icon}</em><span>${e(p.title)}</span></a>`));
      const endo = endoOnDate(key);
      (endo || []).filter(x => !x.href.includes("#marketing")).forEach(x => rows.push(`<a class="wk-item ${x.done ? "done" : ""}" href="${e(x.href)}"><em>${x.icon}</em><span>${e(x.title)}</span></a>`));
      const dr = d.day;
      const dayTasks = dr ? dr.todos.length + dr.top3.filter(Boolean).length : 0;
      const dayDone = dr ? dr.todos.filter(t => t.done).length + dr.top3done.filter((x, i) => x && dr.top3[i]).length : 0;
      return `
        <div class="wk-col ${key === todayKey ? "is-today" : ""} ${key < todayKey ? "is-past" : ""}">
          <button class="wk-head" data-action="week-open-day" data-date="${e(key)}" data-where="${e(where)}" type="button"><span>${e(shortDay(key))}</span><strong>${parseDateKey(key).getDate()}</strong></button>
          ${dayTasks ? `<button class="wk-daytasks" data-action="week-open-day" data-date="${e(key)}" data-where="${e(where)}" type="button">☐ ${dayDone}/${dayTasks} day to-dos</button>` : ""}
          <div class="wk-items">${rows.join("") || `<p class="wk-empty">Open</p>`}</div>
          <button class="wk-add" data-action="add-event-on-date" data-date="${e(key)}" type="button" aria-label="Add event on ${e(longDate(key))}">＋</button>
        </div>`;
    }).join("");

    const top3 = [0, 1, 2].map(i => `
      <div class="day-pri ${rec.top3done[i] ? "done" : ""}">
        <span class="day-pri-num">${i + 1}</span>
        <button class="milestone-check ${rec.top3done[i] ? "checked" : ""}" data-action="week-top3-toggle" data-i="${i}" type="button" aria-label="Mark weekly priority ${i + 1} done" ${rec.top3[i] ? "" : "disabled"}>${rec.top3done[i] ? "✓" : ""}</button>
        <input class="text-control day-pri-input" data-week-top3="${i}" value="${e(rec.top3[i] || "")}" placeholder="${["The one thing that would make this week a win", "Second priority", "Third priority"][i]}" />
      </div>`).join("");
    const todos = rec.todos.map(t => `
      <div class="step-item ${t.done ? "done" : ""}">
        <button class="milestone-check ${t.done ? "checked" : ""}" data-action="week-todo-toggle" data-id="${e(t.id)}" type="button" aria-label="${t.done ? "Mark not done" : "Mark done"}">${t.done ? "✓" : ""}</button>
        <div class="step-copy"><strong>${e(t.title)}</strong>${t.from ? `<span>Moved from last week</span>` : ""}</div>
        ${t.done ? "" : `<button class="icon-text-button" data-action="week-todo-next" data-id="${e(t.id)}" type="button" title="Move to next week">→ Next week</button>`}
        <button class="icon-text-button" data-action="week-todo-delete" data-id="${e(t.id)}" type="button" aria-label="Delete">✕</button>
      </div>`).join("");
    const prev = state.weeks?.[shiftKey(start, -7)];
    const carry = prev ? (prev.todos || []).filter(t => !t.done).length + (prev.top3 || []).filter((t, i) => t && !(prev.top3done || [])[i]).length : 0;
    const q = quarterOfDate(shiftKey(start, 3)) || currentQuarter();
    const openSteps = [];
    const wkMonth = stepMonthKey(shiftKey(start, 3));
    state.goals.forEach(goal => { if (goalDone(goal)) return; goalSteps(goal).forEach(step => { if (!step.done && !step.due && (stepQuarter(step) === q || step.month === wkMonth)) openSteps.push({ goal, step }); }); });
    const overdue = [];
    if (thisWeek) state.goals.forEach(goal => goalSteps(goal).forEach(step => { if (!step.done && step.due && step.due < start) overdue.push({ goal, step }); }));
    const stepRow = ({ goal, step }, late = false) => `<div class="step-item"><button class="milestone-check" data-action="toggle-step" data-goal="${e(goal.id)}" data-id="${e(step.id)}" type="button" aria-label="Mark action step done"></button><div class="step-copy click-row" data-action="open-goal" data-id="${e(goal.id)}"><strong>${e(step.title)}</strong><span>${late ? `<span class="late">Overdue · was due ${e(formatDate(step.due).replace(/, \d{4}$/, ""))}</span> · ` : ""}${e(goal.title)}</span></div></div>`;
    const doneCount = rec.todos.filter(t => t.done).length + rec.top3done.filter((d, i) => d && rec.top3[i]).length;
    const totalCount = rec.todos.length + rec.top3.filter(Boolean).length;

    return `
      <section class="day-head content-card">
        <button class="calendar-nav-button" data-action="week-shift" data-n="-7" type="button" aria-label="Previous week">‹</button>
        <div class="day-head-title"><p class="section-kicker">${thisWeek ? "THIS WEEK" : start === mondayOf(shiftKey(todayKey, 7)) ? "NEXT WEEK" : start === mondayOf(shiftKey(todayKey, -7)) ? "LAST WEEK" : "WEEK VIEW"}</p><h3>${e(weekLabel(start))}</h3></div>
        <button class="calendar-nav-button" data-action="week-shift" data-n="7" type="button" aria-label="Next week">›</button>
        <div class="day-head-tools">${thisWeek ? "" : `<button class="btn btn-soft btn-small" data-action="week-this" type="button">This week</button>`}<span class="soft-chip">${doneCount}/${totalCount} done</span></div>
      </section>
      <div class="wk-grid" role="list">${cols}</div>
      <div class="two-col wk-lower">
        <div class="day-main">
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">WEEKLY TOP 3</p><h3 class="card-title">This week's priorities</h3></div></div>
            <div class="day-pris">${top3}</div>
          </section>
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">WEEKLY TO-DO</p><h3 class="card-title">For sometime this week</h3></div><span class="soft-chip">${rec.todos.filter(t => t.done).length}/${rec.todos.length}</span></div>
            ${carry ? `<button class="btn btn-soft btn-small day-carry" data-action="week-carry" type="button">↪ Bring over ${carry} unfinished from last week</button>` : ""}
            <div class="step-list">${todos || `<p class="day-empty">No weekly to-dos yet.</p>`}</div>
            <form class="day-add" data-week-add><input class="text-control" name="todo" placeholder="Add a weekly to-do and press Enter" autocomplete="off" /><button class="btn btn-primary btn-small" type="submit">Add</button></form>
          </section>
        </div>
        <div class="day-main">
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">${e(q)} · OPEN ACTION STEPS</p><h3 class="card-title">No due date yet</h3></div><span class="soft-chip">${openSteps.length}</span></div>
            <div class="step-list">${overdue.map(x => stepRow(x, true)).join("")}${openSteps.slice(0, 8).map(x => stepRow(x)).join("") || (overdue.length ? "" : `<p class="day-empty">Nothing undated for ${e(q)}.</p>`)}</div>
            ${openSteps.length > 8 ? `<button class="icon-text-button" data-route="goals" type="button">+ ${openSteps.length - 8} more in Goals</button>` : ""}
          </section>
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">WEEKLY REVIEW</p><h3 class="card-title">Look back, then look ahead</h3></div></div>
            ${[["wins", "Wins", "What went well this week, big or small?"], ["lessons", "Lessons", "What did you learn or what would you change?"], ["next", "Next week's focus", "What matters most next week?"]].map(([k, l, ph]) => `<div class="reset-field"><label for="week-${k}">${l}</label><textarea id="week-${k}" data-week-field="${k}" placeholder="${ph}">${e(rec[k] || "")}</textarea></div>`).join("")}
          </section>
        </div>
      </div>`;
  }

  function dashboardWeekCard() {
    const todayKey = toDateKey(new Date());
    const start = mondayOf(todayKey);
    const rec = weekRecord(start);
    const strip = weekRange(start).map(key => {
      const d = collectDay(key, todayKey, true);
      const n = d.events.length + d.steps.filter(x => !x.late && !x.step.done).length + d.orders.length + d.posts.filter(p => p.status !== "Posted").length + d.deadlines.length;
      const first = d.events.find(ev => ev.time) || d.events[0];
      return `<button class="dw-day ${key === todayKey ? "is-today" : ""} ${key < todayKey ? "is-past" : ""}" data-action="week-open-day" data-date="${e(key)}" data-where="today" type="button"><span>${e(shortDay(key))}</span><strong>${parseDateKey(key).getDate()}</strong><small>${n ? `${n} item${n === 1 ? "" : "s"}` : "—"}</small>${first ? `<em>${first.time ? e(formatEventTime(first.time)) + " " : ""}${e(first.title)}</em>` : ""}</button>`;
    }).join("");
    const pris = rec.top3.map((t, i) => t ? `<li class="${rec.top3done[i] ? "done" : ""}">${rec.top3done[i] ? "✓" : "○"} ${e(t)}</li>` : "").join("");
    return `
      <section class="content-card dash-week">
        <div class="card-header"><div><p class="section-kicker">THIS WEEK</p><h3 class="card-title">${e(weekLabel(start))}</h3></div><button class="btn btn-secondary btn-small" data-action="open-week" type="button">Open week</button></div>
        <div class="dw-strip">${strip}</div>
        ${pris ? `<ul class="dw-pris">${pris}</ul>` : `<p class="day-empty" style="margin-top:10px">No weekly Top 3 yet. <button class="link-button" data-action="open-week" type="button">Set them</button></p>`}
      </section>`;
  }

  function renderDayBody() {
    const todayKey = toDateKey(new Date());
    if (!dayKey) dayKey = todayKey;
    const key = dayKey;
    const rec = dayRecord(key);
    loadEndo();

    // ---- cards (order and visibility come from Settings → Today layout)
    const layout = D.todayLayout(state);
    const top3 = [0, 1, 2].map(i => `
      <div class="day-pri ${rec.top3done[i] ? "done" : ""}">
        <span class="day-pri-num">${i + 1}</span>
        <button class="milestone-check ${rec.top3done[i] ? "checked" : ""}" data-action="day-top3-toggle" data-i="${i}" type="button" aria-label="Mark priority ${i + 1} done" ${rec.top3[i] ? "" : "disabled"}>${rec.top3done[i] ? "✓" : ""}</button>
        <input class="text-control day-pri-input" data-day-top3="${i}" value="${e(rec.top3[i] || "")}" placeholder="${["The one thing that would make today a win", "Second priority", "Third priority"][i]}" />
      </div>`).join("");
    const reps = D.repeatsForDay(state.repeatTodos || [], key);
    const repHtml = reps.map(({ r, due, done, overdue, future }) => `
      <div class="step-item ${done ? "done" : ""} ${overdue ? "is-overdue" : ""}">
        ${future ? `<span class="rep-icon">↻</span>` : `<button class="milestone-check ${done ? "checked" : ""}" data-action="rep-toggle" data-id="${e(r.id)}" type="button" aria-label="${done ? "Mark not done" : "Mark done"}" ${key === todayKey ? "" : "disabled"}>${done ? "✓" : ""}</button>`}
        <div class="step-copy"><strong>${e(r.title)}</strong><span>↻ ${e(D.REPEAT_LABELS[r.freq] || "Repeats")}${overdue ? ` · <b class="late">${e(D.overdueText(due))}</b>` : ""}</span></div>
        <button class="icon-text-button" data-action="rep-edit" data-id="${e(r.id)}" type="button">Edit</button>
      </div>`).join("");
    const todos = rec.todos.map(t => `
      <div class="step-item ${t.done ? "done" : ""}">
        <button class="milestone-check ${t.done ? "checked" : ""}" data-action="day-todo-toggle" data-id="${e(t.id)}" type="button" aria-label="${t.done ? "Mark not done" : "Mark done"}">${t.done ? "✓" : ""}</button>
        <div class="step-copy"><strong>${e(t.title)}</strong>${t.from ? `<span>${t.rolled ? `<span class="rolled-tag">↪ rolled over</span> from ${e(formatDate(t.from).replace(/, \d{4}$/, ""))}${t.wasTop3 ? " · was a Top 3" : ""}` : `Moved from ${e(formatDate(t.from).replace(/, \d{4}$/, ""))}`}</span>` : ""}</div>
        ${t.done ? "" : `<button class="icon-text-button" data-action="day-todo-tomorrow" data-id="${e(t.id)}" type="button" title="Move to tomorrow">→ Tomorrow</button>`}
        <button class="icon-text-button" data-action="day-todo-delete" data-id="${e(t.id)}" type="button" aria-label="Delete">✕</button>
      </div>`).join("");
    const repDone = reps.filter(x => x.done).length;
    const doneCount = rec.todos.filter(t => t.done).length + rec.top3done.filter((d, i) => d && rec.top3[i]).length + (key === todayKey ? repDone : 0);
    const totalCount = rec.todos.length + rec.top3.filter(Boolean).length + (key === todayKey ? reps.length : 0);

    const events = getCalendarEvents().filter(ev => ev.occurrenceDate === key && ["custom", "synced", undefined].includes(ev.source) );
    const deadlines = state.goals.filter(goal => goal.deadline === key);
    const stepsDue = [];
    state.goals.forEach(goal => goalSteps(goal).forEach(step => {
      if (step.due === key || (key === todayKey && step.due && step.due < key && !step.done)) stepsDue.push({ goal, step, late: step.due < key });
    }));
    const moneyRows = moneyOnDate(key);
    const endo = layout.hidden.includes("endochat") ? [] : endoOnDate(key);
    const content = contentPosts();
    const dayContent = content ? content.filter(p => p.date === key && p.source === "content") : null;
    const dayOrders = ordersDueOn(key);
    const habitsToday = D.habitsDueOn(state.habits, key);

    const block = (title, icon, inner, extra = "") => `<div class="day-src"><h4>${icon} ${title}${extra}</h4>${inner}</div>`;
    const cards = {
      chores: () => {
        const daily = dailyChoresOn(key);
        const doneDaily = daily.filter(c => c.lastDone === key).length;
        const items = rec.checklist.map(it => `
          <div class="step-item ${it.done ? "done" : ""}">
            <button class="milestone-check ${it.done ? "checked" : ""}" data-action="cl-toggle" data-id="${e(it.id)}" type="button" aria-label="${it.done ? "Mark not done" : "Mark done"}">${it.done ? "✓" : ""}</button>
            <div class="step-copy"><strong>${e(it.title)}</strong></div>
            <button class="icon-text-button" data-action="cl-delete" data-id="${e(it.id)}" type="button" aria-label="Delete">✕</button>
          </div>`).join("");
        return `<section class="content-card">
            <div class="card-header"><div><p class="section-kicker">DAILY</p><h3 class="card-title">Chores & checklist</h3></div></div>
            <div class="chore-cols">
              <div>
                <p class="section-kicker">DAILY CHORES · ${doneDaily}/${daily.length}</p>
                <div class="step-list">${daily.length ? daily.map(c => `
                  <div class="step-item ${c.lastDone === key ? "done" : ""}">
                    <button class="milestone-check ${c.lastDone === key ? "checked" : ""}" data-action="dchore-toggle" data-id="${e(c.id)}" type="button" aria-label="${e(c.title)}">${c.lastDone === key ? "✓" : ""}</button>
                    <div class="step-copy"><strong>${e(c.title)}</strong>${c.freq === "days" ? `<span>${e((c.days || []).map(i => ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]).join(", "))}</span>` : ""}</div>
                  </div>`).join("") : `<p class="day-empty">No chores for today. Add them on Home.</p>`}</div>
              </div>
              <div>
                <p class="section-kicker">CHECKLIST · ${rec.checklist.filter(it => it.done).length}/${rec.checklist.length}</p>
                <div class="step-list">${items || `<p class="day-empty">Nothing on the checklist yet.</p>`}</div>
                <form class="day-add" data-cl-add><input class="text-control" name="item" placeholder="Type an item and press Enter" autocomplete="off" /><button class="btn btn-primary btn-small" type="submit">Add</button></form>
              </div>
            </div>
          </section>`;
      },
      top3: () => `<section class="content-card">
            <div class="card-header"><div><p class="section-kicker">TOP 3</p><h3 class="card-title">${key === todayKey ? "Today's" : "This day's"} priorities</h3></div></div>
            <div class="day-pris">${top3}</div>
          </section>`,
      todos: () => `<section class="content-card">
            <div class="card-header"><div><p class="section-kicker">TO-DO</p><h3 class="card-title">Everything else</h3></div><span class="soft-chip">${rec.todos.filter(t => t.done).length + (key === todayKey ? repDone : 0)}/${rec.todos.length + (key === todayKey ? reps.length : 0)}</span></div>
            <div class="step-list">${repHtml}${todos}${!repHtml && !todos ? `<p class="day-empty">No to-dos yet.</p>` : ""}</div>
            <form class="day-add" data-day-add><input class="text-control" name="todo" placeholder="Add a to-do and press Enter" autocomplete="off" /><button class="btn btn-primary btn-small" type="submit">Add</button><button class="btn btn-soft btn-small" data-action="rep-add" type="button" title="Add a repeating to-do">↻ Repeating</button></form>
            <p class="form-hint" style="margin-top:6px">Unfinished to-dos and Top 3 move to the next day on their own.</p>
          </section>`,
      checkin: () => `<section class="content-card">
            <div class="card-header"><div><p class="section-kicker">CHECK-IN</p><h3 class="card-title">How are you doing?</h3></div></div>
            ${D.checkinCard(rec, D.wellPrefs(state), e)}
          </section>`,
      notes: () => `<section class="content-card">
            <div class="card-header"><div><p class="section-kicker">NOTES</p><h3 class="card-title">Notes for the day</h3></div></div>
            <textarea class="textarea-control day-notes" data-day-field="notes" rows="4" placeholder="Anything to remember">${e(rec.notes || "")}</textarea>
          </section>`,
      calendar: () => block("Calendar", "▦", events.length ? events.map(ev => ev.source === "synced" ? `<div class="day-row click-row" data-action="synced-info" data-id="${e(ev.id)}"><span class="event-dot" style="background:${e(ev.color)}"></span><div><b>${e(ev.title)}</b><small>${ev.time ? e(formatEventTime(ev.time)) + (ev.endTime ? "–" + e(formatEventTime(ev.endTime)) : "") + " · " : "All day · "}${e(ev.calName)}</small></div></div>` : `<div class="day-row click-row" data-action="edit-event" data-id="${e(ev.id)}"><span class="event-dot cat-${categoryClass(ev.category)}"></span><div><b>${e(ev.title)}</b><small>${ev.time ? e(formatEventTime(ev.time)) + " · " : ""}${e(ev.category)}</small></div></div>`).join("") : `<p class="day-empty">No events.</p>`, ` <button class="icon-text-button" data-action="add-event-on-date" data-date="${e(key)}" type="button">＋ Add</button>`),
      goals: () => block("Goals", "◎", (deadlines.length || stepsDue.length) ? [
        ...deadlines.map(goal => `<div class="day-row click-row" data-action="open-goal" data-id="${e(goal.id)}"><span>🏁</span><div><b>${e(goal.title)}</b><small>Goal deadline · ${goalProgress(goal)}%</small></div></div>`),
        ...stepsDue.map(({ goal, step, late }) => `<div class="day-row ${step.done ? "done" : ""}"><button class="milestone-check ${step.done ? "checked" : ""}" data-action="toggle-step" data-goal="${e(goal.id)}" data-id="${e(step.id)}" type="button" aria-label="Toggle action step">${step.done ? "✓" : ""}</button><div class="click-row" data-action="open-goal" data-id="${e(goal.id)}"><b>${e(step.title)}</b><small>${late ? `<span class="late">Overdue · was due ${e(formatDate(step.due).replace(/, \d{4}$/, ""))}</span> · ` : ""}${e(goal.title)}</small></div></div>`)
      ].join("") : `<p class="day-empty">No action steps due.</p>`),
      money: () => block("Money", "◈", moneyRows === null ? `<p class="day-empty">Set your balances in Money to see bills and moves here.</p>` : moneyRows.length ? moneyRows.map(r => `<div class="day-row ${r.done ? "done" : ""}">${r.manual ? `<input type="checkbox" class="day-money-check" data-maction="done" data-key="${e(r.key)}" ${r.done ? "checked" : ""} aria-label="Mark ${e(r.name)} done" />` : `<span>${r.kind === "income" ? "＋" : r.kind === "transfer" ? "⇄" : "−"}</span>`}<div><b>${e(r.name)}</b><small>${e(r.label)}${r.manual ? " · your move" : ""}</small></div><strong class="day-amt ${r.kind === "income" ? "in" : ""}">${e(r.amountText)}</strong></div>`).join("") : `<p class="day-empty">Nothing scheduled.</p>`, ` <button class="icon-text-button" data-route="money" type="button">Open</button>`),
      content: () => block("Content", "✎", dayContent === null ? `<p class="day-empty">Loading…</p>` : dayContent.length ? dayContent.map(p => `<div class="day-row ${p.status === "Posted" ? "done" : ""}"><span>${p.icon}</span><a class="click-row" href="${e(p.href)}" style="flex:1;min-width:0;display:grid;color:inherit;text-decoration:none"><b>${e(p.title)}</b><small>${e(p.brandName)}${p.time ? " · " + e(formatEventTime(p.time)) : ""} · ${e(p.status)}</small></a>${p.status === "Posted" ? `<span class="soft-chip">Posted</span>` : `<button class="icon-text-button" data-action="content-posted" data-id="${e(p.id)}" type="button">Mark posted</button>`}</div>`).join("") : `<p class="day-empty">No posts scheduled.</p>`, ` <a class="icon-text-button" href="content.html">Open</a>`),
      business: () => dayOrders && dayOrders.length ? block("Made by Mina orders", "◆", dayOrders.map(o => `<div class="day-row ${o.status === "Done" || o.status === "Shipped" ? "done" : ""}"><span>🧾</span><div class="click-row" data-route="business"><b>${e(o.item || "Order")}</b><small>${e(o.client || "")}${o.client ? " · " : ""}${e(o.status || "Pending")}</small></div></div>`).join("")) : "",
      endochat: () => block("EndoChat", "🎙", endo === null ? `<p class="day-empty">Loading…</p>` : endo.length ? endo.map(x => `<a class="day-row ${x.done ? "done" : ""}" href="${e(x.href)}"><span>${x.icon}</span><div><b>${e(x.title)}</b><small>${e(x.detail)}</small></div></a>`).join("") : `<p class="day-empty">Nothing for EndoChat.</p>`),
      health: () => (workoutOn(key) || mealsOn(key)) ? block("Health", "💪", [
        workoutOn(key) ? (() => { const w = workoutOn(key); return `<div class="day-row ${w.done ? "done" : ""}">${w.type !== "Rest day" ? `<button class="milestone-check ${w.done ? "checked" : ""}" data-action="workout-toggle" data-date="${e(key)}" type="button" aria-label="Mark workout done">${w.done ? "✓" : ""}</button>` : `<span>😌</span>`}<div class="click-row" data-route="fitness"><b>${e(workoutLabel(w))}</b><small>${[w.time ? fmtWorkoutTime(w.time) : "", (w.exercises || []).map(x => x.name).slice(0, 3).join(", ")].filter(Boolean).map(e).join(" · ") || "Workout"}</small></div></div>`; })() : "",
        mealsOn(key) ? `<div class="day-row click-row" data-route="nutrition"><span>🥗</span><div><b>Meals</b><small>${HEALTH_SLOTS.filter(([s]) => mealsOn(key)[s]).map(([s, l]) => `${l}: ${e(mealsOn(key)[s])}`).join(" · ")}</small></div></div>` : ""
      ].join(""), ` <button class="icon-text-button" data-route="fitness" type="button">Open</button>`) : "",
      habits: () => state.habits.length ? block("Habits", "✓", habitsToday.length ? habitsToday.map(h => { const done = D.habitDone(h, key); const st = D.habitStreak(h); return `<div class="day-row ${done ? "done" : ""}"><button class="milestone-check ${done ? "checked" : ""}" data-action="toggle-habit" data-id="${e(h.id)}" data-date="${e(key)}" type="button" aria-label="${e(h.name)}">${done ? "✓" : ""}</button><div><b>${e(h.name)}</b><small>${e(h.mini || D.scheduleText(h))}</small></div>${st.current ? `<span class="hb-streak" title="Current streak">🔥 ${st.current}</span>` : ""}</div>`; }).join("") : `<p class="day-empty">Rest day for your habits.</p>`, ` <button class="icon-text-button" data-route="habits" type="button">Open</button>`) : ""
    };
    const isMain = k => (D.TODAY_CARDS.find(c => c[0] === k) || [])[2] === "main";
    const shown = layout.order.filter(k => !layout.hidden.includes(k));
    const mainHtml = shown.filter(isMain).map(k => cards[k]()).join("");
    const sideHtml = shown.filter(k => !isMain(k)).map(k => cards[k]()).join("");

    return `
      <section class="day-head content-card">
        <button class="calendar-nav-button" data-action="day-shift" data-n="-1" type="button" aria-label="Previous day">‹</button>
        <div class="day-head-title"><p class="section-kicker">${key === todayKey ? "TODAY" : key === shiftKey(todayKey, 1) ? "TOMORROW" : key === shiftKey(todayKey, -1) ? "YESTERDAY" : "DAY VIEW"}</p><h3>${e(longDate(key))}</h3></div>
        <button class="calendar-nav-button" data-action="day-shift" data-n="1" type="button" aria-label="Next day">›</button>
        <div class="day-head-tools">${key !== todayKey ? `<button class="btn btn-soft btn-small" data-action="day-today" type="button">Today</button>` : ""}<input type="date" class="date-control day-pick" id="day-pick" value="${e(key)}" aria-label="Pick a date" /><span class="soft-chip">${doneCount}/${totalCount} done</span><button class="btn btn-soft btn-small" data-action="today-layout" type="button" title="Choose and order Today's cards">⚙ Layout</button></div>
      </section>
      <div class="day-grid ${sideHtml ? "" : "no-side"}">
        <div class="day-main">${mainHtml || `<p class="day-empty">All main cards are hidden. Tap ⚙ Layout to show some.</p>`}</div>
        ${sideHtml ? `<aside class="day-side content-card">
          <div class="card-header"><div><p class="section-kicker">FROM YOUR HQ</p><h3 class="card-title">Also on this day</h3></div></div>
          ${sideHtml}
        </aside>` : ""}
      </div>`;
  }

  function renderCalendar() {
    const filters = ["All", ...EVENT_CATEGORIES, ...((state.calendars || []).length ? ["Synced"] : [])].map(category => `<option value="${e(category)}" ${calendarFilter === category ? "selected" : ""}>${e(category === "All" ? "All life areas" : category === "Synced" ? "Synced calendars only" : category)}</option>`).join("");
    const viewButtons = [
      ["day", "Day"],
      ["week", "Week"],
      ["month", "Month"],
      ["year", "Year"],
      ["agenda", "Agenda"]
    ].map(([view, label]) => `<button class="calendar-view-button ${calendarView === view ? "active" : ""}" data-action="calendar-view" data-view="${view}" type="button" aria-pressed="${calendarView === view}">${label}</button>`).join("");
    const legend = EVENT_CATEGORIES.map(category => `<span class="calendar-legend-item"><span class="event-dot cat-${categoryClass(category)}"></span>${e(category)}</span>`).join("");
    const body = calendarView === "day" ? renderDayBody("calendar") : calendarView === "week" ? renderWeekBody("calendar") : calendarView === "year" ? renderYearCalendar() : calendarView === "agenda" ? renderAgendaCalendar(calendarAgendaDate) : renderMonthCalendar();

    return `
      <section class="page">
        ${pageIntro("YOUR YEAR, IN REAL TIME", "Calendar ▦", "See every goal deadline automatically, then add the appointments, celebrations, trips, and routines that make the year yours.", `<button class="btn btn-primary" data-action="add-event" type="button">＋ New event</button>`)}
        <div class="calendar-toolbar">
          <div class="calendar-view-switch" aria-label="Calendar view">${viewButtons}</div>
          <label class="calendar-filter"><span>Show</span><select id="calendar-filter" class="select-control">${filters}</select></label>
        </div>
        ${calendarToggles()}
        ${body}
        <div class="calendar-legend" aria-label="Calendar color legend">${legend}</div>
        <p class="privacy-note" style="margin-top:14px"><strong>How it works:</strong> Goal deadlines appear automatically. Events you add sync to your private Mina HQ database. Google, iCloud and Outlook events show read-only; connect them in <button class="link-button" data-route="settings" type="button">Settings</button>.</p>
      </section>`;
  }

  function renderMonthCalendar() {
    const firstDay = new Date(calendarYear, calendarMonth, 1, 12);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0, 12).getDate();
    const events = visibleCalendarEvents();
    const cells = [];

    for (let index = 0; index < 42; index += 1) {
      const day = index - startOffset + 1;
      if (day < 1 || day > daysInMonth) {
        cells.push(`<div class="calendar-day is-outside" aria-hidden="true"></div>`);
        continue;
      }
      const dateKey = `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayEvents = events.filter(event => event.occurrenceDate === dateKey);
      const eventChips = dayEvents.slice(0, 3).map(calendarEventChip).join("");
      const more = dayEvents.length > 3 ? `<button class="calendar-more" data-action="open-agenda-date" data-date="${dateKey}" type="button">+${dayEvents.length - 3} more</button>` : "";
      cells.push(`
        <div class="calendar-day ${dayEvents.length ? "has-events" : ""}">
          <div class="calendar-day-top"><button class="calendar-day-number" data-action="open-day" data-date="${dateKey}" type="button" aria-label="Open ${e(formatDate(dateKey))}">${day}</button><button class="calendar-day-add" data-action="add-event-on-date" data-date="${dateKey}" type="button" aria-label="Add event on ${e(formatDate(dateKey))}">＋</button></div>
          <div class="calendar-day-events">${eventChips}${more}</div>
        </div>`);
    }

    return `
      <section class="calendar-panel">
        <div class="calendar-month-head">
          <button class="calendar-nav-button" data-action="calendar-prev" type="button" aria-label="Previous month" ${calendarYear === RANGE_START_YEAR && calendarMonth === 0 ? "disabled" : ""}>‹</button>
          <div><p class="section-kicker">MONTH VIEW</p><h3>${MONTHS[calendarMonth]} ${calendarYear}</h3></div>
          <button class="calendar-nav-button" data-action="calendar-next" type="button" aria-label="Next month" ${calendarYear === RANGE_END_YEAR && calendarMonth === 11 ? "disabled" : ""}>›</button>
        </div>
        <div class="calendar-scroll">
          <div class="calendar-weekdays">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => `<div>${day}</div>`).join("")}</div>
          <div class="calendar-grid">${cells.join("")}</div>
        </div>
      </section>`;
  }

  function calendarEventChip(event) {
    if (event.source === "synced") return `<button class="calendar-event-chip synced" style="--cal:${e(event.color)}" data-action="synced-info" data-id="${e(event.id)}" type="button" title="${e(event.title)} · ${e(event.calName)}">${event.time ? `<span>${e(formatEventTime(event.time))}</span>` : ""}${e(event.title)}</button>`;
    if (event.source === "content" || event.source === "endochat") return `<a class="calendar-event-chip cat-content ${event.completed ? "is-complete" : ""}" href="${e(event.href)}" title="${e(event.title)} · ${e(event.notes)}">${event.time ? `<span>${e(formatEventTime(event.time))}</span>` : ""}${e(event.title)}</a>`;
    const action = event.source === "goal" ? "open-goal-from-calendar" : "edit-event";
    const idAttribute = event.source === "goal" ? `data-goal-id="${e(event.goalId)}"` : `data-id="${e(event.id)}"`;
    return `<button class="calendar-event-chip cat-${categoryClass(event.category)} ${event.completed ? "is-complete" : ""}" data-action="${action}" ${idAttribute} type="button" title="${e(event.title)}">${event.time ? `<span>${e(formatEventTime(event.time))}</span>` : ""}${e(event.title)}</button>`;
  }

  function renderYearCalendar() {
    const events = visibleCalendarEvents();
    const months = MONTHS.map((monthName, month) => {
      const offset = new Date(calendarYear, month, 1, 12).getDay();
      const count = new Date(calendarYear, month + 1, 0, 12).getDate();
      const days = [];
      for (let index = 0; index < 42; index += 1) {
        const day = index - offset + 1;
        if (day < 1 || day > count) {
          days.push(`<span class="mini-day is-empty"></span>`);
          continue;
        }
        const dateKey = `${calendarYear}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const dayEvents = events.filter(event => event.occurrenceDate === dateKey);
        const dots = dayEvents.slice(0, 3).map(event => event.source === "synced" ? `<span class="mini-dot" style="background:${e(event.color)}"></span>` : `<span class="mini-dot cat-${categoryClass(event.category)}"></span>`).join("");
        days.push(`<button class="mini-day ${dayEvents.length ? "has-events" : ""}" data-action="open-calendar-day" data-date="${dateKey}" type="button" aria-label="${e(formatDate(dateKey))}${dayEvents.length ? `, ${dayEvents.length} events` : ""}"><span>${day}</span><i>${dots}</i></button>`);
      }
      return `
        <article class="mini-month">
          <button class="mini-month-title" data-action="open-calendar-month" data-month="${month}" type="button">${monthName}</button>
          <div class="mini-weekdays">${["S", "M", "T", "W", "T", "F", "S"].map(day => `<span>${day}</span>`).join("")}</div>
          <div class="mini-month-grid">${days.join("")}</div>
        </article>`;
    }).join("");

    return `<section class="calendar-panel"><div class="calendar-year-head"><button class="calendar-nav-button" data-action="calendar-year-prev" type="button" aria-label="Previous year" ${calendarYear === RANGE_START_YEAR ? "disabled" : ""}>‹</button><div style="text-align:center"><p class="section-kicker">YEAR AT A GLANCE</p><h3>All of ${calendarYear}</h3><span class="soft-chip">${events.filter(event => event.occurrenceDate.startsWith(`${calendarYear}-`)).length} scheduled moments</span></div><button class="calendar-nav-button" data-action="calendar-year-next" type="button" aria-label="Next year" ${calendarYear === RANGE_END_YEAR ? "disabled" : ""}>›</button></div><div class="year-calendar-grid">${months}</div></section>`;
  }

  function renderAgendaCalendar(focusDate = "") {
    let events = visibleCalendarEvents();
    if (focusDate) events = events.filter(event => event.occurrenceDate === focusDate);
    else events = events.filter(event => event.occurrenceDate >= toDateKey(new Date()));
    const groups = new Map();
    events.forEach(event => {
      const month = event.occurrenceDate.slice(0, 7);
      if (!groups.has(month)) groups.set(month, []);
      groups.get(month).push(event);
    });
    const agenda = [...groups.entries()].map(([monthKey, monthEvents]) => {
      const monthIndex = Number(monthKey.split("-")[1]) - 1;
      const monthYear = monthKey.split("-")[0];
      const items = monthEvents.map(event => {
        const action = event.source === "goal" ? "open-goal-from-calendar" : "edit-event";
        const idAttribute = event.source === "goal" ? `data-goal-id="${e(event.goalId)}"` : `data-id="${e(event.id)}"`;
        return `
          <article class="agenda-item">
            <div class="agenda-date"><strong>${parseDateKey(event.occurrenceDate).getDate()}</strong><span>${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][parseDateKey(event.occurrenceDate).getDay()]}</span></div>
            <span class="agenda-color cat-${categoryClass(event.category)}" ${event.source === "synced" ? `style="background:${e(event.color)}"` : ""}></span>
            <div class="agenda-copy"><div class="status-row"><span class="category-chip">${e(event.source === "synced" ? event.calName : event.category)}</span>${event.source === "goal" ? `<span class="soft-chip">Goal deadline</span>` : event.recurrence && event.recurrence !== "none" ? `<span class="soft-chip">Repeats ${e(event.recurrence)}</span>` : ""}</div><h4>${e(event.title)}</h4><p>${event.time ? `${e(formatEventTime(event.time))}${event.endTime ? `–${e(formatEventTime(event.endTime))}` : ""}${event.notes ? " · " : ""}` : event.source === "synced" ? "All day · " : ""}${e(event.notes || "")}</p></div>
            <div class="agenda-actions">${event.source === "synced" ? `<span class="soft-chip">Synced</span>` : event.source === "content" || event.source === "endochat" ? `<a class="icon-text-button" href="${e(event.href)}">Open</a>` : `<button class="icon-text-button" data-action="${action}" ${idAttribute} type="button">${event.source === "goal" ? "Open goal" : "Edit"}</button>`}${event.source === "custom" ? `<button class="icon-text-button" data-action="delete-event" data-id="${e(event.id)}" type="button">Delete</button>` : ""}</div>
          </article>`;
      }).join("");
      return `<section class="agenda-month"><div class="agenda-month-title"><h3>${MONTHS[monthIndex]} ${monthYear}</h3><span>${monthEvents.length} ${monthEvents.length === 1 ? "item" : "items"}</span></div><div class="agenda-list">${items}</div></section>`;
    }).join("");

    return `<section class="calendar-panel"><div class="calendar-year-head"><div><p class="section-kicker">AGENDA VIEW</p><h3>${focusDate ? e(formatDate(focusDate)) : "Coming up"}</h3></div>${focusDate ? `<button class="btn btn-secondary btn-small" data-action="clear-agenda-date" type="button">Show full agenda</button>` : `<span class="soft-chip">${events.length} items</span>`}</div>${agenda || `<div class="empty-state"><div><div class="empty-icon">▦</div><h3>Nothing scheduled here yet</h3><p>Add an event or change the filter to see more.</p><button class="btn btn-primary" data-action="add-event" type="button">Add an event</button></div></div>`}</section>`;
  }

  function formatEventTime(value) {
    if (!value) return "";
    const [hours, minutes] = value.split(":").map(Number);
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(2027, 0, 1, hours, minutes));
  }

  const focusConfig = {
    career: {
      category: "Career & Learning",
      kicker: "PREPARE FOR THE ROOM YOU WANT",
      title: "Career & learning ✧",
      subtitle: "Build the credentials, visibility, and proof behind your next leadership move.",
      cards: [
        ["Leadership path", "Turn your IB, instructional, discipline, and program leadership into a clear leadership story."],
        ["Credentials", "Keep certification requirements visible and finish them early enough to avoid last-minute pressure."],
        ["Skill growth", "Complete four focused certificates that support leadership, training, and innovation."]
      ]
    },
    business: {
      category: "Made by Mina",
      kicker: "CREATE WITH A BUSINESS RHYTHM",
      title: "Made by Mina ◆",
      subtitle: "Build products people want, repeat what works, and grow toward a dependable $2,000 month.",
      cards: [
        ["Revenue target", "$2,000 in one month by October, supported by a simple weekly sales check-in."],
        ["Product pipeline", "Refine VIPierre cards, keychains, and badge reels before expanding the collection."],
        ["Etsy visibility", "Publish 20 clear, consistent listings with strong photos, pricing, and reusable descriptions."]
      ]
    },
    home: {
      category: "Home",
      kicker: "MAKE THE SPACE WORK FOR YOU",
      title: "Home projects ⌂",
      subtitle: "Finish the right renovations first and prepare the rental space without letting the whole house become one giant task.",
      cards: [
        ["Renovation map", "Break remaining work into room, priority, cost, owner, and next action."],
        ["Budget boundary", "Set a clear materials and labor ceiling before the work expands."],
        ["Rental readiness", "Create the clean, safe, functional space a future tenant needs."]
      ]
    },
    wellness: {
      category: "Wellness",
      kicker: "CARE FOR THE PERSON BUILDING IT",
      title: "Health and wellness ☼",
      subtitle: "Choose repeatable care, flexible routines, and low-energy options that still count.",
      cards: [
        ["Two dates monthly", "Put two restorative activities on the calendar before the month gets crowded."],
        ["Journal gently", "Aim for three honest check-ins each week, even when they are only a few lines."],
        ["Rest on purpose", "Protect recovery as a requirement for the plan, not a reward after burnout."]
      ]
    },
    fitness: {
      category: "Wellness", area: "Fitness",
      kicker: "STRONG ON PURPOSE",
      title: "Fitness 💪",
      subtitle: "Plan your training week, check off workouts, and watch your consistency add up.",
      cards: [
        ["Move most days", "Pick the days you'll train and protect them like appointments."],
        ["Progress, not perfection", "Track sets, reps and minutes so you can see yourself getting stronger."],
        ["Recovery counts", "Plan rest and mobility days so your body can keep up with your goals."]
      ]
    },
    nutrition: {
      category: "Wellness", area: "Nutrition",
      kicker: "FUEL THE LIFE YOU'RE BUILDING",
      title: "Nutrition 🥗",
      subtitle: "Plan the week's meals, prep ahead, and walk into the store with a list.",
      cards: [
        ["Plan before the week", "Decide meals on the weekend so weeknights stay easy."],
        ["Prep once, eat well", "Pick a prep day and make a few staples that carry you through."],
        ["Go-to meals", "Save the meals you love so planning takes minutes."]
      ]
    },
    selfcare: {
      category: "Wellness", area: "Self-Care",
      kicker: "CONTINUE, DON'T RESTART",
      title: "Self-care ✓",
      subtitle: "Small rituals, gentle habits and rest on purpose, with no streak pressure.",
      cards: [
        ["Two dates monthly", "Put two restorative activities on the calendar before the month gets crowded."],
        ["Journal gently", "Aim for three honest check-ins each week, even when they are only a few lines."],
        ["Rest on purpose", "Protect recovery as a requirement for the plan, not a reward after burnout."]
      ]
    },
    relationships: {
      category: "Relationships",
      kicker: "MAKE CONNECTION VISIBLE",
      title: "Relationships ♥",
      subtitle: "Plan one meaningful shared experience every month and keep connection from living only in good intentions.",
      cards: [
        ["One activity monthly", "Choose the person, the plan, and the date while the calendar is still open."],
        ["Easy connection list", "Keep a menu of low-cost, low-effort ideas for busy months."],
        ["Celebrate people", "Notice milestones, show up intentionally, and create memories beyond obligations."]
      ]
    },
    travel: {
      category: "Travel",
      kicker: "SPEND ON THE STORY",
      title: "Travel & experiences ✈",
      subtitle: "Plan two trips, make one destination brand new, and fund the memories before the calendar fills up.",
      cards: [
        ["Two trips", "Choose dates that work with school and business demands."],
        ["One new place", "Give yourself the excitement of a destination you have not experienced before."],
        ["Travel fund", "Connect each trip to a target so the fun does not arrive with financial stress."]
      ]
    }
  };

  // ---- Editable presets: focus cards, milestones, quarterly priorities, page headings ----
  function focusData(key) {
    const base = focusConfig[key];
    const saved = state.focusPages?.[key] || {};
    return {
      category: base.category,
      kicker: saved.kicker ?? base.kicker,
      title: saved.title ?? base.title,
      subtitle: saved.subtitle ?? base.subtitle,
      cards: Array.isArray(saved.cards) ? saved.cards : base.cards.map(([title, copy], i) => ({ id: `${key}-focus-${i}`, title, copy }))
    };
  }
  function focusRecord(key) {
    if (!state.focusPages) state.focusPages = {};
    if (!state.focusPages[key]) {
      const d = focusData(key);
      state.focusPages[key] = { kicker: d.kicker, title: d.title, subtitle: d.subtitle, cards: d.cards.map(card => ({ ...card })) };
    }
    if (!Array.isArray(state.focusPages[key].cards)) state.focusPages[key].cards = focusData(key).cards.map(card => ({ ...card }));
    return state.focusPages[key];
  }
  // 2027 Vision intention cards (editable list; starts from the 7 life-area intentions).
  function visionCards() {
    if (!Array.isArray(state.visionCards)) {
      return CATEGORIES.filter(c => state.vision[c]).map(c => ({ id: `vc-${c.toLowerCase().replace(/[^a-z]+/g, "-")}`, area: c, icon: state.vision[c].icon, title: state.vision[c].title, intention: state.vision[c].intention }));
    }
    return state.visionCards;
  }
  function visionCardsRecord() { if (!Array.isArray(state.visionCards)) state.visionCards = visionCards().map(x => ({ ...x })); return state.visionCards; }
  function visionCardModal(item = null) {
    const areas = ["None", ...LIFE_CATEGORIES, ...BRANDS.filter(b => !HIDDEN_BRANDS.includes(b))];
    openModal({
      title: item ? "Edit intention" : "New intention",
      kicker: "2027 VISION",
      submitLabel: item ? "Save" : "Add intention",
      fields: [
        { name: "title", label: "Intention title", value: item?.title || "", full: true, placeholder: "Lead at the next level" },
        { name: "intention", label: "What it means to you (optional)", type: "textarea", value: item?.intention || "", full: true, required: false },
        { name: "area", label: "Life area or brand", type: "select", options: areas, value: item?.area || "None", required: false },
        { name: "icon", label: "Icon (an emoji or symbol)", value: item?.icon || "✦", required: false, placeholder: "✦" }
      ],
      onSubmit: values => {
        const title = (values.title || "").trim(); if (!title) return;
        const list = visionCardsRecord();
        const area = values.area && values.area !== "None" ? values.area : "";
        const icon = (values.icon || "").trim().slice(0, 4) || categoryMeta[area]?.icon || "✦";
        const rec = { id: item?.id || uid("vc"), area, icon, title, intention: (values.intention || "").trim() };
        if (item) { const i = list.findIndex(x => x.id === item.id); if (i >= 0) list[i] = rec; } else list.push(rec);
        if (area && state.vision[area]) state.vision[area] = { ...state.vision[area], title: rec.title, intention: rec.intention, icon: rec.icon };
        saveData(item ? "Intention saved" : "Intention added ✨");
        closeModal(); render();
      }
    });
  }

  function editableList(path) {
    const [kind, key] = String(path).split(":");
    if (kind === "focus") return focusRecord(key).cards;
    if (kind === "milestones") { if (!Array.isArray(state.milestones[key])) state.milestones[key] = []; return state.milestones[key]; }
    if (kind === "quarters") { if (!Array.isArray(state.quarters[key])) state.quarters[key] = []; return state.quarters[key]; }
    if (kind === "vision") { if (!Array.isArray(state.visionBoard)) state.visionBoard = []; return state.visionBoard; }
    if (kind === "visioncards") return visionCardsRecord();
    return [];
  }
  function listTools(path, item, index, length) {
    const d = `data-list="${e(path)}" data-id="${e(item.id)}"`;
    return `<span class="li-tools">
      <button class="li-btn" data-action="li-up" ${d} type="button" aria-label="Move up" ${index === 0 ? "disabled" : ""}>↑</button>
      <button class="li-btn" data-action="li-down" ${d} type="button" aria-label="Move down" ${index === length - 1 ? "disabled" : ""}>↓</button>
      <button class="li-btn" data-action="li-edit" ${d} type="button" aria-label="Edit">✎</button>
      <button class="li-btn" data-action="li-del" ${d} type="button" aria-label="Delete">✕</button>
    </span>`;
  }
  function listItemModal(path, item = null) {
    const isFocus = path.startsWith("focus:");
    const isQuarter = path.startsWith("quarters:");
    const noun = isFocus ? "focus card" : isQuarter ? "quarterly priority" : "milestone";
    openModal({
      title: item ? `Edit ${noun}` : `New ${noun}`,
      kicker: isQuarter ? path.split(":")[1] : (focusConfig[path.split(":")[1]]?.category || "").toUpperCase(),
      submitLabel: item ? "Save" : "Add",
      fields: [
        { name: "title", label: isFocus ? "Focus" : noun[0].toUpperCase() + noun.slice(1), value: item?.title || "", full: true },
        ...(isFocus ? [{ name: "copy", label: "Description (optional)", type: "textarea", value: item?.copy || "", full: true, required: false }] : [])
      ],
      onSubmit: values => {
        const title = (values.title || "").trim();
        if (!title) return;
        const list = editableList(path);
        if (item) {
          const target = list.find(x => x.id === item.id);
          if (target) { target.title = title; if (isFocus) target.copy = (values.copy || "").trim(); }
        } else {
          list.push(isFocus ? { id: uid("focus"), title, copy: (values.copy || "").trim() } : { id: uid(isQuarter ? "qp" : "ms"), title, done: false });
        }
        saveData(item ? "Saved" : "Added");
        closeModal();
        render();
      }
    });
  }
  function focusHeadingModal(key) {
    const d = focusData(key);
    openModal({
      title: "Edit page heading",
      kicker: d.category.toUpperCase(),
      submitLabel: "Save heading",
      fields: [
        { name: "kicker", label: "Small label", value: d.kicker, full: true, required: false },
        { name: "title", label: "Title", value: d.title, full: true },
        { name: "subtitle", label: "Subtitle", type: "textarea", value: d.subtitle, full: true, required: false }
      ],
      onSubmit: values => {
        const rec = focusRecord(key);
        rec.kicker = (values.kicker || "").trim();
        rec.title = (values.title || "").trim() || d.title;
        rec.subtitle = (values.subtitle || "").trim();
        saveData("Heading saved");
        closeModal();
        render();
      }
    });
  }

  // The "Travel and joy" fund, shown read-only on the Travel page.
  function travelFundInfo() {
    const fund = state.funds.find(f => f.id === "fund-travel");
    return fund ? { name: fund.name, saved: fundSaved(fund), target: Number(fund.target || 0) } : null;
  }

  function renderListsPage() {
    return `
      <section class="page">
        ${pageIntro("LISTS", "Books, shows, gifts, places, and more", "Track what you want, what you're in the middle of, and what you've finished.", "")}
        ${listsPageHtml()}
      </section>`;
  }

  function renderFocusPage(key, embedded = false) {
    const config = focusData(key);
    const area = focusConfig[key].area || "";
    const goals = state.goals.filter(goal => goal.category === config.category && (area ? goal.area === area : !(key === "wellness" && goal.area)));
    const milestones = state.milestones[key] || [];
    const completedMilestones = milestones.filter(item => item.done).length;
    const fpath = `focus:${key}`, mpath = `milestones:${key}`;
    const cards = config.cards.map((card, index) => `
      <article class="focus-card editable"><div class="focus-card-top"><p class="mini-label">Focus ${index + 1}</p>${listTools(fpath, card, index, config.cards.length)}</div><h3>${e(card.title)}</h3>${card.copy ? `<p>${e(card.copy)}</p>` : ""}</article>`).join("")
      + `<button class="focus-card focus-add" data-action="li-add" data-list="${e(fpath)}" type="button">＋ Add focus card</button>`;
    const milestoneHtml = milestones.map((item, index) => `
      <article class="milestone-item">
        <button class="milestone-check ${item.done ? "checked" : ""}" data-action="toggle-milestone" data-section="${e(key)}" data-id="${e(item.id)}" type="button" aria-label="${item.done ? "Mark incomplete" : "Mark complete"}">${item.done ? "✓" : ""}</button>
        <div style="flex:1;min-width:0"><h4>${e(item.title)}</h4><p>${item.done ? "Completed" : "Ready when you are"}</p></div>
        ${listTools(mpath, item, index, milestones.length)}
      </article>`).join("") + `<button class="btn btn-soft btn-small" data-action="li-add" data-list="${e(mpath)}" type="button" style="margin-top:10px">＋ Add milestone</button>`;
    const goalHtml = goals.map(goal => `
      <article class="focus-goal">
        <div class="compact-item click-row" data-action="open-goal" data-id="${e(goal.id)}"><div class="next-icon">${categoryMeta[config.category]?.icon || "◎"}</div><div><h4>${e(goal.title)}</h4>${progressBar(goalProgress(goal))}</div><span class="date-chip">${goalProgress(goal)}%</span></div>
        ${actionChecklist(goal, 4, true)}
      </article>`).join("");

    if (embedded) return `
        <div class="focus-grid">${cards}</div>
        <div class="two-col" style="margin-top:18px">
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">GOALS IN MOTION</p><h3 class="card-title">What you are building</h3></div><span class="soft-chip">${goals.length} goals</span></div>
            <div class="compact-list">${goalHtml || `<div class="empty-state"><div><div class="empty-icon">◎</div><h3>Add the first goal</h3><p>Give this area one clear result and one next step.</p></div></div>`}</div>
          </section>
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">MILESTONES</p><h3 class="card-title">Make progress visible</h3></div><span class="soft-chip">${completedMilestones}/${milestones.length}</span></div>
            <div class="milestone-list">${milestoneHtml}</div>
          </section>
        </div>`;
    return `
      <section class="page">
        ${pageIntro(config.kicker, e(config.title), config.subtitle, `<div class="inline-actions"><button class="btn btn-secondary" data-action="edit-focus-heading" data-key="${e(key)}" type="button">✎ Edit heading</button><button class="btn btn-secondary" data-action="print-page" type="button">🖨 Print</button><button class="btn btn-primary" data-action="add-goal" data-category="${e(config.category)}" data-area="${e(area)}" type="button">＋ Add goal here</button></div>`)}
        ${key === "fitness" ? renderFitness() : key === "nutrition" ? renderNutrition() : key === "selfcare" ? habitsSection() : key === "wellness" ? D.trendsSection(state, e) : key === "home" ? homeHtml() : key === "travel" ? travelHtml(travelFundInfo()) : ""}
        <div class="focus-grid" style="margin-top:18px">${cards}</div>
        <div class="two-col" style="margin-top:18px">
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">GOALS IN MOTION</p><h3 class="card-title">What you are building</h3></div><span class="soft-chip">${goals.length} goals</span></div>
            <div class="compact-list">${goalHtml || `<div class="empty-state"><div><div class="empty-icon">◎</div><h3>Add the first goal</h3><p>Give this area one clear result and one next step.</p></div></div>`}</div>
          </section>
          <section class="content-card">
            <div class="card-header"><div><p class="section-kicker">MILESTONES</p><h3 class="card-title">Make progress visible</h3></div><span class="soft-chip">${completedMilestones}/${milestones.length}</span></div>
            <div class="milestone-list">${milestoneHtml}</div>
          </section>
        </div>
      </section>`;
  }

  function habitWeekRow(habit, ws) {
    return DAYS.map((day, index) => {
      const k = shiftKey(ws, index); const done = D.habitDone(habit, k); const rest = !D.scheduledOn(habit, k);
      return `<button class="habit-day ${done ? "checked" : ""} ${rest ? "rest" : ""}" data-action="toggle-habit" data-id="${e(habit.id)}" data-date="${e(k)}" type="button" aria-label="${e(habit.name)}, ${day}: ${done ? "checked" : rest ? "rest day" : "not checked"}" title="${rest ? "Rest day" : ""}">${done ? "✓" : rest ? "·" : ""}</button>`;
    }).join("");
  }
  function habitsSection() {
    const ws = shiftKey(toDateKey(new Date()), -weekdayIndexMon(toDateKey(new Date())));
    const weekChecks = state.habits.reduce((sum, h) => sum + D.habitWeekProgress(h).done, 0);
    const header = `<div class="week-label">Habit · schedule</div>${DAYS.map(day => `<div class="week-label">${day}</div>`).join("")}`;
    const rows = state.habits.map(habit => `
      <div class="habit-name"><strong>${e(habit.name)}</strong><span>${e(D.scheduleText(habit))}${habit.mini ? ` · ${e(habit.mini)}` : ""}</span></div>
      ${habitWeekRow(habit, ws)}`).join("");
    const cards = state.habits.map(habit => {
      const st = D.habitStreak(habit); const wk = D.habitWeekProgress(habit);
      return `<article class="hb-card">
        <div class="hb-card-head"><div><h4>${e(habit.name)}</h4><p>${e(D.scheduleText(habit))}${habit.mini ? ` · low-energy: ${e(habit.mini)}` : ""}</p></div><button class="icon-text-button" data-action="edit-habit" data-id="${e(habit.id)}" type="button">Edit</button></div>
        <div class="hb-stats"><span><b>🔥 ${st.current}</b> ${st.unit} streak</span><span><b>${st.best}</b> best</span><span><b>${wk.done}/${wk.goal}</b> this week</span></div>
        <div class="hb-dots" aria-label="Last 30 days">${D.habitDots(habit)}</div>
      </article>`;
    }).join("");
    return `
      <section class="habit-panel" style="margin-top:18px">
        <div class="habit-head"><div><p class="section-kicker">HABIT TRACKER</p><h3 class="card-title">Small rituals still count</h3></div><div class="inline-actions"><span class="soft-chip">${weekChecks} check-ins this week</span><button class="btn btn-soft btn-small" data-action="add-habit" type="button">＋ New habit</button></div></div>
        <div class="week-strip">${header}${rows}</div>
        <p class="habit-footnote">· = rest day. Rest days never break a streak, and missed days are just information.</p>
        <div class="hb-cards">${cards}</div>
        <p class="habit-footnote"><i class="hb-dot done"></i> done <i class="hb-dot miss"></i> missed <i class="hb-dot rest"></i> rest day · last 30 days</p>
      </section>`;
  }

  function renderHabits() {
    return `<section class="page">${pageIntro("CONTINUE, DON'T RESTART", "Habit check-ins ✓", "Tap any day you showed up. Rest days never break a streak.", `<button class="btn btn-primary" data-action="add-habit" type="button">＋ New habit</button>`)}${habitsSection()}</section>`;
  }

  function monthlyRecord() {
    if (!state.reflections.monthly[selectedMonth]) {
      state.reflections.monthly[selectedMonth] = { money: "", career: "", life: "", joy: "", hard: "", release: "", next: "", support: "" };
    }
    return state.reflections.monthly[selectedMonth];
  }


  // ---------- Connected calendars ----------
  function calendarToggles() {
    const cals = state.calendars || [];
    if (!cals.length) return "";
    return `<div class="cal-toggles" aria-label="Connected calendars">${cals.map(cal => {
      const st = calendarStatus(cal.id);
      return `<button class="cal-toggle ${cal.show === false ? "off" : ""}" style="--cal:${e(cal.color)}" data-action="cal-toggle" data-id="${e(cal.id)}" type="button" aria-pressed="${cal.show !== false}" title="${st.error ? "Couldn't load: " + e(st.error) : "Tap to show or hide"}"><i></i>${e(cal.name)}${st.error ? " ⚠" : ""}</button>`;
    }).join("")}</div>`;
  }
  const COLOR_NAMES = ["Blue", "Rose", "Sage", "Orange", "Purple", "Teal", "Gold", "Olive"];
  function migrateCalendars() {
    let changed = false;
    (state.calendars || []).forEach(cal => {
      if (cal.week === undefined && cal.remind === undefined && /addevent\.com/i.test(cal.url || "")) { cal.week = false; cal.remind = false; changed = true; }
    });
    if (changed) saveData("");
  }
  function calendarProvider(cal) {
    const u = String(cal?.url || "");
    if (/google\.com/i.test(u)) return { name: "Google Calendar", kind: "google" };
    if (/icloud\.com/i.test(u)) return { name: "Apple Calendar", kind: "icloud" };
    if (/office365\.com|outlook\.|live\.com/i.test(u)) return { name: "Outlook", kind: "outlook" };
    return { name: "", kind: "other" };
  }
  function openInAppUrl(kind, dateKey) {
    const [y, m, d] = dateKey.split("-").map(Number);
    if (kind === "google") return `https://calendar.google.com/calendar/r/day/${y}/${m}/${d}`;
    if (kind === "outlook") return `https://outlook.office.com/calendar/view/day/${y}/${m}/${d}`;
    if (kind === "icloud") {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      if (ios) return `calshow:${Math.round((new Date(y, m - 1, d, 12).getTime() - Date.UTC(2001, 0, 1)) / 1000)}`;
      return "https://www.icloud.com/calendar/";
    }
    return "";
  }
  function syncedDetails(ev) {
    const cal = (state.calendars || []).find(c => c.id === ev.calId);
    const prov = calendarProvider(cal);
    const when = `${longDate(ev.occurrenceDate)}${ev.time ? ` · ${formatEventTime(ev.time)}${ev.endTime ? "–" + formatEventTime(ev.endTime) : ""}` : " · All day"}`;
    openModal({
      title: ev.title,
      kicker: (ev.calName || "CALENDAR").toUpperCase(),
      submitLabel: "Close",
      fields: [
        { type: "note", label: `🕑 ${when}` },
        ...(ev.location ? [{ type: "note", label: `📍 ${ev.location}` }] : []),
        { type: "note", label: prov.kind === "other" ? "This calendar belongs to someone else, so it can't be edited. It's read-only in Mina HQ." : `To change this event, open it in ${prov.name}. Changes show up in HQ the next time it refreshes.` }
      ],
      onSubmit: () => closeModal()
    });
    const url = prov.kind !== "other" ? openInAppUrl(prov.kind, ev.occurrenceDate) : "";
    if (url) {
      const actions = modalForm.querySelector(".form-actions");
      const link = document.createElement("a");
      link.className = "btn btn-primary"; link.href = url; link.target = "_blank"; link.rel = "noopener";
      link.textContent = `✎ Edit in ${prov.name}`;
      actions?.prepend(link);
    }
  }
  function calendarModal(cal = null) {
    const used = (state.calendars || []).map(c => c.color);
    const nextColor = CAL_COLORS.find(c => !used.includes(c)) || CAL_COLORS[0];
    openModal({
      title: cal ? "Edit calendar" : "Connect a calendar",
      kicker: "READ-ONLY · GOOGLE, ICLOUD OR OUTLOOK",
      submitLabel: cal ? "Save" : "Connect",
      fields: [
        { name: "name", label: "Name", value: cal?.name || "", full: true, placeholder: "e.g. Personal, Family, School" },
        { name: "url", label: "Private calendar link (iCal / .ics / webcal)", value: cal?.url || "", full: true, placeholder: "https://… or webcal://…" },
        { name: "color", label: "Color", type: "select", options: COLOR_NAMES, value: COLOR_NAMES[CAL_COLORS.indexOf(cal?.color || nextColor)] || COLOR_NAMES[0] },
        { type: "note", label: "Keep this link private: anyone with it can see that calendar. It's stored only in your Mina HQ account. Steps for getting the link are in SETUP.md." }
      ],
      onSubmit: values => {
        const url = normalizeUrl(values.url);
        if (!/^https:\/\/\S+$/i.test(url)) { showToast("Paste the full link. It starts with https:// or webcal://"); return; }
        const record = { id: cal?.id || uid("cal"), name: (values.name || "").trim() || "Calendar", url, color: CAL_COLORS[COLOR_NAMES.indexOf(values.color)] || nextColor, show: cal ? cal.show !== false : true, ...(cal ? { week: cal.week, remind: cal.remind } : /addevent\.com/i.test(url) ? { week: false, remind: false } : {}) };
        if (!state.calendars) state.calendars = [];
        if (cal) { if (cal.url !== url) forgetCalendar(cal.id); state.calendars = state.calendars.map(c => c.id === cal.id ? record : c); }
        else state.calendars.push(record);
        saveData(cal ? "Calendar saved" : "Calendar connected. Loading events…");
        closeModal();
        render();
        refreshOne(record).then(() => { const st = calendarStatus(record.id); showToast(st.error ? `Couldn't load it: ${st.error}` : "Calendar events loaded"); render(); });
      }
    });
  }
  function settingsCalendarsCard() {
    const cals = state.calendars || [];
    const rows = cals.map(cal => {
      const st = calendarStatus(cal.id);
      const when = st.loading ? "Loading…" : st.error ? `⚠ ${e(st.error)}` : st.at ? `Updated ${e(new Date(st.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))}` : "Not loaded yet";
      return `<div class="cal-row"><span class="cal-swatch" style="background:${e(cal.color)}"></span><div class="cal-row-copy"><b>${e(cal.name)}</b><small class="${st.error ? "late" : ""}">${when}${cal.show === false ? " · hidden" : ""}</small></div>
        <button class="icon-text-button" data-action="cal-toggle" data-id="${e(cal.id)}" type="button">${cal.show === false ? "Show" : "Hide"}</button>
        <button class="cal-flag ${cal.week === false ? "" : "on"}" data-action="cal-flag" data-flag="week" data-id="${e(cal.id)}" type="button" aria-pressed="${cal.week !== false}">${cal.week === false ? "○" : "●"} Week view</button>
        <button class="cal-flag ${cal.remind === false ? "" : "on"}" data-action="cal-flag" data-flag="remind" data-id="${e(cal.id)}" type="button" aria-pressed="${cal.remind !== false}">${cal.remind === false ? "○" : "●"} Reminders</button>
        <button class="icon-text-button" data-action="cal-refresh" data-id="${e(cal.id)}" type="button">Refresh</button>
        <button class="icon-text-button" data-action="cal-edit" data-id="${e(cal.id)}" type="button">Edit</button>
        <button class="icon-text-button" data-action="cal-remove" data-id="${e(cal.id)}" type="button">Remove</button></div>`;
    }).join("");
    return `
      <section class="settings-card">
        <h3>Connected calendars</h3><p>Show your Google, iCloud and Outlook calendars in Mina HQ. They're read-only here: add or change those events in their own apps. They refresh each time you open HQ.</p>
        <div class="cal-list">${rows || `<p class="day-empty">No calendars connected yet.</p>`}</div>
        <div class="button-row" style="margin-top:10px"><button class="btn btn-primary" data-action="cal-add" type="button">＋ Connect a calendar</button></div>
      </section>`;
  }

  // ---------- Notifications ----------
  function notifySettings() { return { ...NOTIFY_DEFAULTS, ...(state.settings.notify || {}) }; }
  function enableThisDevice() {
    if (!pushSupported()) {
      showToast(isStandalone() ? "This device doesn't support notifications. iPhone and iPad need iOS 16.4 or newer." : "Open Mina HQ from its Home Screen icon first (Safari → Share → Add to Home Screen).");
      return;
    }
    const permission = Notification.requestPermission();
    showToast("Turning on notifications…");
    enablePush(permission)
      .then(() => { pushState = "on"; showToast("Notifications are on for this device"); pushNowSnapshot(true); render(); })
      .catch(err => { showToast(err.message || "Couldn't turn on notifications"); deviceStatus().then(s => { pushState = s; render(); }); });
  }
  function settingsNotifyCard() {
    const n = notifySettings();
    if (!pushState) deviceStatus().then(s => { pushState = s; if (appOpen && currentRoute === "settings") render(); });
    const statusText = {
      on: "✓ On for this device",
      off: "Off on this device",
      denied: "Blocked. Turn on in iPhone/iPad Settings → Notifications → Mina HQ",
      browser: "Open Mina HQ from your Home Screen icon to turn these on",
      unsupported: "This device can't get web notifications (needs iOS 16.4+)"
    }[pushState] || "Checking…";
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const toggle = (key, label) => `<label class="ntf-toggle"><input type="checkbox" data-notify="${key}" ${n[key] ? "checked" : ""} /> <span>${label}</span></label>`;
    return `
      <section class="settings-card ntf-card">
        <h3>Notifications</h3><p>Alerts on your iPhone and iPad, even when Mina HQ is closed. Turn them on once on each device, from the Mina HQ Home Screen icon.</p>
        <div class="ntf-status"><span class="soft-chip">${e(statusText)}</span>
          ${pushState === "on" ? `<button class="btn btn-soft btn-small" data-action="push-test" type="button">Send test notification</button><button class="btn btn-soft btn-small" data-action="push-disable" type="button">Turn off here</button>` : pushState === "denied" || pushState === "unsupported" ? "" : `<button class="btn btn-primary btn-small" data-action="push-enable" type="button">🔔 Enable on this device</button>`}
        </div>
        <div class="ntf-grid">
          <div class="ntf-item">${toggle("morning", "Morning summary")}<input type="time" class="date-control" data-notify="morningTime" value="${e(n.morningTime)}" aria-label="Morning summary time" /></div>
          <div class="ntf-item">${toggle("events", "Event reminders")}<select class="select-control" data-notify="eventLead" aria-label="How early">${[5, 10, 15, 30, 60, 120].map(m => `<option value="${m}" ${Number(n.eventLead) === m ? "selected" : ""}>${m < 60 ? m + " min" : m / 60 + " hr"} before</option>`).join("")}</select></div>
          <div class="ntf-item">${toggle("due", "Due & overdue")}<input type="time" class="date-control" data-notify="dueTime" value="${e(n.dueTime)}" aria-label="Due reminder time" /></div>
          <div class="ntf-item">${toggle("weekly", "Weekly review nudge")}<span class="ntf-pair"><select class="select-control" data-notify="weeklyDay" aria-label="Weekly review day">${days.map((d, i) => `<option value="${i}" ${Number(n.weeklyDay) === i ? "selected" : ""}>${d}</option>`).join("")}</select><input type="time" class="date-control" data-notify="weeklyTime" value="${e(n.weeklyTime)}" aria-label="Weekly review time" /></span></div>
          <div class="ntf-item">${toggle("resets", "Monthly & quarterly reset (with satisfaction wheel)")}<small>1st of the month, at your morning time</small></div>
        </div>
        <p class="privacy-note" style="margin-top:12px"><strong>Good to know:</strong> Reminders are planned from what's in HQ the last time it was open on any device, for the next two weeks. Bills show by name only, never amounts. Timing can be a few minutes off.</p>
      </section>`;
  }

  // ---------- Snapshot for widgets + notifications (hq_docs "hq-snapshot") ----------
  let snapTimer = null;
  let lastSnapSig = "";
  function scheduleSnapshot() {
    if (!appOpen) return;
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => pushNowSnapshot(false), 4000);
  }
  function atLocal(key, hhmm) {
    const [h, m] = String(hhmm || "07:00").split(":").map(Number);
    const d = parseDateKey(key); d.setHours(h || 0, m || 0, 0, 0); return d;
  }
  const short = (s, n = 60) => { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
  function buildSnapshot() {
    const now = new Date();
    const todayKey = toDateKey(now);
    const days = {};
    const plan = [];
    const n = notifySettings();
    const overdueSteps = [];
    state.goals.forEach(goal => goalSteps(goal).forEach(step => { if (!step.done && step.due && step.due < todayKey) overdueSteps.push({ t: step.title, goal: goal.title, due: step.due, id: goal.id }); }));
    for (let i = 0; i < 15; i++) {
      const key = shiftKey(todayKey, i);
      const d = collectDay(key, todayKey);
      const rec = d.day;
      const day = {
        top3: rec ? rec.top3.map((t, j) => t ? { t, done: Boolean(rec.top3done[j]) } : null).filter(Boolean) : [],
        todos: rec ? rec.todos.map(t => ({ t: t.title, done: Boolean(t.done) })) : [],
        events: d.events.map(ev => ({ t: ev.title, time: ev.time || "", end: ev.endTime || "", cal: ev.source === "synced" ? ev.calName : ev.category, color: ev.source === "synced" ? ev.color : "", ...(ev.source === "synced" && calOpt(ev.calId, "week") === false ? { wk: false } : {}) })),
        workout: d.workout ? { t: workoutLabel(d.workout), done: Boolean(d.workout.done), time: d.workout.time || "", rest: d.workout.type === "Rest day" } : null,
        meals: d.meals ? HEALTH_SLOTS.filter(([s]) => d.meals[s]).map(([s, l]) => ({ slot: l, t: d.meals[s] })) : [],
        steps: d.steps.filter(x => !x.late).map(({ goal, step }) => ({ t: step.title, goal: goal.title, done: Boolean(step.done), id: goal.id })),
        deadlines: d.deadlines.map(goal => ({ t: goal.title, p: goalProgress(goal) })),
        orders: d.orders.map(o => ({ t: o.item || "Order", client: o.client || "", status: o.status || "Pending" })),
        posts: d.posts.map(p => ({ t: p.title, brand: p.brandName, status: p.status, time: p.time || "" })),
        bills: d.bills.filter(r => r.kind !== "income" && r.kind !== "transfer").map(r => ({ t: r.name, done: Boolean(r.done) }))
      };
      days[key] = day;

      const openSteps = day.steps.filter(s => !s.done);
      const openPosts = day.posts.filter(p => p.status !== "Posted");
      const openOrders = day.orders.filter(o => o.status !== "Done" && o.status !== "Shipped");
      const openBills = day.bills.filter(b => !b.done);
      const late = i === 0 ? overdueSteps.length : 0;
      if (n.morning) {
        const parts = [];
        if (day.top3.length) parts.push(`Top 3: ${day.top3.map(x => x.t).join(" · ")}`);
        const timed = day.events.filter(ev => ev.time);
        if (day.events.length) parts.push(`${day.events.length} event${day.events.length === 1 ? "" : "s"}${timed[0] ? ` (first: ${formatEventTime(timed[0].time)} ${short(timed[0].t, 40)})` : ""}`);
        if (openSteps.length || late) parts.push(`${openSteps.length} action step${openSteps.length === 1 ? "" : "s"} due${late ? `, ${late} overdue` : ""}`);
        if (openBills.length) parts.push(`Bills: ${openBills.map(b => b.t).join(", ")}`);
        if (openOrders.length) parts.push(`${openOrders.length} order${openOrders.length === 1 ? "" : "s"} due`);
        if (openPosts.length) parts.push(`${openPosts.length} post${openPosts.length === 1 ? "" : "s"} to publish`);
        plan.push({ id: `m:${key}`, at: atLocal(key, n.morningTime).toISOString(), title: `Good morning ☀ ${parseDateKey(key).toLocaleDateString("en-US", { weekday: "long" })}`, body: parts.length ? parts.join("\n") : "Nothing scheduled. A good day to move a goal forward.", url: "./#today" });
      }
      if (n.events) {
        d.events.filter(ev => ev.time && !(ev.source === "synced" && calOpt(ev.calId, "remind") === false)).forEach(ev => {
          const at = atLocal(key, ev.time); at.setMinutes(at.getMinutes() - Number(n.eventLead || 15));
          plan.push({ id: `e:${key}:${ev.time}:${short(ev.title, 30)}`, at: at.toISOString(), title: short(ev.title, 80), body: `${formatEventTime(ev.time)}${ev.endTime ? "–" + formatEventTime(ev.endTime) : ""} · in ${Number(n.eventLead) < 60 ? n.eventLead + " min" : Number(n.eventLead) / 60 + " hr"}${ev.location ? " · " + short(ev.location, 40) : ""}${ev.source === "synced" ? " · " + ev.calName : ""}`, url: "./#today" });
        });
      }
      if (n.due) {
        const items = [...openSteps.map(s => s.t), ...openBills.map(b => b.t), ...openOrders.map(o => `Order: ${o.t}`), ...openPosts.map(p => `Post: ${p.t}`)];
        if (items.length || late) plan.push({ id: `d:${key}`, at: atLocal(key, n.dueTime).toISOString(), title: `Still due today${late ? ` · ${late} overdue` : ""}`, body: items.length ? items.slice(0, 5).map(x => "• " + short(x, 50)).join("\n") + (items.length > 5 ? `\n+ ${items.length - 5} more` : "") : `${late} overdue action step${late === 1 ? "" : "s"} waiting`, url: "./#today" });
      }
      const dt = parseDateKey(key);
      if (n.weekly && dt.getDay() === Number(n.weeklyDay)) plan.push({ id: `w:${key}`, at: atLocal(key, n.weeklyTime).toISOString(), title: "Time for your weekly review ✍︎", body: "Look back at your wins and lessons, then set next week's Top 3.", url: "./#week" });
      if (n.resets && dt.getDate() === 1) {
        const quarterly = [0, 3, 6, 9].includes(dt.getMonth());
        const at = atLocal(key, n.morningTime); at.setMinutes(at.getMinutes() + 2);
        plan.push({ id: `r:${key}`, at: at.toISOString(), title: quarterly ? "New quarter: time for your quarterly reset ✺" : "New month: time for your monthly reset ☾", body: "Reflect on last month and rate your satisfaction wheel.", url: quarterly ? "./#quarterly" : "./#monthly" });
      }
    }
    const weekStart = mondayOf(todayKey);
    const wk = weekRecord(weekStart);
    const mbm = mbmSummaryForSnapshot();
    const goals = state.goals.filter(g => !goalDone(g) && goalStatus(g) !== "onhold").sort((x, y) => String(x.deadline || "9").localeCompare(String(y.deadline || "9"))).slice(0, 8).map(goal => {
      const next = goalSteps(goal).filter(s => !s.done).sort((x, y) => String(x.due || "9").localeCompare(String(y.due || "9")))[0];
      return { t: goal.title, cat: goal.category, p: goalProgress(goal), next: next ? next.title : goal.nextAction || "", due: goal.deadline || "" };
    });
    return {
      v: 1, at: now.toISOString(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      days, overdue: overdueSteps.slice(0, 12),
      week: { start: weekStart, top3: wk.top3.map((t, j) => t ? { t, done: Boolean(wk.top3done[j]) } : null).filter(Boolean), todosOpen: wk.todos.filter(t => !t.done).length, todosDone: wk.todos.filter(t => t.done).length },
      goals, business: mbm ? (() => { const d = mbmDetail() || {}; return { ...mbm, orders: d.orders || [], lowItems: d.low || [] }; })() : null,
      fitnessWeek: (() => { const wk = healthWeekData(weekStart); const done = wk.workouts.filter(x => x.w && x.w.done && x.w.type !== "Rest day"); return { goal: wk.goal, done: done.length, mins: done.reduce((s, x) => s + (Number(x.w.mins) || 0), 0), days: wk.workouts.map(x => ({ d: x.key, t: x.w ? workoutLabel(x.w) : "", done: Boolean(x.w?.done), rest: x.w?.type === "Rest day" })) }; })(),
      grocery: (() => { const g = healthWeekData(weekStart).grocery; return { left: g.filter(i => !i.done).length, total: g.length, items: g.filter(i => !i.done).slice(0, 8).map(i => i.t) }; })(),
      notify: plan.filter(p => new Date(p.at) > new Date(now.getTime() - 60000)).sort((x, y) => x.at.localeCompare(y.at)).slice(0, 300)
    };
  }
  function mbmSummaryForSnapshot() {
    try { const s = mbmSummaryApp(); return s ? { open: s.open, low: s.low, overdue: s.overdue, units: s.units } : null; } catch (_) { return null; }
  }
  async function pushNowSnapshot(force) {
    if (!appOpen || !currentUserId) return;
    clearTimeout(snapTimer);
    try {
      const snap = buildSnapshot();
      const sig = JSON.stringify({ ...snap, at: "" });
      if (!force && sig === lastSnapSig) return;
      await saveDoc("hq-snapshot", snap);
      lastSnapSig = sig;
    } catch (error) { console.warn("Snapshot not saved", error); }
  }

  // ---------- EndoChat + Content Studio inside HQ ----------
  const EMBED_ROUTES = {
    endochat: { title: "EndoChat Studio", icon: "🎙", src: "endochat.html", acc: "acc-endo" },
    content: { title: "Content Studio", icon: "✦", src: "content.html", acc: "acc-content" }
  };
  const embedFrames = {};
  let embedHash = {};
  function embedHeader(route) {
    const cfg = EMBED_ROUTES[route];
    const full = cfg.src + (route === "endochat" && embedHash.endochat ? embedHash.endochat : "");
    return `<div class="embed-bar ${cfg.acc}"><div class="embed-title"><span>${cfg.icon}</span><b>${e(cfg.title)}</b></div><div class="inline-actions"><button class="btn btn-soft btn-small" data-action="embed-reload" data-route="${route}" type="button" title="Reload">↻</button><a class="btn btn-secondary btn-small" href="${e(full)}" title="Open on its own page">⤢ Full screen</a></div></div>`;
  }
  function showEmbed(route) {
    const host = document.getElementById("embed-host");
    if (!host) return;
    document.body.classList.add("embed-open");
    host.hidden = false;
    Object.entries(embedFrames).forEach(([k, f]) => { f.hidden = k !== route; });
    if (!embedFrames[route]) {
      const f = document.createElement("iframe");
      f.className = "embed-frame";
      f.title = EMBED_ROUTES[route].title;
      f.src = `${EMBED_ROUTES[route].src}?embed=1${route === "endochat" && embedHash.endochat ? embedHash.endochat : ""}`;
      f.setAttribute("allow", "clipboard-write; microphone");
      host.appendChild(f);
      embedFrames[route] = f;
    } else if (route === "endochat" && embedHash.pending) {
      try { embedFrames.endochat.contentWindow.location.hash = embedHash.pending; } catch (_) {}
    }
    embedHash.pending = "";
  }
  function hideEmbed() {
    const host = document.getElementById("embed-host");
    if (!host || host.hidden) return;
    host.hidden = true;
    document.body.classList.remove("embed-open");
    // Refresh HQ's copy of content posts after editing in the studios.
    try { loadContent(true); } catch (_) {}
  }
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || !event.data || event.data.hq !== "open") return;
    const target = String(event.data.target || "");
    if (target.startsWith("endochat.html")) {
      const hash = target.includes("#") ? target.slice(target.indexOf("#")) : "";
      embedHash.endochat = hash; embedHash.pending = hash;
      navigate("endochat");
    } else if (target.startsWith("content.html")) navigate("content");
    else navigate("dashboard");
  });

  // ---------- Images (vision board, dashboard banner, page covers) ----------
  const IMG_BUCKET = "hq-images";
  const signedImgs = new Map();
  try { const c = JSON.parse(localStorage.getItem("mina-hq-imgurls") || "{}"); Object.entries(c).forEach(([k, v]) => { if (v.exp > Date.now() + 36e5) signedImgs.set(k, v); }); } catch (_) {}
  let signQueue = new Set(); let signTimer = null;
  function imgUrl(src) {
    if (!src) return "";
    if (!String(src).startsWith("path:")) return src;
    const p = src.slice(5);
    const s = signedImgs.get(p);
    if (s && s.exp > Date.now()) return s.url;
    signQueue.add(p); clearTimeout(signTimer); signTimer = setTimeout(flushSigned, 40);
    return "";
  }
  async function flushSigned() {
    const paths = [...signQueue]; signQueue.clear();
    if (!paths.length || !sb?.storage) return;
    try {
      const { data, error } = await sb.storage.from(IMG_BUCKET).createSignedUrls(paths, 60 * 60 * 24 * 7);
      if (error) throw error;
      (data || []).forEach(d => signedImgs.set(d.path, d.signedUrl ? { url: d.signedUrl, exp: Date.now() + 6.5 * 864e5 } : { url: "", exp: Date.now() + 60000 }));
      try { const keep = {}; signedImgs.forEach((v, k) => { if (v.url) keep[k] = v; }); localStorage.setItem("mina-hq-imgurls", JSON.stringify(keep)); } catch (_) {}
    } catch (err) {
      console.warn("Images", err);
      paths.forEach(p => signedImgs.set(p, { url: "", exp: Date.now() + 60000 }));
    }
    if (appOpen && modalBackdrop.hidden) render();
  }
  function resizeImage(file, max = 1800) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? resolve(b) : reject(new Error("Couldn't read that photo")), "image/jpeg", 0.86);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file isn't a photo this browser can open.")); };
      img.src = url;
    });
  }
  async function uploadImage(file) {
    const blob = await resizeImage(file);
    const path = `${currentUserId}/${uid("img")}.jpg`;
    const { error } = await sb.storage.from(IMG_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) throw new Error(/bucket/i.test(error.message || "") ? "Photo storage isn't set up yet. Run setup-phase7.sql in Supabase (see SETUP.md), or paste an image link instead." : (error.message || "Upload failed"));
    signedImgs.set(path, { url: URL.createObjectURL(blob), exp: Date.now() + 30 * 60000 });
    return `path:${path}`;
  }
  function removeImage(src) {
    if (!src || !String(src).startsWith("path:") || !sb?.storage) return;
    sb.storage.from(IMG_BUCKET).remove([src.slice(5)]).catch(() => {});
  }
  function imagePicker({ title, kicker = "PHOTO", current = "", caption, onDone }) {
    openModal({
      title, kicker, submitLabel: "Save",
      fields: [
        { name: "file", label: "Upload a photo", type: "file", full: true, required: false },
        { name: "link", label: "…or paste an image link", value: current && !String(current).startsWith("path:") ? current : "", full: true, required: false, placeholder: "https://…" },
        ...(caption !== undefined ? [{ name: "caption", label: "Caption (optional)", value: caption || "", full: true, required: false }] : []),
        { type: "note", label: "Uploaded photos are private to your Mina HQ login. For a Pinterest, Canva or web image, press and hold (or right-click) the image → Copy image address, then paste it here." }
      ],
      onSubmit: async values => {
        const file = values.file && values.file.size ? values.file : null;
        const link = String(values.link || "").trim();
        let src = "";
        const submit = modalForm.querySelector('button[type="submit"]');
        try {
          if (file) { if (submit) { submit.disabled = true; submit.textContent = "Uploading…"; } src = await uploadImage(file); }
          else if (link) { if (!/^https:\/\/\S+$/i.test(link)) { showToast("Paste a full image link that starts with https://"); return; } src = link; }
          else if (current) src = current;
          else { showToast("Choose a photo or paste a link"); return; }
        } catch (err) {
          showToast(err.message || "Upload failed");
          if (submit) { submit.disabled = false; submit.textContent = "Save"; }
          return;
        }
        onDone(src, (values.caption || "").trim());
        closeModal();
        render();
      }
    });
    const input = modalForm.querySelector('input[type="file"]');
    if (input) { input.accept = "image/*"; input.classList.add("file-control"); }
  }
  const COVER_ROUTES = ["career", "business", "money", "home", "wellness", "relationships", "travel", "brands", "curriculum", "fitness", "nutrition", "selfcare", "habits"];
  function coverKey(route) { return route === "brands" || route === "curriculum" ? `brand:${brandTab}` : route === "habits" ? "selfcare" : route; }
  function coverHtml(route) {
    const key = coverKey(route);
    const src = state.pageImages?.[key];
    if (!src) return `<button class="cover-add" data-action="cover-photo" data-key="${e(key)}" type="button">📷 Add header photo</button>`;
    const url = imgUrl(src);
    return `<div class="page-cover" ${url ? `style="background-image:url('${e(url)}')"` : ""}>${url ? "" : `<div class="img-missing">Loading photo…</div>`}<div class="cover-glitter" aria-hidden="true"></div><div class="cover-tools"><button data-action="cover-photo" data-key="${e(key)}" type="button">Change</button><button data-action="cover-remove" data-key="${e(key)}" type="button">Remove</button></div></div>`;
  }
  function visionBoardHtml() {
    const items = state.visionBoard || [];
    const tiles = items.map((item, i) => {
      const url = imgUrl(item.src);
      return `<figure class="vb-item">${url ? `<img src="${e(url)}" alt="${e(item.caption || "Vision board image")}" loading="lazy" onerror="this.outerHTML='<div class=&quot;img-missing&quot;>This image link isn’t loading. Tap ✎ to replace it.</div>'" />` : `<div class="img-missing">Loading…</div>`}${listTools("vision:board", item, i, items.length)}${item.caption ? `<figcaption>${e(item.caption)}</figcaption>` : ""}</figure>`;
    }).join("");
    return `
      <section class="content-card" style="margin-top:18px">
        <div class="card-header"><div><p class="section-kicker">VISION BOARD</p><h3 class="card-title">See the life you're building</h3></div><button class="btn btn-primary btn-small" data-action="vb-add" type="button">＋ Add image</button></div>
        ${items.length ? `<div class="vboard">${tiles}</div>` : `<button class="vb-empty" data-action="vb-add" type="button" style="width:100%;margin-top:12px;background:transparent;font:inherit;cursor:pointer"><span>✦<br /><b>Start your vision board</b><br />Upload photos or paste image links from Pinterest, Canva or the web.</span></button>`}
      </section>`;
  }

  // ---------- Print builders ----------
  const PR_BOX = done => `<span class="pr-box ${done ? "on" : ""}">${done ? "✓" : ""}</span>`;
  const prLines = n => `<div class="pr-lines" style="--n:${n}"></div>`;
  function goalBlock(goal, blank) {
    if (blank) return `<div class="pr-goal"><h3>Goal: <span class="pr-fill"></span></h3><div class="pr-grid2"><div><h4>Why it matters</h4>${prLines(2)}</div><div><h4>Measure of success</h4>${prLines(2)}</div></div><div class="pr-grid2"><div><h4>Deadline</h4>${prLines(1)}</div><div><h4>Next best action</h4>${prLines(1)}</div></div><h4>Action steps</h4>${Array.from({ length: 7 }, () => `<div class="pr-check">${PR_BOX(false)}<span class="pr-fill"></span><small>Q__ · due ____</small></div>`).join("")}</div>`;
    const steps = goalSteps(goal).slice().sort((x, y) => String(x.quarter || "Q9").localeCompare(String(y.quarter || "Q9")) || String(x.due || "9").localeCompare(String(y.due || "9")));
    return `<div class="pr-goal"><h3>${e(goal.title)} <small>${e(goal.category)}${goal.area ? " · " + e(goal.area) : ""} · ${goalProgress(goal)}% · due ${e(formatDate(goal.deadline))}</small></h3>
      <div class="pr-bar"><i style="width:${goalProgress(goal)}%"></i></div>
      ${goal.why ? `<p><b>Why:</b> ${e(goal.why)}</p>` : ""}${goal.measure ? `<p><b>Measure:</b> ${e(goal.measure)}</p>` : ""}
      ${steps.length ? `<h4>Action steps</h4>${steps.map(s => `<div class="pr-check">${PR_BOX(s.done)}<span>${e(s.title)}</span><small>${[s.quarter, s.due ? formatDate(s.due).replace(/, \d{4}$/, "") : ""].filter(Boolean).map(e).join(" · ")}</small></div>`).join("")}` : goal.nextAction ? `<p><b>Next:</b> ${e(goal.nextAction)}</p>` : ""}
    </div>`;
  }
  function goalsPrintHtml(goals, blank, title = "Goals & action plans") {
    if (blank) return `<h1 class="pr-title">${e(title)}</h1>${[0, 1].map(() => goalBlock(null, true)).join("")}`;
    return `<h1 class="pr-title">${e(title)}</h1>${goals.map(g => goalBlock(g, false)).join("") || "<p>No goals yet.</p>"}`;
  }
  function focusPrintHtml(route, blank) {
    const key = route === "habits" ? "selfcare" : route;
    const cfg = focusData(key);
    const area = focusConfig[key].area || "";
    const goals = state.goals.filter(g => g.category === cfg.category && (area ? g.area === area : !(key === "wellness" && g.area)) && !goalDone(g));
    const ms = state.milestones[key] || [];
    const parts = [`<h1 class="pr-title">${e(cfg.title)}</h1>${cfg.subtitle ? `<p class="pr-lead">${e(cfg.subtitle)}</p>` : ""}`];
    if (key === "fitness") parts.push(fitnessPrint(blank));
    if (key === "nutrition") parts.push(nutritionPrint(blank));
    if (key === "selfcare") parts.push(habitsPrint(blank));
    parts.push(`<h2 class="pr-sub">Focus</h2><div class="pr-grid3">${(blank ? [1, 2, 3].map(n => ({ title: "", copy: "" })) : cfg.cards).map((c, i) => `<div class="pr-card"><h4>Focus ${i + 1}${c.title ? `: ${e(c.title)}` : ""}</h4>${c.copy ? `<p>${e(c.copy)}</p>` : prLines(3)}</div>`).join("")}</div>`);
    parts.push(`<h2 class="pr-sub">Goals</h2>${blank ? goalBlock(null, true) : goals.map(g => goalBlock(g, false)).join("") || "<p>No goals yet.</p>"}`);
    parts.push(`<h2 class="pr-sub">Milestones</h2>${blank ? Array.from({ length: 5 }, () => `<div class="pr-check">${PR_BOX(false)}<span class="pr-fill"></span></div>`).join("") : ms.map(m => `<div class="pr-check">${PR_BOX(m.done)}<span>${e(m.title)}</span></div>`).join("") || "<p>No milestones yet.</p>"}`);
    return parts.join("");
  }
  function fitnessPrint(blank) {
    const wk = healthWeekData(healthWeekStart());
    return `<h2 class="pr-sub">Workout plan · week of ${e(longDate(wk.days[0]))}</h2><table class="pr-table"><thead><tr><th>Day</th><th>Workout</th><th>Exercises</th><th>Min</th><th>Done</th></tr></thead><tbody>${wk.workouts.map(({ key, w }) => `<tr><td><b>${e(shortDay(key))} ${parseDateKey(key).getDate()}</b></td><td>${blank || !w ? "" : e(w.type || "")}${!blank && w?.time ? `<br /><small>${e(fmtWorkoutTime(w.time))}</small>` : ""}</td><td>${blank || !w ? "" : (w.exercises || []).map(x => `${e(x.name)}${x.sets ? ` ${e(x.sets)}×${e(x.reps)}` : ""}${x.weight ? ` @ ${e(x.weight)}` : ""}`).join("<br />")}${!blank && w?.notes ? `<br /><small>${e(w.notes)}</small>` : ""}</td><td>${blank || !w ? "" : e(w.mins || "")}</td><td>${PR_BOX(!blank && w?.done)}</td></tr>`).join("")}</tbody></table><p class="pr-lead">Weekly goal: ${blank ? "____ workouts · ____ minutes" : `${e(wk.goal.workouts)} workouts · ${e(wk.goal.minutes)} minutes`}</p>`;
  }
  function nutritionPrint(blank) {
    const wk = healthWeekData(healthWeekStart());
    return `<h2 class="pr-sub">Meal plan · week of ${e(longDate(wk.days[0]))}</h2><table class="pr-table"><thead><tr><th>Day</th>${HEALTH_SLOTS.map(([, l]) => `<th>${l}</th>`).join("")}</tr></thead><tbody>${wk.meals.map(({ key, m }) => `<tr><td><b>${e(shortDay(key))} ${parseDateKey(key).getDate()}</b>${!blank && m?.prep ? "<br /><small>🍱 prep</small>" : ""}</td>${HEALTH_SLOTS.map(([s]) => `<td>${blank || !m ? "" : e(m[s] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <h2 class="pr-sub">Grocery list</h2><div class="pr-cols2">${blank || !wk.grocery.length ? Array.from({ length: 16 }, () => `<div class="pr-check">${PR_BOX(false)}<span class="pr-fill"></span></div>`).join("") : wk.grocery.map(g => `<div class="pr-check">${PR_BOX(g.done)}<span>${e(g.t)}</span></div>`).join("")}</div>`;
  }
  function habitsPrint(blank) {
    const habits = state.habits;
    return `<h2 class="pr-sub">Habit tracker</h2><table class="pr-table pr-habits"><thead><tr><th>Habit</th>${DAYS.map(d => `<th>${e(d)}</th>`).join("")}</tr></thead><tbody>${(habits.length ? habits : [{ name: "" }, { name: "" }, { name: "" }]).map(h => `<tr><td>${blank && !habits.length ? "" : `<b>${e(h.name)}</b>${h.mini ? `<br /><small>${e(h.mini)}</small>` : ""}`}</td>${DAYS.map((d, i) => `<td class="c">${PR_BOX(!blank && h.log && D.habitDone(h, shiftKey(shiftKey(toDateKey(new Date()), -weekdayIndexMon(toDateKey(new Date()))), i)))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  function visionPrintHtml(blank) {
    const cards = visionCards().map(v => `<div class="pr-card"><h4>${e(v.icon || "")} ${e(v.area || "Intention")}</h4>${blank ? prLines(3) : `<p><b>${e(v.title)}</b></p>${v.intention ? `<p>${e(v.intention)}</p>` : ""}`}</div>`).join("");
    const board = (state.visionBoard || []).map(item => { const url = imgUrl(item.src); return url ? `<figure class="pr-photo"><img src="${e(url)}" alt="" />${item.caption ? `<figcaption>${e(item.caption)}</figcaption>` : ""}</figure>` : ""; }).join("");
    return `<h1 class="pr-title">My 2027 vision</h1>
      <div class="pr-quote"><h4>My word for 2027</h4>${blank ? prLines(1) : `<p class="pr-word">${e(state.profile.theme)}</p><p>${e(state.profile.visionStatement)}</p>`}</div>
      <div class="pr-grid2">${cards}</div>
      <h2 class="pr-sub pr-break">Vision board</h2>${blank || !board ? `<div class="pr-board-blank">${Array.from({ length: 6 }, () => "<div></div>").join("")}</div>` : `<div class="pr-board">${board}</div>`}`;
  }
  function moneyPrintHtml(blank) {
    const goals = state.goals.filter(g => g.category === "Money & Savings" && !goalDone(g));
    const today = new Date(); const rows = [];
    if (!blank) for (let i = 0; i < 31; i++) { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i); const k = toDateKey(d); (moneyOnDate(k) || []).forEach(r => rows.push({ k, ...r })); }
    return `<h1 class="pr-title">Finances</h1>
      <h2 class="pr-sub">Next 30 days</h2>${blank ? `<table class="pr-table"><thead><tr><th>Date</th><th>Bill / income</th><th>Amount</th><th>Paid</th></tr></thead><tbody>${Array.from({ length: 12 }, () => `<tr><td></td><td></td><td></td><td>${PR_BOX(false)}</td></tr>`).join("")}</tbody></table>` : `<table class="pr-table"><thead><tr><th>Date</th><th>Bill / income</th><th>Amount</th><th>Done</th></tr></thead><tbody>${rows.map(r => `<tr><td>${e(shortDay(r.k))} ${parseDateKey(r.k).getDate()}</td><td>${e(r.name)}<br /><small>${e(r.label || "")}</small></td><td>${e(r.amountText || "")}</td><td>${PR_BOX(r.done)}</td></tr>`).join("") || `<tr><td colspan="4">Set your balances in Finances to see bills here.</td></tr>`}</tbody></table>`}
      <h2 class="pr-sub">Money goals</h2>${blank ? goalBlock(null, true) : goals.map(g => goalBlock(g, false)).join("") || "<p>No goals yet.</p>"}`;
  }

  function weekPrintHtml(blank) {
    const start = weekKey || mondayOf(toDateKey(new Date()));
    const days = weekRange(start);
    const rec = weekRecord(start);
    const todayKey = toDateKey(new Date());
    const dayCells = days.map(key => {
      const d = collectDay(key, todayKey, true);
      const items = blank ? [] : [
        ...(d.workout ? [`${PR_BOX(d.workout.done)} 💪 ${e(workoutLabel(d.workout))}`] : []),
        ...d.events.map(ev => `${ev.time ? `<b>${e(formatEventTime(ev.time))}</b> ` : ""}${e(ev.title)}`),
        ...d.deadlines.map(g => `🏁 ${e(g.title)}`),
        ...d.steps.filter(x => !x.late).map(({ step }) => `${PR_BOX(step.done)} ${e(step.title)}`),
        ...d.bills.map(r => `◈ ${e(r.name)}`),
        ...d.orders.map(o => `🧾 ${e(o.item || "Order")}`),
        ...d.posts.map(p => `✎ ${e(p.title)}`)
      ];
      return `<div class="pr-wkday"><h4>${e(shortDay(key))} ${parseDateKey(key).getDate()}</h4>${items.map(x => `<div class="pr-wkitem">${x}</div>`).join("")}${blank || items.length < 6 ? prLines(Math.max(2, 6 - items.length)) : ""}</div>`;
    }).join("");
    const todos = blank ? Array.from({ length: 6 }, () => `<div class="pr-check">${PR_BOX(false)}<span class="pr-fill"></span></div>`).join("") : (rec.todos.map(t => `<div class="pr-check">${PR_BOX(t.done)}<span>${e(t.title)}</span></div>`).join("") || Array.from({ length: 4 }, () => `<div class="pr-check">${PR_BOX(false)}<span class="pr-fill"></span></div>`).join(""));
    return `<h1 class="pr-title">Week of ${e(weekLabel(start))}</h1>
      <div class="pr-wkgrid">${dayCells}<div class="pr-wkday"><h4>Notes</h4>${prLines(6)}</div></div>
      <div class="pr-grid2" style="margin-top:10pt">
        <div><h3>Weekly Top 3</h3>${[0, 1, 2].map(i => `<div class="pr-pri"><b>${i + 1}</b>${blank || !rec.top3[i] ? `<span class="pr-fill"></span>` : `<span>${PR_BOX(rec.top3done[i])} ${e(rec.top3[i])}</span>`}</div>`).join("")}
          <h3>Weekly to-do</h3>${todos}</div>
        <div><h3>Weekly review</h3>${[["wins", "Wins"], ["lessons", "Lessons"], ["next", "Next week's focus"]].map(([k, l]) => `<h4>${l}</h4>${blank || !String(rec[k] || "").trim() ? prLines(3) : `<p class="pr-answer">${e(rec[k]).replace(/\n/g, "<br />")}</p>`}`).join("")}</div>
      </div>`;
  }
  function dayPrintHtml(blank) {
    const key = dayKey || toDateKey(new Date());
    const d = collectDay(key, toDateKey(new Date()), true);
    const rec = dayRecord(key);
    const items = blank ? [] : [
      ...d.events.map(ev => `${ev.time ? `<b>${e(formatEventTime(ev.time))}</b> ` : ""}${e(ev.title)}`),
      ...d.deadlines.map(g => `🏁 ${e(g.title)}`),
      ...d.steps.filter(x => !x.late).map(({ step }) => `${PR_BOX(step.done)} ${e(step.title)}`),
      ...d.bills.map(r => `◈ ${e(r.name)}`),
      ...d.orders.map(o => `🧾 ${e(o.item || "Order")}`),
      ...d.posts.map(p => `✎ ${e(p.title)}`)
    ];
    const todos = blank ? Array.from({ length: 6 }, () => `<div class="pr-check">${PR_BOX(false)}<span class="pr-fill"></span></div>`).join("") : (rec.todos.map(t => `<div class="pr-check">${PR_BOX(t.done)}<span>${e(t.title)}</span></div>`).join("") || prLines(4));
    const longText = (label, value) => `<div><h3>${label}</h3>${blank || !String(value || "").trim() ? prLines(3) : `<p class="pr-answer">${e(value).replace(/\n/g, "<br />")}</p>`}</div>`;
    return `<h1 class="pr-title">${e(parseDateKey(key).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }))}</h1>
      <div class="pr-grid2">
        <div><h3>Top 3</h3>${[0, 1, 2].map(i => `<div class="pr-pri"><b>${i + 1}</b>${blank || !rec.top3[i] ? `<span class="pr-fill"></span>` : `<span>${PR_BOX(rec.top3done[i])} ${e(rec.top3[i])}</span>`}</div>`).join("")}
          <h3>To-do</h3>${todos}</div>
        <div><h3>Schedule and due</h3>${items.map(x => `<div class="pr-wkitem">${x}</div>`).join("") || prLines(6)}</div>
      </div>
      <div class="pr-grid2" style="margin-top:10pt">${longText("Notes", rec.notes)}${longText("Win of the day", rec.win)}</div>
      <div class="pr-grid2">${longText("Gratitude", rec.gratitude)}${longText("Tomorrow", rec.tomorrow)}</div>`;
  }

  function monthPrintHtml(blank) {
    const first = new Date(calendarYear, calendarMonth, 1, 12);
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0, 12).getDate();
    const todayKeyValue = toDateKey(new Date());
    const cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push("");
    for (let day = 1; day <= daysInMonth; day++) {
      const key = toDateKey(new Date(calendarYear, calendarMonth, day, 12));
      let body = "";
      if (!blank) {
        const d = collectDay(key, todayKeyValue, true);
        const lines = [
          ...d.events.map(ev => e(ev.title)),
          ...d.deadlines.map(g => `🏁 ${e(g.title)}`),
          ...d.steps.filter(x => !x.late).map(({ step }) => e(step.title)),
          ...d.bills.map(r => `◈ ${e(r.name)}`)
        ];
        body = lines.slice(0, 4).map(x => `<div class="pr-wkitem" style="font-size:8pt">${x}</div>`).join("") + (lines.length > 4 ? `<div style="font-size:8pt">+${lines.length - 4} more</div>` : "");
      }
      cells.push(`<div style="border:0.5pt solid #d9b8c4;min-height:70pt;padding:3pt;vertical-align:top"><b>${day}</b>${body}</div>`);
    }
    while (cells.length % 7) cells.push("");
    const head = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<div style="text-align:center;font-weight:bold;padding:3pt">${d}</div>`).join("");
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7).join(""));
    return `<h1 class="pr-title">${e(first.toLocaleDateString("en-US", { month: "long", year: "numeric" }))}</h1>
      <div style="display:grid;grid-template-columns:repeat(7,1fr)">${head}${cells.join("")}</div>
      <h3 style="margin-top:10pt">Month notes</h3>${prLines(6)}`;
  }

  function listsPrintHtml(blank) {
    const statusLabel = { want: "Want to", doing: "In progress", done: "Done" };
    return `<h1 class="pr-title">My lists</h1>${allLists().map(list => `<h3>${e(list.name)}</h3>${blank ? prLines(8) : (list.items.map(i => `<div class="pr-check">${PR_BOX(i.status === "done")}<span>${e(i.title)}${i.rating ? ` · ${"★".repeat(i.rating)}` : ""}${i.notes ? ` — ${e(i.notes)}` : ""} <i>(${statusLabel[i.status] || ""})</i></span></div>`).join("") || prLines(3))}`).join("")}`;
  }

  function tripPrintHtml(trip, blank) {
    const dates = trip.start ? `${trip.start}${trip.end && trip.end !== trip.start ? ` to ${trip.end}` : ""}` : "";
    const sec = (title, rows, render) => `<h3>${title}</h3>${blank ? prLines(4) : (rows.length ? rows.map(render).join("") : prLines(2))}`;
    const spent = trip.bookings.reduce((s, b) => s + (Number(b.cost) || 0), 0) + trip.expenses.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const itinerary = [...trip.itinerary].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    return `<h1 class="pr-title">${e(trip.name)}</h1>
      <p class="pr-answer">${e([trip.place, dates].filter(Boolean).join(" · "))}</p>
      <div class="pr-grid2">
        <div>${sec("Itinerary", itinerary, r => `<div class="pr-wkitem"><b>${e(r.date)}${r.time ? ` ${e(r.time)}` : ""}</b> ${e(r.text)}</div>`)}</div>
        <div>${sec("Packing list", trip.packing, r => `<div class="pr-check">${PR_BOX(r.packed)}<span>${e(r.item)}</span></div>`)}</div>
      </div>
      <div class="pr-grid2" style="margin-top:10pt">
        <div>${sec("Bookings", trip.bookings, r => `<div class="pr-wkitem"><b>${e(r.type)}</b> ${e(r.provider || "")}${r.confirmation ? ` · Conf. ${e(r.confirmation)}` : ""}${r.cost ? ` · $${Number(r.cost).toFixed(2)}` : ""}</div>`)}</div>
        <div><h3>Budget</h3><p class="pr-answer">Planned $${Number(trip.budget || 0).toFixed(2)} · Spent $${spent.toFixed(2)}</p>${sec("Spending", trip.expenses, r => `<div class="pr-wkitem">${e(r.text)} — $${Number(r.amount || 0).toFixed(2)}</div>`)}</div>
      </div>
      <h3 style="margin-top:10pt">Journal</h3>${blank ? prLines(8) : (trip.journal.map(r => `<p class="pr-answer"><b>${e(r.date)}</b> ${e(r.text)}</p>`).join("") || prLines(4))}`;
  }

  function ninetyPrintHtml(blank) {
    const n = state.ninetyDay;
    const ans = (v, lines = 2) => blank || !String(v || "").trim() ? prLines(lines) : `<p class="pr-answer">${e(v)}</p>`;
    const phases = Object.entries(SPRINT_PHASES).map(([key, meta]) => {
      const ph = n.phases[key];
      return `<div class="pr-goal"><h3>${e(meta.title)} <small>${e(meta.range)}</small></h3>
        <div class="pr-grid3"><div><h4>Focus</h4>${ans(ph.focus)}</div><div><h4>Milestone</h4>${ans(ph.milestone)}</div><div><h4>Success looks like</h4>${ans(ph.success)}</div></div>
        <h4>Actions</h4>${blank ? Array.from({ length: 5 }, () => `<div class="pr-check">${PR_BOX(false)}<span class="pr-fill"></span></div>`).join("") : ph.actions.map(x => `<div class="pr-check">${PR_BOX(x.done)}<span>${e(x.title)}</span></div>`).join("") || "<p>No actions yet.</p>"}</div>`;
    }).join("");
    const weeks = n.weeks.map((w, i) => `<tr><td><b>Week ${i + 1}</b></td><td>${blank ? "" : e(w.focus || "")}</td><td>${blank ? "" : e(w.win || "")}</td><td class="c">${PR_BOX(!blank && w.done)}</td></tr>`).join("");
    return `<h1 class="pr-title">30·60·90 plan${blank ? "" : ` · ${e(n.cycleName)}`}</h1>
      <div class="pr-grid2"><div><h4>Vision for this cycle</h4>${ans(n.vision, 3)}</div><div><h4>Why it matters</h4>${ans(n.why, 3)}</div><div><h4>Reward</h4>${ans(n.reward)}</div><div><h4>Accountability</h4>${ans(n.accountability)}</div></div>
      ${blank ? `<p class="pr-lead">Start date: ____________</p>` : `<p class="pr-lead">Starts ${e(formatDate(n.startDate))}</p>`}
      <h2 class="pr-sub">Phases</h2>${phases}
      <h2 class="pr-sub pr-break">12 weekly check-ins</h2><table class="pr-table"><thead><tr><th>Week</th><th>Focus</th><th>Win or lesson</th><th>Done</th></tr></thead><tbody>${weeks}</tbody></table>`;
  }
  function reviewPrintHtml(blank) {
    const review = state.reflections.review || {};
    const prompts = [["proud", "What I am most proud of"], ["changed", "How I changed this year"], ["released", "What I finally released"], ["carried", "What I want to carry into 2028"]];
    const completed = state.goals.filter(goalDone).length;
    const ms = Object.values(state.milestones).flat();
    return `<h1 class="pr-title">My 2027 reflection</h1>
      ${blank ? "" : `<div class="pr-grid3"><div class="pr-card"><h4>Goals completed</h4><p class="pr-word">${completed} / ${state.goals.length}</p></div><div class="pr-card"><h4>Milestones reached</h4><p class="pr-word">${ms.filter(m => m.done).length} / ${ms.length}</p></div><div class="pr-card"><h4>Year word</h4><p class="pr-word">${e(state.profile.theme)}</p></div></div>`}
      ${prompts.map(([k, l], i) => `<div class="pr-prompt"><h4>${i + 1}. ${e(l)}</h4>${blank || !String(review[k] || "").trim() ? prLines(5) : `<p class="pr-answer">${e(review[k]).replace(/\n/g, "<br />")}</p>`}</div>`).join("")}`;
  }

  function printCurrentPage() {
    const r = currentRoute;
    if (r === "monthly" || r === "quarterly") {
      const kind = r === "monthly" ? "m" : "q";
      const info = reflectPrintParts(kind);
      openPrint({ title: `${info.label}`, parts: [["plan", "Plan"], ["reflect", "Reflect"], ["both", "Plan and Reflect"]], defaultPart: info.tab, build: (blank, part) => reflectPrintHtml(kind, blank, part) });
      return;
    }
    if (r === "goals") {
      if (goalDetailId && state.goals.some(g => g.id === goalDetailId)) { const g = state.goals.find(x => x.id === goalDetailId); openPrint({ title: "this goal", build: blank => goalsPrintHtml([g], blank, g.title) }); return; }
      openPrint({ title: "goals", choices: { label: "Which goals", options: [["active", "Active goals"], ["filter", goalFilter === "All" ? "All goals (incl. complete)" : `Only ${goalFilter}`]] }, build: (blank, part, choice) => {
        let list = state.goals.filter(g => choice === "filter" ? (goalFilter === "All" ? true : goalFilter === "Brands" ? BRANDS.includes(g.category) : g.category === goalFilter) : !goalDone(g));
        return goalsPrintHtml(list, blank);
      } });
      return;
    }
    if (r === "vision") { openPrint({ title: "your 2027 vision", build: blank => visionPrintHtml(blank) }); return; }
    if (r === "money") { openPrint({ title: "Finances", build: blank => moneyPrintHtml(blank) }); return; }
    if (r === "fitness" || r === "nutrition") {
      openPrint({ title: r === "fitness" ? "Fitness" : "Nutrition", parts: [["planner", r === "fitness" ? "Just the weekly workout planner" : "Just the weekly meal planner + grocery list"], ["page", "Whole page (planner, focus, goals, milestones)"]], build: (blank, part) => part === "planner" ? `<h1 class="pr-title">${r === "fitness" ? "Weekly workout planner" : "Weekly meal planner"}</h1>${r === "fitness" ? fitnessPrint(blank) : nutritionPrint(blank)}` : focusPrintHtml(r, blank) });
      return;
    }
    if (r === "today" && todayMode === "week") { openPrint({ title: "this week", build: blank => weekPrintHtml(blank) }); return; }
    if (r === "today" && todayMode === "day") { openPrint({ title: "this day", build: blank => dayPrintHtml(blank) }); return; }
    if (r === "calendar") { openPrint({ title: "this month", build: blank => monthPrintHtml(blank) }); return; }
    if (r === "lists") { openPrint({ title: "my lists", build: blank => listsPrintHtml(blank) }); return; }
    if (r === "travel") {
      const trips = allTrips();
      if (!trips.length) { showToast("Add a trip first, then you can print it"); return; }
      openPrint({ title: "trip", choices: { label: "Which trip", options: trips.map(t => [t.id, t.name]) }, build: (blank, part, choice) => tripPrintHtml(trips.find(t => t.id === choice) || trips[0], blank) });
      return;
    }
    if (r === "ninety") { openPrint({ title: "your 30·60·90 plan", build: blank => ninetyPrintHtml(blank) }); return; }
    if (r === "review") { openPrint({ title: "your 2027 reflection", build: blank => reviewPrintHtml(blank) }); return; }
    if (focusConfig[r === "habits" ? "selfcare" : r]) { openPrint({ title: focusData(r === "habits" ? "selfcare" : r).title.replace(/\s[^\w\s&]+$/u, ""), build: blank => focusPrintHtml(r, blank) }); return; }
    showToast("This page doesn't print yet");
  }

  // ---------- Satisfaction wheel ----------
  function wheelPeriods() {
    const y = planYear();
    const list = [];
    MONTHS.forEach((m, i) => list.push({ key: `${y}-${m}`, label: `${m} ${y}`, kind: "month", order: `${y}-${String(i + 1).padStart(2, "0")}-a` }));
    QUARTERS.forEach((q, i) => list.push({ key: `${y}-${q}`, label: `${q} ${y}`, kind: "quarter", order: `${y}-${String(i * 3 + 3).padStart(2, "0")}-b` }));
    Object.keys(state.wheel || {}).forEach(key => {
      if (list.some(p => p.key === key)) return;
      const [yy, part] = key.split("-");
      const mi = MONTHS.indexOf(part), qi = QUARTERS.indexOf(part);
      list.push({ key, label: `${part} ${yy}`, kind: qi >= 0 ? "quarter" : "month", order: `${yy}-${String(mi >= 0 ? mi + 1 : qi * 3 + 3).padStart(2, "0")}-${qi >= 0 ? "b" : "a"}` });
    });
    return list.sort((x, z) => x.order.localeCompare(z.order));
  }
  function wheelRated(key) { const w = state.wheel?.[key]; return Boolean(w && WHEEL_AREAS.some(area => Number(w.scores?.[area.key]) > 0)); }
  function wheelSection(key, label) {
    const rec = state.wheel?.[key] || { scores: {} };
    const periods = wheelPeriods().filter(p => p.key !== key && wheelRated(p.key));
    const here = wheelPeriods().find(p => p.key === key);
    const earlier = periods.filter(p => here && p.order < here.order);
    let cmp = wheelCompare[key];
    if (cmp === undefined) cmp = earlier.length ? earlier[earlier.length - 1].key : "";
    if (cmp && !wheelRated(cmp)) cmp = "";
    const cmpScores = cmp ? state.wheel[cmp].scores : null;
    const avg = wheelAverage(rec.scores);
    const cmpAvg = cmpScores ? wheelAverage(cmpScores) : 0;
    const sliders = WHEEL_AREAS.map(area => {
      const v = Number(rec.scores?.[area.key]) || 0;
      return `<label class="wheel-row" style="--area:${area.color}"><span class="wheel-name">${e(area.label)}</span><input type="range" min="0" max="10" step="1" value="${v}" data-wheel="${e(key)}" data-area="${area.key}" aria-label="${e(area.label)} satisfaction, 1 to 10" /><output data-wheel-out="${area.key}">${v || "–"}</output></label>`;
    }).join("");
    const history = periods.map(p => `<button class="wheel-hist ${p.key === cmp ? "active" : ""}" data-action="wheel-compare" data-key="${e(key)}" data-v="${e(p.key)}" type="button" title="Compare with ${e(p.label)}">${wheelSvg(state.wheel[p.key].scores, { size: 84, labels: false })}<span>${e(p.label)}</span><small>avg ${wheelAverage(state.wheel[p.key].scores)}</small></button>`).join("");
    return `
      <section class="content-card wheel-card" style="margin-top:18px">
        <div class="card-header"><div><p class="section-kicker">${e(label.toUpperCase())} · SATISFACTION WHEEL</p><h3 class="card-title">How full does each area feel?</h3><p class="card-subtitle">Rate each area from 1 to 10. Slide to 0 to leave one unrated.</p></div><span class="soft-chip" data-wheel-avg>${avg ? `Average ${avg}` : "Not rated yet"}</span></div>
        <div class="wheel-layout">
          <div class="wheel-figure" data-wheel-fig="${e(key)}">${wheelSvg(rec.scores, { compare: cmpScores, title: `Satisfaction wheel for ${label}` })}</div>
          <div class="wheel-inputs">${sliders}
            <div class="wheel-compare-row"><label class="form-label" for="wheel-cmp">Compare with</label><select id="wheel-cmp" class="select-control" data-wheel-compare="${e(key)}"><option value="">Nothing</option>${periods.map(p => `<option value="${e(p.key)}" ${p.key === cmp ? "selected" : ""}>${e(p.label)}</option>`).join("")}</select></div>
            ${cmpScores ? `<p class="habit-footnote">Dashed line = ${e(periods.find(p => p.key === cmp)?.label || "")} (average ${cmpAvg}).</p>` : ""}
          </div>
        </div>
        ${history ? `<div class="wheel-history"><p class="section-kicker">YOUR HISTORY · TAP ONE TO COMPARE</p><div class="wheel-hist-row">${history}</div></div>` : ""}
      </section>`;
  }

  function renderMonthly() {
    const record = monthlyRecord();
    const prompts = [
      ["money", "My money win"], ["career", "My career or business win"],
      ["life", "The best life moment"], ["joy", "Something that made me happy"],
      ["hard", "What felt hard"], ["release", "What I am letting go"],
      ["next", "One priority for next month"], ["support", "What support would help"]
    ];
    const fields = prompts.map(([key, label]) => `
      <div class="reset-field"><label for="monthly-${key}">${e(label)}</label><textarea id="monthly-${key}" data-reflection="monthly" data-month="${e(selectedMonth)}" data-field="${e(key)}" placeholder="Write a sentence, a paragraph, or one honest word…">${e(record[key] || "")}</textarea></div>`).join("");

    return `
      <section class="page">
        ${pageIntro("NO GUILT, JUST A RESET", "Monthly reflection ☾", "Come back every month, even after a messy one. Keep what worked and change what did not.", `<select class="select-control month-select" id="month-select" aria-label="Choose month">${MONTHS.map(month => `<option value="${month}" ${month === selectedMonth ? "selected" : ""}>${month} 2027</option>`).join("")}</select>`)}
        <section class="reset-card">
          <div class="reset-head"><div><p class="section-kicker">${e(selectedMonth.toUpperCase())} 2027</p><h3 class="card-title">Your little reset</h3></div><span class="soft-chip">A reset, not a report card</span></div>
          <div class="reset-grid">${fields}</div>
        </section>
        ${wheelSection(`${planYear()}-${selectedMonth}`, `${selectedMonth} ${planYear()}`)}
        <section class="content-card" style="margin-top:18px">
          <div class="card-header"><div><p class="section-kicker">${e(selectedMonth.toUpperCase())} · APPLE PENCIL</p><h3 class="card-title">Write your reset by hand</h3></div></div>
          ${inkBlock("monthly:" + planYear() + "-" + selectedMonth)}
        </section>
      </section>`;
  }

  function renderQuarterly() {
    if (!wheelQuarter) wheelQuarter = currentQuarter();
    const wq = wheelQuarter;
    const dates = { Q1: "January to March", Q2: "April to June", Q3: "July to September", Q4: "October to December" };
    const cards = Object.entries(state.quarters).map(([quarter, tasks]) => {
      const done = tasks.filter(task => task.done).length;
      const reflection = state.reflections.quarterly[quarter] || { win: "", lesson: "", next: "" };
      return `
        <article class="quarter-card">
          <div class="card-header"><div><h3>${quarter}</h3><p>${dates[quarter]}</p></div><span class="soft-chip">${done}/${tasks.length} priorities</span></div>
          <div class="quarter-list">${tasks.map((task, index) => `<div class="quarter-row"><label><input type="checkbox" data-action="toggle-quarter-task" data-quarter="${quarter}" data-id="${e(task.id)}" ${task.done ? "checked" : ""} /><span>${e(task.title)}</span></label>${listTools(`quarters:${quarter}`, task, index, tasks.length)}</div>`).join("")}</div>
          <button class="btn btn-soft btn-small" data-action="li-add" data-list="quarters:${quarter}" type="button" style="margin-top:8px">＋ Add priority</button>
          <div class="settings-row" style="margin-top:18px"><label class="form-label" for="${quarter}-win">Biggest win</label><textarea id="${quarter}-win" class="textarea-control" data-reflection="quarterly" data-quarter="${quarter}" data-field="win" placeholder="What worked?">${e(reflection.win || "")}</textarea></div>
          <div class="settings-row"><label class="form-label" for="${quarter}-next">Next-quarter adjustment</label><textarea id="${quarter}-next" class="textarea-control" data-reflection="quarterly" data-quarter="${quarter}" data-field="next" placeholder="What will you change?">${e(reflection.next || "")}</textarea></div>
        </article>`;
    }).join("");

    return `
      <section class="page">
        ${pageIntro("ZOOM OUT WITHOUT JUDGMENT", "Quarterly reflection ✺", "Review the season, keep the useful lessons, and choose a smaller number of priorities for what comes next.")}
        <div class="quarter-grid">${cards}</div>
        <div class="filter-row" style="margin-top:18px">${QUARTERS.map(q => `<button class="filter-button ${wq === q ? "active" : ""}" data-action="wheel-quarter" data-quarter="${q}" type="button">${q} wheel</button>`).join("")}</div>
        ${wheelSection(`${planYear()}-${wq}`, `${wq} ${planYear()}`)}
        <section class="content-card" style="margin-top:18px">
          <div class="card-header"><div><p class="section-kicker">APPLE PENCIL</p><h3 class="card-title">Write your quarterly reset by hand</h3></div>
            <div class="filter-row">${QUARTERS.map(q => `<button class="filter-button ${inkQuarter === q ? "active" : ""}" data-action="ink-quarter" data-quarter="${q}" type="button">${q}</button>`).join("")}</div></div>
          ${inkBlock("quarterly:" + planYear() + "-" + inkQuarter)}
        </section>
      </section>`;
  }



  function renderReview() {
    const completedGoals = state.goals.filter(goalDone).length;
    const savings = state.funds.reduce((sum, fund) => sum + fundSaved(fund), 0);
    const habitChecks = state.habits.reduce((sum, habit) => sum + Object.keys(habit.log || {}).length, 0);
    const milestones = Object.values(state.milestones).flat();
    const completedMilestones = milestones.filter(item => item.done).length;
    const review = state.reflections.review;
    const prompts = [
      ["proud", "What I am most proud of"],
      ["changed", "How I changed this year"],
      ["released", "What I finally released"],
      ["carried", "What I want to carry into 2028"]
    ];

    return `
      <section class="page">
        ${pageIntro("HONOR THE WHOLE STORY", "Your 2027 reflection ❀", "Celebrate more than finished tasks. Notice the courage, boundaries, learning, and joy that shaped the year.", `<button class="btn btn-secondary" data-action="print-page" type="button">🖨 Print</button>`)}
        <div class="review-grid">
          <article class="review-card"><p class="metric-label">Goals completed</p><span class="review-number">${completedGoals}</span><p>Out of ${state.goals.length} tracked goals</p></article>
          <article class="review-card"><p class="metric-label">Savings recorded</p><span class="review-number">${e(money(savings))}</span><p>Across ${state.funds.length} funds</p></article>
          <article class="review-card"><p class="metric-label">Habit check-ins</p><span class="review-number">${habitChecks}</span><p>Moments you chose to show up</p></article>
          <article class="review-card"><p class="metric-label">Milestones reached</p><span class="review-number">${completedMilestones}</span><p>Out of ${milestones.length} visible milestones</p></article>
          <article class="review-card"><p class="metric-label">Year word</p><span class="review-number" style="font-size:2.25rem">${e(state.profile.theme)}</span><p>${e(state.profile.affirmation)}</p></article>
          <article class="review-card"><p class="metric-label">Core intention</p><span class="review-number" style="font-size:2.25rem">Alignment</span><p>A life that feels like yours while you are living it</p></article>
        </div>
        <section class="reset-card review-prompts">
          <div class="reset-head"><div><p class="section-kicker">THE STORY BEHIND THE NUMBERS</p><h3 class="card-title">What the year taught you</h3></div></div>
          <div class="reset-grid">${prompts.map(([key, label]) => `<div class="reset-field"><label for="review-${key}">${e(label)}</label><textarea id="review-${key}" data-reflection="review" data-field="${key}" placeholder="Write what feels true…">${e(review[key] || "")}</textarea></div>`).join("")}</div>
        </section>
      </section>`;
  }

  function renderSettings() {
    return `
      <section class="page">
        ${pageIntro("MAKE THIS SPACE YOURS", "Settings & backup ⚙", "Choose the look you want and keep a portable copy of your plans.")}
        <div class="settings-grid">
          <section class="settings-card">
            <h3>Your preferences</h3><p>Change the appearance without changing your planner data.</p>
            <div class="settings-row"><label class="form-label" for="currency-select">Currency display</label><select id="currency-select" class="select-control" data-setting="currency"><option value="USD" ${state.settings.currency === "USD" ? "selected" : ""}>$ · USD</option><option value="EUR" ${state.settings.currency === "EUR" ? "selected" : ""}>€ · EUR</option><option value="GBP" ${state.settings.currency === "GBP" ? "selected" : ""}>£ · GBP</option><option value="CAD" ${state.settings.currency === "CAD" ? "selected" : ""}>$ · CAD</option></select></div>
            <div class="settings-row"><label class="form-label" for="sparkle-select">Sparkle level (this device)</label><select id="sparkle-select" class="select-control" data-sparkle><option value="full" ${sparkleLevel() === "full" ? "selected" : ""}>✨ Full glam</option><option value="subtle" ${sparkleLevel() === "subtle" ? "selected" : ""}>Subtle</option><option value="off" ${sparkleLevel() === "off" ? "selected" : ""}>Off</option></select><span class="form-hint">Colors follow your device's Light or Dark Mode automatically.</span></div>
          </section>
          <section class="settings-card">
            <h3>Your data, your rules</h3><p>Everything syncs to your private Mina HQ database, and only you can sign in to see it. A copy also stays on each device so the app opens fast and works offline.</p>
            <div class="button-row"><button class="btn btn-primary" data-action="export-backup" type="button">↓ Export backup</button><button class="btn btn-secondary" data-action="import-backup" type="button">↑ Restore backup</button></div>
            <div class="button-row" style="margin-top:10px"><button class="btn btn-soft" data-action="load-starter" type="button">Load original starter plan</button><button class="btn btn-danger" data-action="reset-data" type="button">Reset all data</button></div>
            <p class="privacy-note" style="margin-top:16px"><strong>Tip:</strong> Export a backup now and then. It downloads a file you can keep anywhere.</p>
          </section>
          <section class="settings-card">
            <h3>Bring your Vision Hub data</h3><p>Moving from the Vision Hub file? Open it, go to Settings & Backup, tap <b>Export backup</b>, then choose that file here. It replaces the starter plan in Mina HQ.</p>
            <div class="button-row"><button class="btn btn-primary" data-action="import-backup" type="button">↑ Choose Vision Hub backup</button>${legacyFound() ? `<button class="btn btn-soft" data-action="use-legacy" type="button">Use the Vision Hub data found in this browser</button>` : ""}</div>
          </section>
          <section class="settings-card">
            <h3>Etsy codes 🔑</h3><p>Unlock codes for Life HQ buyers. Make codes, copy the order message, mark sent and block shared codes.</p>
            ${(() => { const c = codesSummary(); return c ? `<div class="settings-row"><span class="form-label">Ready · Sent · Blocked</span><b>${c.ready} · ${c.sent} · ${c.blocked}</b></div>` : ""; })()}
            <div class="button-row"><button class="btn btn-primary" data-route="etsy" type="button">Open Etsy codes →</button></div>
          </section>
          ${settingsCalendarsCard()}
          ${settingsNotifyCard()}
          <section class="settings-card">
            <h3>Your account</h3><p>Signed in as <b>${e(signedInEmail)}</b>.</p>
            <div class="button-row"><button class="btn btn-secondary" data-action="change-password" type="button">Change password</button><button class="btn btn-danger" data-action="sign-out" type="button">Sign out</button></div>
          </section>
        </div>
        <section class="settings-card" style="margin-top:18px">
          <h3>How to use Mina HQ</h3><p>Start small and let the dashboard grow with your year.</p>
          <div class="focus-grid">
            <article class="focus-card"><p class="mini-label">Step 1</p><h3>Set the feeling</h3><p>Edit your year word, affirmation, and seven life-area intentions.</p></article>
            <article class="focus-card"><p class="mini-label">Step 2</p><h3>Name the result</h3><p>Give each goal a reason, a deadline, a measure, and one next action.</p></article>
            <article class="focus-card"><p class="mini-label">Step 3</p><h3>Check in gently</h3><p>Use habits, monthly resets, and quarterly reviews as information, not judgment.</p></article>
          </div>
        </section>
      </section>`;
  }

  function fieldHtml(field) {
    const full = field.full ? " full" : "";
    if (field.type === "checkbox") {
      return `<label class="form-group full check-row"><input type="checkbox" name="${e(field.name)}" value="1" ${field.value ? "checked" : ""} /><span>${e(field.label)}</span></label>`;
    }
    if (field.type === "weekdays") {
      const on = Array.isArray(field.value) ? field.value : [];
      return `<div class="form-group full"><span class="form-label">${e(field.label)}</span><div class="weekday-picks">${DAYS.map((d, i) => `<label class="weekday-pick"><input type="checkbox" name="${e(field.name)}_${i}" value="1" ${on.includes(i) ? "checked" : ""} /><span>${d}</span></label>`).join("")}</div></div>`;
    }
    if (field.type === "note") {
      return `<p class="form-group full form-hint">${e(field.label)}</p>`;
    }
    const required = field.required === false ? "" : " required";
    if (field.type === "textarea") {
      return `<label class="form-group${full}"><span class="form-label">${e(field.label)}</span><textarea class="textarea-control" name="${e(field.name)}"${required} placeholder="${e(field.placeholder || "")}">${e(field.value ?? "")}</textarea>${field.hint ? `<span class="form-hint">${e(field.hint)}</span>` : ""}</label>`;
    }
    if (field.type === "select") {
      return `<label class="form-group${full}"><span class="form-label">${e(field.label)}</span><select class="select-control" name="${e(field.name)}"${required}>${field.options.map(option => `<option value="${e(option)}" ${option === field.value ? "selected" : ""}>${e(option)}</option>`).join("")}</select></label>`;
    }
    return `<label class="form-group${full}"><span class="form-label">${e(field.label)}</span><input class="${field.type === "number" ? "number-control" : field.type === "date" ? "date-control" : "text-control"}" type="${e(field.type || "text")}" name="${e(field.name)}" value="${e(field.value ?? "")}" ${field.min !== undefined ? `min="${e(field.min)}"` : ""} ${field.max !== undefined ? `max="${e(field.max)}"` : ""} ${field.step !== undefined ? `step="${e(field.step)}"` : ""}${required} placeholder="${e(field.placeholder || "")}" />${field.hint ? `<span class="form-hint">${e(field.hint)}</span>` : ""}</label>`;
  }

  function openModal({ title, kicker = "ADD TO YOUR YEAR", fields, submitLabel = "Save", onSubmit }) {
    lastFocused = document.activeElement;
    modalTitle.textContent = title;
    modalKicker.textContent = kicker;
    modalForm.innerHTML = `${fields.map(fieldHtml).join("")}<div class="form-actions"><button class="btn btn-secondary" data-action="close-modal" type="button">Cancel</button><button class="btn btn-primary" type="submit">${e(submitLabel)}</button></div>`;
    activeModalSubmit = onSubmit;
    modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => modalForm.querySelector("input, textarea, select")?.focus());
  }

  function closeModal() {
    modalBackdrop.hidden = true;
    document.body.style.overflow = "";
    modalForm.innerHTML = "";
    activeModalSubmit = null;
    lastFocused?.focus?.();
  }

  function goalModal(goal = null, presetCategory = "", presetArea = "") {
    const editing = Boolean(goal);
    const hasSteps = editing && goalSteps(goal).length > 0;
    openModal({
      title: editing ? "Edit goal" : "New goal",
      kicker: "BIG DREAM, CLEAR NEXT STEP",
      submitLabel: editing ? "Save changes" : "Add goal",
      fields: [
        { name: "title", label: "Goal", value: goal?.title || "", full: true, placeholder: "What do you want to make true?" },
        { name: "category", label: "Life area or brand", type: "select", options: CATEGORIES, value: goal?.category || presetCategory || CATEGORIES[0] },
        { name: "area", label: "Health area (only for Wellness goals)", type: "select", options: ["None", "Fitness", "Nutrition", "Self-Care"], value: goal?.area || presetArea || "None", required: false },
        { name: "deadline", label: "Target deadline", type: "date", value: goal?.deadline || `${planYear()}-12-31` },
        { name: "status", label: "Status", type: "select", options: GOAL_STATUSES.map(item => item[1]), value: statusLabel(editing ? goalStatus(goal) : "notstarted") },
        { name: "why", label: "Why it matters", type: "textarea", value: goal?.why || "", full: true, required: false, placeholder: "What will this create, protect, or change?" },
        { name: "measure", label: "Measure of success", value: goal?.measure || "", full: true, required: false, placeholder: "How will you know it is done?" },
        { name: "nextAction", label: "Next best action", value: goal?.nextAction || "", full: true, required: false, placeholder: "The smallest useful next step" },
        ...(hasSteps ? [] : [{ name: "progress", label: "Progress (%) · fills in automatically once you add action steps", type: "number", min: 0, max: 100, value: goal?.progress ?? 0 }])
      ],
      onSubmit: values => {
        const statusKey = (GOAL_STATUSES.find(item => item[1] === values.status) || GOAL_STATUSES[1])[0];
        const manual = hasSteps ? Number(goal.progress) || 0 : Math.max(0, Math.min(100, Number(values.progress) || 0));
        const record = {
          ...(goal || {}),
          id: goal?.id || uid("goal"),
          title: values.title.trim(),
          category: values.category,
          area: values.category === "Wellness" && values.area && values.area !== "None" ? values.area : "",
          deadline: values.deadline,
          why: values.why.trim(),
          measure: values.measure.trim(),
          nextAction: values.nextAction.trim(),
          progress: manual,
          steps: goal ? goalSteps(goal) : [],
          status: statusKey === "complete" ? "complete" : (!hasSteps && manual >= 100 ? "complete" : statusKey)
        };
        if (editing) state.goals = state.goals.map(item => item.id === goal.id ? record : item);
        else state.goals.push(record);
        saveData(editing ? "Goal updated" : "Goal added");
        closeModal();
        if (!editing) goalDetailId = record.id;
        if (!editing && currentRoute !== "goals") navigate("goals"); else render();
      }
    });
  }

  function stepModal(goal, step = null, presetQuarter = "") {
    const editing = Boolean(step);
    openModal({
      title: editing ? "Edit action step" : "New action step",
      kicker: goal.title.toUpperCase().slice(0, 60),
      submitLabel: editing ? "Save action step" : "Add action step",
      fields: [
        { name: "title", label: "Action step", value: step?.title || "", full: true, placeholder: "One concrete thing to get done" },
        { name: "quarter", label: "Quarter", type: "select", options: ["No quarter", ...QUARTERS], value: (editing ? step.quarter : presetQuarter) || "No quarter" },
        { name: "due", label: "Due date (optional)", type: "date", value: step?.due || "", required: false },
        { name: "notes", label: "Notes (optional)", type: "textarea", value: step?.notes || "", full: true, required: false }
      ],
      onSubmit: values => {
        if (!values.title.trim()) return;
        const quarter = values.quarter === "No quarter" ? (quarterOfDate(values.due) || "") : values.quarter;
        const record = { id: step?.id || uid("step"), title: values.title.trim(), quarter, due: values.due, notes: values.notes.trim(), done: step?.done || false };
        goal.steps = goalSteps(goal);
        if (editing) goal.steps = goal.steps.map(item => item.id === step.id ? record : item);
        else goal.steps.push(record);
        if (goal.status === "notstarted") goal.status = "active";
        saveData(editing ? "Action step updated" : "Action step added");
        closeModal();
        render();
      }
    });
    if (editing) {
      const actions = modalForm.querySelector(".form-actions") || modalForm;
      const del = document.createElement("button");
      del.type = "button"; del.className = "btn btn-soft"; del.textContent = "Delete action step";
      del.addEventListener("click", () => {
        if (!window.confirm(`Delete “${step.title}”?`)) return;
        goal.steps = goalSteps(goal).filter(item => item.id !== step.id);
        saveData("Action step deleted"); closeModal(); render();
      });
      actions.prepend(del);
    }
  }


  function editYearVision() {
    openModal({
      title: "Your year vision",
      kicker: "NAME THE FEELING",
      submitLabel: "Save vision",
      fields: [
        { name: "theme", label: "Word or theme for 2027", value: state.profile.theme, full: true },
        { name: "affirmation", label: "Your 2027 affirmation", type: "textarea", value: state.profile.affirmation, full: true },
        { name: "visionStatement", label: "Your vision statement", type: "textarea", value: state.profile.visionStatement, full: true }
      ],
      onSubmit: values => {
        state.profile.theme = values.theme.trim();
        state.profile.affirmation = values.affirmation.trim();
        state.profile.visionStatement = values.visionStatement.trim();
        saveData("Year vision updated");
        closeModal();
        render();
      }
    });
  }

  function editVisionCategory(category) {
    const item = state.vision[category];
    openModal({
      title: `${category} intention`,
      kicker: "MAKE THE VISION YOURS",
      submitLabel: "Save intention",
      fields: [
        { name: "title", label: "Vision headline", value: item.title, full: true },
        { name: "intention", label: "What do you want this area to feel like?", type: "textarea", value: item.intention, full: true }
      ],
      onSubmit: values => {
        state.vision[category] = { ...item, title: values.title.trim(), intention: values.intention.trim() };
        if (Array.isArray(state.visionCards)) state.visionCards.forEach(c => { if (c.area === category) { c.title = values.title.trim(); c.intention = values.intention.trim(); } });
        saveData("Intention updated");
        closeModal();
        render();
      }
    });
  }

  function fundModal(fund = null) {
    const editing = Boolean(fund);
    openModal({
      title: editing ? "Edit savings fund" : "New savings fund",
      kicker: "GIVE THE MONEY A PURPOSE",
      submitLabel: editing ? "Save fund" : "Add fund",
      fields: [
        { name: "name", label: "Fund name", value: fund?.name || "", full: true },
        { name: "target", label: "Target amount", type: "number", min: 0, step: 1, value: fund?.target ?? 0 },
        { name: "saved", label: "Saved so far", type: "number", min: 0, step: 1, value: fund?.saved ?? 0 },
        { name: "deadline", label: "Target deadline", type: "date", value: fund?.deadline || "2027-12-31" },
        { name: "priority", label: "Priority", type: "select", options: ["High", "Medium", "Low"], value: fund?.priority || "Medium" }
      ],
      onSubmit: values => {
        const record = { id: fund?.id || uid("fund"), name: values.name.trim(), target: Math.max(0, Number(values.target) || 0), saved: Math.max(0, Number(values.saved) || 0), deadline: values.deadline, priority: values.priority };
        if (editing) state.funds = state.funds.map(item => item.id === fund.id ? record : item);
        else state.funds.push(record);
        saveData(editing ? "Fund updated" : "Fund added");
        closeModal();
        render();
      }
    });
  }

  function contributionModal(fund) {
    openModal({
      title: `Add to ${fund.name}`,
      kicker: "RECORD A CONTRIBUTION",
      submitLabel: "Add contribution",
      fields: [{ name: "amount", label: "Contribution amount", type: "number", min: 0.01, step: 0.01, value: "", full: true }],
      onSubmit: values => {
        fund.saved = Number(fund.saved || 0) + Math.max(0, Number(values.amount) || 0);
        saveData(`${money(values.amount)} added to ${fund.name}`);
        closeModal();
        render();
      }
    });
  }

  function sprintCycleModal() {
    const sprint = state.ninetyDay;
    openModal({
      title: "Edit your 90-day cycle",
      kicker: "CHOOSE THE NEXT FOCUSED SEASON",
      submitLabel: "Save cycle",
      fields: [
        { name: "cycleName", label: "Cycle name", value: sprint.cycleName, full: true, placeholder: "Q1: Build the Foundation" },
        { name: "startDate", label: "Start date", type: "date", value: sprint.startDate, min: "2027-01-01", max: "2027-10-03" },
        { name: "vision", label: "90-day vision", type: "textarea", value: sprint.vision, full: true },
        { name: "why", label: "Why this cycle matters", type: "textarea", value: sprint.why, full: true },
        { name: "accountability", label: "Accountability rhythm", type: "textarea", value: sprint.accountability, full: true },
        { name: "reward", label: "Celebration or reward", type: "textarea", value: sprint.reward, full: true }
      ],
      onSubmit: values => {
        state.ninetyDay = {
          ...state.ninetyDay,
          cycleName: values.cycleName.trim(),
          startDate: values.startDate,
          vision: values.vision.trim(),
          why: values.why.trim(),
          accountability: values.accountability.trim(),
          reward: values.reward.trim()
        };
        saveData("90-day cycle updated");
        closeModal();
        render();
      }
    });
  }

  function sprintPhaseModal(phaseKey) {
    const phase = state.ninetyDay.phases[phaseKey];
    const meta = SPRINT_PHASES[phaseKey];
    if (!phase || !meta) return;
    openModal({
      title: `${meta.title} phase`,
      kicker: `${meta.range.toUpperCase()} PLAN`,
      submitLabel: "Save phase",
      fields: [
        { name: "focus", label: "Main focus", type: "textarea", value: phase.focus, full: true },
        { name: "milestone", label: "Milestone to reach", type: "textarea", value: phase.milestone, full: true },
        { name: "success", label: "What success looks like", type: "textarea", value: phase.success, full: true }
      ],
      onSubmit: values => {
        state.ninetyDay.phases[phaseKey] = {
          ...phase,
          focus: values.focus.trim(),
          milestone: values.milestone.trim(),
          success: values.success.trim()
        };
        saveData(`${meta.title} phase updated`);
        closeModal();
        render();
      }
    });
  }

  function sprintActionModal(phaseKey, action = null) {
    const phase = state.ninetyDay.phases[phaseKey];
    const editing = Boolean(action);
    if (!phase) return;
    openModal({
      title: editing ? "Edit action step" : "New action step",
      kicker: `${SPRINT_PHASES[phaseKey].title.toUpperCase()} PHASE`,
      submitLabel: editing ? "Save action" : "Add action",
      fields: [{ name: "title", label: "Action step", value: action?.title || "", full: true, placeholder: "What is the next concrete move?" }],
      onSubmit: values => {
        const record = { id: action?.id || uid(`sprint-${phaseKey}`), title: values.title.trim(), done: action?.done || false };
        if (editing) phase.actions = phase.actions.map(item => item.id === action.id ? record : item);
        else phase.actions.push(record);
        saveData(editing ? "Action updated" : "Action added");
        closeModal();
        render();
      }
    });
  }

  function sprintWeekModal(index) {
    const week = state.ninetyDay.weeks[index];
    if (!week) return;
    openModal({
      title: `Week ${index + 1} plan`,
      kicker: "PLAN THE WEEK, RECORD THE PROOF",
      submitLabel: "Save week",
      fields: [
        { name: "focus", label: "Weekly focus", value: week.focus, full: true },
        { name: "win", label: "Win, lesson, or checkpoint", type: "textarea", value: week.win || "", full: true, required: false, placeholder: "What do you want to remember from this week?" }
      ],
      onSubmit: values => {
        state.ninetyDay.weeks[index] = { ...week, focus: values.focus.trim(), win: values.win?.trim() || "" };
        saveData(`Week ${index + 1} updated`);
        closeModal();
        render();
      }
    });
  }

  function eventModal(event = null, presetDate = "") {
    const editing = Boolean(event);
    const defaultDate = presetDate || event?.date || `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-01`;
    openModal({
      title: editing ? "Edit calendar event" : "New calendar event",
      kicker: "MAKE ROOM FOR WHAT MATTERS",
      submitLabel: editing ? "Save event" : "Add to calendar",
      fields: [
        { name: "title", label: "Event title", value: event?.title || "", full: true, placeholder: "What is happening?" },
        { name: "category", label: "Life area", type: "select", options: EVENT_CATEGORIES, value: event?.category || "Personal" },
        { name: "date", label: "Date", type: "date", value: defaultDate, min: RANGE_START_KEY, max: RANGE_END_KEY },
        { name: "time", label: "Time", type: "time", value: event?.time || "", required: false },
        { name: "recurrence", label: "Repeat", type: "select", options: ["none", "weekly", "monthly"], value: event?.recurrence || "none" },
        { name: "notes", label: "Notes", type: "textarea", value: event?.notes || "", full: true, required: false, placeholder: "Location, preparation, or anything you want to remember" }
      ],
      onSubmit: values => {
        const record = {
          id: event?.id || uid("event"),
          title: values.title.trim(),
          category: values.category,
          date: values.date,
          time: values.time || "",
          recurrence: values.recurrence || "none",
          notes: values.notes?.trim() || ""
        };
        if (editing) state.events = state.events.map(item => item.id === event.id ? record : item);
        else state.events.push(record);
        saveData(editing ? "Calendar event updated" : "Event added to your calendar");
        closeModal();
        render();
      }
    });
  }

  function prepDaily() {
    try {
      let changed = false;
      if (!Array.isArray(state.repeatTodos)) { state.repeatTodos = []; }
      state.habits.forEach(h => { const had = Boolean(h.log); D.normalizeHabit(h); if (!had) changed = true; });
      const moved = D.rollover(state, dayRecord, uid);
      if (moved || changed || state.lastRollover) saveData(moved ? `↪ ${moved} unfinished item${moved === 1 ? "" : "s"} rolled over to today` : "");
    } catch (err) { console.warn("Daily prep", err); }
  }
  let lastDayCheck = toDateKey(new Date());
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible" || !appOpen || !state) return;
    const t = toDateKey(new Date());
    if (t !== lastDayCheck) {
      lastDayCheck = t; dayKey = t;
      await pullRemote(); // get the latest copy first, so the new-day roll-over doesn't overwrite other devices' changes
      prepDaily(); render();
    }
  });

  function repeatModal(r = null) {
    const editing = Boolean(r);
    const labels = D.REPEAT_LABELS;
    openModal({
      title: editing ? "Edit repeating to-do" : "New repeating to-do",
      kicker: "↻ COMES BACK ON ITS OWN",
      submitLabel: editing ? "Save" : "Add",
      fields: [
        { name: "title", label: "To-do", value: r?.title || "", full: true, placeholder: "e.g. Take out the trash" },
        { name: "freq", label: "Repeats", type: "select", options: Object.values(labels), value: labels[r?.freq || "weekly"] },
        { name: "weekday", label: "Day (for Weekly)", type: "select", options: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], value: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][Number(r?.weekday ?? weekdayIndexMon(toDateKey(new Date())))] },
        { name: "monthday", label: "Day of the month (for Monthly)", type: "number", min: 1, max: 31, value: r?.monthday || new Date().getDate(), required: false },
        { name: "start", label: "Starting", type: "date", value: r?.start || toDateKey(new Date()) },
        { type: "note", label: "If you miss one, it stays on Today as overdue until you tick it. It never piles up." },
        ...(editing ? [{ name: "remove", label: "Delete this repeating to-do", type: "checkbox", value: false }] : [])
      ],
      onSubmit: v => {
        if (!Array.isArray(state.repeatTodos)) state.repeatTodos = [];
        if (editing && v.remove) { state.repeatTodos = state.repeatTodos.filter(x => x.id !== r.id); saveData("Repeating to-do deleted"); closeModal(); render(); return; }
        const freq = Object.keys(labels).find(k => labels[k] === v.freq) || "weekly";
        const rec = { ...(r || {}), id: r?.id || uid("rep"), title: v.title.trim(), freq, weekday: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].indexOf(v.weekday), monthday: Math.min(31, Math.max(1, Number(v.monthday) || 1)), start: v.start || toDateKey(new Date()) };
        if (editing && (r.start !== rec.start || r.freq !== rec.freq)) { rec.lastDone = null; delete rec.prevDone; }
        if (editing) state.repeatTodos = state.repeatTodos.map(x => x.id === r.id ? rec : x); else state.repeatTodos.push(rec);
        saveData(editing ? "Saved" : "Repeating to-do added"); closeModal(); render();
      }
    });
  }

  function todayLayoutModal() {
    const l = D.todayLayout(state);
    const names = Object.fromEntries(D.TODAY_CARDS.map(c => [c[0], c]));
    const row = (k, i) => `<div class="layout-row"><label class="check-row"><input type="checkbox" name="show_${k}" value="1" ${l.hidden.includes(k) ? "" : "checked"} /><span>${e(names[k][1])}</span></label><small>${names[k][2] === "main" ? "main column" : "side column"}</small><span class="layout-move"><button class="icon-text-button" data-action="layout-move" data-k="${k}" data-n="-1" type="button" ${i === 0 ? "disabled" : ""} aria-label="Move up">▲</button><button class="icon-text-button" data-action="layout-move" data-k="${k}" data-n="1" type="button" ${i === l.order.length - 1 ? "disabled" : ""} aria-label="Move down">▼</button></span></div>`;
    const wasOpen = !modalBackdrop.hidden;
    if (wasOpen) { modalForm.querySelectorAll("input[type=checkbox][name^=show_]").forEach(cb => { const k = cb.name.slice(5); if (cb.checked) l.hidden = l.hidden.filter(x => x !== k); else if (!l.hidden.includes(k)) l.hidden.push(k); }); state.todayLayout = l; }
    openModal({
      title: "Today layout", kicker: "CHOOSE YOUR CARDS", submitLabel: "Save layout",
      fields: [{ type: "note", label: "Tick the cards you want on Today. Use ▲ ▼ to change the order. Main cards sit on the left, the rest go in “Also on this day”." }],
      onSubmit: v => {
        l.hidden = D.TODAY_CARDS.map(c => c[0]).filter(k => !v[`show_${k}`]);
        state.todayLayout = l; saveData("Today layout saved"); closeModal(); render();
      }
    });
    modalForm.insertAdjacentHTML("afterbegin", `<div class="form-group full layout-list">${l.order.map(row).join("")}<button class="link-button" data-action="layout-reset" type="button">Reset to the original layout</button></div>`);
  }

  function checkinPrefsModal() {
    const p = D.wellPrefs(state);
    openModal({
      title: "Check-in goals", kicker: "WATER & SLEEP", submitLabel: "Save",
      fields: [
        { name: "bottleOz", label: "Bottle size (oz)", type: "number", min: 4, max: 128, value: p.bottleOz },
        { name: "bottleGoal", label: "Bottles per day goal", type: "number", min: 1, max: 20, value: p.bottleGoal },
        { name: "sleepGoal", label: "Sleep goal (hours)", type: "number", min: 4, max: 12, step: 0.5, value: p.sleepGoal },
        { type: "note", label: `Your goal is ${p.bottleGoal * p.bottleOz} oz of water a day right now.` }
      ],
      onSubmit: v => { p.bottleOz = Number(v.bottleOz) || 32; p.bottleGoal = Number(v.bottleGoal) || 2; p.sleepGoal = Number(v.sleepGoal) || 8; saveData("Goals saved"); closeModal(); render(); }
    });
  }

  function habitModal(habit = null) {
    const editing = Boolean(habit);
    const sch = habit?.schedule || { type: "daily", times: 3, days: [] };
    const typeLabels = { daily: "Every day", days: "Certain days of the week", times: "A number of times per week" };
    openModal({
      title: editing ? "Edit habit" : "New gentle habit",
      kicker: "SMALL ENOUGH TO REPEAT",
      submitLabel: editing ? "Save habit" : "Add habit",
      fields: [
        { name: "name", label: "Habit name", value: habit?.name || "", full: true },
        { name: "mini", label: "Low-energy version", value: habit?.mini || "", full: true, required: false, hint: "What still counts on a hard day?" },
        { name: "type", label: "Schedule", type: "select", options: Object.values(typeLabels), value: typeLabels[sch.type] || typeLabels.daily, full: true },
        { name: "days", label: "Which days (for \"Certain days\")", type: "weekdays", value: sch.days },
        { name: "times", label: "Times per week (for \"A number of times\")", type: "number", min: 1, max: 7, value: sch.times || 3, required: false },
        { type: "note", label: "Days that aren't on the schedule are rest days. They never break your streak." },
        ...(editing ? [{ name: "remove", label: "Delete this habit", type: "checkbox", value: false }] : [])
      ],
      onSubmit: values => {
        if (editing && values.remove) {
          if (!window.confirm(`Delete “${habit.name}” and its history?`)) return;
          state.habits = state.habits.filter(h => h.id !== habit.id); saveData("Habit deleted"); closeModal(); render(); return;
        }
        const type = Object.keys(typeLabels).find(k => typeLabels[k] === values.type) || "daily";
        const days = [0, 1, 2, 3, 4, 5, 6].filter(i => values[`days_${i}`]);
        if (type === "days" && !days.length) { showToast("Pick at least one day"); return; }
        const record = D.normalizeHabit({ ...(habit || {}), id: habit?.id || uid("habit"), name: values.name.trim(), mini: (values.mini || "").trim(), schedule: { type, days, times: Math.min(7, Math.max(1, Number(values.times) || 3)) }, log: habit?.log || {}, created: habit?.created || toDateKey(new Date()) });
        delete record.target;
        if (editing) state.habits = state.habits.map(item => item.id === habit.id ? record : item);
        else state.habits.push(record);
        saveData(editing ? "Habit updated" : "Habit added");
        closeModal();
        render();
      }
    });
  }


  function exportBackup() {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), app: "Mina HQ", section: "vision", data: state }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mina-hq-vision-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Backup downloaded");
  }

  function closeSidebar() {
    sidebar.classList.remove("open");
    sidebarOverlay.classList.remove("show");
  }

  function setGoalStatus(goal, key) {
    if (key !== "complete" && goalSteps(goal).length && goalSteps(goal).every(step => step.done)) { showToast("All action steps are checked. Uncheck one or add one first."); render(); return; }
    goal.status = key;
    if (!goalSteps(goal).length) {
      if (key === "complete") goal.progress = 100;
      else if (Number(goal.progress) >= 100) goal.progress = 90;
    }
    saveData(`Moved to ${statusLabel(key)}`);
    render();
  }
  document.addEventListener("dragstart", event => {
    const card = event.target.closest?.("[data-goal-card]");
    if (card) { event.dataTransfer.setData("text/plain", card.dataset.goalCard); card.classList.add("dragging"); }
  });
  document.addEventListener("dragend", event => { event.target.closest?.("[data-goal-card]")?.classList.remove("dragging"); });
  document.addEventListener("dragover", event => { const col = event.target.closest?.("[data-goal-col]"); if (col) { event.preventDefault(); col.classList.add("over"); } });
  document.addEventListener("dragleave", event => { const col = event.target.closest?.("[data-goal-col]"); if (col && !col.contains(event.relatedTarget)) col.classList.remove("over"); });
  document.addEventListener("drop", event => {
    const col = event.target.closest?.("[data-goal-col]");
    if (!col) return;
    event.preventDefault(); col.classList.remove("over");
    const goal = state.goals.find(item => item.id === event.dataTransfer.getData("text/plain"));
    if (goal && goalStatus(goal) !== col.dataset.goalCol) setGoalStatus(goal, col.dataset.goalCol);
  });

  // Sparkle when something gets checked off (runs before the click handler re-renders).
  document.addEventListener("click", event => {
    const check = event.target.closest(".milestone-check, .sprint-action-check");
    if (check && !check.classList.contains("checked") && !check.disabled && !/✓/.test(check.textContent)) {
      const r = check.getBoundingClientRect();
      requestAnimationFrame(() => sparkleBurst(r.left + r.width / 2, r.top + r.height / 2));
    }
  }, true);
  document.addEventListener("change", event => {
    const t = event.target;
    if (t.type === "checkbox" && t.checked && (t.dataset.action === "toggle-quarter-task" || t.classList.contains("day-money-check"))) burstAt(t);
  }, true);

  document.addEventListener("click", event => {
    if (event.target.closest(".goal-status-select")) return;
    const routeButton = event.target.closest("[data-route]");
    if (routeButton) {
      if (routeButton.dataset.brand) brandTab = routeButton.dataset.brand;
      navigate(routeButton.dataset.route);
      return;
    }

    const actionButton = event.target.closest("[data-action]");
    if (!actionButton) return;
    const action = actionButton.dataset.action;

    if (action === "close-modal") closeModal();
    if (action === "add-event") eventModal();
    if (action === "add-event-on-date") eventModal(null, actionButton.dataset.date);
    if (action === "edit-event") {
      const calendarEvent = state.events.find(item => item.id === actionButton.dataset.id);
      if (calendarEvent) eventModal(calendarEvent);
    }
    if (action === "delete-event") {
      const calendarEvent = state.events.find(item => item.id === actionButton.dataset.id);
      if (calendarEvent && window.confirm(`Delete “${calendarEvent.title}”?${calendarEvent.recurrence !== "none" ? " This removes every occurrence." : ""}`)) {
        state.events = state.events.filter(item => item.id !== calendarEvent.id);
        saveData("Calendar event deleted");
        render();
      }
    }
    if (action === "calendar-view") {
      calendarView = actionButton.dataset.view;
      if (calendarView !== "agenda") calendarAgendaDate = "";
      render();
    }
    if (action === "calendar-prev" && !(calendarYear === RANGE_START_YEAR && calendarMonth === 0)) {
      calendarMonth -= 1;
      if (calendarMonth < 0) { calendarMonth = 11; calendarYear -= 1; }
      render();
    }
    if (action === "calendar-next" && !(calendarYear === RANGE_END_YEAR && calendarMonth === 11)) {
      calendarMonth += 1;
      if (calendarMonth > 11) { calendarMonth = 0; calendarYear += 1; }
      render();
    }
    if (action === "calendar-year-prev" && calendarYear > RANGE_START_YEAR) { calendarYear -= 1; render(); }
    if (action === "calendar-year-next" && calendarYear < RANGE_END_YEAR) { calendarYear += 1; render(); }
    if (action === "open-calendar-month") {
      calendarMonth = Number(actionButton.dataset.month) || 0;
      calendarView = "month";
      render();
    }
    if (action === "open-calendar-day") {
      calendarYear = parseDateKey(actionButton.dataset.date).getFullYear();
      calendarMonth = parseDateKey(actionButton.dataset.date).getMonth();
      calendarView = "month";
      render();
    }
    if (action === "open-agenda-date") {
      calendarAgendaDate = actionButton.dataset.date;
      calendarView = "agenda";
      render();
    }
    if (action === "clear-agenda-date") {
      calendarAgendaDate = "";
      render();
    }
    if (action === "open-goal-from-calendar") {
      const goalId = actionButton.dataset.goalId;
      goalFilter = "All";
      navigate("goals");
      requestAnimationFrame(() => document.getElementById(`goal-${goalId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
    if (action === "add-goal") goalModal(null, actionButton.dataset.category || "", actionButton.dataset.area || "");
    if (action === "edit-goal") goalModal(state.goals.find(goal => goal.id === actionButton.dataset.id));
    if (action === "toggle-goal") {
      const goal = state.goals.find(item => item.id === actionButton.dataset.id);
      if (goal) {
        const complete = goalDone(goal);
        if (complete && goalSteps(goal).length && goalSteps(goal).every(step => step.done)) { showToast("All action steps are checked. Uncheck one or add a new one to reopen."); return; }
        goal.status = complete ? "active" : "complete";
        if (!goalSteps(goal).length) goal.progress = complete ? Math.min(90, Number(goal.progress) || 0) : 100;
        saveData(complete ? "Goal reopened" : "Goal completed");
        render();
      }
    }
    if (action === "content-posted") {
      actionButton.disabled = true;
      markContentPosted(actionButton.dataset.id).then(ok => { showToast(ok ? "Marked as posted ✓" : "Couldn't update. Try again."); render(); });
      return;
    }
    if (action === "ink-quarter") { inkQuarter = actionButton.dataset.quarter; render(); return; }
    if (action === "open-day") {
      dayKey = actionButton.dataset.date;
      calendarView = "day";
      if (currentRoute !== "calendar") navigate("calendar"); else render();
      return;
    }
    if (action === "today-mode") { todayMode = actionButton.dataset.mode; try { localStorage.setItem("mina-hq-today-mode", todayMode); } catch (_) {} if (todayMode === "week") weekKey = mondayOf(dayKey || toDateKey(new Date())); render(); return; }
    if (action === "open-week") { todayMode = "week"; try { localStorage.setItem("mina-hq-today-mode", "week"); } catch (_) {} weekKey = mondayOf(toDateKey(new Date())); navigate("today"); return; }
    if (action === "week-shift") { weekKey = shiftKey(weekKey || mondayOf(toDateKey(new Date())), Number(actionButton.dataset.n)); render(); return; }
    if (action === "week-this") { weekKey = mondayOf(toDateKey(new Date())); render(); return; }
    if (action === "week-open-day") {
      dayKey = actionButton.dataset.date;
      if (currentRoute === "calendar") { calendarView = "day"; render(); return; }
      todayMode = "day"; try { localStorage.setItem("mina-hq-today-mode", "day"); } catch (_) {}
      if (currentRoute !== "today") { currentRoute = "today"; history.pushState(null, "", "#today"); }
      render(); window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }
    if (action.startsWith("week-")) {
      const rec = weekRecord(weekKey || mondayOf(toDateKey(new Date())), true);
      const todo = rec.todos.find(t => t.id === actionButton.dataset.id);
      if (action === "week-top3-toggle") { const i = Number(actionButton.dataset.i); rec.top3done[i] = !rec.top3done[i]; saveData(rec.top3done[i] ? "Weekly priority done ✓" : ""); }
      if (action === "week-todo-toggle" && todo) { todo.done = !todo.done; saveData(""); }
      if (action === "week-todo-delete" && todo) { rec.todos = rec.todos.filter(t => t !== todo); saveData("To-do removed"); }
      if (action === "week-todo-next" && todo) {
        rec.todos = rec.todos.filter(t => t !== todo);
        weekRecord(shiftKey(weekKey, 7), true).todos.push({ id: uid("wtodo"), title: todo.title, done: false, from: weekKey });
        saveData("Moved to next week");
      }
      if (action === "week-carry") {
        const prevKey = shiftKey(weekKey, -7); const prev = weekRecord(prevKey, true);
        const items = [...prev.todos.filter(t => !t.done).map(t => t.title), ...prev.top3.filter((t, i) => t && !prev.top3done[i])];
        prev.todos = prev.todos.filter(t => t.done);
        prev.top3.forEach((t, i) => { if (t && !prev.top3done[i]) prev.top3[i] = ""; });
        items.forEach(title => rec.todos.push({ id: uid("wtodo"), title, done: false, from: prevKey }));
        saveData(`${items.length} brought over`);
      }
      render();
      return;
    }
    if (action === "print-page") { printCurrentPage(); return; }
    if (action === "embed-reload") { const f = embedFrames[actionButton.dataset.route]; if (f) { try { f.contentWindow.location.reload(); } catch (_) { f.src = f.src; } } return; }
    if (action === "print-goal") { const g = state.goals.find(x => x.id === actionButton.dataset.id); if (g) openPrint({ title: "this goal", build: blank => goalsPrintHtml([g], blank, g.title) }); return; }
    if (action === "workout-toggle") { const done = toggleWorkoutDone(actionButton.dataset.date); if (done) burstAt(actionButton); render(); return; }
    if (action === "synced-info") {
      const ev = getCalendarEvents().find(x => x.id === actionButton.dataset.id);
      if (ev) syncedDetails(ev);
      return;
    }
    if (action === "cal-flag") {
      const cal = (state.calendars || []).find(c => c.id === actionButton.dataset.id);
      if (cal) { const f = actionButton.dataset.flag; cal[f] = cal[f] === false; saveData(""); render(); }
      return;
    }
    if (action === "cal-toggle") {
      const cal = (state.calendars || []).find(c => c.id === actionButton.dataset.id);
      if (cal) { cal.show = cal.show === false; saveData(""); render(); }
      return;
    }
    if (action === "cal-add") { calendarModal(); return; }
    if (action === "cal-edit") { const cal = (state.calendars || []).find(c => c.id === actionButton.dataset.id); if (cal) calendarModal(cal); return; }
    if (action === "cal-refresh") { const cal = (state.calendars || []).find(c => c.id === actionButton.dataset.id); if (cal) { showToast("Refreshing…"); refreshOne(cal).then(() => { const st = calendarStatus(cal.id); showToast(st.error ? `Couldn't load: ${st.error}` : "Calendar updated"); }); } return; }
    if (action === "cal-remove") {
      const cal = (state.calendars || []).find(c => c.id === actionButton.dataset.id);
      if (cal && window.confirm(`Disconnect “${cal.name}”? Its events disappear from Mina HQ. Nothing changes in the original calendar.`)) {
        state.calendars = state.calendars.filter(c => c !== cal); forgetCalendar(cal.id); saveData("Calendar disconnected"); render();
      }
      return;
    }
    if (action === "push-enable") { enableThisDevice(); return; }
    if (action === "push-disable") { disablePush().then(() => { pushState = "off"; showToast("Notifications off on this device"); render(); }).catch(err => showToast(err.message)); return; }
    if (action === "push-test") { pushNowSnapshot(true).then(() => sendTest()).then(r => showToast(r?.sent ? `Test sent to ${r.sent} device${r.sent === 1 ? "" : "s"}` : "No devices are turned on yet")).catch(err => showToast(err.message)); return; }
    if (action === "dchore-toggle") { toggleDailyChore(actionButton.dataset.id, dayKey || toDateKey(new Date())); return; }
    if (action === "cl-toggle" || action === "cl-delete") {
      const rec = dayRecord(dayKey || toDateKey(new Date()), true);
      const item = rec.checklist.find(it => it.id === actionButton.dataset.id);
      if (action === "cl-toggle" && item) item.done = !item.done;
      if (action === "cl-delete") rec.checklist = rec.checklist.filter(it => it !== item);
      saveData(""); render(); return;
    }
    if (action === "day-shift") { dayKey = shiftKey(dayKey || toDateKey(new Date()), Number(actionButton.dataset.n)); render(); return; }
    if (action === "day-today") { dayKey = toDateKey(new Date()); render(); return; }
    if (action === "rep-add") { repeatModal(); return; }
    if (action === "rep-edit") { repeatModal((state.repeatTodos || []).find(r => r.id === actionButton.dataset.id)); return; }
    if (action === "rep-toggle") { const r = (state.repeatTodos || []).find(x => x.id === actionButton.dataset.id); if (r) { const done = D.tickRepeat(r); saveData(done ? "Done ✓ See you next time" : ""); render(); } return; }
    if (action === "today-layout") { todayLayoutModal(); return; }
    if (action === "layout-move") { const l = D.todayLayout(state); const k = actionButton.dataset.k, n = Number(actionButton.dataset.n); const i = l.order.indexOf(k), j = i + n; if (i >= 0 && j >= 0 && j < l.order.length) { [l.order[i], l.order[j]] = [l.order[j], l.order[i]]; state.todayLayout = l; saveData(""); todayLayoutModal(); } return; }
    if (action === "layout-reset") { state.todayLayout = JSON.parse(JSON.stringify(D.LAYOUT_DEFAULT)); saveData("Today layout reset"); todayLayoutModal(); return; }
    if (action === "ci-set") { const rec = dayRecord(dayKey || toDateKey(new Date()), true); const f = actionButton.dataset.f, v = Number(actionButton.dataset.v); rec[f] = rec[f] === v ? 0 : v; saveData(""); render(); return; }
    if (action === "ci-water") { const rec = dayRecord(dayKey || toDateKey(new Date()), true); rec.water = Math.max(0, Math.min(20, (Number(rec.water) || 0) + Number(actionButton.dataset.n))); const p = D.wellPrefs(state); saveData(rec.water === p.bottleGoal && Number(actionButton.dataset.n) > 0 ? "💧 Water goal reached!" : ""); render(); return; }
    if (action === "ci-prefs") { checkinPrefsModal(); return; }
    if (action.startsWith("day-")) {
      const rec = dayRecord(dayKey || toDateKey(new Date()), true);
      const todo = rec.todos.find(t => t.id === actionButton.dataset.id);
      if (action === "day-top3-toggle") { const i = Number(actionButton.dataset.i); rec.top3done[i] = !rec.top3done[i]; saveData(rec.top3done[i] ? "Priority done ✓" : ""); }
      if (action === "day-todo-toggle" && todo) { todo.done = !todo.done; saveData(""); }
      if (action === "day-todo-delete" && todo) { rec.todos = rec.todos.filter(t => t !== todo); saveData("To-do removed"); }
      if (action === "day-todo-tomorrow" && todo) {
        rec.todos = rec.todos.filter(t => t !== todo);
        const next = dayRecord(shiftKey(dayKey, 1), true);
        next.todos.push({ id: uid("todo"), title: todo.title, done: false, from: dayKey });
        saveData("Moved to tomorrow");
      }
      if (action === "day-carry") {
        const prevKey = shiftKey(dayKey, -1); const prev = dayRecord(prevKey, true);
        const items = [...prev.todos.filter(t => !t.done).map(t => t.title), ...prev.top3.filter((t, i) => t && !prev.top3done[i])];
        prev.todos = prev.todos.filter(t => t.done);
        prev.top3.forEach((t, i) => { if (t && !prev.top3done[i]) prev.top3[i] = ""; });
        items.forEach(title => rec.todos.push({ id: uid("todo"), title, done: false, from: prevKey }));
        saveData(`${items.length} brought over`);
      }
      if (action === "day-scale-unused") { const k = actionButton.dataset.k, v = Number(actionButton.dataset.v); rec[k] = rec[k] === v ? 0 : v; saveData(""); }
      render();
      return;
    }
    if (action === "open-goal") {
      goalDetailId = actionButton.dataset.id;
      if (currentRoute !== "goals") navigate("goals"); else { render(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    }
    if (action === "close-goal") { goalDetailId = null; render(); }
    if (action === "goal-view") { goalView = actionButton.dataset.view; try { localStorage.setItem("mina-hq-goal-view", goalView); } catch (_) {} render(); }
    if (action === "goal-quarter") { goalQuarter = actionButton.dataset.quarter; render(); }
    if (action === "brand-tab") { brandTab = actionButton.dataset.brand; render(); }
    if (action === "wheel-quarter") { wheelQuarter = actionButton.dataset.quarter; render(); return; }
    if (action === "wheel-compare") { const k = actionButton.dataset.key, v = actionButton.dataset.v; wheelCompare[k] = wheelCompare[k] === v ? "" : v; render(); return; }
    if (action === "edit-focus-heading") { focusHeadingModal(actionButton.dataset.key); return; }
    if (action === "vb-add") { imagePicker({ title: "Add to vision board", kicker: "VISION BOARD", caption: "", onDone: (src, caption) => { if (!Array.isArray(state.visionBoard)) state.visionBoard = []; state.visionBoard.push({ id: uid("vb"), src, caption }); saveData("Added to your vision board ✨"); } }); return; }
    if (action === "banner-photo") {
      const cur = state.profile.bannerImage || "";
      imagePicker({ title: cur ? "Change banner photo" : "Add banner photo", kicker: "DASHBOARD", current: cur, onDone: src => { if (cur && src !== cur) removeImage(cur); state.profile.bannerImage = src; saveData("Banner saved ✨"); } });
      if (cur) {
        const actions = modalForm.querySelector(".form-actions");
        const del = document.createElement("button"); del.type = "button"; del.className = "btn btn-soft"; del.textContent = "Remove photo";
        del.addEventListener("click", () => { removeImage(cur); state.profile.bannerImage = ""; saveData("Banner removed"); closeModal(); render(); });
        actions?.prepend(del);
      }
      return;
    }
    if (action === "cover-photo") {
      const key = actionButton.dataset.key; const cur = state.pageImages?.[key] || "";
      imagePicker({ title: cur ? "Change header photo" : "Add header photo", kicker: key.replace("brand:", "").toUpperCase(), current: cur, onDone: src => { if (!state.pageImages) state.pageImages = {}; if (cur && src !== cur) removeImage(cur); state.pageImages[key] = src; saveData("Header photo saved"); } });
      return;
    }
    if (action === "cover-remove") {
      const key = actionButton.dataset.key; const cur = state.pageImages?.[key];
      if (cur && window.confirm("Remove this header photo?")) { removeImage(cur); delete state.pageImages[key]; saveData("Header photo removed"); render(); }
      return;
    }
    if (action.startsWith("li-")) {
      const path = actionButton.dataset.list;
      const list = editableList(path);
      const index = list.findIndex(x => x.id === actionButton.dataset.id);
      if (action === "li-add") { if (path === "visioncards:all") visionCardModal(); else listItemModal(path); return; }
      if (index < 0) return;
      if (action === "li-edit") {
        if (path === "visioncards:all") { visionCardModal(list[index]); return; }
        if (path === "vision:board") { const item = list[index]; imagePicker({ title: "Edit image", kicker: "VISION BOARD", current: item.src, caption: item.caption || "", onDone: (src, caption) => { if (src !== item.src) removeImage(item.src); item.src = src; item.caption = caption; saveData("Image saved"); } }); return; }
        listItemModal(path, list[index]); return;
      }
      if (action === "li-del") {
        if (!window.confirm(path === "vision:board" ? "Remove this image from your vision board?" : `Delete “${list[index].title}”?`)) return;
        const [gone] = list.splice(index, 1); if (path === "vision:board") removeImage(gone.src);
        saveData(path === "vision:board" ? "Image removed" : "Deleted"); render(); return;
      }
      if (action === "li-up" || action === "li-down") {
        const to = action === "li-up" ? index - 1 : index + 1;
        if (to < 0 || to >= list.length) return;
        [list[index], list[to]] = [list[to], list[index]];
        saveData(""); render(); return;
      }
    }
    if (action === "add-step" || action === "edit-step" || action === "toggle-step") {
      const goal = state.goals.find(item => item.id === actionButton.dataset.goal);
      if (!goal) return;
      const step = goalSteps(goal).find(item => item.id === actionButton.dataset.id);
      if (action === "add-step") stepModal(goal, null, actionButton.dataset.quarter || "");
      if (action === "edit-step" && step) stepModal(goal, step);
      if (action === "toggle-step" && step) {
        step.done = !step.done;
        if (goal.status === "notstarted" && step.done) goal.status = "active";
        if (!step.done && goal.status === "complete") goal.status = "active";
        saveData(step.done ? (goalProgress(goal) >= 100 ? "All action steps done. Goal complete! 🎉" : "Action step done") : "Action step reopened");
        if (step.done && goalProgress(goal) >= 100) setTimeout(() => sparkleBurst(window.innerWidth / 2, window.innerHeight / 2.4, true), 120);
        render();
      }
    }
    if (action === "delete-goal") {
      const goal = state.goals.find(item => item.id === actionButton.dataset.id);
      if (goal && window.confirm(`Delete “${goal.title}”${goalSteps(goal).length ? ` and its ${goalSteps(goal).length} action steps` : ""}?`)) {
        state.goals = state.goals.filter(item => item.id !== goal.id);
        if (goalDetailId === goal.id) goalDetailId = null;
        saveData("Goal deleted");
        render();
      }
    }
    if (action === "filter-goals") {
      goalFilter = actionButton.dataset.filter;
      render();
    }
    if (action === "edit-sprint-cycle") sprintCycleModal();
    if (action === "edit-sprint-phase") sprintPhaseModal(actionButton.dataset.phase);
    if (action === "add-sprint-action") sprintActionModal(actionButton.dataset.phase);
    if (action === "edit-sprint-action") {
      const phaseKey = actionButton.dataset.phase;
      const sprintAction = state.ninetyDay.phases[phaseKey]?.actions.find(item => item.id === actionButton.dataset.id);
      if (sprintAction) sprintActionModal(phaseKey, sprintAction);
    }
    if (action === "toggle-sprint-action") {
      const sprintAction = state.ninetyDay.phases[actionButton.dataset.phase]?.actions.find(item => item.id === actionButton.dataset.id);
      if (sprintAction) {
        sprintAction.done = !sprintAction.done;
        saveData(sprintAction.done ? "90-day action completed" : "90-day action reopened");
        render();
      }
    }
    if (action === "delete-sprint-action") {
      const phaseKey = actionButton.dataset.phase;
      const sprintAction = state.ninetyDay.phases[phaseKey]?.actions.find(item => item.id === actionButton.dataset.id);
      if (sprintAction && window.confirm(`Delete “${sprintAction.title}”?`)) {
        state.ninetyDay.phases[phaseKey].actions = state.ninetyDay.phases[phaseKey].actions.filter(item => item.id !== sprintAction.id);
        saveData("90-day action deleted");
        render();
      }
    }
    if (action === "edit-sprint-week") sprintWeekModal(Number(actionButton.dataset.week));
    if (action === "toggle-sprint-week") {
      const index = Number(actionButton.dataset.week);
      const week = state.ninetyDay.weeks[index];
      if (week) {
        week.done = !week.done;
        saveData(week.done ? `Week ${index + 1} reviewed` : `Week ${index + 1} reopened`);
        render();
      }
    }
    if (action === "edit-year-vision") editYearVision();
    if (action === "edit-vision") editVisionCategory(actionButton.dataset.category);
    if (action === "add-fund") fundModal();
    if (action === "edit-fund") fundModal(state.funds.find(fund => fund.id === actionButton.dataset.id));
    if (action === "add-contribution") {
      const fund = state.funds.find(item => item.id === actionButton.dataset.id);
      if (fund) contributionModal(fund);
    }
    if (action === "toggle-milestone") {
      const item = state.milestones[actionButton.dataset.section]?.find(milestone => milestone.id === actionButton.dataset.id);
      if (item) {
        item.done = !item.done;
        saveData(item.done ? "Milestone completed" : "Milestone reopened");
        render();
      }
    }
    if (action === "toggle-habit") {
      const habit = state.habits.find(item => item.id === actionButton.dataset.id);
      const date = actionButton.dataset.date;
      if (habit && date) {
        if (date > toDateKey(new Date())) { showToast("You can check in on that day when it comes"); return; }
        D.toggleHabit(habit, date);
        const st = D.habitStreak(habit);
        saveData(D.habitDone(habit, date) && st.current > 1 ? `🔥 ${st.current}-${st.unit.replace(/s$/, "")} streak` : "");
        render();
      }
    }
    if (action === "add-habit") habitModal();
    if (action === "edit-habit") habitModal(state.habits.find(habit => habit.id === actionButton.dataset.id));
    if (action === "export-backup") exportBackup();
    if (action === "import-backup") backupFile.click();
    if (action === "use-legacy") {
      const legacy = readCache(LEGACY_KEY);
      if (legacy && window.confirm("Replace the starter plan in Mina HQ with the Vision Hub data saved in this browser?")) {
        state = mergeDefaults(legacy);
        state.meta = { ...(state.meta || {}), imported: true };
        saveData("Your Vision Hub data is in Mina HQ");
        render();
      }
    }
    if (action === "dismiss-banner") {
      state.meta = { ...(state.meta || {}), bannerDismissed: true };
      saveData("");
      render();
    }
    if (action === "sign-out") {
      if (dirty) pushNow();
      openPromise = null;
      signOut().then(() => showAuth("You're signed out."));
    }
    if (action === "change-password") passwordModal("Change password");
    if (action === "load-starter") {
      if (window.confirm("Replace your current entries with the original starter plan? Export a backup first if you want to keep them.")) {
        state = clone(starterData);
        saveData("Starter plan restored");
        render();
      }
    }
    if (action === "reset-data") {
      if (window.confirm("Reset everything? This replaces your Vision data in Mina HQ with the starter plan on every device. Export a backup first if you want to keep it.")) {
        state = clone(starterData);
        saveData("Planner reset");
        render();
      }
    }
  });

  document.addEventListener("change", event => {
    const target = event.target;
    if (target.id === "month-select") {
      selectedMonth = target.value;
      render();
      return;
    }
    if (target.dataset.sparkle !== undefined) {
      try { localStorage.setItem("mina-hq-sparkle", target.value); } catch (_) {}
      setTheme();
      showToast(target.value === "full" ? "Full glam ✨" : target.value === "subtle" ? "Subtle sparkle" : "Sparkle off");
      if (target.value !== "off") burstAt(target);
      return;
    }
    if (target.dataset.notify) {
      if (!state.settings.notify) state.settings.notify = { ...NOTIFY_DEFAULTS };
      const k = target.dataset.notify;
      state.settings.notify[k] = target.type === "checkbox" ? target.checked : ["eventLead", "weeklyDay"].includes(k) ? Number(target.value) : target.value;
      saveData("Notification setting saved");
      return;
    }
    if (target.dataset.wheelCompare !== undefined) { wheelCompare[target.dataset.wheelCompare] = target.value; render(); return; }
    if (target.dataset.wheel) { saveData(""); return; }
    if (target.id === "day-pick" && target.value) {
      dayKey = target.value;
      render();
      return;
    }
    if (target.id === "goal-filter") {
      goalFilter = target.value;
      render();
      return;
    }
    if (target.dataset.goalStatus) {
      const goal = state.goals.find(item => item.id === target.dataset.goalStatus);
      if (goal) setGoalStatus(goal, target.value);
      return;
    }
    if (target.id === "calendar-filter") {
      calendarFilter = target.value;
      render();
      return;
    }
    if (target.dataset.setting) {
      const key = target.dataset.setting;
      state.settings[key] = target.type === "checkbox" ? target.checked : target.value;
      saveData("Preference saved");
      render();
      return;
    }
    if (target.dataset.action === "toggle-quarter-task") {
      const task = state.quarters[target.dataset.quarter]?.find(item => item.id === target.dataset.id);
      if (task) {
        task.done = target.checked;
        saveData("");
      }
    }
  });

  document.addEventListener("input", event => {
    const target = event.target;
    if (target.dataset.wheel) {
      const key = target.dataset.wheel;
      if (!state.wheel) state.wheel = {};
      if (!state.wheel[key]) state.wheel[key] = { scores: {} };
      state.wheel[key].scores[target.dataset.area] = Number(target.value);
      state.wheel[key].at = new Date().toISOString();
      const card = target.closest(".wheel-card");
      const out = card?.querySelector(`[data-wheel-out="${target.dataset.area}"]`); if (out) out.textContent = Number(target.value) || "–";
      const fig = card?.querySelector("[data-wheel-fig]");
      const cmpKey = card?.querySelector("[data-wheel-compare]")?.value;
      if (fig) fig.innerHTML = wheelSvg(state.wheel[key].scores, { compare: cmpKey && state.wheel[cmpKey] ? state.wheel[cmpKey].scores : null });
      const avg = card?.querySelector("[data-wheel-avg]"); if (avg) { const v = wheelAverage(state.wheel[key].scores); avg.textContent = v ? `Average ${v}` : "Not rated yet"; }
      writeCache();
      scheduleSync();
      return;
    }
    if (target.dataset.weekField || target.dataset.weekTop3 !== undefined) {
      const rec = weekRecord(weekKey || mondayOf(toDateKey(new Date())), true);
      if (target.dataset.weekField) rec[target.dataset.weekField] = target.value;
      else { const i = Number(target.dataset.weekTop3); rec.top3[i] = target.value; if (!target.value) rec.top3done[i] = false; const btn = target.parentElement.querySelector(".milestone-check"); if (btn) btn.disabled = !target.value; }
      writeCache();
      scheduleSync();
      return;
    }
    if (target.dataset.dayField || target.dataset.dayTop3 !== undefined) {
      const rec = dayRecord(dayKey || toDateKey(new Date()), true);
      if (target.dataset.dayField) rec[target.dataset.dayField] = target.value;
      else { const i = Number(target.dataset.dayTop3); rec.top3[i] = target.value; if (!target.value) rec.top3done[i] = false; const btn = target.parentElement.querySelector(".milestone-check"); if (btn) btn.disabled = !target.value; }
      writeCache();
      scheduleSync();
      return;
    }
    const section = target.dataset.reflection;
    if (!section) return;
    if (section === "monthly") {
      monthlyRecord()[target.dataset.field] = target.value;
    } else if (section === "quarterly") {
      state.reflections.quarterly[target.dataset.quarter][target.dataset.field] = target.value;
    } else if (section === "review") {
      state.reflections.review[target.dataset.field] = target.value;
    }
    writeCache();
    scheduleSync();
  });

  document.addEventListener("ink-to-notes", event => {
    const rec = dayRecord(dayKey || toDateKey(new Date()), true);
    const text = event.detail.text.trim();
    if (!text) return;
    rec.notes = rec.notes ? `${rec.notes}\n\n${text}` : text;
    saveData("Added to Notes");
    const box = document.getElementById("day-notes"); if (box) box.value = rec.notes;
  });

  document.addEventListener("submit", event => {
    const wform = event.target.closest?.("[data-week-add]");
    if (wform) {
      event.preventDefault();
      const title = (wform.todo.value || "").trim();
      if (!title) return;
      weekRecord(weekKey || mondayOf(toDateKey(new Date())), true).todos.push({ id: uid("wtodo"), title, done: false });
      saveData("");
      render();
      requestAnimationFrame(() => document.querySelector("[data-week-add] input")?.focus());
      return;
    }
    const clForm = event.target.closest?.("[data-cl-add]");
    if (clForm) {
      event.preventDefault();
      const title = (clForm.item.value || "").trim();
      if (!title) return;
      dayRecord(dayKey || toDateKey(new Date()), true).checklist.push({ id: uid("cl"), title, done: false });
      saveData("");
      render();
      requestAnimationFrame(() => document.querySelector("[data-cl-add] input")?.focus());
      return;
    }
    const form = event.target.closest?.("[data-day-add]");
    if (!form) return;
    event.preventDefault();
    const title = (form.todo.value || "").trim();
    if (!title) return;
    dayRecord(dayKey || toDateKey(new Date()), true).todos.push({ id: uid("todo"), title, done: false });
    saveData("");
    render();
    requestAnimationFrame(() => document.querySelector("[data-day-add] input")?.focus());
  });

  modalForm.addEventListener("submit", event => {
    event.preventDefault();
    if (!activeModalSubmit) return;
    const values = Object.fromEntries(new FormData(modalForm).entries());
    activeModalSubmit(values);
  });

  document.getElementById("modal-close").addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", event => { if (event.target === modalBackdrop) closeModal(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !modalBackdrop.hidden) closeModal(); });

  document.getElementById("menu-button").addEventListener("click", () => {
    sidebar.classList.add("open");
    sidebarOverlay.classList.add("show");
  });
  document.getElementById("mobile-close").addEventListener("click", closeSidebar);
  sidebarOverlay.addEventListener("click", closeSidebar);
  document.getElementById("quick-add").addEventListener("click", () => goalModal());
  initNav({ getFavs: () => state.settings.navFavs || [], setFavs: favs => { state.settings.navFavs = favs; saveData(favs.length ? "Favorites updated" : ""); } });
  mountHealth({ render: () => render(), openModal, closeModal, showToast, onChange: () => scheduleSnapshot(), burstAt });
  mountErmina({ render: () => render(), openModal, closeModal, showToast, onChange: () => scheduleSnapshot(), imagePicker });
  mountHome({ render: () => render(), openModal, closeModal, showToast, onChange: () => scheduleSnapshot() });
  mountLists({ render: () => render(), openModal, closeModal, showToast });
  mountTravel({ render: () => render(), openModal, closeModal, showToast });
  mountReflect({
    getState: () => state, e, planYear, render: () => render(), saveData, openModal, closeModal,
    quietSave: () => { writeCache(); scheduleSync(); },
    getCalendarEvents, goalSteps, goalDone, listTools, pageIntro, formatEventTime,
    wheelSection, wheelSvgFor: scores => wheelSvg(scores, { size: 300 })
  });
  mountPrint({ openModal, closeModal });

  backupFile.addEventListener("change", async () => {
    const file = backupFile.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const imported = parsed.data || parsed;
      if (!Array.isArray(imported.goals) || !Array.isArray(imported.habits)) throw new Error("Invalid backup");
      state = mergeDefaults(imported);
      state.meta = { ...(state.meta || {}), imported: true };
      saveData("Your Vision Hub data is in Mina HQ");
      render();
    } catch (error) {
      showToast("That file is not a valid Vision Hub backup");
    } finally {
      backupFile.value = "";
    }
  });

  window.addEventListener("hashchange", () => {
    const route = location.hash.slice(1);
    if (validRoute(route)) {
      currentRoute = route;
      render();
    }
  });

  // ---- Sign-in and start-up ----
  const authScreen = document.getElementById("auth-screen");
  const authForm = document.getElementById("auth-form");
  const authError = document.getElementById("auth-error");
  const bootScreen = document.getElementById("boot-screen");
  const appShell = document.getElementById("app-shell");
  let signedInEmail = "";
  let appOpen = false;

  function showAuth(message = "") {
    appOpen = false;
    appShell.hidden = true;
    bootScreen.hidden = true;
    authScreen.hidden = false;
    authError.textContent = message;
    authError.classList.toggle("is-info", Boolean(message) && !/couldn|wrong|invalid|missing|add your/i.test(message));
  }

  function passwordModal(title) {
    openModal({
      title,
      kicker: "KEEP MINA HQ PRIVATE",
      submitLabel: "Save password",
      fields: [{ name: "password", label: "New password (8+ characters)", type: "password", value: "", full: true, min: undefined }],
      onSubmit: async values => {
        if (String(values.password || "").length < 8) { showToast("Use at least 8 characters"); return; }
        try { await setPassword(values.password); closeModal(); showToast("Password saved"); }
        catch (error) { showToast("Couldn't save the password. Try again."); }
      }
    });
  }

  let openPromise = null;
  function openApp(user) {
    if (openPromise && currentUserId === user.id) return openPromise;
    openPromise = loadAndOpen(user);
    return openPromise;
  }

  async function loadAndOpen(user) {
    currentUserId = user.id;
    signedInEmail = user.email || "";
    CACHE_KEY = `mina-hq-vision-cache-${user.id}`;
    authScreen.hidden = true;
    bootScreen.hidden = false;
    try {
      const doc = await loadDoc("vision");
      if (doc?.data && Array.isArray(doc.data.goals)) {
        state = mergeDefaults(doc.data);
        remoteUpdatedAt = doc.updated_at;
        writeCache();
        setStatus("synced");
      } else {
        state = readCache() || clone(starterData);
        await pushNow();
      }
    } catch (error) {
      console.warn("Could not reach the database", error);
      state = readCache() || clone(starterData);
      setStatus("offline");
      retryTimer = setTimeout(pushNow, 15000);
    }
    await loadErmina();
    await loadHome();
    await loadLists();
    await loadTravel();
    prepDaily();
    await loadMoney();
    initSync({
      getState: () => state,
      getToken: async () => (await sb.auth.getSession()).data.session?.access_token || "",
      onUpdate: () => { if (appOpen && ["calendar", "today", "dashboard", "settings"].includes(currentRoute) && modalBackdrop.hidden) render(); scheduleSnapshot(); }
    });
    refreshCalendars();
    registerSW();
    onContentChange(() => { if (appOpen && ["calendar", "today", "dashboard"].includes(currentRoute)) render(); scheduleSnapshot(); });
    loadContent();
    loadMbm().then(() => { if (appOpen && ["dashboard", "today", "business"].includes(currentRoute)) render(); scheduleSnapshot(); });
    bootScreen.hidden = true;
    appShell.hidden = false;
    appOpen = true;
    if (!location.hash) history.replaceState(null, "", "#today");
    currentRoute = validRoute(location.hash.slice(1)) ? location.hash.slice(1) : "today";
    renderFavs();
    loadHealth().then(() => { if (appOpen && ["fitness", "nutrition", "today", "calendar", "dashboard"].includes(currentRoute)) render(); scheduleSnapshot(); });
    migrateCalendars();
    render();
    setTimeout(() => pushNowSnapshot(true), 6000);
    const nextPage = new URLSearchParams(location.search).get("next");
    if (nextPage === "endochat") location.replace("endochat.html");
    if (nextPage === "content") location.replace("content.html");
  }

  // Pick up changes made on another device: when you come back to this tab, and every minute while it's open.
  async function pullRemote() {
    if (!appOpen || !currentUserId || document.visibilityState !== "visible") return;
    const typing = document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);
    const idle = modalBackdrop.hidden && !typing;
    let changed = false;
    try {
      if (!dirty && !syncing) {
        const doc = await loadDoc("vision");
        if (doc?.data && Array.isArray(doc.data.goals) && isNewer(doc.updated_at, remoteUpdatedAt)) {
          state = mergeDefaults(doc.data);
          remoteUpdatedAt = doc.updated_at;
          writeCache();
          changed = true;
        }
      }
      if (await refreshHealth()) changed = true;
      if (await refreshErmina()) changed = true;
      if (await refreshHome()) changed = true;
      if (await refreshLists()) changed = true;
      if (await refreshTravel()) changed = true;
      if (await refreshMoney()) changed = true;
    } catch (error) { /* stay on the local copy */ }
    if (changed && idle) { render(); setStatus("synced"); }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && appOpen) { loadContent(true); refreshCalendars(); scheduleSnapshot(); pullRemote(); }
  });
  setInterval(pullRemote, 60 * 1000);

  window.addEventListener("beforeunload", event => {
    if (dirty || syncing) { pushNow(); event.preventDefault(); event.returnValue = ""; }
  });

  authForm.addEventListener("submit", async event => {
    event.preventDefault();
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;
    if (!email || !password) { authError.textContent = "Enter your email and password."; return; }
    const button = document.getElementById("auth-submit");
    button.disabled = true;
    button.textContent = "Signing in…";
    try {
      const user = await signIn(email, password);
      await openApp(user);
    } catch (error) {
      showAuth(/invalid/i.test(error?.message || "") ? "That email or password is wrong." : "Couldn't sign in. Check your connection and try again.");
    } finally {
      button.disabled = false;
      button.textContent = "Sign in";
    }
  });

  document.getElementById("auth-reset").addEventListener("click", async () => {
    const email = document.getElementById("auth-email").value.trim();
    if (!email) { authError.textContent = "Type your email above first, then tap Forgot password."; return; }
    try { await sendReset(email); showAuth("Check your email for a link to set a new password."); }
    catch (error) { showAuth("Couldn't send the email. Try again in a minute."); }
  });

  async function boot() {
    initInk({ showToast, setStatus });
    mountNotebooks({ getState: () => state, e, render, openModal, closeModal, showToast, saveData, pageIntro, uid, quietSave: () => { writeCache(); scheduleSync(); } });
    mountCodes({ e, render, showToast, setStatus, pageIntro, isOpen: () => appOpen });
    mountMbm({ e, render, openModal, closeModal, showToast, setStatus, pageIntro, isOpen: () => appOpen });
    mountSections({ getState: () => state, e, navigate, openModal, closeModal, showToast, render, renderFundsBody, pageIntro, setStatus, isOpen: () => appOpen });
    if (!configured) {
      showAuth("Add your Supabase project URL and anon key in js/config.js, then reload.");
      document.getElementById("auth-submit").disabled = true;
      return;
    }
    sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session?.user) {
        openApp(session.user).then(() => passwordModal("Set a new password"));
      }
    });
    bootScreen.hidden = false;
    authScreen.hidden = true;
    const user = await currentUser().catch(() => null);
    if (user) await openApp(user);
    else showAuth();
  }

  boot();

