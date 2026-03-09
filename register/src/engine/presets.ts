import type { PresetBundle } from "./types";

export const PRESETS: PresetBundle[] = [
  {
    id: "custom",
    label: "Custom",
    description: "Manual skill selection and configuration.",
    skills: [],
  },
  {
    id: "iep_intervention",
    label: "IEP Intervention",
    description: "Foundational reading skills for students with IEP reading goals. Sets grade 2 levels below current.",
    skills: ["decoding", "fluency", "literal_comprehension"],
    gradeDelta: -2,
  },
  {
    id: "ell_scaffolding",
    label: "ELL Scaffolding",
    description: "Academic language support for English Language Learners. Enables ELL mode.",
    skills: ["vocabulary_in_context", "literal_comprehension", "text_structure"],
    ellMode: true,
    widaLevel: 3,
  },
  {
    id: "below_grade",
    label: "Below-Grade",
    description: "General support for students reading below grade level.",
    skills: ["fluency", "main_idea", "vocabulary_in_context"],
  },
  {
    id: "grade_level_review",
    label: "Grade-Level Review",
    description: "Strengthen higher-order skills at current grade level. No grade change.",
    skills: ["text_structure", "argumentation", "critical_analysis"],
    gradeDelta: 0,
  },
];

export function getPresetById(id: string): PresetBundle | undefined {
  return PRESETS.find((p) => p.id === id);
}
