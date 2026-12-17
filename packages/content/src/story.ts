/* ============================================================
   STORY CONTENT.
   Imported ONLY by the presenter and the cheat sheet. The public vote
   app must never import this package (tools/check-no-leak.mjs fails the
   build if answers show up in the vote bundle).

   The bank, its people and its numbers are fictional.
   Product descriptions reflect UiPath announcements as of Nov 2026.
   Correct answers are spread across A–D: B, C, A, D, B, C, A, D.
   ============================================================ */
import type { Story } from "@pfl/shared";

const BANK = "Harborline Bank";
const COO = "Dana Whitfield · COO";

export const story: Story = {
  event: { name: "UiPath · Virtual Session", date: "07 Dec 2026", speakers: "Jeet Doshi & Parth Doshi", region: "AMER" },

  company: {
    name: BANK,
    blurb: "A US regional bank: retail, small business and mortgages across six states. Growing through acquisitions, and running on three core systems that don't talk to each other.",
    facts: [
      { n: "$38B", l: "in assets" },
      { n: "1.4M", l: "retail customers" },
      { n: "34 days", l: "average mortgage time-to-close" },
      { n: "210", l: "branches across 6 states" }
    ],
    quote: "The board has given me 12 months: mortgages closed in <b>7 days</b>, ready for every exam, and they want it <b>AI-first</b>. Help me pick the right tools, not just the newest ones.",
    quoteWho: `Dana Whitfield · COO, ${BANK}`,
    disclaimer: `${BANK}, its people and its numbers are fictional.`
  },

  rounds: [
    {
      id: "map", stage: "Map", title: "Four teams, four answers",
      who: COO,
      quote: "Before we automate anything, I asked four teams how a mortgage gets from application to funding. I got <b>four different answers</b>.",
      facts: ["The process lives in <b>SOPs, call recordings and people's heads</b>", "Acquired branches in <b>6 states</b> each do it a little differently", "Underwriting <b>exceptions</b> are handled from memory", "The build team needs <b>specs</b> before it can automate anything"],
      question: `Where should ${BANK} <span>start</span>?`,
      options: {
        A: { l: "Hire consultants to draw BPMN diagrams", s: "A 12-week discovery engagement", c: "Slow and expensive, and the diagrams are out of date before the build starts. Nobody owns them afterwards." },
        B: { l: "UiPath Cartographer", s: "An AI agent that builds the Map of Work with your analysts", c: "It reads the SOPs, recordings and transcripts, flags where they disagree, and asks only what the sources can't answer. The result is a versioned map with a named owner." },
        C: { l: "Process Mining on the loan system", s: "Mine the event logs", c: "Mining shows what happened in the systems. It can't capture the rules, exceptions and judgment calls that live in people's heads. Useful evidence, not the whole map." },
        D: { l: "Start building agents and learn as we go", s: "Automate first, document later", c: "An agent with no definition of the process has to guess. Examiners will ask which rule it followed, and nobody will know." }
      },
      correct: "B", demo: "cartographer",
      why: ["<b>Do you know how the work runs?</b> Four teams, four answers → map the work before you automate it.", "Every fact in the map keeps its source. A person owns and approves each version: Cartographer assists, it never approves.", "Process Mining is complementary: it shows what happened. The Map of Work says how the work should run."],
      twist: { p: "The build team asks: 'Great map. Now what do our developers and coding agents actually build from?'", a: "Generate the design documents from the map", d: "Cartographer turns the approved map into a Process Design Document and a Solution Design Document, the input for Studio developers and coding agents. The map stays the source of truth." },
      pieces: [{ n: "Cartographer", s: "Map of Work", L: 0 }, { n: "PDD + SDD", s: "Build-ready design docs", L: 0, tw: true }],
      scene: {
        stats: [{ n: "4", l: "teams asked" }, { n: "4", l: "different versions" }, { n: "6", l: "state variations" }],
        viz: {
          kind: "lanes", caption: "Application → funding, as each team tells it",
          lanes: [
            { name: "Loan Ops", steps: ["Application", "Credit pull", "Docs", "Underwriting", "Closing", "Funding"] },
            { name: "Underwriting", steps: ["Application", "Docs", "Underwriting", "Exceptions", "Appraisal", "Approval", "Closing", "Funding"] },
            { name: "Branches", steps: ["Application", "Branch review", "Docs", "Underwriting", "Funding"] },
            { name: "Closing", steps: ["Application", "Underwriting", "Appraisal", "Title", "Closing", "Funding"] }
          ]
        }
      }
    },
    {
      id: "desktop", stage: "Desktop", title: "Mark's 2-hour morning",
      who: "Mark Ray · Senior Loan Officer",
      quote: "Every morning I pull my pipeline from the CRM, the loan system and my inbox into one status sheet. It's <b>never quite the same twice</b>.",
      facts: ["<b>2 hours a day</b> on manual collation", "Data spread across <b>Outlook, the CRM and the loan origination system</b>", "The steps <b>change a little every day</b>", "Mark is not a developer and has <b>no time to write specs</b>"],
      question: "What's the best fit for <span>Mark</span>?",
      options: {
        A: { l: "Unattended RPA bot", s: "A developer builds it, Orchestrator schedules it", c: "A 6-week build for a task that changes every day. It breaks every time something shifts." },
        B: { l: "An Agent Builder agent", s: "A cloud agent with tools and prompts", c: "Overkill. Someone has to build and publish it, and it still can't work on his desktop the way he does." },
        C: { l: "UiPath Delegate", s: "A governed AI agent on his own desktop", c: "Mark describes, says or shows the task. Delegate works across his apps with his identity, his permissions and a full audit trail." },
        D: { l: "Excel macros", s: "The classic workaround", c: "Macros can't reach Outlook or the CRM reliably, and nobody can govern them." }
      },
      correct: "C", demo: "delegate_stitched",
      why: ["<b>Who is the user?</b> One person, on their own desktop, with work that keeps changing → a desktop agent.", "Delegate runs under the user's own identity and permissions, governed through Automation Ops.", "Model calls go through the <b>AI Trust Layer</b>, so the same controls and audit trail apply."],
      twist: { p: "Now all 300 loan officers need the same pipeline report, in the same format, every day at 7 a.m.", a: "Move it to a shared, scheduled automation", d: "A personal assistant is right for one person's work that changes daily. Identical work at scale belongs in a shared, scheduled automation that runs unattended." },
      pieces: [{ n: "Delegate", s: "Desktop agent", L: 1 }, { n: "Unattended automation", s: "Same work at scale", L: 1, tw: true }],
      scene: {
        stats: [{ n: "2 h", l: "a day on collation" }, { n: "~10 h", l: "a week, every week" }, { n: "3", l: "apps to stitch together" }],
        viz: {
          kind: "hub", caption: "Mark's morning, 7:00 – 9:00 a.m.",
          sources: [{ name: "Outlook", note: "35 min · borrower emails" }, { name: "CRM", note: "30 min · pipeline and contacts" }, { name: "Loan system", note: "35 min · status and conditions" }],
          target: { name: "Status sheet", note: "Re-typed by hand, every morning · 20 min" }
        }
      }
    },
    {
      id: "documents", stage: "Documents", title: "The 90-page mortgage packet",
      who: COO,
      quote: "Underwriters spend the first two days of every loan re-typing numbers from PDFs. <b>That's where our 34 days start.</b>",
      facts: ["Each application arrives with <b>40–120 pages</b>: W-2s, pay stubs, bank statements, tax returns, IDs", "About <b>2,500 applications a month</b>, in every layout imaginable", "Underwriters <b>re-key</b> income and asset figures by hand", "Every extracted number must be <b>traceable</b> for examiners"],
      question: `How should ${BANK} <span>read</span> the packets?`,
      options: {
        A: { l: "UiPath IXP / Document Understanding", s: "Classify, extract and validate, with people checking low-confidence fields", c: "It classifies each document, extracts the fields with confidence scores, and sends only the uncertain ones to a person to validate. Every value links back to the page it came from." },
        B: { l: "Paste PDFs into a chat assistant", s: "Ask it to summarise the income", c: "No validation step, no confidence scores and no trace back to the page. Examiners will ask where each number came from." },
        C: { l: "RPA with OCR templates", s: "One template per document layout", c: "Thousands of layouts, and a new template every time an employer changes its pay stub." },
        D: { l: "Offshore data-entry team", s: "More people re-typing", c: "Slower and more expensive, and the error rate stays the same." }
      },
      correct: "A", demo: "ixp",
      why: ["<b>Structured or unstructured?</b> Messy documents in many layouts → intelligent document processing, not templates.", "People validate only the fields the model is unsure about, so underwriters review instead of re-type.", "Each value keeps a link to its source page, which is what examiners ask for."],
      twist: { p: "Borrowers start emailing free-text questions: 'Why do you need another bank statement?' 'Can I lock my rate today?'", a: "IXP Communications Mining", d: "Communications Mining, part of IXP, classifies each borrower email and extracts what it needs, such as the loan number and the request. UiPath agents draft the reply, and a loan officer approves it before it goes out." },
      pieces: [{ n: "IXP", s: "Mortgage documents", L: 2 }, { n: "Communications Mining + agents", s: "Classify emails, draft replies", L: 2, tw: true }],
      scene: {
        stats: [{ n: "40–120", l: "pages per application" }, { n: "2,500", l: "applications a month" }, { n: "~2 days", l: "of re-keying per loan" }],
        viz: {
          kind: "pages", caption: "Inside a typical 90-page packet · one square = one page",
          groups: [{ l: "Bank statements", n: 28, hot: true }, { l: "Tax returns", n: 22 }, { l: "Pay stubs", n: 16 }, { l: "W-2s", n: 6 }, { l: "IDs", n: 4 }, { l: "Everything else", n: 14 }]
        }
      }
    },
    {
      id: "connect", stage: "Connect", title: "Three systems, one customer",
      who: COO,
      quote: "When a rate lock changes in the loan system, the CRM and the core still show the old one. <b>Customers notice before we do.</b>",
      facts: ["Loan status and rate locks must sync across the <b>loan system, the CRM and the core</b>", "All three systems have <b>APIs</b>", "The sync rules are <b>fixed</b> and set by operations", "About <b>15,000 updates a day</b>"],
      question: "Which one is the <span>right</span> call?",
      options: {
        A: { l: "An AI agent that decides what to sync", s: "Agent Builder + LLM reasoning", c: "You pay for model calls to apply a fixed rule. That's harder to audit and less predictable than the rule itself." },
        B: { l: "UI robots copying between screens", s: "Classic attended/unattended RPA", c: "The APIs already exist. Screen-scraping 15,000 updates a day is slower and breaks with every UI change." },
        C: { l: "A Maestro process", s: "Full BPMN orchestration", c: "No people, no long waits, no handoffs. Orchestration overhead for a system-to-system sync." },
        D: { l: "Integration Service + API workflows", s: "Connectors and event-driven API calls", c: "Fixed rules, APIs available, high volume. That's the cheapest, most reliable option and the easiest to audit." }
      },
      correct: "D", demo: "api_workflows_v4",
      why: ["<b>Not everything needs an agent.</b> Fixed rules + an available API → a plain workflow.", "Agents are for judgment calls, not for copying a field from one system to another.", "The best architects ask what the <b>least</b> intelligent option is that still solves the problem."],
      twist: { p: "Leadership wants one trusted view of each customer and loan that agents, automations and apps all use, instead of each one calling three systems.", a: "UiPath coded apps with Data Fabric", d: "A unified visual layer powered by UiPath coded apps, sitting on top of Data Fabric as the backend: model the customer and the loan once, keep it in sync with the source systems, and let agents, automations and apps share the same governed records." },
      pieces: [{ n: "Integration Service", s: "System-to-system sync", L: 2 }, { n: "Coded apps + Data Fabric", s: "One trusted customer view", L: 2, tw: true }],
      scene: {
        stats: [{ n: "3", l: "systems, one customer" }, { n: "15,000", l: "updates a day" }, { n: "2 of 3", l: "systems out of date" }],
        viz: {
          kind: "systems", caption: "One borrower's rate lock, right now",
          systems: [{ name: "Loan system", value: "6.125% · locked today" }, { name: "CRM", value: "6.375% · last week", stale: true }, { name: "Core banking", value: "6.375% · last week", stale: true }]
        }
      }
    },
    {
      id: "build", stage: "Build", title: "Underwriting exceptions need a brain",
      who: COO,
      quote: "About six hundred loans a month fall outside standard guidelines: a high debt-to-income ratio, a thin file, a self-employed borrower. My senior underwriters spend <b>half their time deciding which pile</b> each one goes in.",
      facts: ["Each exception arrives with the <b>loan file, the extracted income and asset data, the appraisal and the borrower's letter of explanation</b>", "3 outcomes: <b>approve with conditions</b> (strong compensating factors), <b>request more information</b>, or <b>escalate to a senior underwriter</b>", "Recommendations need <b>reasons</b> an examiner can read", "Every case is judged against <b>bank credit policy and investor guidelines</b>"],
      question: `How should ${BANK} <span>build</span> exception triage?`,
      options: {
        A: { l: "An if-else rules engine in an RPA bot", s: "Hard-code every condition", c: "It can't read a borrower's letter of explanation or judge whether a gap in employment is a real risk. The rule list grows forever." },
        B: { l: "An agent built in Agent Builder", s: "Low-code agent + documents + policy knowledge + evaluations", c: "It reads the file, checks it against credit policy and investor guidelines, recommends an outcome with reasons, and comes with evaluation sets and guardrails. An underwriter makes the final call." },
        C: { l: "Delegate on each underwriter's desktop", s: "Everyone gets their own assistant", c: "Six hundred exceptions a month is a shared production workload, not one person's productivity." },
        D: { l: "A chatbot prompt in a spreadsheet", s: "Quick and cheap", c: "No governance, no audit trail, no evaluations. The Chief Risk Officer will not be pleased." }
      },
      correct: "B", demo: "agent_builder",
      why: ["<b>Rules or judgment?</b> Unstructured evidence + decisions that need reasons → an agent.", "Autopilot can draft the agent's prompts, tools, evaluation sets and guardrails in Studio Web.", "Policies are used as context, so the agent cites the guideline behind each recommendation, and an underwriter signs off."],
      twist: { p: `${BANK}'s digital team are pro-code developers. They live in VS Code and git and want CI/CD for everything.`, a: "Build the same agent with coding agents", d: "Low-code and coded UiPath agents can now be built entirely from a coding agent such as Claude Code, Codex or Cursor, working from the terminal." },
      pieces: [{ n: "Exception Triage Agent", s: "Agent Builder", L: 1 }, { n: "Coded agents", s: "Via coding agents", L: 1, tw: true }],
      scene: {
        stats: [{ n: "600", l: "exceptions a month" }, { n: "3", l: "possible outcomes" }, { n: "Every", l: "case judged against policy" }],
        viz: {
          kind: "tree", caption: "Every exception, sorted by hand", root: "600 exceptions a month", decision: "Which pile? Decided by hand",
          leaves: [{ l: "Approve with conditions", n: "330", note: "Strong compensating factors" }, { l: "Request more info", n: "210", note: "Evidence to review", hot: true }, { l: "Escalate", n: "60", note: "Senior underwriter" }]
        }
      }
    },
    {
      id: "orchestrate", stage: "Orchestrate", title: "From application to funding",
      who: COO,
      quote: "Documents are fast now, exceptions are triaged. But a mortgage is still a <b>34-day journey</b>, and it <b>gets lost between teams</b>.",
      facts: ["Application → <b>document extraction</b> → <b>underwriting</b> (a person) → <b>appraisal</b> (a third party, days) → <b>conditional approval</b> → <b>closing</b> → funding", "Each loan runs for <b>weeks</b>", "Needs <b>SLAs, escalations</b> and an exam-ready audit trail", "Business teams want to <b>see and change</b> the flow themselves"],
      question: "What ties the <span>whole journey</span> together?",
      options: {
        A: { l: "Orchestrator queues + triggers", s: "What we've always done", c: "Fine for bots. But people, agents and SLAs end up stitched together by hand, and nobody sees the whole journey." },
        B: { l: "Let one agent run everything", s: "One agent to rule them all", c: "No SLAs, no escalation path, and one prompt doing everything. Examiners will reject it." },
        C: { l: "UiPath Maestro (BPMN)", s: "Long-running process: agents, robots and people", c: "Long-running, people in the loop, SLAs, and a BPMN model the business can read and change." },
        D: { l: "Maestro Flow", s: "Developer-first orchestration for coding agents", c: "Strong tool, wrong user. This journey is owned by the business and full of human steps. Keep Flow for the twist." }
      },
      correct: "C", demo: "maestro",
      why: ["<b>One task or end-to-end?</b> A multi-week journey with people, agents and bots → Maestro.", "The BPMN model is something business and IT can both read.", "Every step, handoff and SLA breach is recorded for the audit trail."],
      twist: { p: "The digital team wants a chat assistant that tells borrowers where their loan is, built with coding agents and shipped in 2 weeks.", a: "Maestro Flow", d: "Developer-first orchestration built for coding agents, going from prototype to production without a rebuild. Chat agents can be built as a Maestro Flow." },
      pieces: [{ n: "Maestro", s: "Mortgage journey (BPMN)", L: 3 }, { n: "Maestro Flow", s: "Loan-status chat assistant", L: 3, tw: true }],
      scene: {
        stats: [{ n: "34 days", l: "time-to-close today" }, { n: "7 days", l: "the board's target" }, { n: "5", l: "handoffs between teams" }],
        viz: {
          kind: "journey", caption: "One mortgage, application to funding", end: "34 days today · target 7",
          stages: [{ l: "Application", days: 2, who: "Loan officer" }, { l: "Document extraction", days: 2, who: "Processing" }, { l: "Underwriting", days: 8, who: "Underwriter" }, { l: "Appraisal", days: 9, who: "Third party", hot: true }, { l: "Conditional approval", days: 5, who: "Underwriter" }, { l: "Closing → funding", days: 8, who: "Closing team" }]
        }
      }
    },
    {
      id: "govern", stage: "Govern", title: "The Chief Risk Officer walks in",
      who: "Elena Park · Chief Risk Officer",
      quote: "Which model saw customer data? Can an agent grant a $25,000 credit on its own? <b>Prove it</b> to me, and to the examiners.",
      facts: ["A <b>regulatory exam</b> is scheduled for next quarter", "Model risk management wants <b>every AI use case inventoried</b>", "There must be a <b>human sign-off</b> above set amounts", "Every model call needs an <b>audit trail</b>"],
      question: `How does ${BANK} <span>prove</span> it's safe?`,
      options: {
        A: { l: "AI Trust Layer + Automation Ops policies", s: "Model governance and controls enforced before an agent goes live", c: "Model calls are governed and audited. Before publishing, policies enforce a minimum agent score, temperature limits, human escalation and maximum iterations." },
        B: { l: "Write an AI policy PDF and email it out", s: "Governance by document", c: "A policy nobody enforces is just a wish." },
        C: { l: "Turn off AI until the exam is over", s: "Safety by switching it off", c: "The backlog comes back the next day and the board mandate fails." },
        D: { l: "Trust the model vendor", s: "They said it's safe", c: "The examiners review the bank, not the vendor." }
      },
      correct: "A", demo: "aitl",
      why: ["<b>Can you prove it?</b> Governance has to be enforced by the platform, not written in a PDF.", "Agent design policies stop an agent from being published if it doesn't meet the rules.", "Human-in-the-loop escalation handles the $25,000 case."],
      twist: { p: "Group IT already has an enterprise agreement for a frontier model through its cloud provider and wants agents to use it.", a: "Bring your own model through the AI Trust Layer", d: "Connect your own model subscription through an LLM configuration in the Trust Layer. You keep your agreement and still get the platform's governance and audit." },
      pieces: [{ n: "AI Trust Layer", s: "Model governance", L: 4 }, { n: "Automation Ops policies", s: "Rules enforced before publishing", L: 4 }, { n: "Your own model", s: "Your enterprise agreement", L: 4, tw: true }],
      scene: {
        stats: [{ n: "Next qtr", l: "regulatory exam" }, { n: "$25,000", l: "human sign-off line" }, { n: "3 of 4", l: "controls missing today" }],
        viz: {
          kind: "checklist", caption: "What the examiners will ask for",
          items: [{ l: "An inventory of every AI use case", state: "missing" }, { l: "An audit trail for every model call", state: "missing" }, { l: "A record of which model saw customer data", state: "missing" }, { l: "Human sign-off above $25,000, enforced", state: "partial" }]
        }
      }
    },
    {
      id: "test", stage: "Test & Scale", title: "The core banking upgrade",
      who: COO,
      quote: "The last core upgrade <b>broke 31 automations</b>. Wire processing stopped for a day. <b>Never again.</b>",
      facts: ["The core banking platform upgrades <b>twice a year</b>", "Last time: <b>31 automations broken</b>, wires stopped for <b>a day</b>", "<b>450 manual test cases</b> live in a spreadsheet", "The QA team is <b>5 people</b>"],
      question: `How does ${BANK} <span>scale safely</span>?`,
      options: {
        A: { l: "Test in production", s: "Customers will tell us", c: "Customers find the bugs first, and so do the examiners." },
        B: { l: "Hire 15 more testers", s: "Throw people at it", c: "Expensive, slow, and it's the same problem again at the next upgrade." },
        C: { l: "Freeze upgrades", s: "If it isn't broken…", c: "Security patches pile up. Elena comes back, and she's not happy." },
        D: { l: "Test Cloud + Delegate for Testing", s: "Agentic testing linked to Test Manager", c: "Delegate for Testing runs the manual test cases on a desktop, records a trace of every step, and publishes the results to Test Manager." }
      },
      correct: "D", demo: "testcloud",
      why: ["Automations are software, so they need testing like any software.", "The 450 manual cases become test runs with a step-by-step trace.", "Five QA people can now cover an entire upgrade cycle."],
      twist: { p: "The upgrade changed 6 screens that 80 test cases depend on.", a: "Self-healing test automation in Test Cloud", d: "Tests adapt to UI changes instead of failing, so the team fixes real defects instead of broken selectors." },
      pieces: [{ n: "Test Cloud", s: "Delegate for Testing", L: 4 }, { n: "Self-healing tests", s: "Handles UI changes", L: 4, tw: true }],
      scene: {
        stats: [{ n: "450", l: "manual test cases" }, { n: "5", l: "QA people: 90 cases each" }, { n: "2×", l: "core upgrades a year" }],
        viz: {
          kind: "incident", caption: "The last upgrade weekend",
          events: [{ t: "Sat 10:00 p.m.", l: "Core banking upgrade goes live" }, { t: "Sun 6:15 a.m.", l: "First automations start failing" }, { t: "Mon 8:00 a.m.", l: "31 automations broken across deposits, lending, wires and cards" }, { t: "Mon 9:30 a.m.", l: "Wire processing stops", sev: true }, { t: "Tue 10:00 a.m.", l: "Wires restored after a day of manual fixes" }]
        }
      }
    }
  ],

  layers: ["Map the work", "Do the work", "Connect & understand", "Orchestrate", "Trust & scale"],

  lens: [
    { q: "Who is the user?", a: "One person on their own desktop → <b>Delegate</b>. A shared production workload → an automation or an agent." },
    { q: "Where does the data live?", a: "In documents and emails → <b>IXP</b>. In systems with APIs → <b>Integration Service</b>. One trusted view for everyone → <b>coded apps on Data Fabric</b>." },
    { q: "Fixed rules, or judgment calls?", a: "Fixed rules + an API → <b>a plain workflow</b>. Unstructured input and decisions that need reasons → <b>an agent</b> (Agent Builder or coding agents)." },
    { q: "One task, or an end-to-end journey?", a: "Long-running, with people and SLAs → <b>Maestro</b>. Developer-first or a chat assistant → <b>Maestro Flow</b>." },
    { q: "Can we prove it's safe?", a: "<b>AI Trust Layer</b>, <b>Automation Ops policies</b>, <b>Test Cloud</b>. Not a policy PDF." }
  ],

  outcome: [
    { n: "34 → 7", l: "days, the time-to-close target" },
    { n: "1", l: "trap avoided: not everything needs an agent" },
    { n: "0", l: "policy PDFs needed for governance" }
  ],

  close: { headline: ["Pick the problem first.", "Then the product."], thanks: "Thank you! Questions?" }
};
