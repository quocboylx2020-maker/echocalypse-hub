import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  AllHubData,
  CatalogData,
  DataFileName,
  NewsEntry,
} from '../types/schemas';
import {
  clearAllLocalOverrides,
  clearSingleLocalOverride,
  fetchCatalogData,
  fetchRemoteBaseline,
  fetchSingleRemoteFile,
  loadLocalOverrides,
  loadSafetyBackup,
  saveLocalOverride,
  saveSafetyBackup,
  triggerJsonDownload,
  type SafetySnapshot,
} from '../utils/dataLoader';
import {
  DATA_FILES,
  detectAndValidatePayload,
} from '../utils/schemaValidator';
import { HubDataContext, type HubDataContextValue } from './useHubData';

export function HubDataProvider({ children }: { children: ReactNode }) {
  const [remoteBaseline, setRemoteBaseline] = useState<AllHubData | null>(null);
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [data, setData] = useState<AllHubData | null>(null);
  const [overriddenFiles, setOverriddenFiles] = useState<DataFileName[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [safetySnapshot, setSafetySnapshot] = useState<SafetySnapshot | null>(
    () => loadSafetyBackup()
  );

  useEffect(() => {
    let active = true;
    Promise.all([fetchRemoteBaseline(), fetchCatalogData()])
      .then(([remote, catalogRes]) => {
        if (!active) return;
        const local = loadLocalOverrides();
        const activeOverrides = DATA_FILES.filter((k) => Boolean(local[k]));
        setRemoteBaseline(remote);
        setCatalog(catalogRes);
        setData({
          ...remote,
          ...local,
        });
        setOverriddenFiles(activeOverrides);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Không thể tải dữ liệu khởi tạo từ public/data/*.json'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const persistSafety = useCallback((snapshotData: AllHubData, reason: string) => {
    const saved = saveSafetyBackup(snapshotData, reason);
    if (!saved) {
      setStorageWarning(
        'Trình duyệt không lưu được bản sao lưu cục bộ (có thể đầy dung lượng hoặc đang mở chế độ ẩn danh). Hãy dùng nút Xuất JSON để giữ bản cứng.'
      );
    }
    setSafetySnapshot(loadSafetyBackup());
  }, []);

  const updateFile = useCallback(
    <K extends DataFileName>(
      file: K,
      updater: AllHubData[K] | ((prev: AllHubData[K]) => AllHubData[K])
    ) => {
      let saveFailed = false;
      setData((prev) => {
        if (!prev) return prev;
        const nextVal =
          typeof updater === 'function'
            ? (updater as (p: AllHubData[K]) => AllHubData[K])(prev[file])
            : updater;
        const stamped: AllHubData[K] = {
          ...nextVal,
          last_updated: new Date().toISOString(),
        };
        if (!saveLocalOverride(file, stamped)) {
          saveFailed = true;
        }
        return {
          ...prev,
          [file]: stamped,
        };
      });
      if (saveFailed) {
        setStorageWarning(
          'Không thể ghi thay đổi vào localStorage (trình duyệt bị đầy bộ nhớ hoặc chặn lưu trữ). Hãy xuất file JSON ngay để tránh mất dữ liệu.'
        );
      } else {
        setStorageWarning(null);
      }
      setOverriddenFiles((prev) =>
        prev.includes(file) ? prev : [...prev, file]
      );
    },
    []
  );

  const toggleRedeemedCode = useCallback(
    (code: string) => {
      const clean = code.trim();
      if (!clean) return;
      updateFile('account', (prev) => {
        const exists = prev.redeemed_codes.includes(clean);
        const redeemed_codes = exists
          ? prev.redeemed_codes.filter((c) => c !== clean)
          : [...prev.redeemed_codes, clean];
        return {
          ...prev,
          redeemed_codes,
        };
      });
    },
    [updateFile]
  );

  const applyNewsMergeInternal = useCallback(
    (rawJson: string, skipBackup: boolean) => {
      if (!data) {
        return {
          ok: false,
          addedOrUpdated: 0,
          errors: ['Dữ liệu chưa sẵn sàng.'],
        };
      }
      const res = detectAndValidatePayload(rawJson, 'news');
      if (!res.valid) {
        return { ok: false, addedOrUpdated: 0, errors: res.errors };
      }

      if (!skipBackup) {
        persistSafety(data, 'Trước khi dán nhanh JSON Bản tin');
      }

      if (res.kind === 'single' && res.targetFile === 'news') {
        const fullNews = res.parsed as AllHubData['news'];
        updateFile('news', fullNews);
        return {
          ok: true,
          addedOrUpdated: fullNews.items.length,
          errors: [],
        };
      }

      const incomingItems = res.parsed as NewsEntry[];
      const count = incomingItems.length;
      const nowIso = new Date().toISOString();
      updateFile('news', (prev) => {
        const byId = new Map<string, NewsEntry>();
        for (const item of prev.items) {
          byId.set(item.id, item);
        }
        for (const item of incomingItems) {
          byId.set(item.id, {
            ...item,
            platform_source: item.platform_source || 'Antigravity Quick Paste',
            source_url:
              item.source_url ||
              'https://echocalypseglobal.gtarcade.com/en/main/news',
            published_at: item.published_at || nowIso,
            account_impact:
              item.account_impact || 'Bản tin mới dán nhanh từ Antigravity.',
            server_scope: item.server_scope || 'Global',
            verified_status: item.verified_status || 'verified',
            checked_at: item.checked_at || nowIso,
          });
        }
        const merged = Array.from(byId.values()).sort((a, b) =>
          (b.published_at || '').localeCompare(a.published_at || '')
        );
        return {
          ...prev,
          items: merged,
        };
      });

      return { ok: true, addedOrUpdated: count, errors: [] };
    },
    [data, persistSafety, updateFile]
  );

  const mergeNewsPaste = useCallback(
    (rawJson: string) => applyNewsMergeInternal(rawJson, false),
    [applyNewsMergeInternal]
  );

  const importRawJson = useCallback(
    (rawJson: string, explicitTarget: DataFileName | 'auto' = 'auto') => {
      const result = detectAndValidatePayload(rawJson, explicitTarget);
      if (!result.valid || !data) return result;

      persistSafety(data, 'Trước khi Nhập (Import) dữ liệu JSON');

      if (result.kind === 'bundle') {
        const bundle = result.parsed as AllHubData;
        let allSaved = true;
        for (const key of DATA_FILES) {
          if (!saveLocalOverride(key, bundle[key])) {
            allSaved = false;
          }
        }
        if (!allSaved) {
          setStorageWarning(
            'Đã nạp bộ dữ liệu vào phiên hiện tại nhưng localStorage không lưu được hết.'
          );
        } else {
          setStorageWarning(null);
        }
        setData(bundle);
        setOverriddenFiles([...DATA_FILES]);
      } else if (result.kind === 'single' && result.targetFile) {
        const target = result.targetFile;
        updateFile(target, result.parsed as AllHubData[typeof target]);
      } else if (result.kind === 'news_patch') {
        applyNewsMergeInternal(rawJson, true);
      }

      return result;
    },
    [applyNewsMergeInternal, data, persistSafety, updateFile]
  );

  const syncBackToRemoteWeb = useCallback(async () => {
    if (data) {
      persistSafety(data, 'Trước khi đồng bộ lại theo dữ liệu gốc trên web');
    }
    clearAllLocalOverrides();
    setOverriddenFiles([]);
    setStorageWarning(null);
    try {
      const freshRemote = await fetchRemoteBaseline();
      setRemoteBaseline(freshRemote);
      setData(freshRemote);
    } catch {
      if (remoteBaseline) {
        setData(remoteBaseline);
      }
    }
  }, [data, persistSafety, remoteBaseline]);

  const resetSingleFileToRemote = useCallback(
    async (file: DataFileName) => {
      if (data) {
        persistSafety(data, `Trước khi đặt lại ${file}.json về bản gốc trên web`);
      }
      clearSingleLocalOverride(file);
      setOverriddenFiles((prev) => prev.filter((k) => k !== file));
      try {
        const fresh = await fetchSingleRemoteFile(file);
        setRemoteBaseline((prev) => (prev ? { ...prev, [file]: fresh } : prev));
        setData((prev) => (prev ? { ...prev, [file]: fresh } : prev));
      } catch {
        if (remoteBaseline) {
          setData((prev) =>
            prev ? { ...prev, [file]: remoteBaseline[file] } : prev
          );
        }
      }
    },
    [data, persistSafety, remoteBaseline]
  );

  const restoreLastSafetySnapshot = useCallback(() => {
    const snap = loadSafetyBackup();
    if (!snap) return false;
    for (const key of DATA_FILES) {
      saveLocalOverride(key, snap.data[key]);
    }
    setData(snap.data);
    setOverriddenFiles([...DATA_FILES]);
    return true;
  }, []);

  const exportFile = useCallback(
    (file: DataFileName) => {
      if (!data) return;
      triggerJsonDownload(`${file}.json`, data[file]);
    },
    [data]
  );

  const exportBundle = useCallback(() => {
    if (!data) return;
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    triggerJsonDownload(`echocalypse_backup_${ymd}.json`, {
      bundle_version: '1.0.0',
      exported_at: now.toISOString(),
      server_region: 'Global',
      data,
    });
  }, [data]);

  const value = useMemo<HubDataContextValue>(
    () => ({
      data,
      catalog,
      remoteBaseline,
      loading,
      error,
      storageWarning,
      overriddenFiles,
      isUsingLocalData: overriddenFiles.length > 0,
      safetySnapshot,
      updateFile,
      toggleRedeemedCode,
      mergeNewsPaste,
      importRawJson,
      syncBackToRemoteWeb,
      resetSingleFileToRemote,
      restoreLastSafetySnapshot,
      exportFile,
      exportBundle,
    }),
    [
      data,
      catalog,
      remoteBaseline,
      loading,
      error,
      storageWarning,
      overriddenFiles,
      safetySnapshot,
      updateFile,
      toggleRedeemedCode,
      mergeNewsPaste,
      importRawJson,
      syncBackToRemoteWeb,
      resetSingleFileToRemote,
      restoreLastSafetySnapshot,
      exportFile,
      exportBundle,
    ]
  );

  return (
    <HubDataContext.Provider value={value}>{children}</HubDataContext.Provider>
  );
}
