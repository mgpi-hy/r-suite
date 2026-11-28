import { useState, useRef, useCallback } from 'react';
import type { Platform } from '../parsers/index.ts';
import { flattenFiles, readDroppedItems } from '../utils/files.ts';

interface UploadZoneProps {
  onFilesSelected: (files: File[], platform: Platform) => void;
  selectedPlatform: Platform | null;
  onPlatformSelect: (platform: Platform) => void;
}

const PLATFORMS: { id: Platform; label: string; hint: string }[] = [
  { id: 'twitter', label: 'Twitter', hint: 'drop your twitter archive zip or folder (contains tweets.js)' },
  { id: 'reddit', label: 'Reddit', hint: 'drop your reddit export zip or folder (contains comments.csv, posts.csv)' },
  { id: 'spotify', label: 'Spotify', hint: 'drop your spotify export zip or folder (contains Streaming_History_Audio_*.json)' },
  { id: 'discord', label: 'Discord', hint: 'drop your discord export zip or folder (Messages/ directory with messages.json)' },
  { id: 'google', label: 'Google', hint: 'drop your google takeout zip or folder' },
  { id: 'chatgpt', label: 'ChatGPT', hint: 'drop your chatgpt export zip or folder (contains conversations*.json)' },
  { id: 'claude', label: 'Claude', hint: 'drop your claude export zip or folder (contains conversations.json)' },
  { id: 'amazon', label: 'Amazon', hint: 'drop an Amazon order CSV (Order Date and Title columns)' },
  { id: 'tumblr', label: 'Tumblr', hint: 'drop Tumblr posts JSON (array or posts wrapper; HTML-only exports are not supported)' },
];

export default function UploadZone({
  onFilesSelected,
  selectedPlatform,
  onPlatformSelect,
}: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const platformInfo = PLATFORMS.find((p) => p.id === selectedPlatform);

  const processFiles = useCallback(
    async (rawFiles: File[]) => {
      if (!selectedPlatform) {
        setError('select a platform first');
        return;
      }
      if (rawFiles.length === 0) {
        setError('no files selected');
        return;
      }
      setError(null);
      setStatus('processing files...');

      try {
        const files = await flattenFiles(rawFiles, setStatus);
        setStatus(`found ${files.length} files, parsing...`);
        onFilesSelected(files, selectedPlatform);
        setStatus(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setStatus(null);
      }
    },
    [selectedPlatform, onFilesSelected]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      if (!selectedPlatform) {
        setError('select a platform first');
        return;
      }

      setError(null);
      setStatus('reading dropped items...');

      try {
        // Try to read as directory entries first (supports folder drops)
        const flatFiles = Array.from(e.dataTransfer.files);
        let files = await readDroppedItems(e.dataTransfer.items, setStatus);

        // Fallback to flat file list if entry API didn't work
        if (files.length === 0) {
          files = flatFiles;
        }

        if (files.length === 0) {
          setError('no files found in drop');
          setStatus(null);
          return;
        }

        // Extract any zips in the dropped files
        const flattened = await flattenFiles(files, setStatus);
        setStatus(`found ${flattened.length} files, parsing...`);
        onFilesSelected(flattened, selectedPlatform);
        setStatus(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setStatus(null);
      }
    },
    [selectedPlatform, onFilesSelected]
  );

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      await processFiles(files);
      e.target.value = '';
    },
    [processFiles]
  );

  const openFilePicker = () => {
    if (!selectedPlatform) {
      setError('select a platform first');
      return;
    }
    fileInputRef.current?.click();
  };

  const openFolderPicker = () => {
    if (!selectedPlatform) {
      setError('select a platform first');
      return;
    }
    folderInputRef.current?.click();
  };

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Step 1: Platform selector */}
      <div className="mb-6">
        <div className="text-fg-dim text-xs uppercase tracking-widest mb-3">
          1. pick a platform
        </div>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onPlatformSelect(p.id);
                setError(null);
                setStatus(null);
              }}
              className={`px-3 py-1.5 text-xs uppercase tracking-wider border transition-colors cursor-pointer ${
                selectedPlatform === p.id
                  ? 'border-pine bg-pine/15 text-pine-bright'
                  : 'border-border text-fg-dim hover:border-pine-dim hover:text-fg'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Upload zone */}
      <div className="mb-4">
        <div className="text-fg-dim text-xs uppercase tracking-widest mb-3">
          2. drop a zip, folder, or files
        </div>
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={openFilePicker}
        className={`recount-drop border-2 border-dashed p-12 text-center transition-colors ${
          !selectedPlatform
            ? 'border-border/50 text-fg-dim/50 cursor-not-allowed'
            : isDragging
              ? 'border-pine bg-pine/10 text-pine-bright cursor-pointer'
              : 'border-border hover:border-pine-dim text-fg-dim hover:text-fg cursor-pointer'
        }`}
      >
        <div className="text-2xl mb-2 font-semibold tracking-wider">
          {isDragging ? '[ DROP ]' : selectedPlatform ? '[ DRAG & DROP ]' : '[ SELECT PLATFORM ]'}
        </div>

        {platformInfo ? (
          <div className="text-xs tracking-widest text-pine-dim leading-relaxed">
            {platformInfo.hint}
          </div>
        ) : (
          <div className="text-xs tracking-widest">
            choose a platform above to get started
          </div>
        )}

        {selectedPlatform && (
          <div className="text-xs text-fg-dim mt-4">
            supports: zip archives, folders, or individual files
          </div>
        )}
      </div>

      {/* Status/progress */}
      {status && (
        <div className="mt-3 text-center text-xs text-pine uppercase tracking-widest animate-pulse">
          {status}
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="mt-3 text-center text-xs text-blood uppercase tracking-widest">
          {error}
        </div>
      )}

      {/* Alternative upload buttons */}
      {selectedPlatform && (
        <div className="mt-4 flex justify-center gap-6">
          <button
            onClick={openFilePicker}
            className="text-xs text-fg-dim hover:text-pine uppercase tracking-widest cursor-pointer"
          >
            browse files
          </button>
          <button
            onClick={openFolderPicker}
            className="text-xs text-fg-dim hover:text-pine uppercase tracking-widest cursor-pointer"
          >
            browse folder
          </button>
        </div>
      )}

      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".js,.json,.csv,.zip,.html,.mbox"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        /* @ts-expect-error webkitdirectory is non-standard but widely supported */
        webkitdirectory=""
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
