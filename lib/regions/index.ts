import type { RegionId, RegionPack } from '../types';
import { brazil } from './brazil';
import { germany } from './germany';
import { india } from './india';
import { us } from './us';

export const REGIONS: Record<RegionId, RegionPack> = { us, india, brazil, germany };

export const REGION_LIST: RegionPack[] = [us, india, brazil, germany];

export function getRegion(id: RegionId): RegionPack {
  return REGIONS[id];
}
