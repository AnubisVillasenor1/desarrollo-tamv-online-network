---
source_system: Undermind
source_workspace_id: 35383148-1cf7-4662-8e78-a2ce27051a53
source_search_path: "/investigacion-integral/investigacion-abierta/Accessible multimedia web experience and visual storytelling"
source_url: "https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Finvestigacion-abierta%2FAccessible%20multimedia%20web%20experience%20and%20visual%20storytelling"
license_status: unknown_unverified
---

# Accessible multimedia web experience and visual storytelling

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
  Relevant Papers (showing 1-10 of 167):
    [Jun21] r=1.200 - Communicating Visualizations without Visuals: Investigation of Visualization Alternative Text for People with Visual Impairments (2021)
    IEEE Transactions on Visualization and Computer Graphics, pp. 1-1
    By Crescentia Jung, ..., and Yea-Seul Kim - 79 citations - 15 cit./yr
    Full text ✓
    [Fan22] r=1.180 - The Accessibility of Data Visualizations on the Web for Screen Reader Users: Practices and Experiences During COVID-19 (2022)
    ACM Transactions on Accessible Computing, pp. 1 - 29
    By Danyang Fan, ..., and Sean Follmer - 46 citations - 11 cit./yr
    Full text ✓
    [Kus13] r=1.160 - Captions versus transcripts for online video content (2013)
    International Cross-Disciplinary Conference on Web Accessibility, pp. 32:1-32:4
    By R. Kushalnagar, Walter S. Lasecki, J. Bigham - 51 citations - 3.8 cit./yr
    Full text X
    [Mor18b] r=1.150 - Rich Representations of Visual Content for Screen Reader Users (2018)
    Proceedings of the 2018 CHI Conference on Human Factors in Computing Systems
    By M. Morris, ..., and E. Cutrell - 165 citations - 19 cit./yr
    Full text ✓
    [Sta21] r=1.130 - Going Beyond One-Size-Fits-All Image Descriptions to Satisfy the Information Wants of People Who are Blind or Have Low Vision (2021)
    Proceedings of the 23rd International ACM SIGACCESS Conference on Computers and Accessibility
    By Abigale Stangl, ..., and D. Gurari - 113 citations - 22 cit./yr
    Full text ✓
    [Yin24] r=1.130 - “Malicious” Pictorials: How Alt Text Matters to Screen Reader Users' Experience of Image-Dense Media (2024)
    Proceedings of the 2024 ACM Designing Interactive Systems Conference
    By Alyson Yin, ..., and S. Branham - 9 citations - 3.7 cit./yr
    Full text ✓
    [Cas18b] r=1.120 - Usability of Partially Localised Websites in Switzerland: A Study with Screen Reader Users (2018)
    Unknown Journal
    By Elisa Casalegno - 7 citations - 0.8 cit./yr
    Full text X
    [Sta20] r=1.100 - "Person, Shoes, Tree. Is the Person Naked?" What People with Vision Impairments Want in Image Descriptions (2020)
    Proceedings of the 2020 CHI Conference on Human Factors in Computing Systems
    By Abigale Stangl, M. Morris, D. Gurari - 166 citations - 25 cit./yr
    Full text ✓
    [Dro25] r=1.080 - Flower in the Mirror, Moon on the Water: Bridging Perspectives on Alternative Text and Recommendations for Practice (2025)
    International Journal of Human–Computer Interaction, pp. 15679 - 15699
    By Nikolaos Droutsas, ..., and Gheorghiță Ghinea - 2 citations - 1.3 cit./yr
    Full text ✓
    [Vaz16c] r=1.070 - Measuring the impact of automated evaluation tools on alternative text quality: a web translation study (2016)
    Proceedings of the 13th Web for All Conference
    By Silvia Rodríguez Vázquez - 8 citations - 0.7 cit./yr
    Full text X


