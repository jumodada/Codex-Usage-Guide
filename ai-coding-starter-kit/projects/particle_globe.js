const canvas = document.querySelector("#globe-canvas");
const context = canvas.getContext("2d");

const toggleMotionButton = document.querySelector("#toggle-motion");
const burstButton = document.querySelector("#burst-button");
const exploreButton = document.querySelector("#explore-button");
const particleCountElement = document.querySelector("#particle-count");
const connectionCountElement = document.querySelector("#connection-count");
const motionStatusElement = document.querySelector("#motion-status");

const particleCount = 420;
const globeRadius = 190;
const cameraDistance = 640;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const starCount = 140;

const state = {
  width: 0,
  height: 0,
  centerX: 0,
  centerY: 0,
  rotationY: 0,
  rotationX: -0.28,
  tiltY: 0,
  targetTiltX: -0.28,
  targetTiltY: 0,
  spinSpeed: 0.0032,
  boost: 0,
  pulse: 0,
  motionEnabled: true,
};

function createParticles(count) {
  const particles = [];

  for (let index = 0; index < count; index += 1) {
    const y = 1 - (index / (count - 1)) * 2;
    const radius = Math.sqrt(1 - y * y);
    const theta = goldenAngle * index;

    particles.push({
      x: Math.cos(theta) * radius,
      y,
      z: Math.sin(theta) * radius,
      size: 1.2 + Math.random() * 1.9,
      offset: Math.random() * Math.PI * 2,
    });
  }

  return particles;
}

function createConnections(particles) {
  const connections = [];
  const maxDistance = 0.23;
  const maxConnectionsPerParticle = 3;

  for (let index = 0; index < particles.length; index += 1) {
    let added = 0;

    for (let otherIndex = index + 1; otherIndex < particles.length; otherIndex += 1) {
      if (added >= maxConnectionsPerParticle) {
        break;
      }

      const dx = particles[index].x - particles[otherIndex].x;
      const dy = particles[index].y - particles[otherIndex].y;
      const dz = particles[index].z - particles[otherIndex].z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (distance < maxDistance) {
        connections.push([index, otherIndex]);
        added += 1;
      }
    }
  }

  return connections;
}

function createStars(count) {
  return Array.from({ length: count }, () => ({
    x: Math.random(),
    y: Math.random(),
    radius: 0.4 + Math.random() * 1.4,
    alpha: 0.25 + Math.random() * 0.45,
    drift: Math.random() * Math.PI * 2,
  }));
}

function createSignals(count, connectionTotal) {
  const safeConnectionTotal = Math.max(connectionTotal, 1);

  return Array.from({ length: count }, () => ({
    connectionIndex: Math.floor(Math.random() * safeConnectionTotal),
    progress: Math.random(),
    speed: 0.006 + Math.random() * 0.005,
  }));
}

function rotatePoint(point, angleX, angleY) {
  const cosY = Math.cos(angleY);
  const sinY = Math.sin(angleY);
  let x = point.x * globeRadius;
  let y = point.y * globeRadius;
  let z = point.z * globeRadius;

  const nextX = x * cosY - z * sinY;
  const nextZ = x * sinY + z * cosY;
  x = nextX;
  z = nextZ;

  const cosX = Math.cos(angleX);
  const sinX = Math.sin(angleX);
  const nextY = y * cosX - z * sinX;
  const finalZ = y * sinX + z * cosX;

  return { x, y: nextY, z: finalZ };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function updateCanvasSize() {
  const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  state.centerX = state.width > 980 ? state.width * 0.69 : state.width * 0.5;
  state.centerY = state.height * 0.55;

  canvas.width = Math.floor(state.width * devicePixelRatio);
  canvas.height = Math.floor(state.height * devicePixelRatio);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}

function drawBackground(time) {
  context.clearRect(0, 0, state.width, state.height);

  const backgroundGlow = context.createRadialGradient(
    state.centerX,
    state.centerY,
    globeRadius * 0.15,
    state.centerX,
    state.centerY,
    Math.max(state.width, state.height) * 0.7,
  );

  backgroundGlow.addColorStop(0, `rgba(56, 189, 248, ${0.12 + state.pulse * 0.08})`);
  backgroundGlow.addColorStop(0.38, "rgba(30, 41, 59, 0.08)");
  backgroundGlow.addColorStop(1, "rgba(2, 6, 23, 0)");

  context.fillStyle = backgroundGlow;
  context.fillRect(0, 0, state.width, state.height);

  stars.forEach((star) => {
    const x = star.x * state.width + Math.sin(time * 0.00022 + star.drift) * 10;
    const y = star.y * state.height + Math.cos(time * 0.00018 + star.drift) * 10;

    context.beginPath();
    context.fillStyle = `rgba(191, 219, 254, ${star.alpha})`;
    context.arc(x, y, star.radius, 0, Math.PI * 2);
    context.fill();
  });
}

function projectParticles(time) {
  const projectedParticles = [];

  particles.forEach((particle, index) => {
    const rotated = rotatePoint(particle, state.rotationX, state.rotationY + state.tiltY);
    const scale = cameraDistance / (cameraDistance - rotated.z);
    const x = state.centerX + rotated.x * scale;
    const y = state.centerY + rotated.y * scale;
    const depth = clamp((rotated.z + globeRadius) / (globeRadius * 2), 0, 1);
    const pulseWave = 0.7 + 0.3 * Math.sin(time * 0.0024 + particle.offset);

    projectedParticles[index] = {
      x,
      y,
      z: rotated.z,
      alpha: 0.16 + depth * 0.84,
      depth,
      size: particle.size * scale * (0.82 + state.pulse * 0.45 * pulseWave),
    };
  });

  return projectedParticles;
}

function drawConnections(projectedParticles) {
  context.save();

  connections.forEach(([firstIndex, secondIndex]) => {
    const first = projectedParticles[firstIndex];
    const second = projectedParticles[secondIndex];

    if (first.depth < 0.16 || second.depth < 0.16) {
      return;
    }

    const alpha = Math.min(first.alpha, second.alpha) * 0.26;
    if (alpha < 0.05) {
      return;
    }

    context.strokeStyle = `rgba(125, 211, 252, ${alpha})`;
    context.lineWidth = 0.5 + ((first.depth + second.depth) / 2) * 1.1;
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(second.x, second.y);
    context.stroke();
  });

  context.restore();
}

function drawSignals(projectedParticles) {
  if (connections.length === 0) {
    return;
  }

  signals.forEach((signal) => {
    const [firstIndex, secondIndex] = connections[signal.connectionIndex];
    const first = projectedParticles[firstIndex];
    const second = projectedParticles[secondIndex];

    if (first.depth >= 0.16 && second.depth >= 0.16) {
      const x = first.x + (second.x - first.x) * signal.progress;
      const y = first.y + (second.y - first.y) * signal.progress;

      context.beginPath();
      context.fillStyle = "rgba(196, 181, 253, 0.95)";
      context.shadowColor = "rgba(129, 140, 248, 0.95)";
      context.shadowBlur = 16;
      context.arc(x, y, 2.4 + state.pulse * 1.8, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
    }

    signal.progress += signal.speed * (state.motionEnabled ? 1 + state.boost * 16 : 0.12);

    if (signal.progress >= 1) {
      signal.progress = 0;
      signal.connectionIndex = Math.floor(Math.random() * connections.length);
    }
  });
}

function drawParticles(projectedParticles) {
  projectedParticles
    .slice()
    .sort((first, second) => first.z - second.z)
    .forEach((particle) => {
      const outerAlpha = particle.alpha * 0.18;
      context.beginPath();
      context.fillStyle = `rgba(56, 189, 248, ${outerAlpha})`;
      context.arc(particle.x, particle.y, particle.size * 2.4, 0, Math.PI * 2);
      context.fill();

      context.beginPath();
      context.fillStyle = `rgba(224, 242, 254, ${particle.alpha})`;
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    });
}

function drawShell() {
  context.beginPath();
  context.strokeStyle = `rgba(148, 163, 184, ${0.14 + state.pulse * 0.1})`;
  context.lineWidth = 1.1;
  context.arc(state.centerX, state.centerY, globeRadius * (1 + state.pulse * 0.03), 0, Math.PI * 2);
  context.stroke();
}

function triggerPulse() {
  state.boost = 1;
  state.pulse = 1;
}

function updateIndicators() {
  particleCountElement.textContent = String(particles.length);
  connectionCountElement.textContent = String(connections.length);
  motionStatusElement.textContent = state.motionEnabled ? "ON" : "PAUSE";
}

function animate(time) {
  drawBackground(time);

  state.rotationX += (state.targetTiltX - state.rotationX) * 0.06;
  state.tiltY += (state.targetTiltY - state.tiltY) * 0.06;
  if (state.motionEnabled) {
    state.rotationY += state.spinSpeed + state.boost * 0.014;
  }

  state.boost *= 0.94;
  state.pulse *= 0.92;

  const projectedParticles = projectParticles(time);
  drawShell();
  drawConnections(projectedParticles);
  drawSignals(projectedParticles);
  drawParticles(projectedParticles);

  requestAnimationFrame(animate);
}

const particles = createParticles(particleCount);
const connections = createConnections(particles);
const stars = createStars(starCount);
const signals = createSignals(10, connections.length);

if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  state.motionEnabled = false;
  toggleMotionButton.textContent = "恢复旋转";
}

canvas.addEventListener("mousemove", (event) => {
  const normalizedX = event.clientX / state.width - 0.5;
  const normalizedY = event.clientY / state.height - 0.5;
  state.targetTiltY = normalizedX * 0.85;
  state.targetTiltX = -0.28 + normalizedY * 0.6;
});

canvas.addEventListener("mouseleave", () => {
  state.targetTiltX = -0.28;
  state.targetTiltY = 0;
});

canvas.addEventListener("click", triggerPulse);
burstButton.addEventListener("click", triggerPulse);

if (exploreButton) {
  exploreButton.addEventListener("click", () => {
    document.querySelector("#curriculum")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

toggleMotionButton.addEventListener("click", () => {
  state.motionEnabled = !state.motionEnabled;
  toggleMotionButton.textContent = state.motionEnabled ? "暂停旋转" : "恢复旋转";
  updateIndicators();
});

window.addEventListener("resize", updateCanvasSize);

updateCanvasSize();
updateIndicators();
requestAnimationFrame(animate);
