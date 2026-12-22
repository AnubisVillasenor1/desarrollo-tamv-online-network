# MVP de integración verificable y roadmap basado en gates

## 1. Qué NO es el MVP

No es red mundial federada completa, consenso, inferencia LLM propia, cuarenta sistemas simultáneos ni disponibilidad garantizada. Es el **menor flujo transversal que pueda correrse, medirse, detenerse y auditarse** sin engañar sobre su madurez.

## 2. Slice vertical propuesto

Usuario → interfaz Next.js → contrato GET catálogo / POST verificación CEV (según superficie existente) → validación de esquema → datos de prueba públicos → respuesta con requestId → trace y evidencia redactada. **Etapa B** incorpora una operación protegida con Better Auth, autorización server-side y recibo MSR bajo tenant actual; no prometer multi-tenant ni anclaje. **Etapa C** conecta un solo adaptador Isabella o investigación, detrás de feature flag y con fallback definido.

## 3. Arquitectura del MVP

```mermaid
sequenceDiagram
  participant U as Cliente
  participant G as API Next.js
  participant A as Autorización
  participant V as CEV / MSR según ruta
  participant D as Persistencia local
  U->>G: Request con ID
  G->>G: Validar esquema y tamaño
  G->>A: Validar sesión y permiso si aplica
  alt No permitido
    A-->>G: Denegado
    G-->>U: 401/403 estructurado
  else Permitido
    G->>V: Verificación acotada
    V->>D: Persistir sólo si contrato lo requiere
    V-->>G: Resultado + límites
    G-->>U: 2xx / error declarado
  end
```

No mezclar ruta pública CEV y operación con recibo transaccional MSR como si compartieran restricciones o almacenamiento.

## 4. Gates y aceptación reproducible

| Gate | Entregable | Criterio de salida |
|---|---|---|
| G0 Identidad de fuente | SHA, propietario, licencia | Remote inequívoco y licencia inventariada |
| G1 Build | instalación bloqueada por lockfile estable | salida de build con SHA |
| G2 Seguridad | negativos de token, tenant, payload | denegaciones esperadas reproducidas |
| G3 Contratos | OpenAPI cotejado con routes | prueba consumer/provider |
| G4 Datos | migración en DB de prueba | backup y rollback o restauración |
| G5 Evidencia | CEV/TPVA/MSR separados | vectores de test sin mezclar confianza |
| G6 Performance | baseline y perfil | aceptación según SLO aprobado |
| G7 Preview | ambiente trazable | smoke y observabilidad redactada |
| G8 Release | acta editorial y técnica | revisión y autorización humana |

**Estado de estos gates en esta entrega:** NO EJECUTADOS. Esta entrega es documental y de contratos, no una compilación validada del repo.

## 5. Incrementos

**M0** procedencia + contratos y taxonomía. **M1** reproducibilidad de build, CI y DB prueba. **M2** alta seguridad en rutas. **M3** reconciliación MSR/outbox. **M4** Isabella/bridge federado con políticas. **M5** rendimiento y operaciones con benchmarks. Cada incremento deja una prueba durable y un rollback; nadie debe promover un módulo sin su evidencia.

## 6. Indicadores válidos

Porcentaje de rutas sensibles con prueba negativa aprobada; porcentaje de endpoints con contrato y ejecución verificada; tiempo de onboarding medido; tasa de reintento de outbox; p95 por ruta; incidentes con regression test. Informar numerador, denominador, commit, entorno y período, o marcar `sin medición`.
