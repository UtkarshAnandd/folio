import * as THREE from 'three';

/** Cover cloth: tinted per instance through the `aColor` attribute. */
export function createClothMaterial() {
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aColor;\nvarying vec3 vTint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aColor;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  material.customProgramCacheKey = () => 'folio-cloth';
  return material;
}

/** Spine: each instance samples its own cell of the shared atlas through `aUvRect`. */
export function createSpineMaterial(atlas: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.7, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aUvRect;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aUvRect.xy + uv * aUvRect.zw;\n#endif');
  };
  material.customProgramCacheKey = () => 'folio-spine';
  return material;
}

export function createPagesMaterial() {
  return new THREE.MeshStandardMaterial({ color: '#efe5cf', roughness: 0.95, metalness: 0 });
}
