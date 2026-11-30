/* ==========================================================
   COSLAB — builds the path tracer's BVH (the ray-search tree of the scene) off the page's thread.
   On a phone this build takes a second or more; done here, the page and the render dialog keep
   moving meanwhile. Messages: { id, position, index, options } in, { id, roots, indirectBuffer } out.
   ========================================================== */
import { BufferGeometry, BufferAttribute } from '../../vendor/pathtracer/three.module.js';
import { MeshBVH } from '../../vendor/pathtracer/three-mesh-bvh.module.js';

self.onmessage = ({ data }) => {
  const { id, position, index, options } = data;
  try {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3, false));
    if (index) geometry.setIndex(new BufferAttribute(index, 1, false));
    (options.groups || []).forEach((g) => geometry.addGroup(g.start, g.count, g.materialIndex));
    const bvh = new MeshBVH(geometry, options);
    const out = MeshBVH.serialize(bvh, { cloneBuffers: false });
    const transfer = [...out.roots];
    if (out.indirectBuffer) transfer.push(out.indirectBuffer.buffer);
    self.postMessage({ id, roots: out.roots, indirectBuffer: out.indirectBuffer }, transfer);
  } catch (e) {
    self.postMessage({ id, error: String((e && e.message) || e) });
  }
};
