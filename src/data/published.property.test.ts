import { describeSafetyProperties } from '../lib/calculator/safetyProperties';
import { dataset } from './load';

// The same invariants, on the data the site actually publishes.
describeSafetyProperties('published dataset (src/data)', dataset);
