// Static catalogue of exams for the Exam Hub shell.
// No DB dependency — deep intelligence is a future pass.

export type ExamCategory = "central" | "state" | "university" | "professional";

export type ExamInfo = {
  id: string;
  name: string;
  fullName: string;
  category: ExamCategory;
  authority: string;
  eligibility: string;
  ageLimit: string;
  frequency: string;
  pattern: string;
  selection: string;
  syllabusOutline: string[];
  importantDates: string;
  applicationFee: string;
  strategy: string[];
  tagline: string;
};

export const EXAMS: ExamInfo[] = [
  {
    id: "upsc-cse",
    name: "UPSC CSE",
    fullName: "Civil Services Examination",
    category: "central",
    authority: "Union Public Service Commission",
    eligibility: "Any graduate from a recognised university.",
    ageLimit: "21–32 years (general category, relaxations apply).",
    frequency: "Once a year (Prelims May–June).",
    pattern: "Prelims (2 objective papers) → Mains (9 descriptive papers) → Interview.",
    selection: "Merit across Mains + Interview; Prelims is qualifying.",
    syllabusOutline: [
      "History, Geography, Polity, Economy, Environment, Science & Tech",
      "CSAT: comprehension, reasoning, quantitative aptitude",
      "GS Mains: Ethics, Governance, IR, Society, Security, Disaster Mgmt",
      "Optional subject (Mains): choose one",
      "Essay + Language qualifying papers",
    ],
    importantDates: "Notification: Feb · Prelims: May–Jun · Mains: Sep · Interview: Jan–Apr",
    applicationFee: "₹100 (fee waived for women/SC/ST/PwBD)",
    strategy: [
      "Read NCERTs 6–12 for foundation, then move to standard sources.",
      "Daily newspaper + monthly current affairs compilation.",
      "Answer writing practice from Mains Day-1.",
      "Weekly mock: alternate Prelims & Mains sectional.",
    ],
    tagline: "India's most competitive general-knowledge exam.",
  },
  {
    id: "jee-main",
    name: "JEE Main",
    fullName: "Joint Entrance Examination (Main)",
    category: "central",
    authority: "National Testing Agency",
    eligibility: "Class 12 passed / appearing with PCM.",
    ageLimit: "No upper age limit (as per NTA).",
    frequency: "Twice a year (January & April sessions).",
    pattern: "Paper 1: 90 questions across Physics, Chemistry, Mathematics (300 marks).",
    selection: "Percentile score used for NIT/IIIT/GFTI admissions and JEE Advanced eligibility.",
    syllabusOutline: [
      "Physics: Mechanics, Electromagnetism, Modern Physics, Optics, Thermodynamics",
      "Chemistry: Physical, Inorganic, Organic (Class 11 & 12 NCERT-aligned)",
      "Mathematics: Algebra, Calculus, Coordinate Geometry, Trigonometry, Vectors",
    ],
    importantDates: "Session 1: Jan · Session 2: Apr · Results: within 2 weeks of exam",
    applicationFee: "₹1000 (general) · ₹500 (reserved) — indicative",
    strategy: [
      "Master NCERT before moving to reference books.",
      "Solve 30+ full-length mocks in the final 3 months.",
      "Weekly error journal — revisit weak chapters.",
      "Time-box each subject: 45 mins per section.",
    ],
    tagline: "Gateway to India's premier engineering institutes.",
  },
  {
    id: "neet-ug",
    name: "NEET UG",
    fullName: "National Eligibility cum Entrance Test (Undergraduate)",
    category: "central",
    authority: "National Testing Agency",
    eligibility: "Class 12 passed / appearing with Physics, Chemistry, Biology.",
    ageLimit: "17 years minimum (upper age relaxed per court rulings).",
    frequency: "Once a year.",
    pattern: "200 MCQs (180 to attempt), 720 marks. Physics, Chemistry, Botany, Zoology.",
    selection: "All-India merit list for MBBS/BDS/AYUSH admissions.",
    syllabusOutline: [
      "Biology: Botany + Zoology (NCERT is scripture)",
      "Chemistry: Physical, Inorganic, Organic",
      "Physics: Mechanics, EM, Optics, Modern Physics",
    ],
    importantDates: "Notification: Feb · Exam: May · Result: Jun",
    applicationFee: "₹1700 (general) — indicative",
    strategy: [
      "NCERT Biology line by line — 90%+ questions map directly.",
      "Chapter-wise PYQ practice (last 10 years).",
      "Speed drills for Physics numericals.",
      "Full-length mocks every Sunday from month 4.",
    ],
    tagline: "Single gateway to medical education in India.",
  },
  {
    id: "gate",
    name: "GATE",
    fullName: "Graduate Aptitude Test in Engineering",
    category: "central",
    authority: "IISc & IITs (rotational)",
    eligibility: "Bachelor's in Engineering/Technology/Science or final-year student.",
    ageLimit: "No age limit.",
    frequency: "Once a year (Feb).",
    pattern: "65 questions, 100 marks. MCQ, MSQ, NAT.",
    selection: "Score used for M.Tech admissions, PSU recruitment, PhD.",
    syllabusOutline: [
      "Engineering Mathematics (common)",
      "General Aptitude (common)",
      "Core discipline (CS, EC, EE, ME, CE, etc.)",
    ],
    importantDates: "Application: Aug–Oct · Exam: Feb · Result: Mar",
    applicationFee: "₹1800 (general) — indicative",
    strategy: [
      "Standard textbooks + previous 20 years' PYQ.",
      "Weekly subject mocks, monthly full-length.",
      "Formula sheet revision — daily in month 3.",
    ],
    tagline: "The bridge to PSU jobs and top M.Tech seats.",
  },
  {
    id: "cat",
    name: "CAT",
    fullName: "Common Admission Test",
    category: "central",
    authority: "IIMs (rotational)",
    eligibility: "Bachelor's degree with 50% (45% for reserved).",
    ageLimit: "No age limit.",
    frequency: "Once a year (Nov).",
    pattern: "VARC, DILR, Quant — 66 questions, 198 marks, 2 hours.",
    selection: "Score + profile → IIM shortlist → WAT/GD/PI.",
    syllabusOutline: [
      "Verbal Ability & Reading Comprehension",
      "Data Interpretation & Logical Reasoning",
      "Quantitative Ability (Arithmetic-heavy)",
    ],
    importantDates: "Notification: Jul · Application: Aug–Sep · Exam: Nov · Result: Jan",
    applicationFee: "₹2400 (general) — indicative",
    strategy: [
      "20+ full-length mocks in the last 100 days.",
      "Daily RC practice (2 passages).",
      "LR sets under strict time constraints.",
      "Arithmetic mastery > advanced topics.",
    ],
    tagline: "India's benchmark test for MBA admissions.",
  },
  {
    id: "ssc-cgl",
    name: "SSC CGL",
    fullName: "Staff Selection Commission — Combined Graduate Level",
    category: "central",
    authority: "Staff Selection Commission",
    eligibility: "Bachelor's degree from a recognised university.",
    ageLimit: "18–32 years depending on post.",
    frequency: "Once a year.",
    pattern: "Tier 1 (objective) → Tier 2 (objective + descriptive) → skill test/DV.",
    selection: "Merit for Group B & C posts across ministries.",
    syllabusOutline: [
      "Quantitative Aptitude",
      "General Intelligence & Reasoning",
      "English Language & Comprehension",
      "General Awareness (static + current)",
    ],
    importantDates: "Notification: Apr · Tier 1: Jul · Tier 2: Sep–Oct",
    applicationFee: "₹100 (general)",
    strategy: [
      "Speed & accuracy in Quant + Reasoning.",
      "Daily vocabulary + grammar drills.",
      "Monthly current affairs revision.",
    ],
    tagline: "Top gateway to central government jobs.",
  },
  {
    id: "cuet-ug",
    name: "CUET UG",
    fullName: "Common University Entrance Test (Undergraduate)",
    category: "university",
    authority: "National Testing Agency",
    eligibility: "Class 12 passed / appearing.",
    ageLimit: "No upper age limit.",
    frequency: "Once a year.",
    pattern: "Domain subjects + language + general test (CBT).",
    selection: "Score used by central universities and 200+ participating institutions.",
    syllabusOutline: [
      "Class 12 NCERT of chosen domain subjects",
      "Language: comprehension, grammar, vocabulary",
      "General test: current affairs, quant, logic",
    ],
    importantDates: "Application: Mar · Exam: May–Jun · Result: Jul",
    applicationFee: "₹750 (general) — indicative",
    strategy: [
      "Board prep doubles as CUET domain prep.",
      "Weekly current-affairs digest for General Test.",
      "PYQs of the last 2 years — pattern is stable.",
    ],
    tagline: "One test, 200+ universities.",
  },
  {
    id: "state-psc",
    name: "State PSC",
    fullName: "State Public Service Commissions",
    category: "state",
    authority: "Respective state PSC (BPSC, MPPSC, UPPSC, TNPSC, etc.)",
    eligibility: "Graduate; state-specific domicile rules.",
    ageLimit: "Varies by state (typically 21–40).",
    frequency: "Once a year per state.",
    pattern: "Prelims → Mains → Interview (mirrors UPSC structure).",
    selection: "Merit list for state civil services (Deputy Collector, DSP, etc.).",
    syllabusOutline: [
      "State-specific history, geography, polity",
      "Indian polity + economy + environment",
      "Current affairs (state + national)",
      "Optional/regional language paper",
    ],
    importantDates: "Varies by state — check individual PSC notifications.",
    applicationFee: "₹100–₹500 (varies)",
    strategy: [
      "State-specific books alongside NCERTs.",
      "Regional newspaper for state current affairs.",
      "Answer writing in the state language where required.",
    ],
    tagline: "Serve your state through elite administrative roles.",
  },
];

export const EXAM_CATEGORIES: { id: ExamCategory; label: string; description: string }[] = [
  { id: "central", label: "Central Exams", description: "National-level exams by UPSC, NTA, SSC, IIMs." },
  { id: "state", label: "State Exams", description: "State PSCs and regional public service exams." },
  { id: "university", label: "University Exams", description: "CUET and institution entrance tests." },
  { id: "professional", label: "Professional Exams", description: "CA, CS, CMA, actuarial, banking (coming soon)." },
];

export function findExam(id: string): ExamInfo | undefined {
  return EXAMS.find((e) => e.id === id);
}
