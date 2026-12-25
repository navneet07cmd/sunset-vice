import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function isPlainMaterialKey(mat: THREE.Material): string | null {
  if (mat.userData && Object.keys(mat.userData).length > 0) return null;
  if (mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return null;
  if (mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) return null;

  const base =
    `${mat.transparent ? 1 : 0}|${mat.opacity.toFixed(3)}|${mat.side}|` +
    `${mat.depthWrite ? 1 : 0}|${mat.depthTest ? 1 : 0}|` +
    `${mat.polygonOffset ? 1 : 0}|${mat.polygonOffsetFactor}|${mat.polygonOffsetUnits}|` +
    `${mat.vertexColors ? 1 : 0}|${mat.toneMapped ? 1 : 0}|${mat.alphaTest.toFixed(3)}`;

  if (mat instanceof THREE.MeshBasicMaterial) {
    if (mat.alphaMap || mat.aoMap || mat.envMap || mat.lightMap || mat.specularMap) return null;
    if (mat.map) return null;
    return `basic|${mat.color.getHexString()}|${mat.wireframe ? 1 : 0}|${base}`;
  }

  if (mat instanceof THREE.MeshStandardMaterial) {
    // Skip physical subclasses (clearcoat, transmission, sheen, etc.) unless simple
    if (mat.type !== 'MeshStandardMaterial') return null;
    if (
      mat.normalMap ||
      mat.roughnessMap ||
      mat.metalnessMap ||
      mat.bumpMap ||
      mat.aoMap ||
      mat.emissiveMap ||
      mat.alphaMap ||
      mat.envMap ||
      mat.lightMap ||
      mat.displacementMap
    ) {
      return null;
    }
    if (mat.map) {
      // Safe to share only when exact same texture object (includes repeat/offset/wrap/colorSpace)
      return (
        `stdmap|${mat.map.uuid}|${mat.color.getHexString()}|` +
        `${mat.roughness.toFixed(2)}|${mat.metalness.toFixed(2)}|` +
        `${mat.emissive.getHexString()}|${mat.emissiveIntensity.toFixed(2)}|` +
        `${mat.flatShading ? 1 : 0}|${base}`
      );
    }
    return (
      `std|${mat.color.getHexString()}|` +
      `${mat.roughness.toFixed(2)}|${mat.metalness.toFixed(2)}|` +
      `${mat.emissive.getHexString()}|${mat.emissiveIntensity.toFixed(2)}|` +
      `${mat.flatShading ? 1 : 0}|${mat.wireframe ? 1 : 0}|${base}`
    );
  }

  return null;
}

interface BucketEntry {
  mesh: THREE.Mesh;
  relMatrix: THREE.Matrix4;
  isSolidHit: boolean;
}

interface Bucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  isSolidHit: boolean;
  renderOrder: number;
  hasNormal: boolean;
  hasUv: boolean;
  hasColor: boolean;
  colorItemSize: number;
  entries: BucketEntry[];
}

/**
 * Merges static meshes inside `root` by material + shadow + hit flags to collapse
 * thousands of individual city draw calls into a small number of batched draws.
 * Skips animated/dynamic subtrees, multi-material signboards, InstancedMeshes, and
 * any material mutated at runtime.
 */
export function batchStaticCityMeshes(
  root: THREE.Group,
  skipObjects: Iterable<THREE.Object3D>,
  skipMaterials: Iterable<THREE.Material>,
  solidHitMeshes: THREE.Object3D[],
): THREE.Object3D[] {
  root.updateMatrixWorld(true);

  const skipSet = new Set<THREE.Object3D>();
  for (const obj of skipObjects) {
    if (!obj) continue;
    obj.traverse((child) => {
      skipSet.add(child);
    });
  }

  const skipMatSet = new Set<THREE.Material>();
  for (const mat of skipMaterials) {
    if (mat) skipMatSet.add(mat);
  }

  const solidInputSet = new Set<THREE.Object3D>(solidHitMeshes);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const matCache = new Map<string, THREE.Material>();
  const buckets = new Map<string, Bucket>();
  const newSolidHitMeshes: THREE.Object3D[] = [];

  const hasVisibleChain = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== root) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  };

  const isUnderSolid = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== root) {
      if (solidInputSet.has(cur)) return true;
      cur = cur.parent;
    }
    return solidInputSet.has(root);
  };

  const candidates: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    candidates.push(obj);
  });

  for (const mesh of candidates) {
    const solid = isUnderSolid(mesh);
    if (
      skipSet.has(mesh) ||
      mesh instanceof THREE.InstancedMesh ||
      mesh instanceof THREE.SkinnedMesh ||
      Array.isArray(mesh.material) ||
      skipMatSet.has(mesh.material) ||
      !hasVisibleChain(mesh)
    ) {
      if (solid) newSolidHitMeshes.push(mesh);
      continue;
    }

    const geo = mesh.geometry;
    const posAttr = geo?.attributes?.position;
    if (!posAttr || posAttr.count === 0) {
      if (solid) newSolidHitMeshes.push(mesh);
      continue;
    }

    const relMatrix = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
    if (relMatrix.determinant() <= 1e-6) {
      // Negative/degenerate scale flips winding when baked into vertices; keep unmerged.
      if (solid) newSolidHitMeshes.push(mesh);
      continue;
    }

    const plainKey = isPlainMaterialKey(mesh.material);
    let matKey: string;
    let repMat: THREE.Material;
    if (plainKey) {
      matKey = plainKey;
      const existing = matCache.get(plainKey);
      if (existing) {
        repMat = existing;
      } else {
        matCache.set(plainKey, mesh.material);
        repMat = mesh.material;
      }
    } else {
      matKey = `uuid:${mesh.material.uuid}`;
      repMat = mesh.material;
    }

    const hasNormal = Boolean(geo.attributes.normal);
    const hasUv = Boolean(geo.attributes.uv);
    const colorAttr = geo.attributes.color;
    const hasColor = Boolean(colorAttr);
    const colorItemSize = hasColor ? colorAttr.itemSize : 0;

    const bucketKey =
      `${matKey}|cs:${mesh.castShadow ? 1 : 0}|rs:${mesh.receiveShadow ? 1 : 0}|` +
      `sh:${solid ? 1 : 0}|ro:${mesh.renderOrder}|` +
      `n:${hasNormal ? 1 : 0}|u:${hasUv ? 1 : 0}|c:${hasColor ? 1 : 0}:${colorItemSize}`;

    let bucket = buckets.get(bucketKey);
    if (!bucket) {
      bucket = {
        material: repMat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        isSolidHit: solid,
        renderOrder: mesh.renderOrder,
        hasNormal,
        hasUv,
        hasColor,
        colorItemSize,
        entries: [],
      };
      buckets.set(bucketKey, bucket);
    }
    bucket.entries.push({ mesh, relMatrix, isSolidHit: solid });
  }

  for (const bucket of buckets.values()) {
    if (bucket.entries.length < 2) {
      const only = bucket.entries[0];
      if (only.isSolidHit) newSolidHitMeshes.push(only.mesh);
      continue;
    }

    const geos: THREE.BufferGeometry[] = [];
    for (const entry of bucket.entries) {
      const src = entry.mesh.geometry;
      const nonIdx = src.index ? src.toNonIndexed() : src.clone();

      // Strip extraneous attributes so mergeGeometries receives identical attribute sets
      for (const attrName of Object.keys(nonIdx.attributes)) {
        if (attrName === 'position') continue;
        if (attrName === 'normal' && bucket.hasNormal) continue;
        if (attrName === 'uv' && bucket.hasUv) continue;
        if (attrName === 'color' && bucket.hasColor) continue;
        nonIdx.deleteAttribute(attrName);
      }

      nonIdx.applyMatrix4(entry.relMatrix);
      geos.push(nonIdx);
    }

    const merged = mergeGeometries(geos, false);
    for (const g of geos) {
      g.dispose();
    }

    if (!merged) {
      for (const entry of bucket.entries) {
        if (entry.isSolidHit) newSolidHitMeshes.push(entry.mesh);
      }
      continue;
    }

    merged.computeBoundingSphere();
    merged.computeBoundingBox();

    const batched = new THREE.Mesh(merged, bucket.material);
    batched.castShadow = bucket.castShadow;
    batched.receiveShadow = bucket.receiveShadow;
    batched.renderOrder = bucket.renderOrder;
    batched.name = 'static_batch';
    batched.matrixAutoUpdate = false;
    batched.updateMatrix();
    root.add(batched);

    for (const entry of bucket.entries) {
      entry.mesh.parent?.remove(entry.mesh);
    }

    if (bucket.isSolidHit) {
      newSolidHitMeshes.push(batched);
    }
  }

  return newSolidHitMeshes;
}
