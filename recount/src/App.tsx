import { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import type { Platform, PlatformData } from './parsers/index.ts';
import { parseForPlatform } from './parsers/index.ts';
import UploadZone from './components/UploadZone.tsx';
import Dashboard from './components/Dashboard.tsx';
import { TuiShell, TuiHeader } from './components/TuiShell.tsx';

const STORAGE_KEY = 'recount-datasets';

function saveDatasets(datasets: PlatformData[]): void {
  try {
    const serializable = datasets.map((d) => ({
      ...d,
      points: d.points.map((p) => ({ ...p, timestamp: p.timestamp.toISOString() })),
      stats: {
        ...d.stats,
        dateRange: {
          start: d.stats.dateRange.start.toISOString(),
          end: d.stats.dateRange.end.toISOString(),
        },
      },
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // storage full or unavailable, silently fail
  }
}

function loadDatasets(): PlatformData[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
    return parsed.map((d: Record<string, unknown>) => ({
      ...d,
      points: (d.points as Array<Record<string, unknown>>).map((p: Record<string, unknown>) => ({
        ...p,
        timestamp: new Date(p.timestamp as string),
      })),
      stats: {
        ...(d.stats as Record<string, unknown>),
        dateRange: {
          start: new Date(((d.stats as Record<string, unknown>).dateRange as Record<string, string>).start),
          end: new Date(((d.stats as Record<string, unknown>).dateRange as Record<string, string>).end),
        },
      },
    })) as PlatformData[];
  } catch {
    return [];
  }
}

export default function App() {
  const [datasets, setDatasets] = useState<PlatformData[]>(() => loadDatasets());
  const [error, setError] = useState<string | null>(null);
  const [loadingPlatform, setLoadingPlatform] = useState<string | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
  const [showUpload, setShowUpload] = useState(true);

  // Persist datasets to localStorage whenever they change
  useEffect(() => {
    saveDatasets(datasets);
  }, [datasets]);

  const handleClearData = useCallback(() => {
    setDatasets([]);
    localStorage.removeItem(STORAGE_KEY);
    setShowUpload(true);
  }, []);

  const mainPaneRef = useRef<HTMLElement>(null);

  const tuiPanes = useMemo(() => [
    { name: showUpload ? 'upload' : 'dashboard', ref: mainPaneRef },
  ], [showUpload]);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest('input, textarea, select, button, a, [contenteditable="true"], dialog, [role="dialog"]')) return
      if (event.key === 'u') setShowUpload(value => !value || datasets.length === 0)
      if (event.key === 'd' && datasets.length > 0) setShowUpload(false)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [datasets.length])

  const tuiShortcuts = useMemo(() => [
    {
      category: 'Recount',
      items: [
        { keys: ['u'], description: 'Toggle upload view' },
        { keys: ['d'], description: 'Toggle dashboard view' },
      ],
    },
  ], []);

  const handleFilesSelected = useCallback(
    async (files: File[], platform: Platform) => {
      setLoadingPlatform(platform);
      setError(null);

      try {
        const result = await parseForPlatform(platform, files);

        if (result.success && result.data) {
          setDatasets((prev) => {
            const filtered = prev.filter((d) => d.platform !== platform);
            return [...filtered, result.data!];
          });
          setShowUpload(false);
          setSelectedPlatform(null);
        } else {
          setError(result.error ?? 'Unknown parse error');
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoadingPlatform(null);
      }
    },
    []
  );

  const hasDashboard = datasets.length > 0;

  return (
    <div className="project-app w-full bg-bg">
      {/* Top bar */}
      <TuiHeader appName="recount"><div className="flex items-baseline gap-3">

          <span className="text-fg-dim text-xs tracking-wider">
            personal data archaeology
          </span>
        </div>
        <div className="flex items-center gap-4">
          {hasDashboard && (
            <button
              onClick={() => setShowUpload(!showUpload)}
              className="text-xs text-pine hover:text-pine-bright uppercase tracking-widest cursor-pointer"
            >
              {showUpload ? 'view dashboard' : '+ add platform'}
            </button>
          )}
          {hasDashboard && (
            <button
              onClick={handleClearData}
              className="text-xs text-blood hover:text-blood/80 uppercase tracking-widest cursor-pointer"
            >
              clear data
            </button>
          )}
          {hasDashboard && (
            <span className="text-xs text-fg-dim">
              {datasets.length} platform{datasets.length !== 1 ? 's' : ''} loaded
            </span>
          )}
        </div>
      </TuiHeader>

      {/* Main content */}
      <main ref={mainPaneRef} tabIndex={-1} className="flex-1 overflow-hidden outline-none">
        {/* Upload panel */}
        {showUpload && (
          <div className="recount-upload h-full flex flex-col overflow-y-auto">
            {!hasDashboard && (
              <div className="mb-7">
                <h2 className="text-amber text-sm font-bold tracking-[0.3em] uppercase mb-2">
                  # Explore your data
                </h2>
                <p className="text-fg-dim text-xs tracking-[0.2em] uppercase">
                  Import an archive, then explore its patterns.
                </p>
                <div className="mt-4 text-fg-dim text-xs max-w-xl leading-relaxed">
                  Upload your data exports. Twitter archives, Spotify history,
                  Reddit comments, Discord messages, ChatGPT conversations,
                  Claude chats, and more. Load as many platforms as you want.
                </div>
              </div>
            )}

            {hasDashboard && (
              <div className="mb-8 text-center">
                <div className="text-fg-dim text-xs uppercase tracking-widest mb-2">
                  loaded: {datasets.map((d) => d.platform).join(', ')}
                </div>
                <div className="text-fg-dim text-xs">
                  add another platform below, or{' '}
                  <button
                    onClick={() => setShowUpload(false)}
                    className="text-pine hover:text-pine-bright cursor-pointer underline"
                  >
                    view dashboard
                  </button>
                </div>
              </div>
            )}

            {loadingPlatform && (
              <div className="mb-6 text-center">
                <div className="text-pine text-sm tracking-widest animate-pulse">
                  parsing {loadingPlatform}...
                </div>
              </div>
            )}

            {error && (
              <div className="mb-6 text-center max-w-md">
                <div className="text-blood text-xs uppercase tracking-widest mb-2">
                  parse error
                </div>
                <div className="text-fg text-xs leading-relaxed">
                  {error}
                </div>
              </div>
            )}

            <UploadZone
              onFilesSelected={handleFilesSelected}
              selectedPlatform={selectedPlatform}
              onPlatformSelect={setSelectedPlatform}
            />
          </div>
        )}

        {/* Dashboard */}
        {!showUpload && hasDashboard && <Dashboard datasets={datasets} />}
      </main>
      <TuiShell appName="recount" panes={tuiPanes} shortcuts={tuiShortcuts} />
    </div>
  );
}
