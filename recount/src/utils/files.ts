import JSZip from 'jszip';

/**
 * Given a mix of raw files, zips, and folder uploads, flatten everything
 * into an array of File objects with proper webkitRelativePath preserved.
 * Zip entries become synthetic File objects with paths like "archive/foo/bar.json".
 */
export async function flattenFiles(
  rawFiles: File[],
  onProgress?: (msg: string) => void,
): Promise<File[]> {
  const result: File[] = [];

  for (const file of rawFiles) {
    if (
      file.name.endsWith('.zip') ||
      file.type === 'application/zip' ||
      file.type === 'application/x-zip-compressed'
    ) {
      onProgress?.(`extracting ${file.name}...`);
      const extracted = await extractZip(file);
      result.push(...extracted);
    } else {
      result.push(file);
    }
  }

  return result;
}

async function extractZip(zipFile: File): Promise<File[]> {
  const buf = await zipFile.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const files: File[] = [];

  const entries = Object.entries(zip.files);

  for (const [path, entry] of entries) {
    if (entry.dir) continue;

    // Skip macOS resource forks and hidden files
    if (path.includes('__MACOSX') || path.split('/').some(s => s.startsWith('.'))) {
      continue;
    }

    const blob = await entry.async('blob');
    const name = path.split('/').pop() ?? path;
    const file = new File([blob], name, {
      lastModified: entry.date?.getTime() ?? Date.now(),
    });

    // Attach the full zip path as webkitRelativePath
    Object.defineProperty(file, 'webkitRelativePath', {
      value: path,
      writable: false,
    });

    files.push(file);
  }

  return files;
}

/**
 * Recursively read all files from a DataTransferItem (folder drop).
 * Uses the File System Access API / webkitGetAsEntry for directory traversal.
 */
export async function readDroppedItems(
  items: DataTransferItemList,
  onProgress?: (msg: string) => void,
): Promise<File[]> {
  const files: File[] = [];

  const entries: FileSystemEntry[] = [];
  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry?.();
    if (entry) entries.push(entry);
  }

  if (entries.length === 0) {
    // Fallback: no entry API, just use files directly
    return [];
  }

  for (const entry of entries) {
    onProgress?.(`scanning ${entry.name}...`);
    const entryFiles = await readEntry(entry, entry.name);
    files.push(...entryFiles);
  }

  return files;
}

async function readEntry(
  entry: FileSystemEntry,
  pathPrefix: string,
): Promise<File[]> {
  if (entry.isFile) {
    return new Promise((resolve) => {
      (entry as FileSystemFileEntry).file((file) => {
        // Attach the full path
        Object.defineProperty(file, 'webkitRelativePath', {
          value: pathPrefix,
          writable: false,
        });
        resolve([file]);
      }, () => resolve([]));
    });
  }

  if (entry.isDirectory) {
    const dirReader = (entry as FileSystemDirectoryEntry).createReader();
    const files: File[] = [];

    // readEntries may need multiple calls to get all entries
    let batch: FileSystemEntry[] = [];
    do {
      batch = await new Promise((resolve) => {
        dirReader.readEntries(
          (entries) => resolve(entries),
          () => resolve([]),
        );
      });
      for (const child of batch) {
        const childPath = `${pathPrefix}/${child.name}`;
        const childFiles = await readEntry(child, childPath);
        files.push(...childFiles);
      }
    } while (batch.length > 0);

    return files;
  }

  return [];
}
