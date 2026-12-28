float sunlightAt(vec3 p, float dist)
{
	if (sun.y <= 0.0) return 0.0;
	float t = 0.45 + 0.003 * dist;
	float shade = 1.0;
	for (int i = 0; i < 23; i++) {
		vec3 q = p + sun * t;
		vec2 field = terrain(q.xz);
		float d = q.y - field.x - field.y * 1.5;
		shade = min(shade, 6.0 * d / t);
		if (shade < 0.01 || t > 340.0) break;
		t += max(0.58 + 0.29 * t, d * 0.52);
	}
	vec2 coord = p.xz + (171.0 - p.y) * sun.xz / max(0.08, sun.y) + wind() * 195.0;
	float clouds = smoothstep(0.41, 0.72, valueNoise3(vec3(coord.x, 288.0, coord.y) * 0.0095));
	return sat(shade) * (1.0 - 0.44 * clouds);
}

vec3 rockNormal(vec2 p, float e)
{
	vec2 d = vec2(e, 0);
	return normalize(
		vec3(terrain(p - d.xy).x - terrain(p + d.xy).x, 2.0 * e, terrain(p - d.yx).x - terrain(p + d.yx).x));
}

float stone(vec3 p, vec3 n)
{
	vec3 w = pow(abs(n), vec3(4.0));
	p.y += 0.27 * p.x + 0.19 * p.z;
	p.y *= 2.6;
	vec3 sampleRock = vec3(fbm(p.yz), fbm(p.xz), fbm(p.xy));
	return dot(sampleRock, w) / (w.x + w.y + w.z);
}

vec3 surface(vec3 p, vec3 rd, Hit hit)
{
	vec3 n = hit.normal;
	vec3 albedo;
	float ambient = 1.0;
	if (hit.type > 1.0) {
		albedo = hit.type == 2.0 ? vec3(0.068, 0.121, 0.047) * hit.shade : vec3(0.052, 0.033, 0.021);
		albedo *= 0.68 + 0.65 * valueNoise3(p * 16.0);
		ambient = 0.36 + 0.52 * hit.shade;
	} else {
		n = rockNormal(p.xz, clamp(hit.t * 0.0013, 0.14, 0.71));
		float grain = stone(p * 0.65, n);
		float veins = valueNoise3(p * vec3(0.5, 2.0, 0.5));
		float snowline = p.y + 30.0 * (n.y - 0.64) + 22.0 * (grain - 0.5) + 6.0 * veins - 5.0 * n.x;
		float snow = smoothstep(36.0, 43.0, snowline) * smoothstep(0.25, 0.56, n.y + 0.22 * (grain - 0.55));
		float strata = 0.55 + 0.62 * grain + 0.28 * veins;
		vec3 rock
			= mix(vec3(0.09, 0.079, 0.07), vec3(0.36, 0.35, 0.34), smoothstep(0.23, 0.77, grain)) * strata;
		vec3 meadow = mix(vec3(0.06, 0.13, 0.036), vec3(0.29, 0.28, 0.071), fbm(p.xz * 0.2));
		float grass
			= smoothstep(0.61, 0.93, n.y) * (1.0 - smoothstep(23.0, 44.0, p.y)) * smoothstep(0.0, 1.4, p.y);
		albedo = mix(rock, meadow * strata, grass);
		float forest = terrain(p.xz).y;
		float crowns = valueNoise2(p.xz * 1.73);
		albedo = mix(albedo, vec3(0.037, 0.083, 0.032) * (0.38 + 1.35 * crowns), forest);
		albedo = mix(albedo, vec3(0.92, 0.96, 1.0) * strata, snow);
		ambient = 0.45 + 0.52 * n.y;
		ambient *= (1.0 - forest * 0.48);
		albedo *= 0.64 + 0.36 * smoothstep(0.0, 0.33, p.y);
		albedo *= 0.65 + 0.35 * smoothstep(0.0, 1.0, grain * 1.38);
	}
	float ndl = max(dot(n, sun), 0.0);
	float shadow = sunlightAt(p + n * 0.19, hit.t);
	vec3 skylight = mix(vec3(0.047, 0.081, 0.17), vec3(0.23, 0.35, 0.54), day);
	vec3 direct = sunlight * (ndl + 0.036) * shadow;
	// Low-angle light reaches exposed summits before the valley floor.
	float blush = smoothstep(34.0, 82.0, p.y) * exp(-sq((sun.y - 0.115) * 5.5));
	direct += vec3(1.5, 0.28, 0.05) * blush * sat(n.y + 0.36 * dot(n, sun));
	skylight *= 1.0 - 0.46 * twilight * day;
	skylight *= 1.0 - 0.18 * night;
	if (hit.type == 2.0) direct += sunlight * 0.23 * shadow * pow(max(dot(rd, sun), 0.0), 5.0);
	return albedo * (skylight * ambient + direct);
}

// Lower cloud bank seen from above the ridge. Bound the integration
// by the terrain hit so the peaks emerge through the drifting vapour.
vec3 valleyClouds(vec3 c, vec3 ro, vec3 rd, float t)
{
	float coverage = smoothstep(46.0, 58.0, time) * (1.0 - smoothstep(67.0, 78.0, time));
	if (coverage <= 0.0 || rd.y >= -0.01 || ro.y < 38.0) return c;
	float entry = (38.0 - ro.y) / rd.y;
	float span = min(t, (17.0 - ro.y) / rd.y) - entry;
	if (span <= 0.0) return c;
	float stepSize = span / 15.0;
	vec3 p = ro + rd * (entry + 0.5 * stepSize);
	float transmission = 1.0;
	vec3 light = vec3(0);
	for (int i = 0; i < 15; i++) {
		vec3 q = p * vec3(0.026, 0.043, 0.026);
		q.xz += wind() * 2.8;
		float cloud = 0.43 * valueNoise3(q) + 0.235 * valueNoise3(q * 2.31) + 0.165 * valueNoise3(q * 5.27)
			+ 0.11 * valueNoise3(q * 13.0) + 0.06 * valueNoise3(q * 28.2);
		float mass = max(0.0, cloud - 0.49 - 0.31 * sq((p.y - 27.5) / 10.5));
		float opacity = 1.0 - exp(-mass * stepSize * 0.32 * coverage);
		vec3 scatter = mix(vec3(0.14, 0.24, 0.43), vec3(0.91, 0.94, 0.99), smoothstep(19.0, 37.0, p.y));
		light += transmission * opacity * scatter;
		transmission *= 1.0 - opacity;
		p += rd * stepSize;
	}
	return c * transmission + light;
}

vec3 haze(vec3 c, vec3 ro, vec3 rd, float t)
{
	float altitude = max(0.0, ro.y + 0.5 * t * rd.y);
	float density = 0.00051 + 0.00066 * exp(-altitude * 0.032);
	float fog = 1.0 - exp(-density * t - 0.003 * max(0.0, t - 258.0));
	vec3 scatter = mix(vec3(0.04, 0.08, 0.19), vec3(0.42, 0.62, 0.96), day);
	scatter += vec3(0.83, 0.28, 0.10) * twilight * day * pow(max(dot(rd, sun), 0.0), 9.0);
	vec3 mist = mix(vec3(0.058, 0.079, 0.11), vec3(0.53, 0.62, 0.71), day);
	float low = exp(-altitude * 0.58) * exp(-sq((time - 12.0) / 10.0)) * smoothstep(0.0, 4.0, time);
	if (low > 0.002) low *= 1.44 * fbm((ro.xz + rd.xz * min(t, 48.0)) * 0.083 + wind() * 6.0);
	return mix(mix(c, scatter * 0.56, sat(fog)), mist, 0.18 * low * (1.0 - exp(-0.019 * t)));
}
