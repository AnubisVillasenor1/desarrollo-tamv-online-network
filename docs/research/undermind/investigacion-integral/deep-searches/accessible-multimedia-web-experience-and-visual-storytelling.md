<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/investigacion-abierta/Accessible multimedia web experience and visual storytelling
Migration status: research report snapshot; ranked results are not a complete bibliography and are not independent verification.
Content SHA-256: 516798034e6065a98b9a961a22d086edd0cba95e25bc9999eef924e32e1ddab1
-->

/investigacion-integral/investigacion-abierta/Accessible multimedia web experience and visual storytelling (status: completed, finished: 2026-11-26)
  Research goal:
  ```
  Review authoritative research and standards for accessible, responsive multimedia websites, including image grids and galleries, alt text, captioning and transcripts for video, reduced motion, cognitive load, information visualization, bilingual UX, privacy-conscious embedded media, performance and lazy loading. Produce concrete implementation guidance for an institutional knowledge platform with exactly 20 image slots and 12 video slots. Prioritize WCAG 2.2, W3C media accessibility, web performance guidance, and peer-reviewed evidence; distinguish normative requirements from design heuristics and avoid unsupported claims.
  ```
  Report (based on abstracts, metadata, and full text where available):
  ```
  Accessible visual storytelling preserves information—not merely pixels—across screen-reader, captioned, keyboard, and responsive modes; studies show image descriptions must reflect context, while charts need access to underlying data and insights [Sta21, Jun21, Fan22].
  
  #### Implementation contract
  - Define exactly 20 image records (`image-01`–`image-20`) and 12 video records (`video-01`–`video-12`) in the content model. Reflow the images into a responsive grid without changing reading order; each image links to a meaningful caption/description, and interactive gallery controls work by keyboard. Use concise, context-specific alt text for informative images, empty alt for decorative ones, and layered descriptions or data tables for complex visuals [Mor18b, Jun21, Alc24b].
  - WCAG 2.2 AA is the conformance baseline: provide text alternatives for non-text content; prerecorded synchronized video needs captions and audio description (or the specified media alternative at Level A, with audio description at AA); satisfy reflow, keyboard, focus, and contrast criteria [Ara23, Aco20]. For all 12 videos, supply reviewed captions including meaningful non-speech audio and a transcript; add audio description where important visual information is not conveyed in the soundtrack [Alo22, May24, Jia24b].
  - Treat reduced-motion support, a persistent language switcher, and user testing as design practices beyond blanket WCAG mandates. Honor `prefers-reduced-motion`; expose genuine language changes with correct `lang` markup and translate alternatives/tracks [Alz22b, Cas18b, Bhu25].
  
  #### Delivery and verification
  Use responsive image sources, intrinsic dimensions, and lazy loading only for offscreen images; prioritize the largest above-fold image. Keep video slots lightweight with poster previews and `preload="none"`; activate third-party embeds only on user action, limiting tracking and transfer [Mje17, Net18, Sam22b]. Automated checks cannot establish description quality or usability: test with keyboard and assistive technology users [Mat21b, Pow12].
  ```
  Relevant References (showing 1-20 of 167):
    [Jun21] r=1.200 - Communicating Visualizations without Visuals: Investigation of Visualization Alternative Text for People with Visual Impairments (2021)
    IEEE Transactions on Visualization and Computer Graphics, pp. 1-1
    By Crescentia Jung, ..., and Yea-Seul Kim - 79 citations - 15 cit./yr
    Full text ✓
    [Fan22] r=1.180 - The Accessibility of Data Visualizations on the Web for Screen Reader Users: Practices and Experiences During COVID-19 (2022)
    ACM Transactions on Accessible Computing, pp. 1 - 29
    By Danyang Fan, ..., and Sean Follmer - 47 citations - 11 cit./yr
    Full text ✓
    [Kus13] r=1.160 - Captions versus transcripts for online video content (2013)
    International Cross-Disciplinary Conference on Web Accessibility, pp. 32:1-32:4
    By R. Kushalnagar, Walter S. Lasecki, J. Bigham - 51 citations - 3.7 cit./yr
    Full text X
    [Mor18b] r=1.150 - Rich Representations of Visual Content for Screen Reader Users (2018)
    Proceedings of the 2018 CHI Conference on Human Factors in Computing Systems
    By M. Morris, ..., and E. Cutrell - 168 citations - 19 cit./yr
    Full text ✓
    [Sta21] r=1.130 - Going Beyond One-Size-Fits-All Image Descriptions to Satisfy the Information Wants of People Who are Blind or Have Low Vision (2021)
    Proceedings of the 23rd International ACM SIGACCESS Conference on Computers and Accessibility
    By Abigale Stangl, ..., and D. Gurari - 115 citations - 22 cit./yr
    Full text ✓
    [Yin24] r=1.130 - “Malicious” Pictorials: How Alt Text Matters to Screen Reader Users' Experience of Image-Dense Media (2024)
    Proceedings of the 2024 ACM Designing Interactive Systems Conference
    By Alyson Yin, ..., and S. Branham - 10 citations - 4.0 cit./yr
    Full text ✓
    [Cas18b] r=1.120 - Usability of Partially Localised Websites in Switzerland: A Study with Screen Reader Users (2018)
    Unknown Journal
    By Elisa Casalegno - 7 citations - 0.8 cit./yr
    Full text X
    [Sta20] r=1.100 - "Person, Shoes, Tree. Is the Person Naked?" What People with Vision Impairments Want in Image Descriptions (2020)
    Proceedings of the 2020 CHI Conference on Human Factors in Computing Systems
    By Abigale Stangl, M. Morris, D. Gurari - 168 citations - 25 cit./yr
    Full text ✓
    [Dro25] r=1.080 - Flower in the Mirror, Moon on the Water: Bridging Perspectives on Alternative Text and Recommendations for Practice (2025)
    International Journal of Human–Computer Interaction, pp. 15679 - 15699
    By Nikolaos Droutsas, ..., and Gheorghiță Ghinea - 3 citations - 1.9 cit./yr
    Full text ✓
    [Vaz16c] r=1.070 - Measuring the impact of automated evaluation tools on alternative text quality: a web translation study (2016)
    Proceedings of the 13th Web for All Conference
    By Silvia Rodríguez Vázquez - 8 citations - 0.7 cit./yr
    Full text X
    [Aco20] r=1.060 - Techniques for the Publication of Accessible Multimedia Content on the Web (2020)
    IEEE Access, pp. 55300-55322
    By Tania Acosta, José Zambrano-Miranda, Sergio Luján-Mora - 7 citations - 1.0 cit./yr
    Full text ✓
    [Alc24b] r=1.060 - Enhancing statistical chart accessibility for people with low vision: insights from a user test (2024)
    Universal Access in the Information Society, pp. 2981 - 3019
    By Rubén Alcaraz-Martínez, ..., and Afra Pascual-Almenara - 9 citations - 3.4 cit./yr
    Full text ✓
    [Lep08] r=1.050 - "Fine Tuning" Image Accessibility for Museum Web Sites (2008)
    J. Univers. Comput. Sci., pp. 3250-3264
    By B. Leporini, I. Norscia - 10 citations - 0.5 cit./yr
    Full text X
    [Chi24] r=1.040 - Automatically Detecting Reflow Accessibility Issues in Responsive Web Pages (2024)
    2024 IEEE/ACM 46th International Conference on Software Engineering (ICSE), pp. 1811-1823
    By Paul T. Chiou, ..., and W. Halfond - 20 citations - 7.4 cit./yr
    Full text ✓
    [Liu21b] r=1.030 - What Makes Videos Accessible to Blind and Visually Impaired People? (2021)
    Proceedings of the 2021 CHI Conference on Human Factors in Computing Systems
    By Xingyu Bruce Liu, ..., and Amy Pavel - 96 citations - 17 cit./yr
    Full text X
    [May25] r=1.030 - "Choices? That's the dream": challenges and opportunities in non-speech information closed-captioning (2025)
    Frontiers Comput. Sci.
    By Lloyd May, ..., and M. Cartwright - 6 citations - 3.9 cit./yr
    Full text ✓
    [Mje17] r=1.020 - Load-Time Reduction Techniques for Device-Agnostic Web Sites (2017)
    J. Web Eng., pp. 312-347
    By Eivind Mjelde, A. Opdahl - 5 citations - 0.5 cit./yr
    Full text X
    [Bhu25] r=1.020 - Not All Visitors are Bilingual: A Measurement Study of the Multilingual Web from an Accessibility Perspective (2025)
    Proceedings of the 2025 ACM Internet Measurement Conference
    By M. Bhuiyan, ..., and Cristian-Alexandru Staicu - 5 citations - 3.7 cit./yr
    Full text ✓
    [Mac21] r=1.020 - Designing Tools for High-Quality Alt Text Authoring (2021)
    Proceedings of the 23rd International ACM SIGACCESS Conference on Computers and Accessibility
    By Kelly Avery Mack, ..., and M. Morris - 69 citations - 13 cit./yr
    Full text ✓
    [Mat21b] r=1.020 - A Systematic Mapping of Accessibility Problems Encountered on Websites and Mobile Apps: A Comparison Between Automated Tests, Manual Inspections and User Evaluations (2021)
    J. Interact. Syst., pp. 145-171
    By D. A. Mateus, ..., and A. Freire - 30 citations - 5.8 cit./yr
    Full text ✓

Scores (r): r=1 is the 'precisely relevant' threshold — a reference that just barely meets the search goal. Everything else is relative importance: r=2 is 2× as relevant, r=0.5 is half as relevant.

Full text symbols - ✓ Full text available; X No full text available; … Full text download in progress

Use get_reference_info for abstracts.

When presenting references in your reply, fetch their DOIs or links with get_reference_info (include=['links']) and present cite keys as [[cite_key]](url) — using https://doi.org/<DOI> when a DOI is returned, or the Link returned by get_reference_info otherwise.
