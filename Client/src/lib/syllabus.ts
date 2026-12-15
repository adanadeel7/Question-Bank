export interface SyllabusTopic {
  value: string;
  label: string;
}

export interface SyllabusPaper {
  paper: number;
  name: string;
  shortName: string;
  topics: readonly SyllabusTopic[];
}

export interface SyllabusSubject {
  code: number;
  name: string;
  papers: readonly SyllabusPaper[];
}

export const SYLLABUS_SUBJECTS: readonly SyllabusSubject[] = [
  {
    code: 9709,
    name: "Mathematics",
    papers: [
      {
        paper: 1,
        name: "Paper 1 — Pure Mathematics 1",
        shortName: "Paper 1 (P1)",
        topics: [
          { value: "quadratics", label: "Quadratics" },
          { value: "functions", label: "Functions" },
          { value: "coordinate-geometry", label: "Coordinate geometry" },
          { value: "circular-measure", label: "Circular measure" },
          { value: "trigonometry", label: "Trigonometry" },
          { value: "series", label: "Series" },
          { value: "differentiation", label: "Differentiation" },
          { value: "integration", label: "Integration" },
        ],
      },
      {
        paper: 3,
        name: "Paper 3 — Pure Mathematics 3",
        shortName: "Paper 3 (P3)",
        topics: [
          { value: "algebra", label: "Algebra" },
          { value: "logarithms-exponentials", label: "Logarithmic & exponential functions" },
          { value: "trigonometry-p3", label: "Trigonometry (P3)" },
          { value: "differentiation-p3", label: "Differentiation (P3)" },
          { value: "integration-p3", label: "Integration (P3)" },
          { value: "numerical-solutions", label: "Numerical solution of equations" },
          { value: "vectors", label: "Vectors" },
          { value: "differential-equations", label: "Differential equations" },
          { value: "complex-numbers", label: "Complex numbers" },
        ],
      },
      {
        paper: 4,
        name: "Paper 4 — Mechanics",
        shortName: "Paper 4 (M1)",
        topics: [
          { value: "forces-equilibrium", label: "Forces and equilibrium" },
          { value: "kinematics", label: "Kinematics of motion in a straight line" },
          { value: "momentum", label: "Momentum" },
          { value: "newtons-laws", label: "Newton's laws of motion" },
          { value: "energy-work-power", label: "Energy, work and power" },
        ],
      },
      {
        paper: 5,
        name: "Paper 5 — Probability & Statistics 1",
        shortName: "Paper 5 (S1)",
        topics: [
          { value: "representation-of-data", label: "Representation of data" },
          { value: "permutations-combinations", label: "Permutations and combinations" },
          { value: "probability", label: "Probability" },
          { value: "discrete-random-variables", label: "Discrete random variables" },
          { value: "normal-distribution", label: "The normal distribution" },
        ],
      },
    ],
  },
  {
    code: 9702,
    name: "Physics",
    papers: [
      {
        paper: 1,
        name: "Paper 1 — Multiple Choice",
        shortName: "Paper 1 (MCQ)",
        topics: [
          { value: "physical-quantities-units", label: "Physical quantities and units" },
          { value: "kinematics-physics", label: "Kinematics" },
          { value: "dynamics", label: "Dynamics" },
          { value: "forces-density-pressure", label: "Forces, density and pressure" },
          { value: "work-energy-power", label: "Work, energy and power" },
          { value: "deformation-of-solids", label: "Deformation of solids" },
          { value: "waves", label: "Waves" },
          { value: "superposition", label: "Superposition" },
          { value: "electricity", label: "Electricity" },
          { value: "dc-circuits", label: "D.C. circuits" },
          { value: "particle-physics", label: "Particle physics" },
        ],
      },
      {
        paper: 2,
        name: "Paper 2 — AS Structured Questions",
        shortName: "Paper 2 (AS)",
        topics: [
          { value: "physical-quantities-units", label: "Physical quantities and units" },
          { value: "kinematics-physics", label: "Kinematics" },
          { value: "dynamics", label: "Dynamics" },
          { value: "forces-density-pressure", label: "Forces, density and pressure" },
          { value: "work-energy-power", label: "Work, energy and power" },
          { value: "deformation-of-solids", label: "Deformation of solids" },
          { value: "waves", label: "Waves" },
          { value: "superposition", label: "Superposition" },
          { value: "electricity", label: "Electricity" },
          { value: "dc-circuits", label: "D.C. circuits" },
          { value: "particle-physics", label: "Particle physics" },
        ],
      },
      {
        paper: 4,
        name: "Paper 4 — A-Level Structured Questions",
        shortName: "Paper 4 (A2)",
        topics: [
          { value: "motion-in-a-circle", label: "Motion in a circle" },
          { value: "gravitational-fields", label: "Gravitational fields" },
          { value: "temperature-ideal-gases", label: "Temperature & ideal gases" },
          { value: "thermodynamics", label: "Thermodynamics" },
          { value: "oscillations", label: "Oscillations" },
          { value: "electric-fields", label: "Electric fields" },
          { value: "capacitance", label: "Capacitance" },
          { value: "magnetic-fields", label: "Magnetic fields" },
          { value: "alternating-currents", label: "Alternating currents" },
          { value: "quantum-physics", label: "Quantum physics" },
          { value: "nuclear-physics", label: "Nuclear physics" },
          { value: "medical-physics", label: "Medical physics" },
          { value: "astronomy-cosmology", label: "Astronomy and cosmology" },
        ],
      },
    ],
  },
  {
    code: 9701,
    name: "Chemistry",
    papers: [
      {
        paper: 1,
        name: "Paper 1 — Multiple Choice",
        shortName: "Paper 1 (MCQ)",
        topics: [
          { value: "atomic-structure", label: "Atomic structure" },
          { value: "atoms-molecules-stoichiometry", label: "Atoms, molecules & stoichiometry" },
          { value: "chemical-bonding", label: "Chemical bonding" },
          { value: "states-of-matter", label: "States of matter" },
          { value: "chemical-energetics", label: "Chemical energetics" },
          { value: "electrochemistry", label: "Electrochemistry" },
          { value: "equilibria", label: "Equilibria" },
          { value: "reaction-kinetics", label: "Reaction kinetics" },
          { value: "periodicity", label: "The Periodic Table: periodicity" },
          { value: "group-2", label: "Group 2" },
          { value: "group-17", label: "Group 17" },
          { value: "nitrogen-sulfur", label: "Nitrogen and sulfur" },
          { value: "organic-chemistry-as", label: "AS Organic chemistry" },
        ],
      },
      {
        paper: 2,
        name: "Paper 2 — AS Structured Questions",
        shortName: "Paper 2 (AS)",
        topics: [
          { value: "atomic-structure", label: "Atomic structure" },
          { value: "atoms-molecules-stoichiometry", label: "Atoms, molecules & stoichiometry" },
          { value: "chemical-bonding", label: "Chemical bonding" },
          { value: "states-of-matter", label: "States of matter" },
          { value: "chemical-energetics", label: "Chemical energetics" },
          { value: "electrochemistry", label: "Electrochemistry" },
          { value: "equilibria", label: "Equilibria" },
          { value: "reaction-kinetics", label: "Reaction kinetics" },
          { value: "periodicity", label: "The Periodic Table: periodicity" },
          { value: "group-2", label: "Group 2" },
          { value: "group-17", label: "Group 17" },
          { value: "nitrogen-sulfur", label: "Nitrogen and sulfur" },
          { value: "organic-chemistry-as", label: "AS Organic chemistry" },
        ],
      },
      {
        paper: 4,
        name: "Paper 4 — A-Level Structured Questions",
        shortName: "Paper 4 (A2)",
        topics: [
          { value: "chemical-energetics-a2", label: "Chemical energetics (A2)" },
          { value: "electrochemistry-a2", label: "Electrochemistry (A2)" },
          { value: "equilibria-a2", label: "Equilibria (A2)" },
          { value: "reaction-kinetics-a2", label: "Reaction kinetics (A2)" },
          { value: "transition-elements", label: "Transition elements" },
          { value: "organic-chemistry-a2", label: "A2 Organic chemistry" },
          { value: "analytical-techniques", label: "Analytical techniques" },
        ],
      },
    ],
  },
  {
    code: 9618,
    name: "Computer Science",
    papers: [
      {
        paper: 1,
        name: "Paper 1 — Theory Fundamentals",
        shortName: "Paper 1 (Theory)",
        topics: [
          { value: "information-representation", label: "Information representation" },
          { value: "communication", label: "Communication" },
          { value: "hardware", label: "Hardware" },
          { value: "processor-fundamentals", label: "Processor fundamentals" },
          { value: "system-software", label: "System software" },
          { value: "security-privacy-integrity", label: "Security, privacy & data integrity" },
          { value: "ethics-ownership", label: "Ethics and ownership" },
          { value: "databases", label: "Databases" },
        ],
      },
      {
        paper: 2,
        name: "Paper 2 — Problem-solving & Programming",
        shortName: "Paper 2 (Programming)",
        topics: [
          { value: "algorithm-design", label: "Algorithm design & problem-solving" },
          { value: "data-types-structures", label: "Data types and structures" },
          { value: "programming", label: "Programming" },
          { value: "software-development", label: "Software development" },
        ],
      },
    ],
  },
  {
    code: 9609,
    name: "Business",
    papers: [
      {
        paper: 1,
        name: "Paper 1 — Business Concepts 1 (AS)",
        shortName: "Paper 1 (AS)",
        topics: [
          { value: "enterprise", label: "Enterprise" },
          { value: "business-structure", label: "Business structure" },
          { value: "size-of-business", label: "Size of business" },
          { value: "business-objectives", label: "Business objectives" },
          { value: "stakeholders", label: "Stakeholders in a business" },
          { value: "human-resource-management-as", label: "Human resource management (AS)" },
          { value: "motivation", label: "Motivation" },
          { value: "management", label: "Management" },
          { value: "marketing-as", label: "The nature of marketing" },
          { value: "market-research", label: "Market research" },
          { value: "marketing-mix", label: "The marketing mix" },
          { value: "operations-management-as", label: "The nature of operations" },
          { value: "inventory-management", label: "Inventory management" },
          { value: "capacity-utilisation-outsourcing", label: "Capacity utilisation & outsourcing" },
          { value: "business-finance", label: "Business finance" },
          { value: "cash-flow-forecasting", label: "Forecasting & managing cash flows" },
          { value: "costs", label: "Costs" },
          { value: "budgets", label: "Budgets" },
        ],
      },
      {
        paper: 2,
        name: "Paper 2 — Business Concepts 2 (AS Data Response)",
        shortName: "Paper 2 (AS)",
        topics: [
          { value: "enterprise", label: "Enterprise" },
          { value: "business-structure", label: "Business structure" },
          { value: "size-of-business", label: "Size of business" },
          { value: "business-objectives", label: "Business objectives" },
          { value: "stakeholders", label: "Stakeholders in a business" },
          { value: "human-resource-management-as", label: "Human resource management (AS)" },
          { value: "motivation", label: "Motivation" },
          { value: "management", label: "Management" },
          { value: "marketing-as", label: "The nature of marketing" },
          { value: "market-research", label: "Market research" },
          { value: "marketing-mix", label: "The marketing mix" },
          { value: "operations-management-as", label: "The nature of operations" },
          { value: "inventory-management", label: "Inventory management" },
          { value: "capacity-utilisation-outsourcing", label: "Capacity utilisation & outsourcing" },
          { value: "business-finance", label: "Business finance" },
          { value: "cash-flow-forecasting", label: "Forecasting & managing cash flows" },
          { value: "costs", label: "Costs" },
          { value: "budgets", label: "Budgets" },
        ],
      },
      {
        paper: 3,
        name: "Paper 3 — Business Decision-Making (A-Level)",
        shortName: "Paper 3 (A2)",
        topics: [
          { value: "external-influences", label: "External influences on business activity" },
          { value: "business-strategy", label: "Business strategy" },
          { value: "corporate-planning", label: "Corporate planning & implementation" },
          { value: "organisational-structure", label: "Organisational structure" },
          { value: "business-communication", label: "Business communication" },
          { value: "leadership", label: "Leadership" },
          { value: "human-resource-strategy", label: "Human resource management strategy" },
          { value: "marketing-analysis", label: "Marketing analysis" },
          { value: "marketing-strategy", label: "Marketing strategy" },
          { value: "location-scale", label: "Location and scale" },
          { value: "quality-management", label: "Quality management" },
          { value: "operations-strategy", label: "Operations strategy" },
          { value: "financial-statements", label: "Financial statements" },
          { value: "ratio-analysis", label: "Analysis of published accounts" },
          { value: "investment-appraisal", label: "Investment appraisal" },
          { value: "finance-accounting-strategy", label: "Finance & accounting strategy" },
        ],
      },
      {
        paper: 4,
        name: "Paper 4 — Business Strategy (A-Level)",
        shortName: "Paper 4 (A2)",
        topics: [
          { value: "external-influences", label: "External influences on business activity" },
          { value: "business-strategy", label: "Business strategy" },
          { value: "corporate-planning", label: "Corporate planning & implementation" },
          { value: "human-resource-strategy", label: "Human resource management strategy" },
          { value: "marketing-strategy", label: "Marketing strategy" },
          { value: "operations-strategy", label: "Operations strategy" },
          { value: "finance-accounting-strategy", label: "Finance & accounting strategy" },
        ],
      },
    ],
  },
] as const;

export const ALL_TOPIC_OPTIONS: SyllabusTopic[] = Array.from(
  new Map(
    SYLLABUS_SUBJECTS.flatMap((s) => s.papers.flatMap((p) => [...p.topics])).map((t) => [t.value, t]),
  ).values(),
);

export function getSubject(code: number): SyllabusSubject {
  return SYLLABUS_SUBJECTS.find((s) => s.code === code) ?? SYLLABUS_SUBJECTS[0];
}

export function getPaper(code: number, paperNum: number): SyllabusPaper {
  const subj = getSubject(code);
  return subj.papers.find((p) => p.paper === paperNum) ?? subj.papers[0];
}

export function getTopicsForComponent(code: number, paperNum: number): readonly SyllabusTopic[] {
  return getPaper(code, paperNum).topics;
}

export function topicLabel(value: string): string {
  return ALL_TOPIC_OPTIONS.find((t) => t.value === value)?.label ?? value;
}
