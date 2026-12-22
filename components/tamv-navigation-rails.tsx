"use client"

import { usePathname } from "next/navigation"
import { PanelLeft, PanelRight } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { NavigationDrawer } from "@/components/navigation/navigation-drawer"
import { type Locale } from "@/lib/i18n"
import {
  isNavigationPathActive,
  organizationNavigation,
  userNavigation,
  type NavigationGroup,
} from "@/lib/navigation"

type DrawerSide = "left" | "right"

export function TamvNavigationRails({ locale = "es" }: { locale?: Locale }) {
  const pathname = usePathname()
  const english = locale === "en"
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)
  const [leftGroups, setLeftGroups] = useState<string[]>([])
  const [rightGroups, setRightGroups] = useState<string[]>([])
  const activeSide: DrawerSide | null = leftOpen ? "left" : rightOpen ? "right" : null

  const activeLeftGroup = useMemo(
    () => userNavigation.find((group) => group.links.some((link) => isNavigationPathActive(pathname, link.href)))?.id,
    [pathname],
  )
  const activeRightGroup = useMemo(
    () => organizationNavigation.find((group) => group.links.some((link) => isNavigationPathActive(pathname, link.href)))?.id,
    [pathname],
  )

  useEffect(() => {
    if (activeLeftGroup) setLeftGroups((current) => current.includes(activeLeftGroup) ? current : [...current, activeLeftGroup])
  }, [activeLeftGroup])

  useEffect(() => {
    if (activeRightGroup) setRightGroups((current) => current.includes(activeRightGroup) ? current : [...current, activeRightGroup])
  }, [activeRightGroup])

  useEffect(() => {
    if (!activeSide) return
    const previousOverflow = document.body.style.overflow
    const drawer = document.getElementById(`navigation-drawer-${activeSide}`)
    const inertContainer = drawer?.parentElement ?? document.body
    const inertElements = Array.from(inertContainer.children)
      .filter((element): element is HTMLElement =>
        element instanceof HTMLElement
        && element !== drawer
        && !element.classList.contains("navigation-backdrop"))
      .map((element) => ({ element, inert: element.inert }))

    document.body.style.overflow = "hidden"
    for (const { element } of inertElements) element.inert = true

    const focusClose = () => document.getElementById(`navigation-drawer-${activeSide}-close`)?.focus()
    const focusAfterTransition = (event: TransitionEvent) => {
      if (event.target === drawer && event.propertyName === "transform") focusClose()
    }
    focusClose()
    const focusFrame = requestAnimationFrame(focusClose)
    drawer?.addEventListener("transitionend", focusAfterTransition)

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault()
        if (activeSide === "left") setLeftOpen(false)
        else setRightOpen(false)
        requestAnimationFrame(() => document.getElementById(`navigation-toggle-${activeSide}`)?.focus())
        return
      }
      if (event.key !== "Tab") return
      const focusable = Array.from(
        drawer?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]") ?? [],
      ).filter((element) => element.getClientRects().length > 0)
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => {
      cancelAnimationFrame(focusFrame)
      drawer?.removeEventListener("transitionend", focusAfterTransition)
      document.body.style.overflow = previousOverflow
      for (const { element, inert } of inertElements) element.inert = inert
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [activeSide])

  function openDrawer(side: DrawerSide) {
    setLeftOpen(side === "left")
    setRightOpen(side === "right")
  }

  function closeDrawer(side: DrawerSide, restoreFocus = false) {
    if (side === "left") setLeftOpen(false)
    else setRightOpen(false)
    if (restoreFocus) requestAnimationFrame(() => document.getElementById(`navigation-toggle-${side}`)?.focus())
  }

  function toggleGroup(side: DrawerSide, id: string) {
    const update = side === "left" ? setLeftGroups : setRightGroups
    update((current) => current.includes(id) ? current.filter((groupId) => groupId !== id) : [...current, id])
  }

  function drawerProps(side: DrawerSide, groups: NavigationGroup[], open: boolean, openGroups: string[]) {
    const isLeft = side === "left"
    return {
      side,
      title: isLeft
        ? english ? "People and independent users" : "Personas y usuarios independientes"
        : english ? "Companies, institutions and academies" : "Empresas, instituciones y academias",
      description: isLeft
        ? english ? "Learn, research, publish and manage your participation." : "Aprende, investiga, publica y gestiona tu participación."
        : english ? "Cooperation, governance, research and technical integration." : "Cooperación, gobernanza, investigación e integración técnica.",
      closeLabel: isLeft
        ? english ? "Close user navigation" : "Cerrar navegación de usuarios"
        : english ? "Close organization navigation" : "Cerrar navegación organizacional",
      groups,
      locale,
      pathname,
      open,
      openGroups,
      onClose: () => closeDrawer(side, true),
      onToggleGroup: (id: string) => toggleGroup(side, id),
    }
  }

  return (
    <>
      <button
        id="navigation-toggle-left"
        className={`navigation-rail-toggle navigation-rail-toggle-left${activeLeftGroup ? " is-active" : ""}`}
        type="button"
        aria-expanded={leftOpen}
        aria-controls="navigation-drawer-left"
        aria-label={leftOpen
          ? english ? "Close user navigation" : "Cerrar navegación de usuarios"
          : english ? "Open user navigation" : "Abrir navegación de usuarios"}
        onClick={() => openDrawer("left")}
      >
        <PanelLeft aria-hidden="true" />
        <span className="navigation-rail-label">{english ? "For users" : "Para usuarios"}</span>
        <span className="navigation-rail-tooltip" aria-hidden="true">
          {english ? "User navigation · learn, research and publish" : "Navegación de usuarios · aprende, investiga y publica"}
        </span>
      </button>
      <button
        id="navigation-toggle-right"
        className={`navigation-rail-toggle navigation-rail-toggle-right${activeRightGroup ? " is-active" : ""}`}
        type="button"
        aria-expanded={rightOpen}
        aria-controls="navigation-drawer-right"
        aria-label={rightOpen
          ? english ? "Close organization navigation" : "Cerrar navegación organizacional"
          : english ? "Open organization navigation" : "Abrir navegación organizacional"}
        onClick={() => openDrawer("right")}
      >
        <PanelRight aria-hidden="true" />
        <span className="navigation-rail-label">{english ? "For organizations" : "Para organizaciones"}</span>
        <span className="navigation-rail-tooltip" aria-hidden="true">
          {english ? "Organization navigation · cooperation and governance" : "Navegación organizacional · cooperación y gobernanza"}
        </span>
      </button>
      {activeSide ? (
        <button
          className="navigation-backdrop"
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => closeDrawer(activeSide, true)}
        />
      ) : null}
      <NavigationDrawer {...drawerProps("left", userNavigation, leftOpen, leftGroups)} />
      <NavigationDrawer {...drawerProps("right", organizationNavigation, rightOpen, rightGroups)} />
    </>
  )
}
