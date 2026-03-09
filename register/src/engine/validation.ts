// Register Engine Validation
// Input validation for adaptation requests

import type { AdaptationRequest } from "./types";
import { getSkillById, getInteraction, getMismatches } from "./taxonomy";

export interface ValidationResult {
  valid: boolean;
  warnings: string[];
  errors: string[];
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter((w) => w.length > 0).length;
}

function gradeImpliedAge(grade: number): number {
  return grade + 5;
}

export function validateRequest(request: AdaptationRequest): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // ── Content checks ──

  if (!request.content || request.content.trim().length === 0) {
    errors.push("Content is empty. Provide text to adapt.");
  } else {
    const wc = wordCount(request.content);
    if (wc < 50) {
      warnings.push(
        `Content is very short (${wc} words). Adaptation quality improves with at least 50 words of source material.`
      );
    }
    if (wc > 2000) {
      warnings.push(
        `Content is very long (${wc} words). Consider splitting into smaller passages for better adaptation quality. Results may be truncated.`
      );
    }
  }

  // ── Grade level ──

  if (
    request.gradeLevel < 0 ||
    request.gradeLevel > 12 ||
    !Number.isInteger(request.gradeLevel)
  ) {
    errors.push(
      "Grade level must be an integer from 0 (Kindergarten) to 12."
    );
  }

  // ── Audience age ──

  if (
    request.audienceAge < 5 ||
    request.audienceAge > 18 ||
    !Number.isInteger(request.audienceAge)
  ) {
    errors.push("Audience age must be an integer from 5 to 18.");
  }

  // Age/grade mismatch warning
  if (
    Number.isInteger(request.gradeLevel) &&
    Number.isInteger(request.audienceAge) &&
    request.gradeLevel >= 0 &&
    request.gradeLevel <= 12 &&
    request.audienceAge >= 5 &&
    request.audienceAge <= 18
  ) {
    const implied = gradeImpliedAge(request.gradeLevel);
    if (request.audienceAge < implied) {
      warnings.push(
        `Audience age (${request.audienceAge}) is younger than the typical age for ${request.gradeLevel === 0 ? "Kindergarten" : `Grade ${request.gradeLevel}`} (age ${implied}). The adapted content will use ${request.gradeLevel === 0 ? "Kindergarten" : `Grade ${request.gradeLevel}`}-level language with content appropriate for a ${request.audienceAge}-year-old. Verify this is intended.`
      );
    }
    if (request.audienceAge > implied + 4) {
      warnings.push(
        `Large age/grade gap: audience is ${request.audienceAge} but target level is ${request.gradeLevel === 0 ? "Kindergarten" : `Grade ${request.gradeLevel}`} (typical age ${implied}). Age-appropriate content themes will be used. This is a ${request.audienceAge - implied}-year gap.`
      );
    }
  }

  // ── Skills ──

  if (!request.skills || request.skills.length === 0) {
    errors.push("Select at least 1 skill to target.");
  } else if (request.skills.length > 3) {
    errors.push(
      `Too many skills selected (${request.skills.length}). Select 1-3 skills for best results.`
    );
  }

  // Validate skill IDs exist
  if (request.skills) {
    for (const skillId of request.skills) {
      const skill = getSkillById(skillId);
      if (!skill) {
        errors.push(`Unknown skill ID: "${skillId}".`);
      }
    }
  }

  // Content type / skill mismatch warnings
  if (request.skills && request.skills.length > 0) {
    const mismatches = getMismatches(request.contentType, request.skills);
    for (const m of mismatches) {
      warnings.push(m.warning);
    }
  }

  // Tensioned skill pair warnings
  if (request.skills && request.skills.length >= 2) {
    for (let i = 0; i < request.skills.length; i++) {
      for (let j = i + 1; j < request.skills.length; j++) {
        const interaction = getInteraction(request.skills[i], request.skills[j]);
        if (interaction && interaction.type === "tensioned") {
          const skillA = getSkillById(request.skills[i]);
          const skillB = getSkillById(request.skills[j]);
          if (skillA && skillB) {
            warnings.push(
              `Tensioned skill pair: ${skillA.label} + ${skillB.label}. These skills have competing demands. The adaptation will balance them using the resolution strategy, but trade-offs are unavoidable.`
            );
          }
        }
      }
    }
  }

  // ── ELL/WIDA validation ──
  if (request.ellMode && request.widaLevel !== undefined) {
    if (request.widaLevel < 1 || request.widaLevel > 6 || !Number.isInteger(request.widaLevel)) {
      errors.push("WIDA level must be an integer from 1 to 6.");
    }
  }

  if (request.ellMode && !request.widaLevel) {
    warnings.push("ELL mode is enabled but no WIDA level is set. Defaulting to Level 3 (Developing).");
  }

  return {
    valid: errors.length === 0,
    warnings,
    errors,
  };
}
