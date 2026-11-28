import { clearCache } from '../engine/api';
import { ModelSettings } from './ModelSettings';
export default function SettingsView({ backendStatus }: { backendStatus: { cli_available: boolean; status: string } }) {
  return <div className="max-w-lg mx-auto px-6 py-8 h-full overflow-auto">
    <h2 className="text-lg mb-4">Settings</h2>
    <p className="text-xs mb-4">Backend: {backendStatus.status === 'ok' ? 'Connected' : 'Offline — start python server/server.py'}. Claude CLI: {backendStatus.cli_available ? 'available' : 'not installed'}.</p>
    <ModelSettings app="register" allowCli onSaved={clearCache} />
    <button className="mt-4" onClick={clearCache}>Clear session cache</button>
  </div>
}
