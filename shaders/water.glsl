float waves(vec2 p)
{
	vec2 flow = wind();
	return 0.52 * valueNoise2(p * vec2(1.4, 4.5) + flow * 15.0)
		+ 0.29 * valueNoise2(p * vec2(2.1, 10.0) - flow * 24.0)
		+ 0.13 * valueNoise2(p * vec2(5.7, 21.0) + flow * 39.0) + 0.06 * valueNoise2(p * 41.0 - flow * 65.0);
}

vec3 lake(vec3 p, vec3 rd, float distanceToEye)
{
	vec2 e = vec2(0.018 + min(0.18, distanceToEye * 0.0009), 0);
	float h = waves(p.xz);
	vec2 slope = vec2(h - waves(p.xz + e.xy), h - waves(p.xz + e.yx)) / e.x;
	vec3 n = normalize(vec3(slope.x * 0.0045, 1.0, slope.y * 0.00155));
	vec3 reflected = reflect(rd, n);
	reflected.y = max(0.001, reflected.y);
	Hit other = trace(p + vec3(0, 0.02, 0), reflected, 720.0, true);
	vec3 image;
	if (other.type == 0.0)
		image = skyColor(reflected);
	else
		image = haze(surface(p + reflected * other.t, reflected, other), p, reflected, other.t);
	float fresnel = 0.099 + 0.90 * pow(1.0 - sat(dot(n, -rd)), 2.8);
	float depth = max(0.0, -terrain(p.xz).x);
	vec3 bed = vec3(0.22, 0.26, 0.165) * (0.45 + fbm(p.xz * 2.4));
	vec3 water = mix(bed, vec3(0.004, 0.133, 0.146), 1.0 - exp(-depth * 1.1));
	water *= mix(vec3(0.053, 0.086, 0.16), vec3(0.55, 0.81, 0.88), day);
	vec3 sparkle = reflected - sun;
	float glint = exp(-sq(sparkle.y) * 94.0 - dot(sparkle.xz, sparkle.xz) * 1050.0);
	glint *= 0.4 + sq(h) * 3.0;
	return mix(water, image, fresnel) + sunlight * glint * sunlightAt(p, distanceToEye) * 1.68;
}
