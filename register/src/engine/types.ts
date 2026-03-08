// Register Engine Types
// Adaptive content tool type definitions

export type ContentType = "reading_passage" | "word_problem";

/** Grade level: K=0, 1-12 */
export type GradeLevel = number;

export type SkillDomain = "ela" | "math";

export interface Skill {
  id: string;
  label: string;
  domain: SkillDomain;
  description: string;
  strategy: string;
}

export interface SkillInteraction {
  skills: [string, string];
  type: "compatible" | "tensioned";
  resolution: string;
}

export interface ContentTypeMismatch {
  contentType: ContentType;
  skillId: string;
  warning: string;
}

export interface AdaptationRequest {
  content: string;
  contentType: ContentType;
  gradeLevel: GradeLevel;
  audienceAge: number;
  skills: string[];
  teacherNotes?: string;
}

export interface AdaptationNote {
  original_segment: string;
  adapted_segment: string;
  rationale: string;
  skills_addressed: string[];
  tension_resolution?: string;
}

export interface ReadabilityMetrics {
  estimated_original_grade_level: number;
  estimated_adapted_grade_level: number;
}

export interface AdaptationResponse {
  adapted_content: string;
  adaptation_notes: AdaptationNote[];
  readability_metrics: ReadabilityMetrics;
  warnings: string[];
}
