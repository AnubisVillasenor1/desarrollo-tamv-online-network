export interface DriveAbout {
  user: {
    displayName: string;
    emailAddress: string;
    photoLink?: string;
  };
  storageQuota: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  createdTime?: string;
  webViewLink?: string;
  iconLink?: string;
  starred?: boolean;
  trashed?: boolean;
  shared?: boolean;
  owners?: { displayName?: string; emailAddress?: string }[];
  parents?: string[];
  description?: string;
}

export interface SharedDrive {
  id: string;
  name: string;
}

export interface DriveActivityItem {
  timestamp?: string;
  timeRange?: { endTime?: string };
  primaryActionDetail?: Record<string, unknown>;
  actors?: { user?: { knownUser?: { personName?: string; isCurrentUser?: boolean } } }[];
  targets?: { driveItem?: { name?: string; title?: string; mimeType?: string } }[];
}

export class DriveAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function driveFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `Error Drive API (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) msg = errJson.error.message;
    } catch {
      // keep fallback message
    }
    throw new DriveAuthError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function fetchDriveAbout(token: string): Promise<DriveAbout> {
  const url =
    'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink),storageQuota(limit,usage,usageInDrive,usageInDriveTrash)';
  return driveFetch<DriveAbout>(url, token);
}

export async function fetchDriveFiles(
  token: string,
  opts: {
    folderId?: string | null;
    search?: string;
    category?: 'all' | 'folders' | 'docs' | 'sheets' | 'code' | 'images' | 'starred' | 'trash';
    sharedDriveId?: string | null;
    pageToken?: string | null;
  }
): Promise<{ files: DriveFile[]; nextPageToken?: string }> {
  const qParts: string[] = [];

  if (opts.category === 'trash') {
    qParts.push('trashed = true');
  } else {
    qParts.push('trashed = false');
  }

  if (opts.search && opts.search.trim()) {
    const escaped = opts.search.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    qParts.push(`name contains '${escaped}'`);
  } else if (opts.category === 'starred') {
    qParts.push('starred = true');
  } else if (opts.category === 'folders') {
    qParts.push("mimeType = 'application/vnd.google-apps.folder'");
  } else if (opts.category === 'docs') {
    qParts.push(
      "(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/pdf' or mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')"
    );
  } else if (opts.category === 'sheets') {
    qParts.push(
      "(mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'text/csv' or mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')"
    );
  } else if (opts.category === 'code') {
    qParts.push(
      "(mimeType = 'application/json' or mimeType = 'text/plain' or mimeType = 'text/markdown' or name contains '.ts' or name contains '.tsx' or name contains '.py' or name contains '.sql' or name contains '.md' or name contains '.json')"
    );
  } else if (opts.category === 'images') {
    qParts.push("mimeType contains 'image/'");
  } else if (opts.folderId && opts.category !== 'trash') {
    qParts.push(`'${opts.folderId}' in parents`);
  } else if (!opts.sharedDriveId && opts.category !== 'trash') {
    qParts.push("'root' in parents");
  }

  const params = new URLSearchParams({
    q: qParts.join(' and '),
    pageSize: '60',
    orderBy: 'folder,modifiedTime desc',
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,createdTime,webViewLink,iconLink,starred,trashed,shared,owners(displayName,emailAddress),parents,description)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  if (opts.sharedDriveId) {
    params.set('corpora', 'drive');
    params.set('driveId', opts.sharedDriveId);
  }
  if (opts.pageToken) {
    params.set('pageToken', opts.pageToken);
  }

  return driveFetch<{ files: DriveFile[]; nextPageToken?: string }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
}

export async function fetchSharedDrives(token: string): Promise<SharedDrive[]> {
  const res = await driveFetch<{ drives?: SharedDrive[] }>(
    'https://www.googleapis.com/drive/v3/drives?pageSize=25&fields=drives(id,name)',
    token
  );
  return res.drives ?? [];
}

export async function fetchDriveActivity(token: string): Promise<DriveActivityItem[]> {
  const res = await driveFetch<{ activities?: DriveActivityItem[] }>(
    'https://driveactivity.googleapis.com/v2/activity:query',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageSize: 25 }),
    }
  );
  return res.activities ?? [];
}

export async function readDriveFileText(token: string, file: DriveFile): Promise<string> {
  const isGoogleDoc = file.mimeType === 'application/vnd.google-apps.document';
  const isGoogleSheet = file.mimeType === 'application/vnd.google-apps.spreadsheet';
  const isGoogleSlide = file.mimeType === 'application/vnd.google-apps.presentation';

  let url: string;
  if (isGoogleDoc || isGoogleSlide) {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`;
  } else if (isGoogleSheet) {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`;
  } else {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;
  }

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new DriveAuthError(res.status, `No se pudo leer el contenido (${res.status}).`);
  }
  const text = await res.text();
  return text.slice(0, 24000);
}

export async function uploadJsonToDrive(
  token: string,
  params: { fileName: string; content: string; mimeType?: string; parentFolderId?: string | null }
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = {
    name: params.fileName,
    mimeType: params.mimeType || 'application/json',
  };
  if (params.parentFolderId) {
    metadata.parents = [params.parentFolderId];
  }

  const boundary = 'tamv_drive_boundary_' + Date.now().toString(16);
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${params.mimeType || 'application/json'}; charset=UTF-8\r\n\r\n` +
    `${params.content}\r\n` +
    `--${boundary}--`;

  return driveFetch<DriveFile>(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime,size',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    }
  );
}

export async function createDriveFolder(
  token: string,
  name: string,
  parentFolderId?: string | null
): Promise<DriveFile> {
  const payload: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentFolderId) payload.parents = [parentFolderId];

  return driveFetch<DriveFile>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink,modifiedTime',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

export async function renameDriveFile(token: string, fileId: string, newName: string): Promise<DriveFile> {
  return driveFetch<DriveFile>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,name,mimeType,modifiedTime`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName }),
    }
  );
}

export async function trashDriveFile(token: string, fileId: string, trashed: boolean): Promise<DriveFile> {
  return driveFetch<DriveFile>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,name,trashed`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed }),
    }
  );
}

export async function deleteDriveFilePermanently(token: string, fileId: string): Promise<void> {
  await driveFetch<void>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    token,
    { method: 'DELETE' }
  );
}

export function formatDriveBytes(raw?: string | number): string {
  const bytes = Number(raw || 0);
  if (!bytes || Number.isNaN(bytes)) return '—';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function formatMimeLabel(mime: string): string {
  if (mime === 'application/vnd.google-apps.folder') return 'Carpeta';
  if (mime === 'application/vnd.google-apps.document') return 'Google Doc';
  if (mime === 'application/vnd.google-apps.spreadsheet') return 'Google Sheet';
  if (mime === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mime === 'application/pdf') return 'PDF';
  if (mime === 'application/json') return 'JSON';
  if (mime.startsWith('image/')) return 'Imagen';
  if (mime.startsWith('video/')) return 'Video';
  if (mime.startsWith('audio/')) return 'Audio';
  if (mime.startsWith('text/')) return 'Texto';
  if (mime.includes('zip') || mime.includes('compressed')) return 'Archivo comprimido';
  return mime.split('/').pop() || 'Archivo';
}
