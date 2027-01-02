import { createContext, useContext } from 'react';
import type { AllHubData, CatalogData, DataFileName } from '../types/schemas';
import type { SafetySnapshot } from '../utils/dataLoader';
import type { ValidationResult } from '../utils/schemaValidator';

export interface HubDataContextValue {
  data: AllHubData | null;
  catalog: CatalogData | null;
  remoteBaseline: AllHubData | null;
  loading: boolean;
  error: string | null;
  storageWarning: string | null;
  overriddenFiles: DataFileName[];
  isUsingLocalData: boolean;
  safetySnapshot: SafetySnapshot | null;
  updateFile: <K extends DataFileName>(
    file: K,
    updater: AllHubData[K] | ((prev: AllHubData[K]) => AllHubData[K])
  ) => void;
  toggleRedeemedCode: (code: string) => void;
  mergeNewsPaste: (rawJson: string) => {
    ok: boolean;
    addedOrUpdated: number;
    errors: string[];
  };
  importRawJson: (
    rawJson: string,
    explicitTarget?: DataFileName | 'auto'
  ) => ValidationResult;
  syncBackToRemoteWeb: () => Promise<void>;
  resetSingleFileToRemote: (file: DataFileName) => Promise<void>;
  restoreLastSafetySnapshot: () => boolean;
  exportFile: (file: DataFileName) => void;
  exportBundle: () => void;
}

export const HubDataContext = createContext<HubDataContextValue | null>(null);

export function useHubData(): HubDataContextValue {
  const ctx = useContext(HubDataContext);
  if (!ctx) {
    throw new Error('useHubData phải được dùng bên trong HubDataProvider');
  }
  return ctx;
}
