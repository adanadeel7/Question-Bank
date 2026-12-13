"""
Shared Cambridge A-Level syllabus catalog for the AI Agent.
Must stay in sync with Server/src/config/syllabus.ts and Client/src/lib/syllabus.ts.
"""

from __future__ import annotations

SYLLABUS_TOPICS: dict[tuple[int, int], tuple[str, list[str]]] = {
    (9709, 1): (
        "Mathematics 9709 Paper 1 (Pure Mathematics 1)",
        [
            "quadratics",
            "functions",
            "coordinate-geometry",
            "circular-measure",
            "trigonometry",
            "series",
            "differentiation",
            "integration",
        ],
    ),
    (9709, 3): (
        "Mathematics 9709 Paper 3 (Pure Mathematics 3)",
        [
            "algebra",
            "logarithms-exponentials",
            "trigonometry-p3",
            "differentiation-p3",
            "integration-p3",
            "numerical-solutions",
            "vectors",
            "differential-equations",
            "complex-numbers",
        ],
    ),
    (9709, 4): (
        "Mathematics 9709 Paper 4 (Mechanics)",
        [
            "forces-equilibrium",
            "kinematics",
            "momentum",
            "newtons-laws",
            "energy-work-power",
        ],
    ),
    (9709, 5): (
        "Mathematics 9709 Paper 5 (Probability & Statistics 1)",
        [
            "representation-of-data",
            "permutations-combinations",
            "probability",
            "discrete-random-variables",
            "normal-distribution",
        ],
    ),
    (9702, 1): (
        "Physics 9702 Paper 1 (AS Multiple Choice)",
        [
            "physical-quantities-units",
            "kinematics-physics",
            "dynamics",
            "forces-density-pressure",
            "work-energy-power",
            "deformation-of-solids",
            "waves",
            "superposition",
            "electricity",
            "dc-circuits",
            "particle-physics",
        ],
    ),
    (9702, 2): (
        "Physics 9702 Paper 2 (AS Structured Questions)",
        [
            "physical-quantities-units",
            "kinematics-physics",
            "dynamics",
            "forces-density-pressure",
            "work-energy-power",
            "deformation-of-solids",
            "waves",
            "superposition",
            "electricity",
            "dc-circuits",
            "particle-physics",
        ],
    ),
    (9702, 4): (
        "Physics 9702 Paper 4 (A-Level Structured Questions)",
        [
            "motion-in-a-circle",
            "gravitational-fields",
            "temperature-ideal-gases",
            "thermodynamics",
            "oscillations",
            "electric-fields",
            "capacitance",
            "magnetic-fields",
            "alternating-currents",
            "quantum-physics",
            "nuclear-physics",
            "medical-physics",
            "astronomy-cosmology",
        ],
    ),
    (9701, 1): (
        "Chemistry 9701 Paper 1 (AS Multiple Choice)",
        [
            "atomic-structure",
            "atoms-molecules-stoichiometry",
            "chemical-bonding",
            "states-of-matter",
            "chemical-energetics",
            "electrochemistry",
            "equilibria",
            "reaction-kinetics",
            "periodicity",
            "group-2",
            "group-17",
            "nitrogen-sulfur",
            "organic-chemistry-as",
        ],
    ),
    (9701, 2): (
        "Chemistry 9701 Paper 2 (AS Structured Questions)",
        [
            "atomic-structure",
            "atoms-molecules-stoichiometry",
            "chemical-bonding",
            "states-of-matter",
            "chemical-energetics",
            "electrochemistry",
            "equilibria",
            "reaction-kinetics",
            "periodicity",
            "group-2",
            "group-17",
            "nitrogen-sulfur",
            "organic-chemistry-as",
        ],
    ),
    (9701, 4): (
        "Chemistry 9701 Paper 4 (A-Level Structured Questions)",
        [
            "chemical-energetics-a2",
            "electrochemistry-a2",
            "equilibria-a2",
            "reaction-kinetics-a2",
            "transition-elements",
            "organic-chemistry-a2",
            "analytical-techniques",
        ],
    ),
    (9618, 1): (
        "Computer Science 9618 Paper 1 (Theory Fundamentals)",
        [
            "information-representation",
            "communication",
            "hardware",
            "processor-fundamentals",
            "system-software",
            "security-privacy-integrity",
            "ethics-ownership",
            "databases",
        ],
    ),
    (9618, 2): (
        "Computer Science 9618 Paper 2 (Problem-solving & Programming)",
        [
            "algorithm-design",
            "data-types-structures",
            "programming",
            "software-development",
        ],
    ),
}

SUBJECT_NAMES: dict[int, str] = {
    9709: "Mathematics",
    9702: "Physics",
    9701: "Chemistry",
    9618: "Computer Science",
}


def get_component_syllabus(code: int, paper: int) -> tuple[str, list[str]]:
    if (code, paper) in SYLLABUS_TOPICS:
        return SYLLABUS_TOPICS[(code, paper)]
    # Fallback to 9709 Paper 1 if unknown
    return SYLLABUS_TOPICS[(9709, 1)]
