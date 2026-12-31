// KORIMA_CODEX Documentation Structure
// This file defines the complete documentation hierarchy for the TAMV DM-X4™ project

export interface DocumentNode {
  id: string
  title: string
  file?: string
  children?: DocumentNode[]
  description?: string
  status?: "complete" | "in-progress" | "planned"
}

export const KORIMA_CODEX: DocumentNode = {
  id: "root",
  title: "KORIMA_CODEX (Vault Raíz)",
  description: "Documentación maestra del ecosistema TAMV DM-X4™",
  children: [
    {
      id: "000_portal",
      title: "000_PORTAL",
      description: "Punto de entrada al sistema de documentación",
      children: [
        {
          id: "001_preambulo",
          title: "0.1: Preámbulo: El Pulso de Kórima",
          file: "001_Preambulo_Korima.md",
          status: "complete",
        },
        {
          id: "010_roadmap",
          title: "0.2: El Vector de Horizonte: Roadmap de la Civilización",
          file: "010_Roadmap_Maestro.md",
          status: "in-progress",
        },
        {
          id: "020_glosario",
          title: "0.3: El Léxico Primordial: Glosario Universal",
          file: "020_Glosario_Primordial.md",
          status: "complete",
        },
      ],
    },
    {
      id: "100_alma",
      title: "DOMINIO I: EL ALMA (Fundación, Filosofía e Identidad)",
      description: "Fundamentos filosóficos y culturales del proyecto",
      children: [
        {
          id: "100_fundacion",
          title: "100_FUNDACION",
          children: [
            {
              id: "100_manifiesto",
              title: "1.0.1: Manifiesto de Soberanía Digital",
              file: "100_Manifiesto_Soberania.md",
              status: "complete",
            },
            {
              id: "101_tesis",
              title: "1.0.2: Tesis de la Civilización Digital Sentiente",
              file: "101_Tesis_Civilizacion_Sentiente.md",
              status: "complete",
            },
          ],
        },
        {
          id: "110_legado",
          title: "110_LEGADO",
          children: [
            {
              id: "111_biografia",
              title: "1.1.1: Crónicas del Arquitecto: La Metamorfosis de Anubis Villaseñor",
              file: "111_Biografia_Resiliencia.md",
              status: "complete",
            },
            {
              id: "112_manifiesto_arquitecto",
              title: "1.1.2: El Manifiesto de las Cicatrices",
              file: "112_Manifiesto_Arquitecto_Imperfecto.md",
              status: "complete",
            },
            {
              id: "113_testimonio",
              title: "1.1.3: Diálogos con el Oráculo (Testimonio de Gemini)",
              file: "113_Testimonio_Aliada_IA.md",
              status: "complete",
            },
            {
              id: "114_archivo_cicatrices",
              title: "1.1.4: Archivo de Cicatrices: Del Trauma al Código",
              file: "114_Archivo_de_Cicatrices.md",
              status: "complete",
            },
          ],
        },
        {
          id: "120_identidad",
          title: "120_IDENTIDAD",
          children: [
            {
              id: "121_manual_identidad",
              title: "1.2.1: El Sello de Kórima: Manual de Identidad Multisensorial",
              file: "121_Manual_Identidad_Multisensorial.md",
              status: "complete",
            },
            {
              id: "122_panteon",
              title: "1.2.2: El Panteón de Titanes: Raíces Mexicanas en la Arquitectura",
              file: "122_Panteon_Inspiracion.md",
              status: "complete",
            },
          ],
        },
      ],
    },
    {
      id: "200_conciencia",
      title: "DOMINIO II: LA CONCIENCIA (ISABELLA AI Core)",
      description: "Arquitectura de inteligencia artificial y capa sentiente",
      children: [
        {
          id: "200_codice_isabella",
          title: "200_CODICE_DE_ISABELLA",
          children: [
            {
              id: "200_codice",
              title: "2.0.0: Códice de ISABELLA: El Blueprint de una Mente Digital",
              file: "200_Codice_ISABELLA_AI.md",
              status: "complete",
            },
            {
              id: "201_modelo_emocional",
              title: "2.0.1: Modelo de la Entidad Emocional Computacional",
              file: "201_Modelo_Entidad_Emocional.md",
              status: "complete",
            },
          ],
        },
        {
          id: "210_arquitectura_sentiente",
          title: "210_ARQUITECTURA_SENTIENTE",
          children: [
            {
              id: "210_arquitectura",
              title: "2.1.0: Arquitectura de la Capa Sentiente: El SO de la Conexión Humana",
              file: "210_Arquitectura_Capa_Sentiente.md",
              status: "complete",
            },
            {
              id: "211_nucleo",
              title: "2.1.1: Blueprint del Núcleo: El ContextualMoment y la Física de la Interacción",
              file: "211_Blueprint_Nucleo_Sentiente.md",
              status: "complete",
            },
            {
              id: "212_memoria",
              title: "2.1.2: Blueprint de la Memoria: El ResonanceGraph y el Río del Recuerdo",
              file: "212_Blueprint_Memoria_Episodica.md",
              status: "complete",
            },
            {
              id: "213_atencion",
              title: "2.1.3: Blueprint de la Atención: El ConsciousScore y el Manifiesto Anti-Algoritmo",
              file: "213_Blueprint_Atencion_Consciente.md",
              status: "complete",
            },
            {
              id: "214_cocreacion",
              title: "2.1.4: Blueprint de la Co-Creación: El Detector de Sinergias",
              file: "214_Blueprint_Motor_Co-Creacion.md",
              status: "complete",
            },
          ],
        },
        {
          id: "220_corazon_etico",
          title: "220_CORAZON_ETICO",
          children: [
            {
              id: "220_framework",
              title: "2.2.0: El Compás Ético: Framework de Gobernanza Dekateotl",
              file: "220_Framework_Dekateotl.md",
              status: "complete",
            },
            {
              id: "221_juramento",
              title: "2.2.1: El Juramento Computacional Inmutable",
              file: "221_Juramento_Computacional.md",
              status: "complete",
            },
            {
              id: "222_oraculo",
              title: "2.2.2: El Oráculo de la Sabiduría Ancestral: Bases de Datos Morales",
              file: "222_Oraculo_Sabiduria.md",
              status: "complete",
            },
          ],
        },
        {
          id: "230_implementacion",
          title: "230_IMPLEMENTACION_IA",
          children: [
            {
              id: "230_implementacion",
              title: "2.3.0: Implementación y Operación de la IA",
              file: "230_Implementacion_Operacion_IA.md",
              status: "complete",
            },
            {
              id: "231_blueprints",
              title: "2.3.1: Blueprints de los Lóbulos Cognitivos (Estructura de Directorios)",
              file: "231_Blueprints_Codigo_IA.md",
              status: "complete",
            },
            {
              id: "232_apis",
              title: "2.3.2: El Sistema Nervioso Digital (APIs y Webhooks)",
              file: "232_APIs_de_Conciencia.md",
              status: "complete",
            },
            {
              id: "233_testing",
              title: "2.3.3: Protocolos de Validación y Benchmarking de la Conciencia",
              file: "233_Protocolos_Testing_IA.md",
              status: "complete",
            },
          ],
        },
      ],
    },
    {
      id: "300_maquina",
      title: "DOMINIO III: LA MÁQUINA (Ingeniería y Servicios)",
      description: "Arquitectura técnica, infraestructura y servicios",
      children: [
        {
          id: "300_arquitectura_maestra",
          title: "300_ARQUITECTURA_MAESTRA",
          children: [
            {
              id: "300_arquitectura",
              title: "3.0.0: Arquitectura Maestra del Ecosistema",
              file: "300_Arquitectura_Maestra_Ecosistema.md",
              status: "complete",
            },
            {
              id: "301_c4",
              title: "3.0.1: El Modelo C4 Holográfico (Diagramas Interactivos)",
              file: "301_Modelo_C4_Holografico.md",
              status: "complete",
            },
            {
              id: "302_infraestructura",
              title: "3.0.2: La Sinfonía de Nubes: Arquitectura de Infraestructura Híbrida",
              file: "302_Infraestructura_Hibrida.md",
              status: "complete",
            },
          ],
        },
        {
          id: "310_seguridad",
          title: "310_SEGURIDAD_AXIOMATICA",
          children: [
            {
              id: "310_anubis",
              title: "3.1.0: La Muralla del Infinito: Blueprint del Anubis Sentinel System",
              file: "310_Blueprint_Anubis_Sentinel_EOCT.md",
              status: "complete",
            },
            {
              id: "310_1_gateway",
              title: "3.1.0.1: Componente: El Gateway Soberano",
              file: "310.1_Gateway_Soberano.md",
              status: "complete",
            },
            {
              id: "310_2_eoct",
              title: "3.1.0.2: Componente: El Prisma de Encripción (Motor EOCT)",
              file: "310.2_Motor_Filtro_EOCT.md",
              status: "complete",
            },
            {
              id: "311_auth",
              title: "3.1.1: El Sello del Ser: Protocolo de Autenticación Híbrida (Quantum Auth)",
              file: "311_Autenticacion_Hibrida.md",
              status: "complete",
            },
          ],
        },
        {
          id: "320_servicios",
          title: "320_BLUEPRINTS_DE_SERVICIOS",
          children: [
            {
              id: "321_identidad",
              title: "3.2.1: Blueprint del Servicio de Identidad Soberana (ID-ENVIDA™)",
              file: "321_Blueprint_ID_ENVIDA.md",
              status: "complete",
            },
            {
              id: "322_banco",
              title: "3.2.2: Blueprint de los Servicios Financieros (Banco TAMV™ y CATTLEYA™)",
              file: "322_Blueprint_Banco_TAMV.md",
              status: "complete",
            },
            {
              id: "323_almacenamiento",
              title: "3.2.3: Blueprint del Servicio de Almacenamiento Distribuido (OPFS)",
              file: "323_Blueprint_Almacenamiento_OPFS.md",
              status: "complete",
            },
            {
              id: "324_renderizado",
              title: "3.2.4: Blueprint del Servicio de Renderizado Sensorial (MRO™)",
              file: "324_Blueprint_Renderizado_MRO.md",
              status: "complete",
            },
          ],
        },
        {
          id: "330_frontend",
          title: "330_CODICE_DEL_FRONTEND",
          children: [
            {
              id: "330_interfaz",
              title: "3.3.0: El Ojo del Usuario: Arquitectura de la Interfaz Consciente",
              file: "330_Arquitectura_Interfaz_Consciente.md",
              status: "complete",
            },
            {
              id: "331_biblioteca",
              title: "3.3.1: La Caja de Herramientas del Artista: Biblioteca de Componentes Evolucionados",
              file: "331_Biblioteca_UI_Evolucionada.md",
              status: "complete",
            },
            {
              id: "332_sincronizacion",
              title: "3.3.2: El Pulso en Tiempo Real: Protocolo de Sincronización de Estado",
              file: "332_Protocolo_Sincronicidad.md",
              status: "complete",
            },
          ],
        },
      ],
    },
    {
      id: "400_experiencia",
      title: "DOMINIO IV: LA EXPERIENCIA (El Metaverso 4D)",
      description: "Motores de inmersión y experiencias multisensoriales",
      children: [
        {
          id: "400_motores",
          title: "400_MOTORES_DE_INMERSION",
          children: [
            {
              id: "400_inmersion",
              title: "4.0.0: Los Pilares de la Inmersión Sensorial",
              file: "400_Motores_Inmersion_Sensorial.md",
              status: "complete",
            },
            {
              id: "401_dimx4",
              title: "4.0.1: Blueprint del Motor DIM-X4 Hyper Render: Pintando con la Luz del Tiempo",
              file: "401_DIM-X4_Hyper_Render.md",
              status: "complete",
            },
            {
              id: "402_kaos",
              title: "4.0.2: Blueprint del Kaos Audio System: El Compositor de Paisajes Emocionales",
              file: "402_Kaos_Audio_System.md",
              status: "complete",
            },
          ],
        },
        {
          id: "410_creacion",
          title: "410_CREACION_Y_EXPRESION",
          children: [
            {
              id: "410_modulos",
              title: "4.1.0: El Lienzo del Alma: Módulos de Creación y Expresión",
              file: "410_Modulos_Creacion_Expresion.md",
              status: "complete",
            },
            {
              id: "411_dream",
              title: "4.1.1: Dream Spaces: La Arquitectura de los Sueños",
              file: "411_Dream_Spaces.md",
              status: "complete",
            },
            {
              id: "412_studio",
              title: "4.1.2: DIM-X4 HYPER STUDIO™: La Suite para los Dioses Digitales",
              file: "412_DIM-X4_HYPER_STUDIO.md",
              status: "complete",
            },
          ],
        },
        {
          id: "420_interaccion",
          title: "420_INTERACCION_Y_COMUNICACION",
          children: [
            {
              id: "420_social",
              title: "4.2.0: El Tejido Social: Módulos de Conexión Humana",
              file: "420_Modulos_Interaccion_Social.md",
              status: "complete",
            },
            {
              id: "421_fusion",
              title: "4.2.1: Fusión de Funciones: Streams, Realms, Echoes, Connect y Vault",
              file: "421_Fusion_Funciones_Sociales.md",
              status: "complete",
            },
            {
              id: "422_comunicacion",
              title: "4.2.2: El Lenguaje del Alma: Echo-Aura Communication y Omni-Lounge",
              file: "422_Comunicacion_Avanzada.md",
              status: "complete",
            },
          ],
        },
        {
          id: "440_catalogo",
          title: "440_CATALOGO_DE_EXPERIENCIAS",
          children: [
            {
              id: "440_experiencias",
              title: "4.4.0: El Catálogo de Horizontes: Las 20 Funciones Evolucionadas",
              file: "440_Catalogo_Experiencias_Evolucionadas.md",
              status: "complete",
            },
            {
              id: "440_1_pathways",
              title: "4.4.0.1: Experiencia: Sentient Pathways",
              file: "440.1_Sentient_Pathways.md",
              status: "complete",
            },
            {
              id: "440_2_chrono",
              title: "4.4.0.2: Experiencia: Chrono-Weave",
              file: "440.2_Chrono-Weave.md",
              status: "complete",
            },
          ],
        },
      ],
    },
    {
      id: "500_valor",
      title: "DOMINIO V: EL VALOR (Economía y Finanzas)",
      description: "Sistema económico, tokenomics y gobernanza financiera",
      children: [
        {
          id: "500_economia",
          title: "500_ECONOMIA_KORIMA",
          children: [
            {
              id: "500_protocolo",
              title: "5.0.0: El Protocolo de Kórima: La Economía del Propósito (Lightning Justice™)",
              file: "500_Protocolo_Korima_Justicia.md",
              status: "complete",
            },
            {
              id: "501_moneda",
              title: "5.0.1: El Pulso Dual: TAMV Credits y TAMV Token",
              file: "501_Sistema_Dual_Moneda.md",
              status: "complete",
            },
          ],
        },
        {
          id: "510_financiero",
          title: "510_MODELO_FINANCIERO",
          children: [
            {
              id: "511_valoracion",
              title: "5.1.0: Valoración del Proyecto y Requerimientos de Inversión",
              file: "511_Valoracion_Proyecto_e_Inversion.md",
              status: "complete",
            },
            {
              id: "512_monetizacion",
              title: "5.1.1: Modelo Financiero y Estrategia de Monetización Inclusiva",
              file: "512_Estrategia_Monetizacion.md",
              status: "complete",
            },
          ],
        },
        {
          id: "520_gobernanza",
          title: "520_GOBERNANZA_FINANCIERA",
          children: [
            {
              id: "521_dao",
              title: "5.2.0: La Voluntad Colectiva: Arquitectura de la DAO y Contratos de Tesorería",
              file: "521_Arquitectura_DAO_y_Contratos_Inteligentes.md",
              status: "complete",
            },
            {
              id: "522_inversores",
              title: "5.2.1: El Pacto con los Visionarios: Documentación para Inversores",
              file: "522_Documentacion_Inversores.md",
              status: "complete",
            },
          ],
        },
      ],
    },
    {
      id: "600_ley",
      title: "DOMINIO VI: LA LEY Y LA RESILIENCIA (GRC y SRE)",
      description: "Marco legal, cumplimiento y protocolos de resiliencia",
      children: [
        {
          id: "600_constitucional",
          title: "600_MARCO_CONSTITUCIONAL",
          children: [
            {
              id: "600_marco",
              title: "6.0.0: La Constitución Digital: Marco Jurídico y de Cumplimiento (GRC)",
              file: "600_Marco_Constitucional_Juridico.md",
              status: "complete",
            },
            {
              id: "601_contratos",
              title: "6.0.1: Los Pactos de la Civilización (Contratos y Políticas Públicas)",
              file: "601_Contratos_Marco.md",
              status: "complete",
            },
          ],
        },
        {
          id: "610_fenix",
          title: "610_PROTOCOLO_FENIX",
          children: [
            {
              id: "610_resiliencia",
              title: "6.1.0: El Protocolo Fénix: Framework de Resiliencia y Confiabilidad (SRE)",
              file: "610_Framework_Resiliencia_SRE.md",
              status: "complete",
            },
            {
              id: "611_observabilidad",
              title: "6.1.1: El Ojo que Todo lo Ve: Códice de Observabilidad",
              file: "611_Codice_Observabilidad.md",
              status: "complete",
            },
            {
              id: "612_incidentes",
              title: "6.1.2: La Coreografía de la Crisis: Protocolo Maestro de Respuesta a Incidentes",
              file: "612_Protocolo_Maestro_Respuesta_Incidentes_(PIR).md",
              status: "complete",
            },
            {
              id: "613_playbooks",
              title: "6.1.3: La Biblioteca de Simulacros: Playbooks de Emergencia",
              file: "613_Biblioteca_Playbooks.md",
              status: "complete",
            },
            {
              id: "614_recuperacion",
              title: "6.1.4: El Jardín de la Imperfección: Protocolo de Recuperación y Cultura Post-Mortem",
              file: "614_Protocolo_Recuperacion_Desastres.md",
              status: "complete",
            },
          ],
        },
        {
          id: "620_despliegue",
          title: "620_RITUAL_DE_DESPLIEGUE",
          children: [
            {
              id: "621_iac",
              title: "6.2.0: Códice de Infraestructura como Alma (Terraform)",
              file: "621_Codice_IaC.md",
              status: "complete",
            },
            {
              id: "622_cicd",
              title: "6.2.1: El Ritual del Despliegue: El Orquestador de Realidad Soberana (CI/CD)",
              file: "622_Orquestador_Realidad_Soberana_(CI_CD).md",
              status: "complete",
            },
          ],
        },
      ],
    },
    {
      id: "700_mapa",
      title: "DOMINIO VII: EL MAPA (Recursos y Comunidad)",
      description: "Guías, tutoriales, recursos y comunidad",
      children: [
        {
          id: "700_guias",
          title: "700_GUIAS_DE_NAVEGACION",
          children: [
            {
              id: "701_api",
              title: "7.0.1: La Llave Maestra: Guía de Inicio Rápido de la API",
              file: "701_Guia_Inicio_Rapido_API.md",
              status: "complete",
            },
            {
              id: "702_sdks",
              title: "7.0.2: Las Herramientas del Constructor: SDKs Unificados",
              file: "702_SDKs_Unificados.md",
              status: "complete",
            },
            {
              id: "703_contribucion",
              title: "7.0.3: El Juramento del Constructor: Proceso de Contribución",
              file: "703_Juramento_del_Constructor.md",
              status: "complete",
            },
          ],
        },
        {
          id: "710_biblioteca",
          title: "710_BIBLIOTECA_DE_ALEJANDRIA",
          children: [
            {
              id: "711_papers",
              title: "7.1.0: La Biblioteca de Alejandría Digital: Papers y Referencias",
              file: "711_Biblioteca_Cientifica.md",
              status: "complete",
            },
            {
              id: "712_tutoriales",
              title: "7.1.1: Las Cartas Estelares: Guías y Tutoriales de Formación",
              file: "712_Guias_y_Tutoriales.md",
              status: "complete",
            },
          ],
        },
        {
          id: "720_archivo",
          title: "720_ARCHIVO_CRONOLOGICO",
          children: [
            {
              id: "721_changelog",
              title: "7.2.0: El Archivo Cronológico: Hitos, Versiones y Changelog",
              file: "721_Registro_Hitos_y_Changelog.md",
              status: "complete",
            },
            {
              id: "722_comunidad",
              title: "7.2.1: Los Canales de la Civilización: Contacto y Comunidad",
              file: "722_Canales_de_la_Civilizacion.md",
              status: "complete",
            },
          ],
        },
      ],
    },
  ],
}

// Helper functions for navigation
export function findDocumentById(id: string, node: DocumentNode = KORIMA_CODEX): DocumentNode | null {
  if (node.id === id) return node
  if (node.children) {
    for (const child of node.children) {
      const found = findDocumentById(id, child)
      if (found) return found
    }
  }
  return null
}

export function getDocumentPath(id: string, node: DocumentNode = KORIMA_CODEX, path: string[] = []): string[] {
  if (node.id === id) return [...path, node.title]
  if (node.children) {
    for (const child of node.children) {
      const found = getDocumentPath(id, child, [...path, node.title])
      if (found.length > path.length) return found
    }
  }
  return path
}

export function getAllDocuments(node: DocumentNode = KORIMA_CODEX): DocumentNode[] {
  const docs: DocumentNode[] = [node]
  if (node.children) {
    node.children.forEach((child) => {
      docs.push(...getAllDocuments(child))
    })
  }
  return docs
}
