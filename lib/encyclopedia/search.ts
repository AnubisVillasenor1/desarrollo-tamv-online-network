import type { Catalog } from "./catalog.ts"
export function searchKey(value: string) {
  return value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

export function filterRecords(records: Catalog["records"], filters: { query: string; status: string; tier: string; license: string }) {
  const query = searchKey(filters.query)
  return records.filter(r =>
    (!filters.status || r.status.includes(filters.status)) &&
    (!filters.tier || filters.tier === r.tier) &&
    (!filters.license || filters.license === r.license) &&
    searchKey([r.name, r.path, r.target, r.commit, r.sha256].join(" ")).includes(query))
}
