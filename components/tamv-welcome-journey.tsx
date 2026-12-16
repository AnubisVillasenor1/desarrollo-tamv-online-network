import Link from "next/link"
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Compass, MessageCircle, UserRound } from "lucide-react"
import { localizedPath, type Locale } from "@/lib/i18n"
import styles from "./tamv-welcome-journey.module.css"

type Destination = {
  title: string
  href: string
  alt: string
}

type DestinationGroup = {
  title: string
  description: string
  items: Destination[]
}

const DESTINATIONS: DestinationGroup[] = [
  {
    title: "Descubre",
    description: "Conoce las ideas, personas y preguntas que mueven la red.",
    items: [
      { title: "Investiga", href: "/investigacion", alt: "Investigador trabajando en un laboratorio universitario" },
      { title: "Dialoga", href: "/foro", alt: "Personas compartiendo ideas en un seminario" },
      { title: "Documenta", href: "/enciclopedia", alt: "Cuaderno de campo con notas y muestras botánicas" },
      { title: "Explora el atlas", href: "/atlas", alt: "Mapa digital de conocimiento en una pantalla" },
      { title: "Consulta fuentes", href: "/fuentes", alt: "Equipo académico colaborando alrededor de una mesa" },
    ],
  },
  {
    title: "Aprende",
    description: "Encuentra una ruta clara para acercarte a temas nuevos.",
    items: [
      { title: "Encuentra guía", href: "/guia", alt: "Estudiante aprendiendo en una biblioteca" },
      { title: "Aprende con otras personas", href: "/formacion", alt: "Mentoría de investigación entre colegas" },
      { title: "Explora temas", href: "/estudio", alt: "Investigadora analizando datos científicos" },
      { title: "Prueba ideas", href: "/proyectos", alt: "Creadora armando un pequeño robot educativo" },
      { title: "Participa en comunidad", href: "/comunidad", alt: "Conversación abierta en un espacio comunitario" },
    ],
  },
  {
    title: "Colabora",
    description: "Aporta lo que sabes y encuentra personas con intereses afines.",
    items: [
      { title: "Construye tecnología", href: "/desarrolladores", alt: "Desarrolladores colaborando frente a una computadora" },
      { title: "Continúa una conversación", href: "/foro", alt: "Diálogo de investigación en una llamada remota" },
      { title: "Conecta proyectos", href: "/proyectos", alt: "Equipo local revisando un mapa de trabajo" },
      { title: "Explora infraestructura", href: "/atlas-infraestructura-digital", alt: "Centro de datos con infraestructura de red" },
      { title: "Comparte conocimiento", href: "/origenes", alt: "Persona consultando un archivo digital" },
    ],
  },
  {
    title: "Lleva ideas al territorio",
    description: "Vincula la tecnología con las historias y necesidades de cada lugar.",
    items: [
      { title: "Experimenta", href: "/mcp", alt: "Microcontrolador y equipo de laboratorio sobre una mesa" },
      { title: "Investiga el entorno", href: "/desarrolladores/independiente", alt: "Equipo instalando un sensor ambiental en el campo" },
      { title: "Cuida la memoria", href: "/enciclopedia", alt: "Investigadora digitalizando documentos históricos" },
      { title: "Conoce el territorio", href: "/origenes", alt: "Trabajo de campo en las montañas de Hidalgo" },
      { title: "Comparte tu experiencia", href: "/investigadores", alt: "Joven investigadora en un campus universitario" },
    ],
  },
]

const BENEFITS = [
  {
    icon: UserRound,
    title: "Un perfil con propósito",
    description: "Presenta tus intereses y encuentra una puerta de entrada acorde con lo que te gustaría aprender o aportar.",
  },
  {
    icon: MessageCircle,
    title: "Conversaciones que avanzan",
    description: "Pregunta, comparte experiencia y participa en discusiones respetuosas con personas de distintos campos.",
  },
  {
    icon: BookOpen,
    title: "Ideas que dejan huella",
    description: "Explora proyectos y conocimiento abierto, y suma tus aportaciones a iniciativas que pueden crecer en comunidad.",
  },
]

export function TamvWelcomeJourney({ locale = "es" }: { locale?: Locale }) {
  const english = locale === "en"
  const signUpHref = `${localizedPath("/sign-up", locale)}&next=${encodeURIComponent("/portal/perfil")}`

  return (
    <div className={`${styles.onboarding} tamv-onboarding`} id="inicio" lang={locale}>
      <section className={styles.hero} aria-labelledby="tamv-welcome-title">
        <div className={`${styles.container} ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>{english ? "RESEARCH · TECHNOLOGY · COMMUNITY" : "INVESTIGACIÓN · TECNOLOGÍA · COMUNIDAD"}</p>
            <h1 id="tamv-welcome-title">
              {english ? <>An open network to <em>learn and create together.</em></> : <>Una red abierta para <em>aprender juntos.</em></>}
            </h1>
            <p className={styles.heroLead}>
              {english
                ? "TAMV connects people, ideas and open technology to research, share and create useful projects."
                : "TAMV conecta personas, ideas y tecnología abierta para investigar, compartir y crear proyectos útiles."}
            </p>
            <div className={styles.heroActions}>
              <Link className={styles.primaryButton} href={signUpHref}>
                {english ? "Create my profile" : "Crear mi perfil"} <ArrowUpRight aria-hidden="true" />
              </Link>
              <a className={styles.secondaryButton} href="#tamv-benefits">
                {english ? "See what you gain" : "Conocer mis beneficios"} <ArrowDown aria-hidden="true" />
              </a>
              <Link className={styles.secondaryButton} href={localizedPath("/guia", locale)}>
                {english ? "Start the guided tour" : "Iniciar recorrido guiado"} <Compass aria-hidden="true" />
              </Link>
            </div>
            <p className={styles.microcopy}>
              {english ? "No technical background needed to get started." : "No necesitas experiencia técnica para comenzar."}
            </p>
          </div>
          <figure className={styles.heroVisual}>
            <img
              src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Emblema%20TAMV_%20Tecnolog%C3%ADa%20y%20Herencia%20Latinoamericana%20%281%29-4iaGN1bW54kc41YyX2mbdFl9OXMnuw.png"
              alt={english
                ? "TAMV emblem: a luminous globe connecting the Americas, Latino heritage, research, technology and open knowledge."
                : "Emblema TAMV: un globo luminoso que conecta las Américas, la herencia latinoamericana, la investigación, la tecnología y el conocimiento abierto."}
              width={1672}
              height={941}
              fetchPriority="high"
              decoding="async"
              className={styles.heroImage}
            />
            <figcaption>{english ? "TAMV Online Network · technology rooted in Latin American heritage" : "TAMV Online Network · tecnología con raíces en la herencia latinoamericana"}</figcaption>
          </figure>
        </div>
      </section>

      <section className={styles.intro} aria-labelledby="tamv-intro-title">
        <div className={`${styles.container} ${styles.introGrid}`}>
          <div>
            <p className={styles.eyebrow}>{english ? "TAMV, IN SIMPLE TERMS" : "TAMV, EN PALABRAS SENCILLAS"}</p>
            <h2 id="tamv-intro-title">
              {english ? "A place to learn, share and build—together." : "Un lugar para aprender, compartir y construir en comunidad."}
            </h2>
          </div>
          <p className={styles.introCopy}>
            {english
              ? "TAMV brings people, research and open technology together. Start with a profile, choose a subject that matters to you and join at your own pace."
              : "TAMV reúne a personas, investigación y tecnología abierta. Empieza con un perfil, elige un tema que te interese y participa a tu ritmo."}
          </p>
        </div>
        <div className={`${styles.container} ${styles.benefitGrid}`} id="tamv-benefits">
          {BENEFITS.map(({ icon: Icon, title, description }, index) => (
            <article className={styles.benefit} key={title}>
              <div className={styles.benefitTopline}>
                <Icon aria-hidden="true" />
                <span>{english ? `BENEFIT ${index + 1}` : `BENEFICIO ${index + 1}`}</span>
              </div>
              <h3>{english ? ["A profile with purpose", "Conversations that move forward", "Ideas that leave a trace"][index] : title}</h3>
              <p>{english ? ["Share your interests and find a starting point that fits what you want to learn or contribute.", "Ask questions, share experience and join respectful discussions with people from different fields.", "Explore projects and open knowledge, then add your contributions to initiatives that can grow together."][index] : description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.forum} aria-labelledby="tamv-forum-title">
        <div className={`${styles.container} ${styles.forumGrid}`}>
          <div className={styles.forumCopy}>
            <p className={styles.eyebrow}>{english ? "YOUR FIRST COMMUNITY SPACE" : "TU PRIMER ESPACIO EN COMUNIDAD"}</p>
            <h2 id="tamv-forum-title">{english ? "The forum is where ideas meet." : "El foro es donde las ideas se encuentran."}</h2>
            <p>
              {english
                ? "Find conversations about research, education, open technology and community projects. Ask a question, share what you know or help someone take their next step."
                : "Encuentra conversaciones sobre investigación, educación, tecnología abierta y proyectos comunitarios. Haz una pregunta, comparte lo que sabes o ayuda a alguien a dar su siguiente paso."}
            </p>
            <ul>
              <li>{english ? "Start a thoughtful discussion" : "Inicia una conversación con propósito"}</li>
              <li>{english ? "Learn from other experiences" : "Aprende de otras experiencias"}</li>
              <li>{english ? "Find people to keep building with" : "Encuentra personas con quienes seguir construyendo"}</li>
            </ul>
            <Link className={styles.textLink} href={localizedPath("/foro", locale)}>
              {english ? "Explore the community forum" : "Conocer el foro comunitario"} <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <Link className={styles.forumImage} href={localizedPath("/foro", locale)} aria-label={english ? "Visit TAMV's community forum" : "Visitar el foro de la comunidad TAMV"}>
            <span className={styles.forumPhoto} aria-hidden="true" />
            <span className={styles.forumCaption}>{english ? "A community shaped by its members" : "Una comunidad que se construye entre todas las personas"} <ArrowUpRight aria-hidden="true" /></span>
          </Link>
        </div>
      </section>

      <section className={styles.adoption} aria-labelledby="tamv-adoption-title">
        <div className={`${styles.container} ${styles.adoptionGrid}`}>
          <div>
            <p className={styles.eyebrow}>{english ? "WHY YOUR PARTICIPATION MATTERS" : "POR QUÉ IMPORTA TU PARTICIPACIÓN"}</p>
            <h2 id="tamv-adoption-title">
              {english ? "More voices make better tools." : "Más voces crean mejores herramientas."}
            </h2>
          </div>
          <div className={styles.adoptionCopy}>
            <p>
              {english
                ? "When people share real questions, local knowledge and different skills, technology can respond to more than one perspective. TAMV grows through that shared work."
                : "Cuando las personas comparten preguntas reales, conocimiento local y distintas habilidades, la tecnología puede responder a más de una perspectiva. TAMV crece con ese trabajo compartido."}
            </p>
            <p className={styles.disclaimer}>
              {english
                ? "Begin with what interests you. You can explore before deciding how you want to participate."
                : "Empieza por lo que te interesa. Puedes explorar antes de decidir cómo quieres participar."}
            </p>
          </div>
        </div>
      </section>

      <section className={styles.explore} id="tamv-rutas" aria-labelledby="tamv-routes-title">
        <div className={`${styles.container} ${styles.exploreHeading}`}>
          <div>
            <p className={styles.eyebrow}>{english ? "EXPLORE AT YOUR OWN PACE" : "EXPLORA A TU RITMO"}</p>
            <h2 id="tamv-routes-title">{english ? "Find your way into TAMV." : "Encuentra tu camino en TAMV."}</h2>
          </div>
          <p>{english ? "Start with a photo and a subject that feels familiar. The deeper technical material is available further down." : "Empieza por una imagen y un tema cercano. Más abajo encontrarás el material técnico y especializado."}</p>
        </div>
        <div className={`${styles.container} ${styles.destinationGroups}`}>
          {DESTINATIONS.map((group, groupIndex) => (
            <section className={styles.destinationGroup} key={group.title} aria-labelledby={`tamv-destination-${groupIndex}`}>
              <div className={styles.groupHeading}>
                <div>
                  <h3 id={`tamv-destination-${groupIndex}`}>{english ? ["Discover", "Learn", "Collaborate", "Connect ideas to place"][groupIndex] : group.title}</h3>
                  <p>{english ? ["Meet the ideas, people and questions moving the network.", "Find a clear route into subjects that are new to you.", "Share what you know and connect with people who care about the same things.", "Connect technology with the stories and needs of each place."][groupIndex] : group.description}</p>
                </div>
                <span>{String(group.items.length).padStart(2, "0")} {english ? "WAYS TO EXPLORE" : "RUTAS PARA EXPLORAR"}</span>
              </div>
              <div className={styles.destinationGrid}>
                {group.items.map((item, itemIndex) => {
                  const imageIndex = groupIndex * 5 + itemIndex
                  const column = imageIndex % 4
                  const row = Math.floor(imageIndex / 4)
                  return (
                    <Link className={styles.destination} href={localizedPath(item.href, locale)} key={`${item.title}-${item.href}`}>
                      <span
                        className={styles.destinationImage}
                        role="img"
                        aria-label={english ? `TAMV: ${item.title}` : item.alt}
                        style={{ backgroundPosition: `${(column / 3) * 100}% ${(row / 4) * 100}%` }}
                      />
                      <span className={styles.destinationTitle}>{english ? ["Research", "Discuss", "Document", "Explore the atlas", "Browse sources", "Find a guide", "Learn with others", "Explore a subject", "Try an idea", "Join the community", "Build technology", "Continue a conversation", "Connect projects", "Explore infrastructure", "Share knowledge", "Experiment", "Research your surroundings", "Protect memory", "Explore the territory", "Share your experience"][imageIndex] : item.title}</span>
                      <ArrowUpRight aria-hidden="true" />
                    </Link>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
        <div className={`${styles.container} ${styles.finalCallout}`}>
          <p>{english ? "Ready to find your first conversation or project?" : "¿Listo para encontrar tu primera conversación o proyecto?"}</p>
          <Link className={styles.primaryButton} href={signUpHref}>
            {english ? "Create a profile" : "Crear mi perfil"} <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}
