import { isFeatureEnabled, type Feature } from '@/config/features';

export const SALES_SECTIONS = ['kpis', 'deals', 'claims', 'clients'] as const;
export type SalesSection = (typeof SALES_SECTIONS)[number];

export const sectionLabels: Record<SalesSection, string> = { kpis: 'KPIs', deals: 'Deals', claims: 'Claims', clients: 'Clients' };

const sectionFeature: Record<SalesSection, Feature> = { kpis: 'kpis', deals: 'deals', claims: 'claims', clients: 'clients' };

export function salesSections(): SalesSection[] {
  return SALES_SECTIONS.filter((s) => isFeatureEnabled(sectionFeature[s]));
}

export function pickSection(wanted: string | undefined, sections: readonly SalesSection[]): SalesSection {
  return sections.find((s) => s === wanted) ?? sections[0] ?? 'clients';
}
