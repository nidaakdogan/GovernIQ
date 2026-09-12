import { useMemo, useSyncExternalStore } from 'react';
import {
  getDataStoreVersion,
  getDatasetById,
  getDatasets,
  getLastDataSyncAt,
  improveDatasetQuality,
  subscribeDataStore,
  syncDataNow,
  updateDataset,
  type DatasetPatch,
  type DatasetUpdateMeta,
} from '../data/dataStore';
import { buildCatalogModel, type CatalogModel } from '../data/selectors';
import { formatDateTimeDisplay } from '../utils/helpers';
import type { Dataset } from '../types';

/** Store sürümüne abone olur — herhangi bir dataset / sync değişince re-render */
export function useDataStoreVersion(): number {
  return useSyncExternalStore(subscribeDataStore, getDataStoreVersion, getDataStoreVersion);
}

/** Global Last Sync — tüm ekranlarda aynı format */
export function useLastDataSync(): {
  lastDataSyncAt: string;
  lastDataSyncDisplay: string;
  syncDataNow: () => string;
} {
  const version = useDataStoreVersion();
  return useMemo(
    () => ({
      lastDataSyncAt: getLastDataSyncAt(),
      lastDataSyncDisplay: formatDateTimeDisplay(getLastDataSyncAt()),
      syncDataNow,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  );
}

/** Tek doğruluk kaynağı: güncel datasets + tüm türetilmiş görünümler */
export function useCatalogModel(): CatalogModel & {
  datasets: Dataset[];
  getDataset: (id: string) => Dataset | undefined;
  updateDataset: (id: string, patch: DatasetPatch, meta?: DatasetUpdateMeta) => Dataset | undefined;
  improveDatasetQuality: (id: string, targetScoreHint?: number) => Dataset | undefined;
  lastDataSyncAt: string;
  lastDataSyncDisplay: string;
  syncDataNow: () => string;
} {
  const version = useDataStoreVersion();

  return useMemo(() => {
    const datasets = getDatasets();
    const model = buildCatalogModel(datasets);
    const lastDataSyncAt = getLastDataSyncAt();
    const lastDataSyncDisplay = formatDateTimeDisplay(lastDataSyncAt);
    return {
      ...model,
      datasets,
      getDataset: getDatasetById,
      updateDataset,
      improveDatasetQuality,
      lastDataSyncAt,
      lastDataSyncDisplay,
      syncDataNow,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

export function useDataset(id: string | undefined): Dataset | undefined {
  const version = useDataStoreVersion();
  return useMemo(() => (id ? getDatasetById(id) : undefined), [id, version]);
}
