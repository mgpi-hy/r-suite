import { useState, useCallback, useEffect } from 'react';
import type { ContentType, AdaptationResponse, HistoryEntry } from './engine/types';
import { adaptContent, checkBackendStatus } from './engine/api';
import { validateRequest } from './engine/validation';
import { getPresetById } from './engine/presets';
import NavBar from './components/NavBar';
import AdaptView from './components/AdaptView';
import HistoryView from './components/HistoryView';
import SettingsView from './components/SettingsView';
import { saveEntry, loadEntries } from './lib/history';

type View = 'adapt' | 'history' | 'settings';

function App() {
  // Navigation
  const [view, setView] = useState<View>('adapt');

  // Backend status
  const [backendStatus, setBackendStatus] = useState<{ cli_available: boolean; status: string }>({ cli_available: false, status: 'checking' });

  // Adapt state
  const [content, setContent] = useState('');
  const [contentType, setContentType] = useState<ContentType>('reading_passage');
  const [gradeLevel, setGradeLevel] = useState(5);
  const [audienceAge, setAudienceAge] = useState(10);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [teacherNotes, setTeacherNotes] = useState('');
  const [ellMode, setEllMode] = useState(false);
  const [widaLevel, setWidaLevel] = useState(3);
  const [activePreset, setActivePreset] = useState('custom');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AdaptationResponse | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  // History
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);

  // Check backend on mount
  useEffect(() => {
    checkBackendStatus().then(setBackendStatus);
  }, []);

  // Load history on mount
  useEffect(() => {
    loadEntries().then(setHistoryEntries).catch(() => setWarnings(['History could not be loaded. Browser storage may be unavailable.']));
  }, []);

  const handlePresetChange = useCallback((presetId: string) => {
    setActivePreset(presetId);
    const preset = getPresetById(presetId);
    if (!preset || presetId === 'custom') return;

    setSelectedSkills(preset.skills);
    if (preset.ellMode !== undefined) setEllMode(preset.ellMode);
    if (preset.widaLevel !== undefined) setWidaLevel(preset.widaLevel);
    if (preset.gradeDelta !== undefined && preset.gradeDelta !== 0) {
      setGradeLevel((prev) => Math.max(0, Math.min(12, prev + preset.gradeDelta!)));
    }
  }, []);

  const handleSkillToggle = useCallback((skillId: string) => {
    setActivePreset('custom');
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
      ellMode: ellMode || undefined,
      widaLevel: ellMode ? widaLevel : undefined,
    };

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

      // Save to history
      if (response.adapted_content) {
        const entry: HistoryEntry = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          request,
          response,
        };
        try {
          await saveEntry(entry);
          setHistoryEntries((prev) => [entry, ...prev].slice(0, 100));
        } catch {
          setWarnings(prev => [...prev, 'Adaptation generated, but history could not be saved. Export it before closing.']);
        }
      }
    } catch {
      setWarnings((prev) => [...prev, 'Failed to connect to backend.']);
    } finally {
      setIsLoading(false);
    }
  }, [content, contentType, gradeLevel, audienceAge, selectedSkills, teacherNotes, ellMode, widaLevel]);

  const handleLoadFromHistory = useCallback((entry: HistoryEntry) => {
    setContent(entry.request.content);
    setContentType(entry.request.contentType);
    setGradeLevel(entry.request.gradeLevel);
    setAudienceAge(entry.request.audienceAge);
    setSelectedSkills(entry.request.skills);
    setTeacherNotes(entry.request.teacherNotes || '');
    setEllMode(entry.request.ellMode || false);
    setWidaLevel(entry.request.widaLevel || 3);
    setResult(entry.response);
    setWarnings([]);
    setView('adapt');
  }, []);

  return (
    <div className="flex flex-col h-screen bg-[var(--color-bg)]">
      <NavBar
        view={view}
        onViewChange={setView}
        backendStatus={backendStatus}
      />

      <main className="flex-1 min-h-0 overflow-hidden">
        {view === 'adapt' && (
          <AdaptView
            content={content}
            onContentChange={setContent}
            contentType={contentType}
            onContentTypeChange={setContentType}
            gradeLevel={gradeLevel}
            onGradeChange={setGradeLevel}
            audienceAge={audienceAge}
            onAgeChange={setAudienceAge}
            selectedSkills={selectedSkills}
            onSkillToggle={handleSkillToggle}
            teacherNotes={teacherNotes}
            onTeacherNotesChange={setTeacherNotes}
            ellMode={ellMode}
            onEllModeChange={setEllMode}
            widaLevel={widaLevel}
            onWidaLevelChange={setWidaLevel}
            activePreset={activePreset}
            onPresetChange={handlePresetChange}
            isLoading={isLoading}
            result={result}
            warnings={warnings}
            onGenerate={handleGenerate}
          />
        )}
        {view === 'history' && (
          <HistoryView
            entries={historyEntries}
            onLoad={handleLoadFromHistory}
            onEntriesChange={setHistoryEntries}
          />
        )}
        {view === 'settings' && (
          <SettingsView backendStatus={backendStatus} />
        )}
      </main>
    </div>
  );
}

export default App;
