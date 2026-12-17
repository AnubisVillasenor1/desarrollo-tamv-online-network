---
source_system: Undermind
source_workspace_id: 5a993225-4386-4dcd-918d-518f6c8ad5e4
source_search_path: "/Dual licensing, governance and license enforcement"
source_url: "https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4?path=%2FDual%20licensing%2C%20governance%20and%20license%20enforcement"
license_status: unknown_unverified
---

# Dual licensing, governance and license enforcement

/Dual licensing, governance and license enforcement (status: completed, finished: 2026-11-27)
  Research goal:
  ```
  Investigate practical governance, enforcement and contracting patterns for a founder-led open-core platform that combines public repositories, private proprietary modules, community affiliations, research outputs, SaaS services, API access, paid memberships and future institutional identity. Analyze dual licensing prerequisites, copyright ownership and chain of title, contributor rights, employer/contractor assignment, CLAs versus DCO, inbound=outbound risks, trademark controls, license enforcement, compliance programs, SBOM and source-offer obligations, security reporting, license exceptions, commercial license scope and termination. Recommend a layered license architecture with at least three distinct licenses plus a separate TAMV Online Network proprietary license, including asset-to-license matrix, rollout order and migration plan. Prioritize legal primary sources and well-supported research, avoid assuming the founder owns all contributions.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  Dual licensing is viable only when the licensor can document authority to relicense every protected contribution; public availability and repository control do not confer that authority [Val02, Joh10, Eng13].
  
  #### Rights and license layers
  
  Use an asset-level policy rather than one umbrella license:
  - Public SDKs and client libraries: Apache-2.0; shared server core: AGPLv3, with a proprietary commercial alternative only for rights-cleared code [Hal17, Com11].
  - Private modules: proprietary commercial software agreement. Research papers and documentation: CC BY 4.0, subject to funder, employer, and third-party rights.
  - SaaS, API access, and paid memberships: separate TAMV Online Network proprietary terms covering access, service changes, data, security, fees, and termination—not a substitute for software licenses.
  
  A CLA can grant the project authority to sublicense contributions; a DCO sign-off alone should not be treated as a commercial relicensing grant. Obtain employee/employer, contractor, university, and funder rights before accepting contributions. Without affirmative authority from every relevant rights holder, retain legacy terms or maintain a separately licensed branch; “inbound=outbound” does not enable proprietary relicensing [Eng13, Bro10, Jak14].
  
  #### Rollout and controls
  
  First inventory provenance, ownership, dependencies, exceptions, and existing notices; then adopt contribution and trademark policies, classify assets, and license new work prospectively. Migrate legacy code only after clearance, otherwise preserve its existing license [Jen11, Vis15]. Enforce through documented review and cure processes, while reserving marks for approved origin/quality claims [Che12]; automate dependency review, SBOMs, notice/source-delivery obligations, and coordinated vulnerability disclosure [Kol11, Wol22, Liu25c]. Foundations can support governance but do not replace project-specific decision rights [Izq18]. The cited literature is strongest on ownership, contributor agreements, compliance, and enforcement; jurisdiction-specific statutes, license texts, and primary cases still require direct verification.
  ```
  Relevant Papers (showing 1-10 of 216):
    [Eng13] r=1.350 - Drafting Options for Contributor Agreements for Free and Open Source Software: Assignment, (Non)Exclusive Licence and Legal Consequences. A Comparative Analysis of German and US Law (2013)
    Scriptorium, pp. 149-176
    By Tim-Christoph Engelhardt - 3 citations - 0.2 cit./yr
    Full text ✓
    [Val02] r=1.320 - Dual Licensing in Open Source Software Industry (2002)
    Unknown Journal
    By M. Välimäki - 120 citations - 5.0 cit./yr
    Full text X
    [Joh10] r=1.300 - Copyright in Open Source Software - Understanding the Boundaries (2010)
    International Free and Open Source Software Law Review, pp. 13-38
    By Omar Johnny, Marc L. Miller, Mark H. Webbink - 7 citations - 0.4 cit./yr
    Full text ✓
    [Gua13] r=1.220 - Comparative Analysis of Copyright Assignment and Licence Formalities for Open Source Contributor Agreements (2013)
    Scriptorium, pp. 207-230
    By A. Guadamuz, A. Rens - 6 citations - 0.5 cit./yr
    Full text ✓
    [Jak14] r=1.200 - A Qualitative Study on the Adoption of Copyright Assignment Agreements (CAA) and Copyright License Agreements (CLA) within Selected FOSS Projects (2014)
    Unknown Journal, pp. 105-115
    By Sylvia F. Jakob - 3 citations - 0.2 cit./yr
    Full text X
    [Gom11] r=1.180 - Enforcement of Open Source Software Licenses: The MDY Trio's Inconvenient Complications (2011)
    Yale Journal of Law and Technology, pp. 106
    By Robert W. Gomulkiewicz - 6 citations - 0.4 cit./yr
    Full text X
    [Met13] r=1.170 - Internationalisation of FOSS Contributory Copyright Assignments and Licenses: Jurisdiction-Specific or “Unported”? (2013)
    Scriptorium, pp. 177-206
    By A. Metzger - 3 citations - 0.2 cit./yr
    Full text ✓
    [Mee08b] r=1.140 - The Open Source Alternative: Understanding Risks and Leveraging Opportunities (2008)
    Unknown Journal
    By H. Meeker - 22 citations - 1.2 cit./yr
    Full text X
    [Hal17] r=1.130 - Open-Source Licensing and Business Models: Making Money by Giving it Away (2017)
    Santa Clara High Technology Law Journal, pp. 427
    By Andrew Hall - 8 citations - 0.8 cit./yr
    Full text X
    [Che12] r=1.120 - The uneasy role of trade marks in free and open source software: you can share my code, but you can't share my brand (2012)
    Journal of Intellectual Property Law & Practice, pp. 126-134
    By Pamela S. Chestek - 1 citations - 0.1 cit./yr
    Full text X


