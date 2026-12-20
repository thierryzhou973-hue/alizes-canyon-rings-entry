// BVH: build invariants + CPU traversal correctness (the shader mirrors this logic).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NODE_STRIDE, TRI_STRIDE, buildBVH, createScene, pushBox, pushTri, rayBVH, rayTri,
} from '../src/gfx/bvh.js';

test('triangle layout stride is 18 floats', () => {
  const s = createScene();
  pushTri(s, [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
  assert.equal(s.tris.length, TRI_STRIDE);
  assert.equal(s.trisLen, 1);
});

test('pushBox adds 12 triangles', () => {
  const s = createScene();
  pushBox(s, [-1, -1, -1], [1, 1, 1], [1, 1, 1]);
  assert.equal(s.trisLen, 12);
});

test('buildBVH produces a well-formed tree covering every triangle', () => {
  const s = createScene();
  pushBox(s, [0, 0, 0], [1, 1, 1], [1, 0, 0]);
  pushBox(s, [5, 0, 0], [6, 1, 1], [0, 1, 0]);
  pushBox(s, [0, 5, 0], [1, 6, 1], [0, 0, 1]);
  const { nodes, nodeCount, triOrder } = buildBVH(s);
  assert.equal(nodes.length, nodeCount * NODE_STRIDE);
  assert.equal(triOrder.length, s.trisLen);

  // every leaf slot indexes a valid triangle, and every triangle appears once
  const seen = new Set();
  for (let i = 0; i < nodeCount; i += 1) {
    const a = nodes[i * NODE_STRIDE + 3];
    const b = nodes[i * NODE_STRIDE + 7];
    if (a <= 0) {
      const count = -a;
      for (let k = 0; k < count; k += 1) {
        const slot = (b | 0) + k;
        assert.ok(slot >= 0 && slot < triOrder.length);
        seen.add(triOrder[slot]);
      }
    } else {
      assert.ok(b > 0, 'interior has a right child');
      assert.ok(a > 0, 'interior has a left child');
      assert.ok(a < nodeCount && b < nodeCount, 'child indices in range');
    }
  }
  assert.equal(seen.size, s.trisLen, 'every triangle is in exactly one leaf');
});

test('ray hits a box and misses empty space', () => {
  const s = createScene();
  pushBox(s, [-1, -1, 4], [1, 1, 6], [1, 1, 1]);
  const bvh = buildBVH(s);
  const { nodes, tris } = bvh;
  const hit = rayBVH(nodes, tris, [0, 0, 0], [0, 0, 1]);
  assert.ok(hit, 'ray along +z hits the box');
  assert.ok(hit.t > 3.9 && hit.t < 4.1, `t=${hit.t}`);
  const miss = rayBVH(nodes, tris, [10, 10, 0], [0, 0, 1]);
  assert.equal(miss, null);
});

test('rayTri matches an analytic plane hit', () => {
  const s = createScene();
  pushTri(s, [-2, -2, 5], [2, -2, 5], [0, 2, 5], [1, 1, 1], [1, 1, 1], [1, 1, 1]);
  const t = rayTri(s.tris, 0, [0, 0, 0], [0, 0, 1], 1e30);
  assert.ok(Math.abs(t - 5) < 1e-6, `t=${t}`);
  const miss = rayTri(s.tris, 0, [9, 9, 0], [0, 0, 1], 1e30);
  assert.equal(miss, -1);
});

test('closest of several boxes wins', () => {
  const s = createScene();
  pushBox(s, [-1, -1, 8], [1, 1, 10], [1, 0, 0]);
  pushBox(s, [-1, -1, 3], [1, 1, 5], [0, 1, 0]);
  const bvh = buildBVH(s);
  const { nodes, tris } = bvh;
  const hit = rayBVH(nodes, tris, [0, 0, 0], [0, 0, 1]);
  assert.ok(hit.t > 2.9 && hit.t < 3.1, `nearest t=${hit.t}`);
});

test('empty scene does not crash', () => {
  const s = createScene();
  const { nodes, nodeCount, tris } = buildBVH(s);
  assert.equal(nodeCount, 1);
  assert.equal(rayBVH(nodes, tris, [0, 0, 0], [0, 0, 1]), null);
});

test('large scattered scene: every ray that should hit, hits', () => {
  const s = createScene();
  for (let i = 0; i < 40; i += 1) {
    const x = (i % 8) * 3 - 10;
    const z = Math.floor(i / 8) * 4 + 5;
    pushBox(s, [x, -1, z], [x + 1.4, 1.4, z + 1.4], [1, 1, 1]);
  }
  const bvh = buildBVH(s);
  const { nodes, tris } = bvh;
  for (let i = 0; i < 40; i += 1) {
    const x = (i % 8) * 3 - 10 + 0.7;
    const z = Math.floor(i / 8) * 4 + 5 + 0.7;
    const hit = rayBVH(nodes, tris, [x, 5, z], [0, -1, 0]);
    assert.ok(hit, `ray ${i} should hit its box`);
    assert.ok(hit.t > 3.5 && hit.t < 6.5, `ray ${i} t=${hit.t}`);
  }
  const gap = rayBVH(nodes, tris, [-10 + 2.2, 5, 5.7], [0, -1, 0]);
  assert.equal(gap, null, 'gap between boxes is a miss');
});
