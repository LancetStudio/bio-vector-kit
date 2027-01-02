// Curated BioRender-style publication figure templates for AI agents and researchers.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PKG_ROOT } from './paths.mjs';

export const TEMPLATES = [
  {
    id: 'two-panel-comparison',
    title: 'Two-Panel Condition Comparison (a | b)',
    category: 'immunology / mechanism',
    description:
      'BioRender-style side-by-side untreated vs. intervention mechanism diagram featuring a curved phospholipid bilayer, transmembrane checkpoint receptors, perforin pore, healthy vs. damaged mitochondria, and automated overlap QA.',
    defaultSizeMM: [183, 112],
    recommendedPalette: 'biorender',
    file: 'examples/tme-immunotherapy-demo.mjs',
  },
  {
    id: 'intracellular-signaling',
    title: 'Intracellular Signaling & Transcription Cascade',
    category: 'molecular / pathway',
    description:
      'Extracellular ligand -> 7-TM GPCR & Ca2+ channel -> kinase phosphorylation cascade (with P-tags and inhibitor T-bar) -> nuclear translocation -> exon/promoter geneTrack -> wavy mRNA export -> ribosome translation & Golgi secretion.',
    defaultSizeMM: [183, 108],
    recommendedPalette: 'biorender',
    file: 'templates/intracellular-signaling.mjs',
  },
  {
    id: 'organ-to-microenvironment',
    title: 'Multi-Scale Organ-to-Microenvironment Zoom',
    category: 'anatomy / oncology / spatial',
    description:
      'Nature Reviews macro-to-micro schematic connecting an animal model & whole organ (liver/lung/bone) through a clipped circular magnifier inset into a perivascular cellular niche with callout badges and legend.',
    defaultSizeMM: [183, 102],
    recommendedPalette: 'nature',
    file: 'templates/organ-to-microenvironment.mjs',
  },
  {
    id: 'experimental-workflow',
    title: '4-Step Preclinical & Multi-Omics Workflow',
    category: 'methods / grant roadmap',
    description:
      'Horizontal 4-card technical roadmap combining lab mouse & syringe, 96-well plate & pipette, confocal microscope, and NGS sequencer — ideal for Methods figures and grant proposals.',
    defaultSizeMM: [183, 76],
    recommendedPalette: 'nsfc',
    file: 'templates/experimental-workflow.mjs',
  },
];

export function listTemplates() {
  return TEMPLATES.map(({ file: _f, ...meta }) => meta);
}

export function getTemplate(id) {
  const tpl = TEMPLATES.find((t) => t.id === id);
  if (!tpl) {
    throw new Error(`Unknown template "${id}". Available: ${TEMPLATES.map((t) => t.id).join(', ')}`);
  }
  const absPath = join(PKG_ROOT, tpl.file);
  const code = readFileSync(absPath, 'utf8');
  return { ...tpl, code };
}
