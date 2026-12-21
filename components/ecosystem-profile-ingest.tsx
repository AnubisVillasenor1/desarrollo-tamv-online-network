import profile from "@/data/ecosystem/osopanda1-profile.json";
import type { Locale } from "@/lib/i18n";

type Profile = typeof profile;

const statusLabel: Record<string, [string, string]> = {
  implemented_partial: ["Implementado parcial", "Partially implemented"],
  documented_partial: ["Documentado parcial", "Partially documented"],
  reference: ["Referencia externa", "External reference"],
};

function label(value: string, english: boolean) {
  const pair = statusLabel[value];
  if (!pair) return value;
  return english ? pair[1] : pair[0];
}

export function EcosystemProfileIngest({ locale }: { locale: Locale }) {
  const english = locale === "en";
  const p = profile as Profile;
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="card" style={{ padding: 20 }}>
        <p className="eyebrow">{english ? "PROFILE INGEST / PUBLIC SOURCE" : "INGESTA DE PERFIL / FUENTE PÚBLICA"}</p>
        <h2 style={{ marginTop: 0 }}>{english ? "OsoPanda1 ecosystem identity (curated ingest)" : "Identidad de ecosistema OsoPanda1 (ingesta curada)"}</h2>
        <p style={{ marginBottom: 8 }}>
          <strong>{p.identity.displayName}</strong> ({p.identity.ecosystemName}) · {p.identity.origin}
        </p>
        <p style={{ marginTop: 0, opacity: 0.85, fontSize: 14 }}>
          {english
            ? "Source: public GitHub profile/README metadata. Declared labels are not production/deployment certification."
            : "Fuente: perfil/README público de GitHub. Las etiquetas declaradas no son certificación de producción/despliegue."}
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          <span className="pill">ORCID {p.identity.identifiers.orcid}</span>
          <span className="pill">ISNI {p.identity.identifiers.isni}</span>
          <span className="pill">{english ? "Ingested" : "Ingestado"}: {p.source.ingestedAt}</span>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12, fontSize: 13 }}>
          {p.identity.links.map((link) => (
            <a key={link.url} href={link.url} target="_blank" rel="noreferrer noopener">{link.label}</a>
          ))}
        </div>
      </div>

      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ marginTop: 0 }}>{english ? "Core modules (declared vs this repo)" : "Módulos núcleo (declarado vs este repo)"}</h3>
        <div style={{ overflowX: "auto" }}>
          <table className="doc-table">
            <thead>
              <tr>
                <th>{english ? "Module" : "Módulo"}</th>
                <th>{english ? "Layer" : "Capa"}</th>
                <th>{english ? "Profile status" : "Estado perfil"}</th>
                <th>{english ? "This repo" : "Este repo"}</th>
                <th>{english ? "Role" : "Rol"}</th>
              </tr>
            </thead>
            <tbody>
              {p.modules.map((m) => (
                <tr key={m.id}>
                  <td><strong>{m.name}</strong></td>
                  <td>{m.layer}</td>
                  <td>{m.statusDeclared}</td>
                  <td>{label(m.statusInThisRepo, english)}</td>
                  <td>{m.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>{english ? "Key repos (curated)" : "Repos clave (curados)"}</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {p.keyRepos.map((r) => (
              <li key={r.repo} style={{ marginBottom: 8 }}>
                <a href={`https://github.com/${r.repo}`} target="_blank" rel="noreferrer noopener"><code>{r.repo}</code></a>
                <div style={{ fontSize: 12, opacity: 0.8 }}>{r.role} · <em>{r.ingest}</em></div>
              </li>
            ))}
          </ul>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>{english ? "Detected gaps (next phases)" : "Brechas detectadas (fases siguientes)"}</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {p.gapsDetected.map((g) => <li key={g} style={{ marginBottom: 8, fontSize: 14 }}>{g}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}
