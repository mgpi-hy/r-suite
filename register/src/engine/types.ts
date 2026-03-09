// Register Engine Types v2

export type ContentType =
  | "reading_passage"
  | "word_problem"
  | "science_text"
  | "social_studies_text"
  | "procedural_text";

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
  ellMode?: boolean;
  widaLevel?: number; // 1-6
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
  lexile_estimate_original?: number;
  lexile_estimate_adapted?: number;
  fp_level_original?: string;
  fp_level_adapted?: string;
  fk_score_original?: number;
  fk_score_adapted?: number;
}

export interface AdaptationResponse {
  adapted_content: string;
  adaptation_notes: AdaptationNote[];
  readability_metrics: ReadabilityMetrics;
  warnings: string[];
}

// Preset bundles
export interface PresetBundle {
  id: string;
  label: string;
  description: string;
  skills: string[];
  gradeDelta?: number; // negative = below current grade
  ellMode?: boolean;
  widaLevel?: number;
}

// History entry
export interface HistoryEntry {
  id: string;
  timestamp: number;
  request: AdaptationRequest;
  response: AdaptationResponse;
}
