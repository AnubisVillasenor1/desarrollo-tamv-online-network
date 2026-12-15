/**
 * Registro de contradicciones entre el Manual metodologico (M), la Tesis (T)
 * y el Compendio 5.0 (C).
 *
 * Fuente: analisis de adjuntos (2026-11-18). `resolution` es una decision
 * recomendada, no ratificada: requiere aprobacion humana responsable.
 */
export type Severity = "C" | "A" | "M";

export interface Contradiction {
  readonly id: number;
  readonly severity: Severity;
  readonly topic: string;
  readonly conflict: string;
  readonly sources: readonly string[];
  readonly resolution: string;
  readonly status: "open" | "proposed";
}

const c = (
  id: number,
  severity: Severity,
  topic: string,
  conflict: string,
  sources: string[],
  resolution: string,
): Contradiction => ({ id, severity, topic, conflict, sources, resolution, status: "proposed" });

export const CONTRADICTIONS: readonly Contradiction[] = [
  c(1, "C", "Orden L09/L13/L14", "M ejecuta la habilidad en L09 y sella/registra despues; T y C: permiso + pre-recibo en L13, ejecucion en L14.", ["M s4", "T s3.3", "C s23"], "Adoptar T/C: efecto externo solo en L14 (pipeline-spec.ts, test de invariante)."),
  c(2, "A", "Contenido de L01-L14", "Tres definiciones distintas de la misma numeracion.", ["M", "T", "C"], "Congelar una tabla unica versionada (PIPELINE_LAYERS) y retirar las otras."),
  c(3, "A", "Estados de ARGUS", "M: ALLOW/FLAG/DENY; T y C: ALLOW/REVIEW/DENY.", ["M s4", "T s3.3", "C s22"], "ALLOW | REVIEW | DENY; REVIEW define revisor, evidencia y plazo."),
  c(4, "A", "Significado de dominio/federacion", "Tres ejes: federaciones I-VII, dominios de control y areas de aplicacion; ANUBIS designa cuatro cosas.", ["M", "T", "C s21"], "Glosario normativo con un termino por eje; ANUBIS solo para un componente."),
  c(5, "A", "TINA", "Router de borde y nucleo cognitivo a la vez.", ["M", "T"], "Definir un rol unico para TINA en el glosario."),
  c(6, "A", "Estados de conocimiento y ERI", "E0-E4 con ERI >= 95 (M) frente a taxonomia observado/documentado/inferido/hipotetico/no sustentado (C).", ["M s4", "T s3.3", "C s29"], "Adoptar C; ERI solo exploratorio."),
  c(7, "A", "TRL", "M: TRL 7 documentacion; T: TRL 3-4 sin inspeccionar; C: no asigna numero.", ["M s5", "T s5.3", "C s51"], "Perfil de madurez por componente con banderas de evidencia; sin TRL global."),
  c(8, "A", "37 + 4 = 41", "T lo afirma como aritmetica; C lo niega; 23 modulos es otra unidad.", ["T s5.1", "C s26"], "Tabla de equivalencias capacidad-contrato-skill-modulo; no sumar unidades distintas."),
  c(9, "A", "Formula de bloque BookPI", "M incluye ORCID y BLAKE3 y habla de Merkle; T usa JCS+politica+actor; hay varias funciones hash en juego.", ["M s4", "T s3.4E", "C s37"], "Registro de algoritmos por proposito; sin datos personales en la entrada del hash; llamarlo cadena de hashes."),
  c(10, "A", "Ambito de los SAE", "M: caja negra e intervencion previa a la decodificacion; T/C: requieren activaciones.", ["M s4", "T s3.4C", "C s31"], "Puerta de aplicabilidad por nivel de acceso."),
  c(11, "M", "Equidad", "Equal opportunity y equalized odds mezcladas bajo una etiqueta.", ["M s4", "C s34"], "Tres metricas separadas: delta DP, equal opportunity, delta EO."),
  c(12, "A", "Hipotesis de cero", "Opacidad a cero, elimina cargos duplicados, cero exfiltracion.", ["M s3", "T s6.2", "C s6"], "Hipotesis falsables con intervalos; sin tasa cero."),
  c(13, "A", "ISA-FLOW", "Gobernanza como etapa 6 (M/T) o transversal (C).", ["M s5", "C s40"], "Gobernanza transversal desde antes de la ingesta."),
  c(14, "A", "Identificadores comunicados", "Zenodo 23034324 vs 23034325; cinco DOIs sin fuente en CSV-F ni .bib.", ["T", "CSV-F"], "Reconciliar o retirar; estado communicated|inspected|resolved por fila."),
  c(15, "M", "ISNI", "Con/sin caveat de atribucion pendiente.", ["M", "T", "C s4"], "Mantener caveat; checksum valido no prueba atribucion."),
  c(16, "A", "Alias del autor", "Alias de marca ajena y alias discrepantes entre documentos.", ["M s1", "T", "C s4"], "No usar alias de marca ajena; un solo alias verificado."),
  c(17, "M", "Autoria de D1", "TAMV ONLINE como autor en el deposito; Castillo Trejo en roles de proyecto.", ["T", "BIB", "C s8"], "Citar tal como figura en el deposito primario."),
  c(18, "A", "Naturaleza del documento T", "Tesis doctoral vs categoria Thesis que no acredita grado.", ["T", "CSV-F D2", "C"], "Titular monografia/borrador de investigacion; sin implicar grado."),
  c(19, "A", "Demuestra y preregistrados sin ejecucion", "T s7.1 demuestra; s7.2 admite que no hay ejecucion; OSF no recuperado.", ["T s7", "C s7"], "Reescribir como propuesta; preregistro pendiente."),
  c(20, "A", "Reparto de ingresos", "100,00 % frente a 50/30/20 o 70/20/10 sin regla del remanente.", ["M s4", "T s3.4A"], "bps con suma=10 000 y regla publica y versionada del remanente."),
  c(21, "M", "PQC", "Kyber ronda 3 != ML-KEM; FIPS 205 sin corroborar; el sello real es SHA-256+Ed25519.", ["M s4", "T", "C s36"], "PQC especificado, no implementado."),
  c(22, "M", "Consentimiento y ARCO", "ARCO son derechos, no consentimiento.", ["M", "T L03", "C s15"], "Separar base juridica, consentimiento y derechos ARCO."),
  c(23, "M", "Calendario", "Hitos enero-marzo 2026 ya vencidos; testnet Q4 2026 sin evidencia.", ["M s6", "C s55"], "Cronologia fechada con estado real."),
  c(24, "M", "CRediT", "Isabella AI como co-asistencia analitica.", ["M s6", "C s53"], "La IA no figura como autora ni supervisora; declarar asistencia aparte."),
  c(25, "M", "Resultados 1,4 ms / 100 % de bloqueo", "Citados sin fuente entre los adjuntos.", ["C s45"], "Marcar no acreditado hasta existir el archivo y la medicion."),
  c(26, "M", "Adjuntos duplicados o mal rotulados", "TESISTAMV2026.docx es el Compendio; CSV-N duplicado; manifiesto apunta a un .md no adjunto.", ["archivos"], "Regenerar el manifiesto con todos los entregables, version y fecha."),
];

export function contradictionSummary() {
  const bySeverity: Record<Severity, number> = { C: 0, A: 0, M: 0 };
  for (const x of CONTRADICTIONS) bySeverity[x.severity] += 1;
  return { total: CONTRADICTIONS.length, bySeverity };
}
