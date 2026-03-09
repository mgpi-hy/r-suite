import { useState, useCallback, useRef, useMemo } from 'react';
import type { Platform, PlatformData } from './parsers/index.ts';
import { parseForPlatform } from './parsers/index.ts';
import UploadZone from './components/UploadZone.tsx';
import Dashboard from './components/Dashboard.tsx';
import { TuiShell } from './components/TuiShell.tsx';

export default function App() {
  const [datasets, setDatasets] = useState<PlatformData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadingPlatform, setLoadingPlatform] = useState<string | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
  const [showUpload, setShowUpload] = useState(true);

  const mainPaneRef = useRef<HTMLElement>(null);

  const tuiPanes = useMemo(() => [
    { name: showUpload ? 'upload' : 'dashboard', ref: mainPaneRef },
  ], [showUpload]);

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
    <div className="w-full h-full bg-bg flex flex-col pb-7">
      {/* Top bar */}
      <header className="flex-none border-b border-border px-6 py-3 flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <h1
            className="text-fg-bright text-sm font-bold tracking-[0.3em] uppercase cursor-pointer"
            onClick={() => {
              setShowUpload(true);
              setError(null);
            }}
          >
            RECOUNT
          </h1>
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
            <span className="text-xs text-fg-dim">
              {datasets.length} platform{datasets.length !== 1 ? 's' : ''} loaded
            </span>
          )}
        </div>
      </header>

      {/* Main content */}
      <main ref={mainPaneRef} tabIndex={-1} className="flex-1 overflow-hidden outline-none">
        {/* Upload panel */}
        {showUpload && (
          <div className="h-full flex flex-col items-center justify-center px-6 overflow-y-auto">
            {!hasDashboard && (
              <div className="mb-12 text-center">
                <h2 className="text-fg-bright text-3xl font-bold tracking-[0.4em] uppercase mb-2">
                  RECOUNT
                </h2>
                <p className="text-fg-dim text-xs tracking-[0.2em] uppercase">
                  personal data archaeology
                </p>
                <div className="mt-4 text-fg-dim text-xs max-w-md mx-auto leading-relaxed">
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
