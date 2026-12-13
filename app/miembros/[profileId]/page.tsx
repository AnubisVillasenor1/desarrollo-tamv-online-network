import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { PageIntro } from "@/components/shared/page-intro"
import { getPublicMemberProfile } from "@/lib/forum/members"

export const dynamic = "force-dynamic"

type Params = Promise<{ profileId: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const profile = await getPublicMemberProfile((await params).profileId).catch(() => null)
  return profile
    ? { title: `${profile.publicName} | Miembro de la comunidad TAMV`, description: "Perfil público de miembro de la comunidad TAMV Online." }
    : { title: "Perfil no disponible | Comunidad TAMV", robots: { index: false } }
}

export default async function MemberProfilePage({ params }: { params: Params }) {
  const profile = await getPublicMemberProfile((await params).profileId).catch(() => null)
  if (!profile) notFound()

  return <TamvAppShell locale="es" vertical="community">
    <PageIntro number="03" eyebrow="COMUNIDAD · MIEMBRO" title={profile.publicName} accent={profile.affiliation ?? "Miembro de la comunidad"} description="Perfil público declarado por la persona. La verificación indica el estado de revisión, no una garantía de identidad." locale="es" />
    <section className="section">
      <div className="container">
        <article className="community-dev-resource">
          <div>
            <p className="eyebrow">PERFIL</p>
            <dl>
              <dt>Estado de verificación</dt><dd>{profile.verificationStatus}</dd>
              {profile.orcid ? <><dt>ORCID</dt><dd>{profile.orcid}</dd></> : null}
              {profile.researchLines.length > 0 ? <><dt>Líneas de investigación</dt><dd>{profile.researchLines.join(", ")}</dd></> : null}
            </dl>
          </div>
        </article>
        <section className="community-dev-resource" aria-labelledby="member-topics-title">
          <div>
            <p className="eyebrow">ACTIVIDAD</p>
            <h2 id="member-topics-title">Conversaciones recientes</h2>
            {profile.recentTopics.length === 0 ? <p>Aún no hay conversaciones publicadas.</p>
              : <ol className="community-forum-recent">
                {profile.recentTopics.map((topic) => <li key={topic.id}>
                  <Link href={`/foro/${topic.id}`}>{topic.title}</Link>
                  <span> · {topic.replyCount} {topic.replyCount === 1 ? "respuesta" : "respuestas"} · {new Date(topic.createdAt).toLocaleDateString("es-MX", { dateStyle: "medium" })}</span>
                </li>)}
              </ol>}
          </div>
        </section>
      </div>
    </section>
  </TamvAppShell>
}
