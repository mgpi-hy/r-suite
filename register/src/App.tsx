import { useState, useCallback } from 'react';
import type { ContentType, AdaptationResponse } from './engine/types';
import { adaptContent } from './engine/api';
import { validateRequest } from './engine/validation';
import Header from './components/Header';
import ContentInput from './components/ContentInput';
import ControlPanel from './components/ControlPanel';
import ResultView from './components/ResultView';

function App() {
  const [content, setContent] = useState('');
  const [contentType, setContentType] = useState<ContentType>('reading_passage');
  const [gradeLevel, setGradeLevel] = useState(5);
  const [audienceAge, setAudienceAge] = useState(10);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [teacherNotes, setTeacherNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AdaptationResponse | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const handleSkillToggle = useCallback((skillId: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skillId)
        ? prev.filter((id) => id !== skillId)
        : prev.length < 3
          ? [...prev, skillId]
          : prev
    );
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!content.trim() || selectedSkills.length === 0) return;

    const request = {
      content,
      contentType,
      gradeLevel,
      audienceAge,
      skills: selectedSkills,
      teacherNotes: teacherNotes || undefined,
    };

    // Run validation and show warnings immediately
    const validation = validateRequest(request);
    setWarnings(validation.warnings);

    if (!validation.valid) {
      setWarnings([...validation.errors, ...validation.warnings]);
      return;
    }

    setIsLoading(true);
    setResult(null);

    try {
      const response = await adaptContent(request);
      setResult(response);
      if (response.warnings.length > 0) {
        setWarnings((prev) => [...prev, ...response.warnings]);
      }
    } catch {
      setWarnings((prev) => [...prev, 'Failed to connect to adaptation service.']);
    } finally {
      setIsLoading(false);
    }
  }, [content, contentType, gradeLevel, audienceAge, selectedSkills, teacherNotes]);

  return (
    <div className="flex flex-col h-screen bg-[var(--color-bg)]">
      <Header />

      <div className="flex flex-1 min-h-0">
        {/* Left: Input + Results */}
        <div className="flex flex-col flex-1 min-w-0">
          {/* Content input area */}
          <div className="h-[40%] border-b border-[var(--color-border)]">
            <ContentInput
              content={content}
              onChange={setContent}
              contentType={contentType}
              onContentTypeChange={setContentType}
            />
          </div>

          {/* Results area */}
          <div className="flex-1 min-h-0">
            <ResultView
              original={content}
              result={result}
              isLoading={isLoading}
            />
          </div>
        </div>

        {/* Right: Control panel */}
        <div className="w-72 border-l border-[var(--color-border)] bg-[var(--color-bg)] shrink-0">
          <ControlPanel
            gradeLevel={gradeLevel}
            audienceAge={audienceAge}
            selectedSkills={selectedSkills}
            contentType={contentType}
            onGradeChange={setGradeLevel}
            onAgeChange={setAudienceAge}
            onSkillToggle={handleSkillToggle}
            onGenerate={handleGenerate}
            isLoading={isLoading}
            warnings={warnings}
            teacherNotes={teacherNotes}
            onTeacherNotesChange={setTeacherNotes}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
