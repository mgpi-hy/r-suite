// Rhetor data model — structural persuasion analysis

export type Sensitivity = 'low' | 'medium' | 'high';

export type Category =
  | 'logical_structural'
  | 'emotional_psychological'
  | 'social_authority'
  | 'linguistic_rhetorical';

export type Severity = 'benign' | 'moderate' | 'manipulative';

export type StructuralDependence = 'load-bearing' | 'supporting' | 'decorative';

export type DivergenceSeverity = 'notable' | 'significant';

export type Density = 'sparse' | 'moderate' | 'dense';

export interface AnalysisRequest {
  text: string;
  sensitivity: Sensitivity;
}

export interface AnalysisResult {
  annotations: Annotation[];
  summary: AnalysisSummary;
  raw_text: string;
}

export interface Annotation {
  id: string;
  start_offset: number;
  end_offset: number;
  technique_id: string;
  technique_name: string;
  category: Category;
  severity: Severity;
  explanation: string;
  structural_dependence: StructuralDependence;
  interacts_with: string[];
}

export interface AnalysisSummary {
  primary_techniques: string[];
  strategy_characterization: string;
  category_distribution: Record<Category, number>;
  interaction_pairs: InteractionPair[];
  divergence_flags: DivergenceFlag[];
  overall_density: Density;
}

export interface InteractionPair {
  technique_a: string;
  technique_b: string;
  effect: string;
}

export interface DivergenceFlag {
  tonal_signal: string;
  structural_signal: string;
  severity: DivergenceSeverity;
  explanation: string;
}

export interface Technique {
  id: string;
  name: string;
  category: Category;
  detection_signature: string;
  benign_end: string;
  manipulative_end: string;
}

export interface TechniqueCategory {
  id: Category;
  label: string;
  color: string;
  techniques: Technique[];
}
