const float cellSize = 1.53;
const float treeLimit = 155.0;

struct Hit {
	float t;
	float type; // 0 sky, 1 terrain, 2 needles, 3 bark
	vec3 normal;
	float shade;
};

// Walk only the cells between the viewer and the ground. Confining each
// crown to its own cell lets empty space be skipped in a single step.
float forestCell(vec3 p, vec3 rd, inout Hit hit, bool reflection)
{
	vec2 cell = floor(p.xz / cellSize);
	vec2 edge = (cell + step(vec2(0.0), rd.xz)) * cellSize;
	vec2 span = abs(edge - p.xz) / max(abs(rd.xz), vec2(0.00001));
	float exitT = min(span.x, span.y) + 0.001;
	float seed = hash(cell + 8.23);
	vec2 root = (cell + 0.5 + (vec2(hash(cell), hash(cell + 5.9)) - 0.5) * 0.39) * cellSize;
	vec2 field = terrain(root);
	if (seed > field.y || field.y < 0.02) return exitT;
	float h = (2.0 + 2.25 * hash(cell + 18.7)) * (1.0 - smoothstep(113.0, treeLimit, hit.t));
	if (h < 0.09) return exitT;
	vec3 q = p - vec3(root.x, field.x - 0.14, root.y);
	float t = 0.0;
	bool detail = !reflection && hit.t < 66.0;
	float slope = 0.119 + 0.057 * seed;
	for (int i = 0; i < 14; i++) {
		vec3 v = q + t * rd;
		float y = v.y / h;
		v.x += 0.025 * sq(sat(y)) * sin(60.0 * wind().x + cell.y);
		float radius = slope * (h - v.y);
		float layer = fract(y * (14.0 + seed * 5.0) + seed);
		float foliage = 1.0;
		radius *= 0.83 + 0.17 * (1.0 - layer);
		if (detail && abs(y - 0.55) < 0.59) {
			float a = atan(v.z, v.x);
			float twig = valueNoise3(v * vec3(11, 17, 11) + seed * 30.0);
			layer = fract(16.0 * y + 0.32 * sin(a * 4.0 + seed) + twig * 0.65);
			foliage = 0.5 + twig;
			radius *= foliage * (0.92 + 0.24 * sin(9.0 * a + floor(12.0 * y)) + 0.12 * cos(17.0 * a));
		}
		float crown = max(length(v.xz) - radius, max(0.074 * h - v.y, v.y - h));
		float trunk = max(length(v.xz) - 0.033, max(-v.y, v.y - 0.69 * h));
		float d = min(crown, trunk);
		if (d < 0.009 + 0.00049 * hit.t) {
			hit.t += t;
			hit.type = crown < trunk ? 2.0 : 3.0;
			hit.normal = normalize(vec3(v.x, 0.074 + layer * 0.19, v.z));
			hit.shade = (0.27 + 0.95 * sat(y)) * (0.68 + seed * 0.58) * (1.24 - layer * 0.67) * foliage;
			return exitT;
		}
		t += d * 0.85;
		if (t > exitT) break;
	}
	return exitT;
}

Hit trace(vec3 ro, vec3 rd, float limit, bool reflection)
{
	Hit hit = Hit(0.05, 0.0, vec3(0, 1, 0), 0.0);
	float last = 0.0;
	int steps = 360;
	for (int i = 0; i < steps; i++) {
		if (hit.t > limit) break;
		vec3 p = ro + rd * hit.t;
		if (max(abs(p.x), abs(p.z)) > 509.0 || (p.y > 220.0 && rd.y > 0.0)) break;
		vec2 field = terrain(p.xz);
		float gap = p.y - field.x;
		if (gap < 0.0) {
			// Refine the intersection independently of the march step length.
			for (int j = 0; j < 6; j++) {
				float mid = 0.5 * (last + hit.t);
				vec3 m = ro + rd * mid;
				if (m.y > terrain(m.xz).x)
					last = mid;
				else
					hit.t = mid;
			}
			hit.type = 1.0;
			return hit;
		}
		last = hit.t;
		float stepSize = max(0.065 + hit.t * (reflection ? 0.004 : 0.002), gap * 0.34);
		if (i < 250 && hit.t < treeLimit && p.y < 39.0 && field.x > -0.43) {
			if (gap < 5.0) {
				float span = forestCell(p, rd, hit, reflection);
				if (hit.type > 1.0) return hit;
				stepSize = min(span, max(0.25, gap * 0.65));
			} else {
				stepSize = max(0.51, (gap - 4.2) * 0.42);
			}
		}
		// Guarantee progress for rays grazing the lake or a long ridge.
		if (i >= 250) stepSize = max(stepSize, 1.6);
		hit.t += stepSize;
	}
	hit.t = limit;
	return hit;
}
