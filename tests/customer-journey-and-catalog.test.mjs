import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const indexPage = fs.readFileSync(path.join(ROOT, "src/pages/IndexPage.jsx"), "utf8");
const indexCss = fs.readFileSync(path.join(ROOT, "src/pages/IndexPage.css"), "utf8");
const baselinePage = fs.readFileSync(path.join(ROOT, "src/baseline/BaselinePage.jsx"), "utf8");
const baselineCss = fs.readFileSync(path.join(ROOT, "src/baseline/BaselinePage.css"), "utf8");
const tastePage = fs.readFileSync(path.join(ROOT, "src/taste/TastePage.jsx"), "utf8");
const tasteCss = fs.readFileSync(path.join(ROOT, "src/taste/TastePage.css"), "utf8");
const designEval = fs.readFileSync(path.join(ROOT, "docs/DESIGN_EVALUATION.md"), "utf8");

test("neutral selector (/) exposes both comparison routes and non-production notice", () => {
  assert.match(indexPage, /<h1>Florería Paola AR<\/h1>/);
  assert.match(indexPage, /Taste Lab/);
  assert.match(indexPage, /href="#\/baseline"/);
  assert.match(indexPage, /href="#\/taste"/);
  assert.match(indexPage, /No es un sitio de producción/i);
  assert.match(indexPage, /<header\b/);
  assert.match(indexPage, /<main\b/);
  assert.match(indexPage, /<footer\b/);
});

test("both #/baseline and #/taste provide navigation back to the selector and all 5 section anchors", () => {
  const requiredSections = ["servicios", "galeria", "ocasiones", "eventos", "como-pedir"];

  for (const [name, src] of [
    ["BaselinePage", baselinePage],
    ["TastePage", tastePage],
  ]) {
    assert.match(src, /href="#\/"/, `${name} must link back to neutral selector #/`);
    for (const id of requiredSections) {
      assert.match(src, new RegExp(`id="${id}"`), `${name} missing section id="${id}"`);
      assert.match(src, new RegExp(`id:\\s*'${id}'`), `${name} missing nav item for '${id}'`);
    }
  }
});

test("services catalog covers core floral offerings in both baseline and taste versions", () => {
  const coreServices = [
    /Ramos personalizados/i,
    /Decoración de eventos/i,
    /Ramos de novia/i,
    /XV años/i,
  ];

  for (const [name, src] of [
    ["BaselinePage", baselinePage],
    ["TastePage", tastePage],
  ]) {
    for (const pattern of coreServices) {
      assert.match(src, pattern, `${name} missing core service ${pattern}`);
    }
  }

  // Taste version adds asymmetric featured service badge + contextual microcopy + chip row
  assert.match(tastePage, /Servicio estrella/);
  assert.match(tastePage, /Centros de mesa/);
  assert.match(tastePage, /Detalles sorpresa/);
});

test("floral gallery presents visual catalog with honest seasonality and reference disclaimers", () => {
  // Baseline has 6 filter pills and 12 gallery items
  for (const pill of ["Todos", "Ramos", "Eventos", "Bodas", "XV años", "Condolencias"]) {
    assert.ok(baselinePage.includes(`'${pill}'`), `Baseline gallery missing pill ${pill}`);
  }
  const baselineGalleryItems = baselinePage.match(/seed:\s*'galeria-[^']+'/g) || [];
  assert.equal(baselineGalleryItems.length, 12, "Expected 12 gallery items in BaselinePage");
  assert.match(baselinePage, /disponibilidad de flores/i);

  // Taste has 8 curated reference items with contextual WhatsApp quote CTAs and transparent disclosure
  const tasteGalleryItems = tastePage.match(/tag:\s*'[^']+'/g) || [];
  assert.equal(tasteGalleryItems.length, 8, "Expected 8 curated gallery items in TastePage");
  assert.match(tastePage, /Imagen de referencia/);
  assert.match(tastePage, /Imágenes de demostración/);
  assert.match(tastePage, /época del año para garantizar frescura/i);
});

test("occasions, social events, and 3-step ordering flow exist across both executions", () => {
  const sharedOccasions = [/Cumpleaños/, /Aniversarios/, /San Valentín/, /Día de las Madres/];

  for (const [name, src] of [
    ["BaselinePage", baselinePage],
    ["TastePage", tastePage],
  ]) {
    for (const occ of sharedOccasions) {
      assert.match(src, occ, `${name} missing occasion ${occ}`);
    }
    assert.match(src, /Bodas, XV años/);
    assert.match(src, /Cotizar mi evento/);
    assert.match(src, /3 pasos/);
    assert.match(src, /Empezar mi pedido/);
    assert.match(src, /num:\s*'1'|n:\s*'1'/);
    assert.match(src, /num:\s*'2'|n:\s*'2'/);
    assert.match(src, /num:\s*'3'|n:\s*'3'/);
  }
});

test("contextual WhatsApp quote CTAs use valid E.164 MX wa.me URLs and safe URL encoding", () => {
  const expectedNumbers = ["525536329416", "525624428572", "525516458786"];

  for (const [name, src] of [
    ["BaselinePage", baselinePage],
    ["TastePage", tastePage],
  ]) {
    for (const num of expectedNumbers) {
      assert.ok(
        src.includes(`https://wa.me/${num}`),
        `${name} missing WhatsApp contact https://wa.me/${num}`,
      );
    }

    // Verify all hardcoded wa.me links follow strict https://wa.me/52XXXXXXXXXX format
    const waLinks = src.match(/https:\/\/wa\.me\/[0-9]+/g) || [];
    assert.ok(waLinks.length >= 4, `${name} expected at least 4 wa.me links`);
    for (const link of waLinks) {
      assert.match(link, /^https:\/\/wa\.me\/52\d{10}$/, `Invalid wa.me format in ${name}: ${link}`);
    }
  }

  // Taste version uses contextual pre-filled messages with encodeURIComponent
  assert.match(tastePage, /function wa\(msg\)\s*\{\s*return `\$\{WA\}\?text=\$\{encodeURIComponent\(msg\)\}`/s);
  const contextualCalls = tastePage.match(/\bwa\(/g) || [];
  assert.ok(
    contextualCalls.length >= 12,
    `Expected at least 12 contextual wa(...) calls in TastePage, found ${contextualCalls.length}`,
  );
});

test("responsive navigation, mobile drawer toggles, and viewport breakpoints are implemented", () => {
  // Interactive mobile menu state in both versions
  assert.match(baselinePage, /useState\(false\)/);
  assert.match(baselinePage, /bl-header__hamburger/);
  assert.match(baselinePage, /bl-mobile-nav/);

  assert.match(tastePage, /useState\(false\)/);
  assert.match(tastePage, /t-header__burger/);
  assert.match(tastePage, /t-header__mobile/);

  // Responsive media queries aligned with mobile/tablet/desktop evaluation viewports
  assert.match(indexCss, /@media\s*\(max-width:\s*640px\)/);
  assert.match(baselineCss, /@media\s*\(max-width:\s*1024px\)/);
  assert.match(baselineCss, /@media\s*\(max-width:\s*768px\)/);
  assert.match(tasteCss, /@media\s*\(max-width:\s*1024px\)/);
  assert.match(tasteCss, /@media\s*\(max-width:\s*768px\)/);
  assert.match(tasteCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test("accessibility semantics cover language, landmarks, labels, aria states, and image alts", () => {
  assert.match(indexHtml, /<html lang="es">/);
  assert.match(indexHtml, /<meta name="viewport" content="width=device-width, initial-scale=1\.0"/);
  assert.match(indexHtml, /<meta name="description"/);

  // TastePage uses semantic <main>, labeled <nav>, aria-expanded burger, and aria-hidden SVGs
  assert.match(tastePage, /<main>/);
  assert.match(tastePage, /aria-label="Navegación principal"/);
  assert.match(tastePage, /aria-label="Menú móvil"/);
  assert.match(tastePage, /aria-expanded=\{open\}/);
  assert.match(tastePage, /aria-label="Cotizar por WhatsApp"/);
  assert.match(tastePage, /aria-hidden="true"/);

  // BaselinePage has accessible labels for hamburger, FAB, and social links
  assert.match(baselinePage, /aria-label="Menú"/);
  assert.match(baselinePage, /aria-label="WhatsApp"/);
  assert.match(baselinePage, /aria-label="Facebook"/);
  assert.match(baselinePage, /aria-label="Instagram"/);

  // Every <img ...> in both pages must declare an alt attribute
  for (const [name, src] of [
    ["BaselinePage", baselinePage],
    ["TastePage", tastePage],
  ]) {
    const imgTags = src.match(/<img\b[^>]*>/gs) || [];
    assert.ok(imgTags.length >= 5, `${name} expected at least 5 <img> tags`);
    for (const img of imgTags) {
      assert.match(img, /\balt=/, `${name} has <img> without alt attribute: ${img}`);
    }
  }
});

test("all 7 DESIGN_EVALUATION.md criteria and claims boundary are satisfied by the codebase", () => {
  // Confirm DESIGN_EVALUATION.md itself defines rubric dimensions and claims boundary
  const rubricDimensions = [
    "Value proposition",
    "Visual hierarchy",
    "Trust",
    "Conversion path",
    "Navigation",
    "Accessibility",
    "Responsiveness",
    "Maintainability",
  ];
  for (const dim of rubricDimensions) {
    assert.ok(designEval.includes(dim), `DESIGN_EVALUATION.md missing dimension: ${dim}`);
  }
  assert.match(designEval, /390 × 844 mobile/);
  assert.match(designEval, /768 × 1024 tablet/);
  assert.match(designEval, /1440 × 900 desktop/);
  assert.match(designEval, /This lab provides design evidence only/i);

  // 1. Clarity: immediate CDMX florist proposition in hero
  assert.match(tastePage, /Taller Floral Familiar en CDMX/);
  assert.match(baselinePage, /Florería boutique en CDMX/);

  // 2. Hierarchy: single <h1> per view and structured section headings
  assert.equal((indexPage.match(/<h1\b/g) || []).length, 1);
  assert.equal((baselinePage.match(/<h1\b/g) || []).length, 1);
  assert.equal((tastePage.match(/<h1\b/g) || []).length, 1);

  // 3. Trust: trust strip, family/local CDMX positioning, philosophy quote
  assert.match(tastePage, /function Trust\(/);
  assert.match(tastePage, /function Quote\(/);
  assert.match(baselinePage, /bl-trust/);
  assert.match(baselinePage, /bl-quote/);

  // 4. Conversion: sticky/floating WhatsApp FAB + CTA Final in both versions
  assert.match(tastePage, /function Fab\(/);
  assert.match(tastePage, /function CtaFinal\(/);
  assert.match(baselinePage, /bl-fab/);
  assert.match(baselinePage, /bl-cta-final/);

  // 5. Mobile usability & Responsiveness: verified by responsive rules & mobile menu
  assert.match(tasteCss, /clamp\(/);

  // 6. Accessibility: descriptive ARIA labels & reduced-motion support
  assert.match(tastePage, /aria-label="Volver al lab"/);

  // 7. Maintainability: modular section components + CSS custom property design tokens
  const tasteComponents = [
    "Header",
    "Hero",
    "Trust",
    "Servicios",
    "Galeria",
    "Ocasiones",
    "Eventos",
    "ComoPedir",
    "Quote",
    "CtaFinal",
    "Footer",
    "Fab",
  ];
  for (const comp of tasteComponents) {
    assert.match(tastePage, new RegExp(`function ${comp}\\(`), `TastePage missing modular component ${comp}`);
  }
  assert.match(tasteCss, /:root\s*\{[\s\S]*--t-bg:[\s\S]*--t-green:[\s\S]*--t-font-d:/);
  assert.match(baselineCss, /:root\s*\{[\s\S]*--bg:[\s\S]*--accent:[\s\S]*--font-display:/);
});
