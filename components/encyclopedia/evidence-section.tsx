import snapshot from "@/data/ecosystem/encyclopedia-snapshot.json"
import registryData from "@/config/federations/registry.v2.json"
import adapterData from "@/config/federations/taxonomy-adapters.v1.json"
import { parseFederationRegistry, parseTaxonomyAdapters, resolveLegacyFederation } from "@/lib/federation/canonical-registry"
import { buildCatalog } from "@/lib/encyclopedia/catalog"
import { EvidenceCatalog } from "./evidence-catalog"
import styles from "./evidence.module.css"

const catalog = buildCatalog(snapshot)
const registry = parseFederationRegistry(registryData)
const adapters = parseTaxonomyAdapters(adapterData, registry)
const pending = adapters.taxonomies.flatMap(t => t.items
  .filter(i => resolveLegacyFederation(adapters, t.id, i.legacyId).status === "UNMAPPED")
  .map(i => ({ id: t.id + "/" + i.legacyId, label: t.profileLabel + " · " + i.code + " · " + i.label })))

export function EvidenceSection({ english }: { english: boolean }) {
  return <div id="evidencia" className={styles.section}>
    <EvidenceCatalog catalog={catalog} english={english} />
    <section className={styles.panel} aria-labelledby="federation-title">
      <small>{registry.profileId} · v{registry.profileVersion}</small>
      <h2 id="federation-title">{english ? "Seven federations" : "Siete federaciones"}</h2>
      <p>{english ? "Registry mandates in the original Spanish. These are responsibilities, not deployment claims." : "Responsabilidades del registro canónico. No acreditan un despliegue."}</p>
      <div className={styles.cards} lang="es">
        {registry.federations.map(f => <article key={f.code}>
          <small>{f.code} · {f.operationalState.status}</small>
          <h3>{f.name}</h3><p>{f.responsibility}</p>
          <code>{f.allowedTasks.join(" · ")}</code>
        </article>)}
      </div>
      <details><summary>{pending.length} {english ? "legacy labels awaiting a maintainer decision" : "etiquetas históricas pendientes de decisión del mantenedor"}</summary>
        <ul lang="es">{pending.map(i => <li key={i.id}>{i.label}</li>)}</ul>
      </details>
    </section>
  </div>
}
