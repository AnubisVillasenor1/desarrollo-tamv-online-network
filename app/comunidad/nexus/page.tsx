import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { PageIntro } from "@/components/shared/page-intro";
import {
  NEXUS_CANON,
  NEXUS_CATEGORIES,
  NEXUS_FEDERATIONS,
  NEXUS_MODULES,
  NEXUS_PROVENANCE,
  NEXUS_SPACES,
  filterNexusModules,
  nexusSummary,
} from "@/lib/community/nexus-fusion";

export const metadata: Metadata = {
  title: "Nexus comunitario · Fusión Dreamspace Nexus | METAVERSO TAMV",
  description:
    "Módulos, federaciones y espacios de Dreamspace Nexus adaptados a la comunidad TAMV con estado verificado y pendientes explícitos. Sin presencia, pagos ni certificación fingidos.",
};

type SearchParams = Promise<{ categoria?: string; q?: string }>;

const STATE_LABEL = { parcial: "Parcial", declarado: "Declarado" } as const;

export default async function CommunityNexusPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const category = NEXUS_CATEGORIES.includes(params.categoria ?? "") ? params.categoria : "Todo";
  const query = (params.q ?? "").slice(0, 120);
  const modules = filterNexusModules(NEXUS_MODULES, { category, query });
  const summary = nexusSummary();

  return (
    <TamvAppShell vertical="community">
      <PageIntro
        number="02.1"
        eyebrow="METAVERSO TAMV · COMUNIDAD · FUSIÓN NEXUS"
        title="Dreamspace Nexus,"
        accent="dentro de la comunidad TAMV."
        description={`Once módulos, siete federaciones y cuatro espacios adaptados desde ${NEXUS_PROVENANCE.sourceRepo} (${NEXUS_PROVENANCE.sourceHead}) al stack TAMV. Cada ficha declara su estado y su pendiente: la conversación real vive en el foro persistente, no en una tabla paralela.`}
      />
      <section className="section">
        <div className="container">
          <p className="eyebrow">ESTADO VERIFICADO</p>
          <h2>
            {summary.modules} módulos · {summary.parcial} parciales · {summary.declarado} declarados ·{" "}
            {summary.federations} federaciones · {summary.spaces} espacios
          </h2>
          <p>
            {NEXUS_PROVENANCE.method} {NEXUS_PROVENANCE.limits}
          </p>

          <form method="get" role="search" aria-label="Buscar módulos Nexus">
            <label htmlFor="nexus-q">Buscar módulo</label>{" "}
            <input id="nexus-q" name="q" type="search" defaultValue={query} maxLength={120} />{" "}
            <label htmlFor="nexus-categoria">Categoría</label>{" "}
            <select id="nexus-categoria" name="categoria" defaultValue={category}>
              {NEXUS_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>{" "}
            <button type="submit">Filtrar</button>
          </form>

          {modules.length === 0 ? (
            <p role="status">Ningún módulo coincide con ese filtro. Prueba con otra categoría o término.</p>
          ) : (
            <div className="community-dev-paths">
              {modules.map((module) => (
                <article className="community-dev-path" key={module.id}>
                  <div className="community-dev-path-top">
                    <span>{module.category}</span>
                    <span
                      className={`community-status-pill ${module.state === "parcial" ? "is-partial" : "is-unknown"}`}
                    >
                      {STATE_LABEL[module.state]}
                    </span>
                  </div>
                  <h2>{module.name}</h2>
                  <p>
                    <strong>{module.detail}.</strong> {module.capability}.
                  </p>
                  <p>
                    <strong>Pendiente:</strong> {module.pending}.
                  </p>
                  <p>Fuente: {module.source}</p>
                  <Link href={module.href}>
                    Abrir superficie TAMV <ArrowRight aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          )}

          <section aria-labelledby="nexus-federaciones">
            <p className="eyebrow">MODELO HEPTAFEDERADO</p>
            <h2 id="nexus-federaciones">Las siete federaciones</h2>
            <div className="community-dev-paths">
              {NEXUS_FEDERATIONS.map((federation) => (
                <article className="community-dev-path" key={federation.id}>
                  <h3>{federation.name}</h3>
                  <p>
                    <em>{federation.motto}.</em> {federation.description}
                  </p>
                  <p>{federation.modules.join(" · ")}</p>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="nexus-espacios">
            <p className="eyebrow">DREAMSPACES</p>
            <h2 id="nexus-espacios">Espacios comunitarios</h2>
            <p>
              Sin participantes inventados: la presencia multiusuario no está operativa y se declara como
              pendiente. Hoy la conversación verificable ocurre en el foro.
            </p>
            <div className="community-dev-paths">
              {NEXUS_SPACES.map((space) => (
                <article className="community-dev-path" key={space.id}>
                  <div className="community-dev-path-top">
                    <span>{STATE_LABEL[space.state]}</span>
                  </div>
                  <h3>{space.title}</h3>
                  <p>{space.description}</p>
                  <p>
                    <strong>Pendiente:</strong> {space.pending}.
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="nexus-canon">
            <p className="eyebrow">CANON MD-X4</p>
            <h2 id="nexus-canon">«{NEXUS_CANON.lema}»</h2>
            <p>
              Capas citadas de la fuente: {NEXUS_CANON.layers.join(" · ")}. {NEXUS_CANON.note}
            </p>
            <p>
              <Link href="/foro">
                Entrar al foro comunitario <ArrowUpRight aria-hidden="true" />
              </Link>{" "}
              ·{" "}
              <Link href="/comunidad">
                Volver a comunidad <ArrowUpRight aria-hidden="true" />
              </Link>{" "}
              ·{" "}
              <Link href="/comunidad/modulos">
                Registro de módulos con evidencia <ArrowUpRight aria-hidden="true" />
              </Link>
            </p>
          </section>
        </div>
      </section>
    </TamvAppShell>
  );
}
