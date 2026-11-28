import { useState, useCallback, useEffect, useRef } from 'react';
import type {
  PipelineState,
  ThemeName,
  ServerEvent,
  StageEvent,
  SpecialistEvent,
  ResultEvent,
  AgentStartedEvent,
  AgentCompleteEvent,
  AgentErrorEvent,
} from './engine/types';
import { STAGE_DEFINITIONS } from './engine/types';
import { RectorSocket, getWsUrl } from './engine/websocket';
import TaskInput from './components/TaskInput';
import PipelineView from './components/PipelineView';
import SpecialistPanel from './components/SpecialistPanel';
import ResultView from './components/ResultView';
import TaskHistory from './components/TaskHistory';
import TuiShell from './components/TuiShell';

function initialPipelineState(): PipelineState {
  return {
    connected: false,
    running: false,
    currentTask: null,
    startedAt: null,
    stages: STAGE_DEFINITIONS.map((d) => ({ ...d, status: 'pending' as const })),
    specialists: [],
    result: null,
    error: null,
    agents: [],
    graphSummary: null,
  };
}

function App() {
  const [state, setState] = useState<PipelineState>(initialPipelineState);
  const [theme, setTheme] = useState<ThemeName>(() => {
    const saved = localStorage.getItem('rector-theme') as ThemeName | null;
    return saved && ['default', 'gruvbox', 'dracula', 'bloodmoon', 'seraph'].includes(saved) ? saved : 'default';
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [projectName, setProjectName] = useState<string | null>(null);
  const socketRef = useRef<RectorSocket | null>(null);
  const mainRef = useRef<HTMLDivElement>(null);

  // Apply and persist theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('rector-theme', theme);
  }, [theme]);

  // Fetch project info
  useEffect(() => {
    fetch('/api/status')
      .then((r) => r.json())
      .then((d: { project?: string }) => {
        if (d.project) setProjectName(d.project);
      })
      .catch(() => {});
  }, []);

  // Handle incoming events
  const handleEvent = useCallback((event: ServerEvent) => {
    setState((prev) => {
      switch (event.type) {
        case 'task_started':
          return {
            ...initialPipelineState(),
            connected: prev.connected,
            running: true,
            currentTask: event.task,
            startedAt: Date.now(),
          };

        case 'stage': {
          const stageEvent = event as StageEvent;
          return {
            ...prev,
            stages: prev.stages.map((s) =>
              s.name === stageEvent.name ? { ...s, status: stageEvent.status, data: stageEvent as unknown as Record<string, unknown> } : s,
            ),
          };
        }

        case 'specialist': {
          const specEvent = event as SpecialistEvent;
          const existing = prev.specialists.findIndex(
            (s) => s.name === specEvent.name,
          );
          const updated = [...prev.specialists];
          const specState = {
            name: specEvent.name,
            model: specEvent.model,
            status: specEvent.status,
            output: specEvent.output || '',
          };
          if (existing >= 0) {
            updated[existing] = {
              ...updated[existing],
              ...specState,
              output: specEvent.output || updated[existing].output,
            };
          } else {
            updated.push(specState);
          }
          return { ...prev, specialists: updated };
        }

        case 'result':
          return { ...prev, result: event as ResultEvent };

        case 'task_complete':
          return { ...prev, running: false, startedAt: null };

        case 'error':
          return { ...prev, error: event.message, running: false };

        case 'graph_started':
          return { ...prev, agents: [], graphSummary: null };

        case 'agent_started': {
          const ae = event as AgentStartedEvent;
          return {
            ...prev,
            agents: [
              ...prev.agents,
              {
                node_id: ae.node_id,
                agent: ae.agent,
                task: ae.task,
                status: 'running' as const,
              },
            ],
          };
        }

        case 'agent_complete': {
          const ac = event as AgentCompleteEvent;
          return {
            ...prev,
            agents: prev.agents.map((a) =>
              a.node_id === ac.node_id
                ? { ...a, status: 'complete' as const, response_preview: ac.response_preview }
                : a,
            ),
          };
        }

        case 'agent_error': {
          const aerr = event as AgentErrorEvent;
          return {
            ...prev,
            agents: prev.agents.map((a) =>
              a.node_id === aerr.node_id
                ? { ...a, status: 'error' as const, error: aerr.error }
                : a,
            ),
          };
        }

        case 'graph_complete':
          return { ...prev, graphSummary: event.summary };

        default:
          return prev;
      }
    });
  }, []);

  const handleConnection = useCallback((connected: boolean) => {
    setState((prev) => ({ ...prev, connected }));
  }, []);

  // Initialize WebSocket
  useEffect(() => {
    const socket = new RectorSocket(getWsUrl(), handleEvent, handleConnection);
    socketRef.current = socket;
    socket.connect();
    return () => socket.disconnect();
  }, [handleEvent, handleConnection]);

  // Submit task
  const handleSubmit = useCallback((task: string) => {
    if (!socketRef.current?.send({ action: 'submit', task })) {
      setState(prev => ({ ...prev, error: 'Not connected. Wait for reconnection and submit again.' }));
      return;
    }
    setState((prev) => ({
      ...initialPipelineState(),
      connected: prev.connected,
      running: true,
      currentTask: task,
      startedAt: Date.now(),
    }));
  }, []);

  // Cancel task
  const handleCancel = useCallback(() => {
    if (!socketRef.current?.send({ action: 'cancel' })) {
      setState(prev => ({ ...prev, error: 'Cancellation was not sent: the connection is unavailable.' }));
      return;
    }
    setState((prev) => ({ ...prev, running: false }));
  }, []);

  // Handle CLI commands
  const handleCommand = useCallback(
    (cmd: string) => {
      const parts = cmd.split(/\s+/);
      const verb = parts[0];
      switch (verb) {
        case 'cancel':
          handleCancel();
          break;
        case 'history':
          setHistoryOpen(true);
          break;
        case 'theme':
          if (parts[1]) {
            const t = parts[1] as ThemeName;
            if (['default', 'gruvbox', 'dracula', 'bloodmoon', 'seraph'].includes(t)) {
              setTheme(t);
            }
          }
          break;
        case 'clear':
          setState((prev) => ({
            ...initialPipelineState(),
            connected: prev.connected,
          }));
          break;
        default:
          break;
      }
    },
    [handleCancel],
  );

  // Select task from history
  const handleHistorySelect = useCallback(
    (task: string) => {
      handleSubmit(task);
    },
    [handleSubmit],
  );

  // Auto-scroll main content
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = mainRef.current.scrollHeight;
    }
  }, [state.specialists, state.result, state.error, state.agents]);

  // Current mode and tension from result
  const currentMode = state.result?.mode || null;
  const currentTension = state.result?.tension ?? null;

  return (
    <div className="flex flex-col h-screen" style={{ backgroundColor: 'var(--t-bg)' }}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-2 shrink-0"
        style={{ borderBottom: '1px solid var(--t-border)' }}
      >
        <span className="text-sm font-bold tracking-wide" style={{ color: 'var(--t-bright)' }}>
          rector
        </span>
        <div className="flex items-center gap-3">
          {projectName && (
            <span
              className="text-[10px] px-2 py-0.5 rounded"
              style={{ backgroundColor: 'var(--t-border)', color: 'var(--t-dim)' }}
            >
              {projectName}
            </span>
          )}
          <button
            onClick={() => setHistoryOpen(true)}
            className="text-[10px] px-2 py-0.5 rounded cursor-pointer border-none"
            style={{ backgroundColor: 'var(--t-bg2)', color: 'var(--t-cyan)' }}
          >
            History
          </button>
        </div>
      </div>

      {/* Task input */}
      <TaskInput onSubmit={handleSubmit} disabled={state.running} onCancel={handleCancel} />

      {/* Pipeline stages */}
      <PipelineView stages={state.stages} />

      {/* Main scrollable area */}
      <div ref={mainRef} className="flex-1 min-h-0 overflow-y-auto">
        {/* Specialists */}
        <SpecialistPanel specialists={state.specialists} />

        {/* Agent graph nodes (multi-agent future) */}
        {state.agents.length > 0 && (
          <div className="px-4 py-3">
            <div className="text-[10px] uppercase tracking-wider mb-2 font-medium" style={{ color: 'var(--t-dim)' }}>
              Agent Graph
            </div>
            <div className="flex flex-wrap gap-2">
              {state.agents.map((agent) => (
                <div
                  key={agent.node_id}
                  className="rounded border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--t-bg2)',
                    borderColor:
                      agent.status === 'running'
                        ? 'var(--t-cyan)'
                        : agent.status === 'error'
                          ? 'var(--t-blood)'
                          : 'var(--t-border)',
                    minWidth: '160px',
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold capitalize" style={{ color: 'var(--t-bright)' }}>
                      {agent.agent}
                    </span>
                    <span
                      className="text-[10px]"
                      style={{
                        color:
                          agent.status === 'running'
                            ? 'var(--t-cyan)'
                            : agent.status === 'complete'
                              ? 'var(--t-green)'
                              : 'var(--t-blood)',
                      }}
                    >
                      {agent.status}
                    </span>
                  </div>
                  <div className="truncate" style={{ color: 'var(--t-dim)' }}>
                    {agent.response_preview || agent.error || agent.task}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Result */}
        <ResultView result={state.result} error={state.error} startedAt={state.startedAt} />

        {/* Empty state */}
        {!state.running && !state.result && !state.error && state.specialists.length === 0 && (
          <div className="flex items-center justify-center h-full min-h-[200px]">
            <div className="text-center">
              <div className="text-sm mb-2" style={{ color: 'var(--t-dim)' }}>
                {state.connected
                  ? 'Ready. Enter a task above.'
                  : 'Connecting to rector server...'}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--t-border)' }}>
                Ctrl+Enter to submit / : for command line / ? for help
              </div>
            </div>
          </div>
        )}
      </div>

      {/* History sidebar */}
      <TaskHistory
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onSelectTask={handleHistorySelect}
      />

      {/* TuiShell */}
      <TuiShell
        project={projectName}
        mode={currentMode}
        tension={currentTension}
        connected={state.connected}
        theme={theme}
        onThemeChange={setTheme}
        onCommand={handleCommand}
      />
    </div>
  );
}

export default App;
