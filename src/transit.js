// Short in-engine arrival shot rendered over the destination while its shaders warm up.
export function arrival(entry, seconds = 1.1) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const element = document.createElement("canvas");
  element.id = "corridor";
  entry.appendChild(element);
  const w = (element.width = Math.min(1920, innerWidth * 1.25)),
    h = (element.height = Math.min(1200, innerHeight * 1.25));
  const c = element.getContext("2d");
  c.translate(w * 0.5, h * 0.47);
  const rays = Array.from({ length: 450 }, (_, i) => [
    Math.cos(i * 2.39),
    Math.sin(i * 2.39),
    Math.random(),
    0.4 + Math.random() * 0.6,
  ]);
  return function update(age) {
    if (age >= seconds) {
      if (element.isConnected) element.remove();
      return;
    }
    const t = age / seconds,
      k = Math.max(w, h);
    c.clearRect(-w, -h, 2 * w, 2 * h);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = Math.min(1, (1 - t) * 3);
    const gradient = c.createRadialGradient(0, 0, 0, 0, 0, k * 0.73);
    gradient.addColorStop(0, "#fff");
    gradient.addColorStop(0.017 + t * t * 0.19, "#9aeeff");
    gradient.addColorStop(0.1 + t * t * 0.35, "#143476");
    gradient.addColorStop(1, "#010411");
    c.fillStyle = gradient;
    c.fillRect(-w, -h, 2 * w, 2 * h);
    c.globalCompositeOperation = "lighter";
    for (const [x, y, a, l] of rays) {
      const f = ((a + t * t * 0.96 + t * 0.59) % 1) ** 3;
      const offset = k * (f * 0.58 + 0.013);
      c.globalAlpha = l * Math.min(1, (1 - t) * 3);
      c.lineWidth = 0.25 + f * 3.1;
      c.beginPath();
      c.moveTo(x * offset, y * offset);
      c.lineTo(x * offset * (1.9 + l), y * offset * (1.9 + l));
      c.strokeStyle = a < 0.2 ? "#7eadff" : "#3159b8";
      c.stroke();
    }
    c.globalAlpha = Math.max(0, 1 - Math.abs(t - 0.76) * 4.7);
    c.fillStyle = "#bddfff";
    c.fillRect(-w, -h, 2 * w, 2 * h);
  };
}
