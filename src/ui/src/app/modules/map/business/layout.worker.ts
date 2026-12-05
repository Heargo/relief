/// <reference lib="webworker" />
import type { GraphSnapshot } from '../../../core/models/contract';
import { computeLayouts } from '../helpers/layout-compute.logic';
import type { ManualOrder } from '../helpers/layout-manual.logic';

addEventListener(
  'message',
  ({ data }: MessageEvent<{ id: number; graph: GraphSnapshot; order?: ManualOrder }>) => {
    postMessage({ id: data.id, layouts: computeLayouts(data.graph, data.order) });
  },
);
