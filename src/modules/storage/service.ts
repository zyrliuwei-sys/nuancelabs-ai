import { r2FromSettings, StorageManager } from '@/core/storage';
import { getAllConfigs } from '@/modules/config/service';

export function privateImageKey(userId: string, filename: string) {
  return `private/${encodeURIComponent(userId)}/${filename}`;
}

export async function readPrivateImage(userId: string, filename: string) {
  const provider = r2FromSettings(await getAllConfigs());
  return provider?.readPrivateFile(privateImageKey(userId, filename));
}

export async function isStorageConfigured(): Promise<boolean> {
  return Boolean(r2FromSettings(await getAllConfigs()));
}

/**
 * Returns a configured StorageManager, or null when storage is not configured
 * (caller should fall back to local/inline handling).
 */
export async function getStorage(): Promise<StorageManager | null> {
  const provider = r2FromSettings(await getAllConfigs());
  if (!provider) return null;
  const manager = new StorageManager();
  manager.addProvider(provider, true);
  return manager;
}
