/* app/lessons/index.js: which ideas have a lesson you do, and the refreshers any lesson can open. */
import { match, slope, share } from './primers.js';
export const LESSONS = {
  'linear-layer': './linear-layer.js',
  'backprop-and-topological-order': './backprop.js',
  sgd: './sgd.js',
  'attention-head': './attention.js',
  'softmax-attention-and-causal-mask': './mask.js',
};
export const PRIMERS = { match, slope, share };
export const load = (id) => (LESSONS[id] ? import(LESSONS[id]).then((m) => m.default) : Promise.resolve(null));
