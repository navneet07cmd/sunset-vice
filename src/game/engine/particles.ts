import * as THREE from 'three';

const POOL_SIZE = 220;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scale: number;
  gravity: number;
  grow: number;
}

const _dummyObj = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export class ParticlePool {
  public readonly mesh: THREE.InstancedMesh;
  private slots: ParticleSlot[] = [];
  private cursor = 0;

  constructor() {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, POOL_SIZE);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < POOL_SIZE; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.3,
        scale: 0,
        gravity: 9.8,
        grow: 0,
      });
      _dummyObj.position.set(0, -100, 0);
      _dummyObj.scale.set(0, 0, 0);
      _dummyObj.updateMatrix();
      this.mesh.setMatrixAt(i, _dummyObj.matrix);
      this.mesh.setColorAt(i, _tmpColor.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 5,
    scale = 1,
    maxAge = 0.42,
    gravity = 10,
    grow = 0,
  ): void {
    _tmpColor.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % POOL_SIZE;
      const p = this.slots[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      p.vx = Math.cos(angle) * spd;
      p.vy = (0.3 + Math.random() * 0.9) * speed * 0.7;
      p.vz = Math.sin(angle) * spd;
      p.age = 0;
      p.maxAge = maxAge * (0.75 + Math.random() * 0.5);
      p.scale = scale * (0.75 + Math.random() * 0.5);
      p.gravity = gravity;
      p.grow = grow;
      this.mesh.setColorAt(idx, _tmpColor);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public spawnTracer(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    colorHex = 0xffe484,
  ): void {
    const steps = 4;
    _tmpColor.setHex(colorHex);
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % POOL_SIZE;
      const p = this.slots[idx];
      p.active = true;
      p.x = ax + (bx - ax) * t;
      p.y = ay + (by - ay) * t;
      p.z = az + (bz - az) * t;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.age = 0;
      p.maxAge = 0.085;
      p.scale = 0.52;
      p.gravity = 0;
      p.grow = 0;
      this.mesh.setColorAt(idx, _tmpColor);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.slots[i];
      if (!p.active) continue;
      anyDirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _dummyObj.position.set(0, -100, 0);
        _dummyObj.scale.set(0, 0, 0);
        _dummyObj.updateMatrix();
        this.mesh.setMatrixAt(i, _dummyObj.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.06, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const life = 1 - p.age / p.maxAge;
      const s = (p.scale + p.grow * p.age) * life;
      _dummyObj.position.set(p.x, p.y, p.z);
      _dummyObj.rotation.set(p.age * 4, p.age * 3, 0);
      _dummyObj.scale.set(s, s, s);
      _dummyObj.updateMatrix();
      this.mesh.setMatrixAt(i, _dummyObj.matrix);
    }
    if (anyDirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
