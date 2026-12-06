import { describeSafetyProperties } from '../lib/calculator/safetyProperties';
import { dataset } from './load';

// The seed has no modules and no multi-source base; the fixture run covers those paths.
// The same invariants, on the data the site actually publishes.
describeSafetyProperties('published dataset (src/data)', dataset);
