export type ChristmasShape = "tree" | "sleigh" | "present";

export type ChristmasField = {
  positions: Float32Array;
  colors: Float32Array;
};

type Point3 = readonly [number, number, number];
type RGB = readonly [number, number, number];

const palette = {
  foliage: [0.025, 0.66, 0.15],
  foliageLight: [0.08, 0.86, 0.26],
  foliageDark: [0.012, 0.3, 0.07],
  red: [0.92, 0.025, 0.055],
  redLight: [1, 0.11, 0.13],
  redDark: [0.48, 0.008, 0.025],
  gold: [1, 0.62, 0.07],
  goldLight: [1, 0.84, 0.3],
  blue: [0.12, 0.48, 0.96],
  purple: [0.68, 0.38, 0.94],
  silver: [0.72, 0.84, 0.95],
  white: [0.96, 0.98, 1],
  brown: [0.55, 0.27, 0.1],
  brownLight: [0.78, 0.43, 0.18],
  brownDark: [0.28, 0.11, 0.04],
  skin: [1, 0.59, 0.38],
  black: [0.035, 0.025, 0.025],
} as const;

const random = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

function sampleEllipsoid(
  seed: number,
  center: Point3,
  radii: Point3,
): [number, number, number] {
  const angle = random(seed) * Math.PI * 2;
  const vertical = random(seed + 1) * 2 - 1;
  const ring = Math.sqrt(1 - vertical * vertical);
  return [
    center[0] + Math.cos(angle) * ring * radii[0],
    center[1] + vertical * radii[1],
    center[2] + Math.sin(angle) * ring * radii[2],
  ];
}

function samplePath(seed: number, path: readonly Point3[], jitter = 0.45): [number, number, number] {
  const lengths = path.slice(1).map((end, index) => {
    const start = path[index];
    return Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  });
  let distance = random(seed) * lengths.reduce((sum, length) => sum + length, 0);

  for (let index = 0; index < lengths.length; index += 1) {
    const length = lengths[index];
    if (distance <= length || index === lengths.length - 1) {
      const start = path[index];
      const end = path[index + 1];
      const progress = length ? distance / length : 0;
      return [
        start[0] + (end[0] - start[0]) * progress + (random(seed + 13) - 0.5) * jitter,
        start[1] + (end[1] - start[1]) * progress + (random(seed + 29) - 0.5) * jitter,
        start[2] + (end[2] - start[2]) * progress + (random(seed + 37) - 0.5) * jitter,
      ];
    }
    distance -= length;
  }

  return [path[0][0], path[0][1], path[0][2]];
}

function samplePolygon(
  seed: number,
  vertices: readonly (readonly [number, number])[],
): [number, number] {
  const minX = Math.min(...vertices.map(([x]) => x));
  const maxX = Math.max(...vertices.map(([x]) => x));
  const minY = Math.min(...vertices.map(([, y]) => y));
  const maxY = Math.max(...vertices.map(([, y]) => y));

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const x = minX + random(seed + attempt * 2) * (maxX - minX);
    const y = minY + random(seed + attempt * 2 + 1) * (maxY - minY);
    let inside = false;

    for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i, i += 1) {
      const [currentX, currentY] = vertices[i];
      const [previousX, previousY] = vertices[j];
      if (
        (currentY > y) !== (previousY > y) &&
        x < ((previousX - currentX) * (y - currentY)) / (previousY - currentY) + currentX
      ) {
        inside = !inside;
      }
    }

    if (inside) return [x, y];
  }

  return [vertices[0][0], vertices[0][1]];
}

function sampleRoundedBox(
  seed: number,
  center: Point3,
  halfSize: Point3,
  cornerRadius: number,
) {
  const face = Math.floor(random(seed) * 6);
  const u = random(seed + 1) * 2 - 1;
  const v = random(seed + 2) * 2 - 1;
  let x = 0;
  let y = 0;
  let z = 0;

  if (face === 0 || face === 1) {
    x = u * halfSize[0];
    y = v * halfSize[1];
    z = face === 0 ? halfSize[2] : -halfSize[2];
  } else if (face === 2 || face === 3) {
    x = face === 2 ? halfSize[0] : -halfSize[0];
    y = v * halfSize[1];
    z = u * halfSize[2];
  } else {
    x = u * halfSize[0];
    y = face === 4 ? halfSize[1] : -halfSize[1];
    z = v * halfSize[2];
  }

  const innerX = Math.max(halfSize[0] - cornerRadius, 0);
  const innerY = Math.max(halfSize[1] - cornerRadius, 0);
  const innerZ = Math.max(halfSize[2] - cornerRadius, 0);
  const coreX = Math.max(-innerX, Math.min(innerX, x));
  const coreY = Math.max(-innerY, Math.min(innerY, y));
  const coreZ = Math.max(-innerZ, Math.min(innerZ, z));
  const offsetX = x - coreX;
  const offsetY = y - coreY;
  const offsetZ = z - coreZ;
  const offsetLength = Math.hypot(offsetX, offsetY, offsetZ);
  const roundScale = offsetLength > cornerRadius ? cornerRadius / offsetLength : 1;

  return {
    x: center[0] + coreX + offsetX * roundScale,
    y: center[1] + coreY + offsetY * roundScale,
    z: center[2] + coreZ + offsetZ * roundScale,
    face,
  };
}

const treeTiers = [
  { top: 56, bottom: 20, radius: 27 },
  { top: 35, bottom: -11, radius: 40 },
  { top: 8, bottom: -47, radius: 52 },
] as const;

const ornaments = [
  [9, 40, palette.gold],
  [-13, 27, palette.purple],
  [8, 15, palette.redLight],
  [-24, -2, palette.red],
  [18, -12, palette.silver],
  [-8, -23, palette.goldLight],
  [31, -30, palette.redLight],
  [-33, -34, palette.purple],
  [12, -38, palette.red],
  [-4, 2, palette.blue],
  [27, 4, palette.gold],
  [-17, -17, palette.redLight],
] as const;

const presentBowCenter: Point3 = [0, 38, 7];

function treeRadiusAt(y: number) {
  return treeTiers.reduce((radius, tier) => {
    if (y < tier.bottom || y > tier.top) return radius;
    const progress = (tier.top - y) / (tier.top - tier.bottom);
    return Math.max(radius, tier.radius * Math.pow(progress, 0.84));
  }, 0);
}

function presentColor(face: number): RGB {
  if (face === 0) return palette.redLight;
  if (face === 2 || face === 3) return palette.redDark;
  return palette.red;
}

function sleighHullVertices(): readonly (readonly [number, number])[] {
  return [
    [18, -8], [22, -18], [31, -25], [42, -28], [69, -27],
    [82, -22], [91, -10], [88, -5], [80, -12], [37, -11], [27, -5],
  ];
}

function sampleGiftRibbon(seed: number): [number, number, number] {
  const face = Math.floor(random(seed) * 6);
  const vertical = random(seed + 1) < 0.5;
  const across = random(seed + 2);
  const width = (random(seed + 3) - 0.5) * 6;
  const bandY = random(seed + 4) < 0.65 ? -3 : 22;

  if (face < 2) {
    const side = face === 0 ? 1 : -1;
    if (vertical) {
      const y = -29 + across * 59;
      const zLimit = y > 14 ? 31.5 : 27.5;
      return [width, y, side * zLimit];
    }

    const zLimit = bandY > 14 ? 31.5 : 27.5;
    const xRange = bandY > 14 ? 84 : 72;
    return [(across - 0.5) * xRange, bandY + width * 0.25, side * zLimit];
  }

  if (face < 4) {
    const side = face === 2 ? 1 : -1;
    if (vertical) {
      const y = -29 + across * 59;
      const xLimit = y > 14 ? 42.5 : 36.5;
      return [side * xLimit, y, width * 0.25];
    }

    const xLimit = bandY > 14 ? 42.5 : 36.5;
    const zRange = bandY > 14 ? 62 : 54;
    return [side * xLimit, bandY + width * 0.25, (across - 0.5) * zRange];
  }

  const isTop = face === 4;
  const xRange = isTop ? 84 : 72;
  const zRange = isTop ? 62 : 54;
  return vertical
    ? [width, isTop ? 30.5 : -29.5, (across - 0.5) * zRange]
    : [(across - 0.5) * xRange, isTop ? 30.5 : -29.5, width];
}

export function createChristmasField(
  shape: ChristmasShape,
  count: number,
  aspectRatio: number,
): ChristmasField {
  const positions = new Float32Array(count * 3);
  const pointColors = new Float32Array(count * 3);
  const halfWidth = shape === "sleigh" ? 105 : shape === "tree" ? 54 : 44;
  const scale = Math.min(1, (80 * aspectRatio * 0.9) / halfWidth);

  const setPoint = (index: number, x: number, y: number, z: number, color: RGB) => {
    const index3 = index * 3;
    positions[index3] = x * scale;
    positions[index3 + 1] = y * scale;
    positions[index3 + 2] = z * scale;
    pointColors[index3] = color[0];
    pointColors[index3 + 1] = color[1];
    pointColors[index3 + 2] = color[2];
  };

  for (let index = 0; index < count; index += 1) {
    const group = random(index + 1);
    const a = random(index + 2);
    const b = random(index + 3);
    const c = random(index + 4);

    if (shape === "tree") {
      if (group < 0.025) {
        const star = Array.from({ length: 10 }, (_, vertex) => {
          const angle = -Math.PI / 2 + (vertex * Math.PI) / 5;
          const radius = vertex % 2 === 0 ? 7.5 : 3.4;
          return [Math.cos(angle) * radius, 59 + Math.sin(angle) * radius] as const;
        });
        const [x, y] = samplePolygon(index + 11, star);
        setPoint(index, x, y, (a - 0.5) * 5, a > 0.7 ? palette.goldLight : palette.gold);
      } else if (group < 0.06) {
        const angle = a * Math.PI * 2;
        const radius = 5.6 + (random(index + 19) - 0.5) * 1.2;
        setPoint(index, Math.cos(angle) * radius, -63 + c * 20, Math.sin(angle) * radius, palette.brown);
      } else if (group < 0.17) {
        const ornament = ornaments[Math.floor(a * ornaments.length)];
        const outerRadius = treeRadiusAt(ornament[1]);
        const x = Math.max(-outerRadius * 0.78, Math.min(outerRadius * 0.78, ornament[0]));
        const z = Math.sqrt(Math.max(outerRadius * outerRadius - x * x, 0)) + 1.4;
        const point = sampleEllipsoid(index + 23, [x, ornament[1], z], [2.7, 2.7, 2.7]);
        setPoint(index, point[0], point[1], point[2], ornament[2]);
      } else if (group < 0.29) {
        const progress = b;
        const y = 54 - progress * 96;
        const radius = treeRadiusAt(y) * 0.96 + 1.2;
        const angle = progress * Math.PI * 6.5 + (a - 0.5) * 0.025;
        setPoint(
          index,
          Math.cos(angle) * radius,
          y + (c - 0.5) * 0.65,
          Math.sin(angle) * radius,
          a > 0.6 ? palette.goldLight : palette.gold,
        );
      } else {
        const tierIndex = a < 0.25 ? 0 : a < 0.58 ? 1 : 2;
        const tier = treeTiers[tierIndex];
        const progress = Math.sqrt(b);
        const y = tier.top - progress * (tier.top - tier.bottom);
        const angle = c * Math.PI * 2;
        const scallop = 1 + 0.12 * Math.sin(angle * 8 + tierIndex * 1.7) * Math.pow(progress, 6);
        const outerRadius = tier.radius * Math.pow(progress, 0.84) * scallop;
        const radius = random(index + 29) < 0.84
          ? outerRadius * (0.985 + random(index + 31) * 0.025)
          : outerRadius * Math.sqrt(random(index + 37)) * 0.86;
        const depth = 1 + (random(index + 41) - 0.5) * 1.4;
        const shade = random(index + 43);
        const foliage = shade < 0.14
          ? palette.foliageDark
          : shade > 0.88
            ? palette.foliageLight
            : palette.foliage;
        setPoint(index, Math.cos(angle) * radius, y, Math.sin(angle) * radius * depth, foliage);
      }
    } else if (shape === "present") {
      if (group < 0.54) {
        const body = sampleRoundedBox(index + 47, [0, -4, 0], [36, 25, 27], 5);
        setPoint(index, body.x, body.y, body.z, presentColor(body.face));
      } else if (group < 0.77) {
        const lid = sampleRoundedBox(index + 53, [0, 22, 0], [42, 8, 31], 5);
        setPoint(index, lid.x, lid.y, lid.z, presentColor(lid.face));
      } else if (group < 0.95) {
        const ribbon = sampleGiftRibbon(index + 59);
        setPoint(index, ribbon[0], ribbon[1], ribbon[2], a > 0.62 ? palette.goldLight : palette.gold);
      } else {
        if (a < 0.8) {
          const loopSide = b < 0.5 ? -1 : 1;
          const angle = c * Math.PI * 2;
          const x = loopSide * 8 + Math.cos(angle) * 8.5;
          const y = presentBowCenter[1] + Math.sin(angle) * 5.5;
          const z = presentBowCenter[2] + Math.sin(angle) * 2.5;
          setPoint(index, x, y, z, a > 0.7 ? palette.goldLight : palette.gold);
        } else if (c < 0.5) {
          const tail = samplePath(index + 73, [[-3, 38, 8], [-12, 34, 11], [-16, 28, 10]], 1);
          setPoint(index, tail[0], tail[1], tail[2], palette.goldLight);
        } else {
          const knot = sampleEllipsoid(index + 79, presentBowCenter, [4, 3.5, 3]);
          setPoint(index, knot[0], knot[1], knot[2], palette.goldLight);
        }
      }
    } else if (group < 0.34) {
      const deerIndex = Math.floor(a * 2);
      const centerX = deerIndex === 0 ? -82 : -43;
      const centerZ = deerIndex === 0 ? 6 : -6;
      const part = b;

      if (part < 0.38) {
        const body = sampleEllipsoid(index + 83, [centerX, 0, centerZ], [11, 6.5, 6.5]);
        setPoint(index, body[0], body[1], body[2], c > 0.7 ? palette.brownLight : palette.brown);
      } else if (part < 0.53) {
        const neck = sampleEllipsoid(index + 89, [centerX - 7, 6, centerZ], [5, 7.5, 4.8]);
        setPoint(index, neck[0], neck[1], neck[2], palette.brown);
      } else if (part < 0.75) {
        const detail = c;
        if (detail < 0.16) {
          const nose = sampleEllipsoid(index + 97, [centerX - 20, 9, centerZ + 4], [2.3, 2.3, 2.1]);
          setPoint(index, nose[0], nose[1], nose[2], deerIndex === 0 ? palette.redLight : palette.black);
        } else if (detail < 0.34) {
          const side = random(index + 101) < 0.5 ? -1 : 1;
          const eye = sampleEllipsoid(index + 103, [centerX - 15 + side * 2.1, 12, centerZ + 4.5], [0.9, 1, 0.75]);
          setPoint(index, eye[0], eye[1], eye[2], palette.black);
        } else if (detail < 0.48) {
          const muzzle = sampleEllipsoid(index + 107, [centerX - 20, 8, centerZ + 2.8], [2.8, 2.1, 2.2]);
          setPoint(index, muzzle[0], muzzle[1], muzzle[2], palette.white);
        } else {
          const head = sampleEllipsoid(index + 109, [centerX - 15, 10, centerZ], [6.2, 5.8, 5.2]);
          setPoint(index, head[0], head[1], head[2], palette.brownLight);
        }
      } else if (part < 0.9) {
        const leg = Math.floor(c * 4);
        const legX = centerX + [-8, -3, 3, 8][leg];
        const legZ = centerZ + (leg % 2 === 0 ? 3.8 : -3.8);
        const legPoint = samplePath(index + 113, [
          [legX, -4, legZ],
          [legX + (leg % 2 ? 1 : -1), -11, legZ],
          [legX, -14, legZ],
        ], 0.8);
        setPoint(index, legPoint[0], legPoint[1], legPoint[2], palette.brownDark);
      } else {
        const antlers: readonly (readonly Point3[])[] = [
          [[centerX - 15, 14, centerZ + 1], [centerX - 16, 20, centerZ + 1.5], [centerX - 20, 24, centerZ + 1.5]],
          [[centerX - 16, 18, centerZ + 1], [centerX - 12, 22, centerZ + 1.5], [centerX - 12, 26, centerZ + 1.5]],
          [[centerX - 16, 20, centerZ + 1], [centerX - 20, 21, centerZ + 1.5], [centerX - 22, 24, centerZ + 1.5]],
        ];
        const antler = samplePath(index + 127, antlers[Math.floor(c * antlers.length)], 0.55);
        setPoint(index, antler[0], antler[1], antler[2], palette.brownLight);
      }
    } else if (group < 0.68) {
      if (b < 0.27) {
        const coat = sampleEllipsoid(index + 131, [42, 1, 0], [9.5, 12, 7]);
        const coatColor = c > 0.82 ? palette.redLight : c < 0.12 ? palette.redDark : palette.red;
        setPoint(index, coat[0], coat[1], coat[2], coatColor);
      } else if (b < 0.37) {
        const side = a < 0.5 ? -1 : 1;
        const leg = sampleEllipsoid(index + 137, [32, -8, side * 12], [8, 3.6, 3]);
        setPoint(index, leg[0], leg[1], leg[2], c > 0.75 ? palette.red : palette.redDark);
      } else if (b < 0.49) {
        const side = a < 0.5 ? -1 : 1;
        const arm = c < 0.52
          ? sampleEllipsoid(index + 139, [35, 7.5, side * 3.5], [4.5, 3.6, 3.4])
          : sampleEllipsoid(index + 141, [29.5, 3.5, side * 6], [4.5, 2.5, 2.5]);
        setPoint(index, arm[0], arm[1], arm[2], c > 0.82 ? palette.redLight : palette.red);
      } else if (b < 0.55) {
        const face = sampleEllipsoid(index + 143, [42, 20, 0.8], [5.2, 5.4, 4.5]);
        setPoint(index, face[0], face[1], face[2], palette.skin);
      } else if (b < 0.69) {
        if (c < 0.76) {
          const beardY = 9 + a * 10;
          const beardWidth = 1.8 + (beardY - 9) * 0.55;
          const x = 42 + (c - 0.38) * beardWidth * 2;
          setPoint(index, x, beardY, 4.5 + (random(index + 145) - 0.5) * 2, c > 0.58 ? palette.white : palette.silver);
        } else {
          const beard = sampleEllipsoid(index + 147, [42, 13, 2], [4.8, 4.8, 3.5]);
          setPoint(index, beard[0], beard[1], beard[2], palette.white);
        }
      } else if (b < 0.79) {
        const height = c * 14;
        const radius = 6.4 * (1 - c);
        const angle = a * Math.PI * 2;
        setPoint(
          index,
          42 - 2.5 * c + Math.cos(angle) * radius,
          24.5 + height,
          Math.sin(angle) * radius,
          c > 0.82 ? palette.redLight : palette.red,
        );
      } else if (b < 0.815) {
        const angle = a * Math.PI * 2;
        setPoint(
          index,
          42 + Math.cos(angle) * 6.6,
          24.5 + (c - 0.5) * 0.7,
          Math.sin(angle) * 4.8,
          c > 0.7 ? palette.white : palette.silver,
        );
      } else if (b < 0.835) {
        const pom = sampleEllipsoid(index + 149, [39, 38.5, 0], [2.4, 2.5, 2.4]);
        setPoint(index, pom[0], pom[1], pom[2], c > 0.75 ? palette.white : palette.silver);
      } else if (b < 0.88) {
        const angle = a * Math.PI * 2;
        setPoint(
          index,
          42 + Math.cos(angle) * 8.3,
          -5 + (c - 0.5) * 1.5,
          Math.sin(angle) * 6.5,
          c > 0.82 ? palette.brownDark : palette.black,
        );
      } else if (b < 0.93) {
        const detail = c;
        if (detail < 0.38) {
          const eyeX = a < 0.5 ? 39.8 : 44.2;
          const eye = sampleEllipsoid(index + 151, [eyeX, 21, 4.4], [0.65, 0.8, 0.65]);
          setPoint(index, eye[0], eye[1], eye[2], palette.black);
        } else if (detail < 0.56) {
          const nose = sampleEllipsoid(index + 153, [42, 19, 4.8], [1.2, 1.1, 1]);
          setPoint(index, nose[0], nose[1], nose[2], palette.skin);
        } else if (detail < 0.78) {
          const side = a < 0.5 ? -1 : 1;
          const moustache = sampleEllipsoid(index + 155, [42 + side * 1.8, 16.4, 4.8], [1.9, 1.3, 1]);
          setPoint(index, moustache[0], moustache[1], moustache[2], palette.white);
        } else {
          const button = sampleEllipsoid(index + 157, [42, 8 - a * 11, 6.6], [0.85, 0.9, 0.7]);
          setPoint(index, button[0], button[1], button[2], palette.goldLight);
        }
      } else if (b < 0.97) {
        const side = a < 0.5 ? -1 : 1;
        const boot = sampleEllipsoid(index + 159, [25, -13, side * 14], [5, 2.2, 2.5]);
        setPoint(index, boot[0], boot[1], boot[2], c > 0.7 ? palette.brownDark : palette.black);
      } else if (c < 0.35) {
        const mitten = sampleEllipsoid(index + 163, [26, 1.5, (a < 0.5 ? -1 : 1) * 7], [2.4, 1.8, 1.8]);
        setPoint(index, mitten[0], mitten[1], mitten[2], palette.brownDark);
      } else if (c < 0.7) {
        const cuff = sampleEllipsoid(index + 165, [28.5, 3, (a < 0.5 ? -1 : 1) * 6.4], [1.5, 2, 2]);
        setPoint(index, cuff[0], cuff[1], cuff[2], palette.white);
      } else {
        const trim = samplePath(index + 169, [[42, 12, 6.8], [42, -6, 6.8]], 0.55);
        setPoint(index, trim[0], trim[1], trim[2], palette.silver);
      }
    } else if (group < 0.91) {
      if (b < 0.5) {
        const side = c < 0.5 ? -1 : 1;
        const hull = samplePolygon(index + 163, sleighHullVertices());
        setPoint(index, hull[0], hull[1], side * (12.5 + random(index + 169) * 1.5), c > 0.8 ? palette.redLight : palette.red);
      } else if (b < 0.59) {
        const side = c < 0.5 ? -1 : 1;
        const runner = samplePath(index + 173, [
          [16, -18, side * 14], [18, -28, side * 14],
          [29, -36, side * 14], [69, -36, side * 14],
          [85, -29, side * 14], [90, -18, side * 14],
        ], 0.7);
        setPoint(index, runner[0], runner[1], runner[2], palette.gold);
      } else if (b < 0.66) {
        const side = c < 0.5 ? -1 : 1;
        const rail = samplePath(index + 179, [[24, -8, side * 14], [78, -9, side * 14], [88, -12, side * 14]], 0.7);
        setPoint(index, rail[0], rail[1], rail[2], palette.goldLight);
      } else if (b < 0.74) {
        const backrest = sampleRoundedBox(index + 181, [50, 3, 16], [4.5, 10, 4], 2.5);
        setPoint(index, backrest.x, backrest.y, backrest.z, palette.brownDark);
      } else if (b < 0.8) {
        const side = c < 0.5 ? -1 : 1;
        const seatFrame = samplePath(index + 185, [
          [34, -4, side * 20],
          [39, -2, side * 20],
          [44, -1, side * 20],
          [49, 1, side * 20],
          [49, 10, side * 20],
        ], 0.55);
        setPoint(index, seatFrame[0], seatFrame[1], seatFrame[2], palette.goldLight);
      } else if (b < 0.95) {
        const cushion = sampleRoundedBox(index + 189, [42, -5, 18], [12, 3, 5], 2.5);
        setPoint(index, cushion.x, cushion.y, cushion.z, c > 0.45 ? palette.brownLight : palette.brown);
      } else {
        const angle = a * Math.PI * 2;
        setPoint(
          index,
          42 + Math.cos(angle) * 13,
          -4 + (c - 0.5) * 1.2,
          18 + Math.sin(angle) * 6,
          palette.gold,
        );
      }
    } else {
      const harness = samplePath(index + 191, a < 0.5
        ? [[-71, 2, 6], [-49, 5, 5], [-25, 3, 4], [0, 1, 6], [18, -3, 8]]
        : [[-32, 2, -6], [-16, 4, -2], [0, 1, 6], [18, -3, 8]], 1.5);
      setPoint(index, harness[0], harness[1], harness[2], a > 0.5 ? palette.redLight : palette.goldLight);
    }
  }

  return { positions, colors: pointColors };
}
