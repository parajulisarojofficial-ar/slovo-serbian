import syllabusRaw from './syllabus_index.json';
import type { SyllabusIndex, UnitData } from '../types/curriculum';

export const syllabusIndex: SyllabusIndex = syllabusRaw as SyllabusIndex;

// Universal A0–C1 dynamic glob loader: adding A1-U01.json ... C1-U06.json
// automatically registers them with zero frontend code changes.
const unitModules = import.meta.glob<{ default: UnitData }>('./units/*.json');
const unitCache = new Map<string, UnitData>();

export async function loadUnitData(unitId: string): Promise<UnitData | null> {
  const cached = unitCache.get(unitId);
  if (cached) return cached;

  const path = `./units/${unitId}.json`;
  const loader = unitModules[path];
  if (!loader) {
    return null;
  }
  const mod = await loader();
  unitCache.set(unitId, mod.default);
  return mod.default;
}

export function isUnitAvailable(unitId: string): boolean {
  return `./units/${unitId}.json` in unitModules;
}

/**
 * Loads all currently unlocked/active units in syllabus order (cached in memory).
 */
export async function loadAllActiveUnits(): Promise<UnitData[]> {
  const activeMeta = syllabusIndex.units
    .filter((u) => u.status === 'active' && isUnitAvailable(u.unit_id))
    .sort((a, b) => a.order - b.order);

  const loaded = await Promise.all(activeMeta.map((u) => loadUnitData(u.unit_id)));
  return loaded.filter((u): u is UnitData => u !== null);
}
