<!-- Undermind deep search import. Source: https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4?path=%2FDual%20licensing%2C%20governance%20and%20license%20enforcement -->

# Dual licensing, governance and license enforcement

Workspace: 5a993225-4386-4dcd-918d-518f6c8ad5e4
Source path: `/Dual licensing, governance and license enforcement`
Import date: 2026-12-15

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
  Relevant Papers (showing 1-20 of 216):
    [Eng13] r=1.350 - Drafting Options for Contributor Agreements for Free and Open Source Software: Assignment, (Non)Exclusive Licence and Legal Consequences. A Comparative Analysis of German and US Law (2013)
    Scriptorium, pp. 149-176
    By Tim-Christoph Engelhardt - 3 citations - 0.2 cit./yr
    PDF ✓
    [Val02] r=1.320 - Dual Licensing in Open Source Software Industry (2002)
    Unknown Journal
    By M. Välimäki - 120 citations - 5.0 cit./yr
    PDF X
    [Joh10] r=1.300 - Copyright in Open Source Software - Understanding the Boundaries (2010)
    International Free and Open Source Software Law Review, pp. 13-38
    By Omar Johnny, Marc L. Miller, Mark H. Webbink - 7 citations - 0.4 cit./yr
    PDF ✓
    [Gua13] r=1.220 - Comparative Analysis of Copyright Assignment and Licence Formalities for Open Source Contributor Agreements (2013)
    Scriptorium, pp. 207-230
    By A. Guadamuz, A. Rens - 6 citations - 0.5 cit./yr
    PDF ✓
    [Jak14] r=1.200 - A Qualitative Study on the Adoption of Copyright Assignment Agreements (CAA) and Copyright License Agreements (CLA) within Selected FOSS Projects (2014)
    Unknown Journal, pp. 105-115
    By Sylvia F. Jakob - 3 citations - 0.2 cit./yr
    PDF X
    [Gom11] r=1.180 - Enforcement of Open Source Software Licenses: The MDY Trio's Inconvenient Complications (2011)
    Yale Journal of Law and Technology, pp. 106
    By Robert W. Gomulkiewicz - 6 citations - 0.4 cit./yr
    PDF X
    [Met13] r=1.170 - Internationalisation of FOSS Contributory Copyright Assignments and Licenses: Jurisdiction-Specific or “Unported”? (2013)
    Scriptorium, pp. 177-206
    By A. Metzger - 3 citations - 0.2 cit./yr
    PDF ✓
    [Mee08b] r=1.140 - The Open Source Alternative: Understanding Risks and Leveraging Opportunities (2008)
    Unknown Journal
    By H. Meeker - 22 citations - 1.2 cit./yr
    PDF X
    [Hal17] r=1.130 - Open-Source Licensing and Business Models: Making Money by Giving it Away (2017)
    Santa Clara High Technology Law Journal, pp. 427
    By Andrew Hall - 8 citations - 0.8 cit./yr
    PDF X
    [Che12] r=1.120 - The uneasy role of trade marks in free and open source software: you can share my code, but you can't share my brand (2012)
    Journal of Intellectual Property Law & Practice, pp. 126-134
    By Pamela S. Chestek - 1 citations - 0.1 cit./yr
    PDF X
    [Kuh11] r=1.120 - A Practical Guide to GPL Compliance (2011)
    Unknown Journal
    By Bradley M. Kuhn, A. Williamson, Karen Sandler - 2 citations - 0.1 cit./yr
    PDF X
    [Jae10] r=1.080 - Enforcement of the GNU GPL in Germany and Europe (2010)
    Unknown Journal, pp. 34-39
    By T. Jaeger - 11 citations - 0.7 cit./yr
    PDF X
    [Che17] r=1.050 - A Theory of Joint Authorship for Free and Open Source Software Projects (2017)
    Social Science Research Network
    By Pamela S. Chestek - 1 citations - 0.1 cit./yr
    PDF X
    [Jen11] r=1.050 - License Update and Migration Processes in Open Source Software Projects (2011)
    International Conference on Open Source Systems, pp. 177-195
    By C. Jensen, W. Scacchi - 8 citations - 0.5 cit./yr
    PDF ✓
    [Che20] r=1.040 - Free and Open Source Law, Policy and Practice - 2d Edition: Trademark Chapter (2020)
    Social Science Research Network
    By Pamela S. Chestek
    PDF X
    [Vis15] r=1.030 - First Results About Motivation and Impact of License Changes in Open Source Projects (2015)
    International Conference on Open Source Systems, pp. 137-145
    By R. Viseur, G. Robles - 10 citations - 0.9 cit./yr
    PDF ✓
    [Pen09] r=1.030 - Who are Source Code Contributors and How do they Change? (2009)
    2009 16th Working Conference on Reverse Engineering, pp. 11-20
    By M. D. Di Penta, D. Germán - 22 citations - 1.3 cit./yr
    PDF X
    [Det06] r=1.030 - Dangerous Liaisons — Software Combinations as Derivative Works? Distribution, Installation, and Execution of Linked Programs Under Copyright Law, Commercial Licenses, and the GPL (2006)
    Berkeley Technology Law Journal, pp. 1421
    By L. Determann - 8 citations - 0.4 cit./yr
    PDF X
    [Bro10] r=1.030 - Project Harmony: Inbound transfer of rights in FOSS Projects (2010)
    International Free and Open Source Software Law Review, pp. 139-150
    By Amanda Brock - 4 citations - 0.3 cit./yr
    PDF ✓
    [Gam17] r=1.020 - On licensing and other conditions for contributing to widely used open source projects: an exploratory analysis (2017)
    Proceedings of the 13th International Symposium on Open Collaboration
    By J. Gamalielsson, B. Lundell - 16 citations - 1.7 cit./yr
    PDF X

Scores (r): r=1 is the 'precisely relevant' threshold — a paper that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

PDF symbols - ✓ PDF available; X No PDF available; … PDF download attempt in progress

Paper list capped at 20 in standard detail to keep response size manageable; continue paginating with references_only=True to avoid re-reading the report.
