import syllabusRaw from './syllabus_index.json';
import type { SyllabusIndex, UnitData } from '../types/curriculum';

export const syllabusIndex: SyllabusIndex = syllabusRaw as SyllabusIndex;

// Universal A0–C1 dynamic glob loader: adding A1-U01.json ... C1-U06.json
// automatically registers them with zero frontend code changes.
const unitModules = import.meta.glob<{ default: UnitData }>('./units/*.json');

export async function loadUnitData(unitId: string): Promise<UnitData | null> {
  const path = `./units/${unitId}.json`;
  const loader = unitModules[path];
  if (!loader) {
    return null;
  }
  const mod = await loader();
  return mod.default;
}

export function isUnitAvailable(unitId: string): boolean {
  return `./units/${unitId}.json` in unitModules;
}
