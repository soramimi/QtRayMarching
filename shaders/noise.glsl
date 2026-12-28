uniform sampler2D randomMap;

float hash(vec2 p)
{
	vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

float valueNoise2(vec2 p)
{
	vec2 f = fract(p);
	return textureLod(randomMap, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r;
}

float valueNoise3(vec3 p)
{
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec2 offset = vec2(37, 19);
	vec2 tc = floor(p.xz) + f.xz + floor(p.y) * offset + 0.5;
	return mix(
		textureLod(randomMap, tc / 256.0, 0.0).r, textureLod(randomMap, (tc + offset) / 256.0, 0.0).r, f.y);
}

const mat2 octave = mat2(1.62, 1.23, -1.23, 1.62);
float fbm(vec2 p)
{
	float a = 0.52, value = 0.0;
	for (int i = 0; i < 5; i++) {
		value += a * valueNoise2(p);
		a *= 0.5;
		p = octave * p + 9.2;
	}
	return value;
}
