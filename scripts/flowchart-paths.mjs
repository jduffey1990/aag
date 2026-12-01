#!/usr/bin/env node
// Prints every root-to-outcome path of the Sick Child Flowchart, generated
// from src/data/sick-child-flowchart/flowchart.mjs, for checking by hand
// against reference/assets/pdfs/Sick Child Flowchart.pdf.
//
//   node scripts/flowchart-paths.mjs

import { FLOWCHART } from '../src/data/sick-child-flowchart/flowchart.mjs';
import { paths } from '../src/data/sick-child-flowchart/tree.mjs';

paths(FLOWCHART).forEach((p, i) => console.log(`${String(i + 1).padStart(2)}. ${p}`));
