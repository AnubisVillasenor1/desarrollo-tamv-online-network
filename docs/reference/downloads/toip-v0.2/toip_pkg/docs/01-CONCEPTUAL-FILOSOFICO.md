# 01 · Documento conceptual y filosófico

## 1. Visión
Un mundo en el que la historia verificable de una información no desaparezca detrás de las interpretaciones que se generan a partir de ella. Que cualquier persona, institución o sistema pueda preguntar: ¿esto es la fuente, o es algo derivado de la fuente? ¿Quién lo registró? ¿Qué cambió en el camino?

## 2. Misión
Construir una infraestructura abierta e interoperable que registre, firme y haga verificable la genealogía de los documentos, de modo que las transformaciones (resumen, ampliación, traducción, cita, interpretación por IA) conserven su vínculo con la fuente de origen y nunca puedan presentarse como si fueran esa fuente.

## 3. Ideales
- **Memoria verificable:** lo que se registró queda comprobable, no sujeto a la popularidad ni al olvido algorítmico.
- **Humildad epistémica:** el protocolo prueba lo que puede probar (integridad, firma, relación registrada) y declara lo que no puede (verdad, fidelidad total, autoría real).
- **Soberanía:** quien emite una fuente controla sus claves y su registro; la verificación no exige confiar en un intermediario único.
- **Transparencia:** todo veredicto del sistema es reconstruible a partir de evidencia pública.
- **Responsabilidad humana:** las decisiones de alto impacto no se delegan a un modelo.

## 4. El problema
Un documento original de 100 palabras se amplía con IA a 120; otra IA lo resume en 75; un investigador cita el resumen; una plataforma lo reproduce; otros sistemas lo tratan como fuente. Ninguna de las copias es necesariamente falsa. Lo que se pierde es la distinción verificable entre original, derivado e interpretación.

Seis propiedades distintas, cada una con su mecanismo:

| Propiedad | Pregunta | Mecanismo en TOIP |
| --- | --- | --- |
| Autenticidad criptográfica | ¿Qué identidad firmó este contenido? | Firma Ed25519 sobre registro canónico |
| Integridad documental | ¿Cambió respecto a lo registrado? | SHA-256 y SHA-512 del contenido |
| Procedencia | ¿De qué documento procede? | Antecedentes con hash del registro padre |
| Fidelidad semántica | ¿Qué afirmaciones se conservaron o cambiaron? | Capa de afirmaciones (SPE), siempre revisable |
| Autoridad documental | ¿Es la fuente primaria o una interpretación? | Clasificación PRIMARY/DERIVED y regla PNSAO |
| Persistencia histórica | ¿Puede probarse que existía y en qué orden? | Log append-only, árbol de Merkle, puntos de control |

## 5. Principios
1. **Principio de No Sustitución de Autoridad de Origen (PNSAO).** Una versión derivada no hereda la condición de fuente primaria por haber sido resumida, ampliada, traducida, distribuida o reproducida. En el código, un registro DERIVED con authority distinta de NONE se rechaza; un contenido derivado presentado como primario devuelve AUTHORITY_CLAIM_REJECTED.
2. **No inventar procedencia.** Lo que no está registrado se declara PROVENANCE_UNACCREDITED. El sistema no deduce un linaje que no existe.
3. **Separar lo determinista de lo probabilístico.** Una evaluación semántica es un juicio con emisor, método y nivel de confianza. Nunca certifica verdad (certifies_truth siempre falso).
4. **El valor propio de lo derivado.** Una interpretación puede ser útil sin ser la fuente. TOIP no desacredita lo derivado; lo etiqueta.
5. **Mínimo de confianza.** El emisor firma; el log ordena; cualquiera verifica. Un componente comprometido no puede reescribir en silencio lo que otros ya verificaron.
6. **Interoperar antes que reinventar.** TOIP se alinea con modelos existentes de procedencia (W3C PROV, C2PA) y no reclama novedad sobre ellos.

## 6. Motivos
- La generación automática de contenido multiplica las copias derivadas y reduce la visibilidad de las fuentes.
- Los sistemas de IA citan resúmenes de resúmenes; el error se acumula sin rastro.
- Las plataformas premian la circulación, no el origen.
- TAMV necesita un mecanismo propio de evidencia para BookPI, Isabella y sus federaciones.

## 7. Lo que TOIP no hace
- No garantiza que un contenido sea verdadero.
- No prueba la identidad civil de un firmante; prueba el control de una clave registrada.
- No impide copiar un texto, quitar metadatos o publicar una versión falsa fuera del ecosistema. Solo permite que quien verifique distinga lo acreditado de lo no acreditado.
- El orden de registro no prueba autoría: dos emisores pueden registrar el mismo contenido (estado CONTESTED_ORIGIN).
- No sustituye a un perito ni a un tribunal.

## 8. Repercusiones posibles
**Positivas.** Citas con linaje verificable; auditoría de cadenas de IA; defensa de la fuente primaria; evidencia reutilizable por BookPI e Isabella; base para etiquetar contenido generado.

**Riesgos y su mitigación.**

| Riesgo | Mitigación de diseño |
| --- | --- |
| Convertir al registro en árbitro de la verdad | Lenguaje de estados acotado; certifies_truth falso; evaluación semántica revisable |
| Centralización de la autoridad | Verificación offline posible; log con pruebas de inclusión; anclaje externo opcional |
| Quien registra primero se apropia de un texto ajeno | Estado CONTESTED_ORIGIN; acreditación de emisores; revisión humana |
| Vigilancia y pérdida de privacidad | Registro de hashes y metadatos mínimos; contenido opcional y cifrable en etapas siguientes |
| Exclusión de quien no usa el protocolo | Lo no registrado se declara no acreditado, no falso |
| Falsa seguridad por la firma | Documentar que una firma prueba control de clave, no veracidad |
| Pérdida o robo de claves | Rotación y revocación (pendiente de implementar) |

## 9. Licenciamiento
El titular es TAMV Online Network. Los términos de licencia los define el autor con asesoría legal; este paquete incluye un marcador (LICENSE) sin texto jurídico inventado. Para el prototipo se usa el identificador provisional LicenseRef-TAMV-Online.

## 10. Novedad
Los registros firmados, las cadenas de hashes y los árboles de Merkle son técnicas conocidas. La aportación de TOIP es su combinación para un fin concreto: separar autoridad de origen de derivación, con una regla explícita (PNSAO) y una capa de afirmaciones con límites epistémicos declarados. Antes de reclamar novedad hay que contrastarla con C2PA, W3C PROV y la literatura de registros de transparencia.
