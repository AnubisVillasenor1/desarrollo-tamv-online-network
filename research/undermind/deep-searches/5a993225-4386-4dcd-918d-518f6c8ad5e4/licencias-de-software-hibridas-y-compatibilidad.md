<!-- Undermind deep search import. Source: https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4?path=%2FLicencias%20de%20software%20h%C3%ADbridas%20y%20compatibilidad -->

# Licencias de software híbridas y compatibilidad

Workspace: 5a993225-4386-4dcd-918d-518f6c8ad5e4
Source path: `/Licencias de software híbridas y compatibilidad`
Import date: 2026-12-15

/Licencias de software híbridas y compatibilidad (status: completed, finished: 2026-11-27)
  Research goal:
  ```
  Conduct a comprehensive scholarly and legal-technical literature review for designing a robust hybrid licensing model for a Mexican/Latin American software and digital ecosystem called TAMV Online Network. Compare permissive licenses (MIT, BSD, Apache-2.0), copyleft licenses (GPLv3, AGPLv3, MPL-2.0, EUPL), source-available/non-open licenses, dual licensing, contributor license agreements (CLA), developer certificates of origin (DCO), trademark policies, patent grants/retaliation, network interaction and SaaS obligations, compatibility and relicensing risks, dependencies/SBOM and provenance. Recommend a layered model that preserves an open-source core while reserving clearly delineated commercial/private modules and brand assets, without falsely calling source-available terms open source. Focus on authoritative primary sources (OSI, FSF, SPDX, Apache, GNU, Eclipse, EU/EUPL) and scholarship. Explain risks and evidence needed; do not give generic license boilerplate.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  La decisión central para TAMV Online Network es separar el núcleo abierto de los módulos comerciales por límites técnicos verificables, no confiar en una etiqueta de “licencia híbrida”: la compatibilidad depende de cómo se combinan, enlazan y distribuyen los componentes [Ger09, Lok13].
  
  Un esquema viable es un núcleo bajo MPL-2.0 para reciprocidad a nivel de archivo [Con17], con módulos privados independientes y APIs documentadas; Apache-2.0 o MIT/BSD son alternativas si prima la adopción e integración permisiva, mientras que GPLv3/AGPLv3 convienen solo cuando se desea imponer reciprocidad sobre obras derivadas distribuidas o, en AGPL, modificaciones usadas por red. SaaS no activa por sí solo las obligaciones de distribución de GPL; AGPL incorpora una obligación de oferta de código para usuarios que interactúan remotamente, aunque no elimina toda vía de apropiación en la nube [Men13]. EUPL ofrece una ruta de compatibilidad y relicenciamiento, pero debe evaluarse componente por componente.
  
  La doble licencia requiere control suficiente de derechos sobre todo el código; CLAs pueden facilitar relicenciamiento, pero implican decisiones explícitas de titularidad y alcance [Val02, Gua13, Jak14]. Un DCO ayuda a documentar procedencia, no sustituye una cesión ni corrige titularidad laboral incierta [Ruf14]. Reservar TAMV y sus marcas mediante política separada del copyright del código evita confundir libertad de reutilización con autorización de marca [Che12]. Licencias con restricciones de uso comercial o de proveedores no son open source: deben rotularse source-available [Mel18, Wid13].
  
  El riesgo operativo dominante es la composición y dependencia transitiva: las declaraciones de licencia pueden ser incompletas y las herramientas/SBOM no son prueba concluyente [Wol22, Li25, Yu24]. Antes de publicar, documentar titularidad y contribuciones, generar SBOM SPDX/CycloneDX, inspeccionar código y artefactos de build, y revisar compatibilidad, patentes y avisos manualmente; para México y la región, validar además contratos laborales/por encargo y formalidades bajo derecho local [Are14b, Ruf14].
  ```
  Relevant Papers (showing 1-20 of 263):
    [Con17] r=1.200 - Mozilla Public License - Version 2.0 (2017)
    Unknown Journal
    By Other Contributors Are Indicated Where They Contribute - 12 citations - 1.3 cit./yr
    PDF X
    [Val02] r=1.190 - Dual Licensing in Open Source Software Industry (2002)
    Unknown Journal
    By M. Välimäki - 120 citations - 5.0 cit./yr
    PDF X
    [Ger09] r=1.160 - License integration patterns: Addressing license mismatches in component-based development (2009)
    2009 IEEE 31st International Conference on Software Engineering, pp. 188-198
    By D. Germán, A. Hassan - 130 citations - 7.4 cit./yr
    PDF X
    [Bea08] r=1.150 - Open Source Hybrids and the Final GPLv3 (2008)
    Computer Law Review International, pp. 14 - 20
    By John P. Beardwood, Andrew C. Alleyne
    PDF X
    [Men13] r=1.150 - Copyleft in the Clouds (2013)
    Unknown Journal
    By Jakub Menčl, Kuan W. Hon
    PDF X
    [Li25] r=1.120 - Open Source, Hidden Costs: A Systematic Literature Review on OSS License Management (2025)
    IEEE Transactions on Software Engineering, pp. 2432-2454
    By Bo-Yuan Li, ..., and Zhe-Li Liu - 12 citations - 8.3 cit./yr
    PDF ✓
    [Gua13] r=1.120 - Comparative Analysis of Copyright Assignment and Licence Formalities for Open Source Contributor Agreements (2013)
    Scriptorium, pp. 207-230
    By A. Guadamuz, A. Rens - 6 citations - 0.5 cit./yr
    PDF ✓
    [Mee08b] r=1.120 - The Open Source Alternative: Understanding Risks and Leveraging Opportunities (2008)
    Unknown Journal
    By H. Meeker - 22 citations - 1.2 cit./yr
    PDF X
    [Eng13] r=1.090 - Drafting Options for Contributor Agreements for Free and Open Source Software: Assignment, (Non)Exclusive Licence and Legal Consequences. A Comparative Analysis of German and US Law (2013)
    Scriptorium, pp. 149-176
    By Tim-Christoph Engelhardt - 3 citations - 0.2 cit./yr
    PDF ✓
    [Jak14] r=1.080 - A Qualitative Study on the Adoption of Copyright Assignment Agreements (CAA) and Copyright License Agreements (CLA) within Selected FOSS Projects (2014)
    Unknown Journal, pp. 105-115
    By Sylvia F. Jakob - 3 citations - 0.2 cit./yr
    PDF X
    [Gue13] r=1.080 - Licencias incompatibles de software libre (2013)
    Revista Chilena de Derecho y Tecnología
    By Nayareth Guerra
    PDF X
    [Che12] r=1.080 - The uneasy role of trade marks in free and open source software: you can share my code, but you can't share my brand (2012)
    Journal of Intellectual Property Law & Practice, pp. 126-134
    By Pamela S. Chestek - 1 citations - 0.1 cit./yr
    PDF X
    [Ros04] r=1.060 - Open Source Licensing: Software Freedom and Intellectual Property Law (2004)
    Unknown Journal
    By L. Rosen - 252 citations - 11 cit./yr
    PDF X
    [Met13] r=1.030 - Internationalisation of FOSS Contributory Copyright Assignments and Licenses: Jurisdiction-Specific or “Unported”? (2013)
    Scriptorium, pp. 177-206
    By A. Metzger - 3 citations - 0.2 cit./yr
    PDF ✓
    [Wid13] r=1.030 - Introducing "Business Source" (2013)
    Unknown Journal
    By Michael Widenius, Linus Nyman - 1 citations - 0.1 cit./yr
    PDF ✓
    [Gom04] r=1.020 - Entrepreneurial Open Source Software Hackers: MySQL and Its Dual Licensing (2004)
    Computer Law Review and Technology Journal
    By Robert W. Gomulkiewicz - 1 citations - 0.0 cit./yr
    PDF X
    [Det06] r=1.020 - Dangerous Liaisons — Software Combinations as Derivative Works? Distribution, Installation, and Execution of Linked Programs Under Copyright Law, Commercial Licenses, and the GPL (2006)
    Berkeley Technology Law Journal, pp. 1421
    By L. Determann - 8 citations - 0.4 cit./yr
    PDF X
    [Che20] r=1.020 - Free and Open Source Law, Policy and Practice - 2d Edition: Trademark Chapter (2020)
    Social Science Research Network
    By Pamela S. Chestek
    PDF X
    [Als09b] r=1.010 - Intellectual Property Rights Requirements for Heterogeneously-Licensed Systems (2009)
    2009 17th IEEE International Requirements Engineering Conference, pp. 24-33
    By T. Alspaugh, Hazeline U. Asuncion, W. Scacchi - 54 citations - 3.1 cit./yr
    PDF X
    [Lok13] r=1.010 - A Core-Periphery-Legality Architectural Style for Open Source System Development (2013)
    2013 46th Hawaii International Conference on System Sciences, pp. 3148-3157
    By A. Lokhman, ..., and Hong-Mei Chen - 10 citations - 0.7 cit./yr
    PDF X

Scores (r): r=1 is the 'precisely relevant' threshold — a paper that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

PDF symbols - ✓ PDF available; X No PDF available; … PDF download attempt in progress

Paper list capped at 20 in standard detail to keep response size manageable; continue paginating with references_only=True to avoid re-reading the report.
