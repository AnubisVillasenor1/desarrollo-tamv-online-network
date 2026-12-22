import Link from "next/link"
import {
  BookOpen,
  Building2,
  ChevronDown,
  Code2,
  Compass,
  GraduationCap,
  Landmark,
  PenLine,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react"
import { localizedPath, type Locale } from "@/lib/i18n"
import {
  isNavigationPathActive,
  navigationLabel,
  type NavigationGroup,
} from "@/lib/navigation"

const GROUP_ICONS: Readonly<Record<string, LucideIcon>> = {
  "user-start": Compass,
  "user-research": BookOpen,
  "user-create": PenLine,
  "user-account": UserRound,
  "organization-companies": Building2,
  "organization-institutions": Landmark,
  "organization-academies": GraduationCap,
  "organization-development": Code2,
}

type NavigationDrawerProps = {
  side: "left" | "right"
  title: string
  description: string
  closeLabel: string
  groups: NavigationGroup[]
  locale: Locale
  pathname: string
  open: boolean
  openGroups: string[]
  onClose: () => void
  onToggleGroup: (id: string) => void
}

export function NavigationDrawer({
  side,
  title,
  description,
  closeLabel,
  groups,
  locale,
  pathname,
  open,
  openGroups,
  onClose,
  onToggleGroup,
}: NavigationDrawerProps) {
  const english = locale === "en"

  return (
    <aside
      id={`navigation-drawer-${side}`}
      className={`navigation-drawer navigation-drawer-${side}${open ? " is-open" : ""}`}
      role="dialog"
      aria-modal={open ? true : undefined}
      aria-hidden={!open}
      inert={!open}
      aria-labelledby={`navigation-drawer-${side}-title`}
      lang={locale}
    >
      <div className="navigation-drawer-heading">
        <div>
          <p className="eyebrow">{english ? "TAMV NAVIGATION" : "NAVEGACIÓN TAMV"}</p>
          <h2 id={`navigation-drawer-${side}-title`}>{title}</h2>
          <p>{description}</p>
        </div>
        <button
          id={`navigation-drawer-${side}-close`}
          className="navigation-drawer-close"
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
        >
          <X aria-hidden="true" />
        </button>
      </div>
      <nav className="navigation-accordions" aria-label={title}>
        {groups.map((group) => {
          const expanded = openGroups.includes(group.id)
          const panelId = `navigation-group-${side}-${group.id}`
          const activeHere = group.links.some((link) => isNavigationPathActive(pathname, link.href))
          const GroupIcon = GROUP_ICONS[group.id] ?? Compass
          return (
            <section
              className={`navigation-accordion${activeHere ? " is-active" : ""}`}
              key={group.id}
            >
              <h3>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => onToggleGroup(group.id)}
                >
                  <span className="navigation-accordion-title">
                    <GroupIcon aria-hidden="true" />
                    <span>{locale === "en" ? group.labelEn : group.labelEs}</span>
                    {activeHere ? <span className="navigation-accordion-active" aria-hidden="true" /> : null}
                  </span>
                  <ChevronDown aria-hidden="true" />
                </button>
              </h3>
              <div id={panelId} hidden={!expanded}>
                {group.links.map((link) => {
                  const active = isNavigationPathActive(pathname, link.href)
                  return (
                    <Link
                      key={link.href}
                      href={localizedPath(link.href, locale)}
                      aria-current={active ? "page" : undefined}
                      onClick={onClose}
                    >
                      {navigationLabel(link, locale)}
                    </Link>
                  )
                })}
              </div>
            </section>
          )
        })}
      </nav>
    </aside>
  )
}
