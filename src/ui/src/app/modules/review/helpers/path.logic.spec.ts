import type { GraphSnapshot } from '../../../core/models/contract';
import { keepsPath, onPathEdge, pathMarks } from './path.logic';

const graph = {
  nodes: [
    { id: 'pkg:a', parent: null },
    { id: 'pkg:a::file:f', parent: 'pkg:a' },
    { id: 'pkg:a::file:f::sym:x', parent: 'pkg:a::file:f' },
    { id: 'pkg:b', parent: null },
    { id: 'pkg:b::file:g', parent: 'pkg:b' },
    { id: 'pkg:b::file:g::sym:y', parent: 'pkg:b::file:g' },
  ],
  edges: [],
} as unknown as GraphSnapshot;

describe('pathMarks', () => {
  it('marks the steps and their boxes', () => {
    const marks = pathMarks(graph, ['pkg:a::file:f::sym:x', 'pkg:b::file:g::sym:y']);
    expect(marks.scope.has('pkg:a')).toBe(true);
    expect(marks.scope.has('pkg:b::file:g')).toBe(true);
  });

  it('joins consecutive steps and their boxes, both ways, but not a box with itself', () => {
    const marks = pathMarks(graph, ['pkg:a::file:f::sym:x', 'pkg:b::file:g::sym:y']);
    expect(onPathEdge(marks, 'pkg:a', 'pkg:b')).toBe(true);
    expect(onPathEdge(marks, 'pkg:b::file:g', 'pkg:a::file:f')).toBe(true);
    expect(onPathEdge(marks, 'pkg:a', 'pkg:a')).toBe(false);
    expect(onPathEdge(null, 'pkg:a', 'pkg:b')).toBe(false);
  });
});

describe('keepsPath', () => {
  const result = { from: 'a', steps: ['a', 'b', 'c'] };

  it('keeps the path while the selection is its start or one of its steps', () => {
    expect(keepsPath(result, 'a')).toBe(true);
    expect(keepsPath(result, 'b')).toBe(true);
  });

  it('drops it for any other selection, or none', () => {
    expect(keepsPath(result, 'z')).toBe(false);
    expect(keepsPath(result, null)).toBe(false);
    expect(keepsPath({ from: 'a', steps: null }, 'b')).toBe(false);
  });
});
