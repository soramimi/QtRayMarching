vec3 sun, sunlight;
float day, twilight, night;

void atmosphere()
{
	sun = solarDirection();
	day = smoothstep(-0.16, 0.17, sun.y);
	twilight = 1.0 - smoothstep(0.091, 0.57, sun.y);
	night = 1.0 - smoothstep(-0.22, -0.03, sun.y);
	sunlight = mix(vec3(1.52, 1.42, 1.28), vec3(1.65, 0.34, 0.07), twilight) * smoothstep(-0.01, 0.13, sun.y);
}

// Optical depth approximation for Rayleigh and forward Mie scattering.
vec3 air(vec3 rd)
{
	float mu = dot(rd, sun);
	float elevation = max(rd.y, 0.0);
	float path = 1.0 / (0.14 + elevation);
	vec3 beta = vec3(0.041, 0.135, 0.41);
	vec3 rayleigh = (1.0 - exp(-beta * path)) * (0.48 + 0.32 * mu * mu);
	float horizon = exp(-elevation * 5.4);
	float g = 0.79;
	float mie = 0.018 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
	vec3 zenith = vec3(0.009, 0.042, 0.139);
	vec3 blue = rayleigh + zenith + vec3(0.32, 0.23, 0.12) * horizon;
	vec3 sunset = mix(vec3(0.013, 0.041, 0.185), vec3(0.84, 0.18, 0.066), horizon);
	sunset += vec3(1.35, 0.22, 0.008) * pow(max(mu, 0.0), 6.0) * exp(-2.4 * elevation);
	vec3 sky = mix(blue, sunset, twilight) + mie * mix(vec3(1.5, 1.2, 0.96), vec3(2.9, 0.68, 0.067), twilight);
	vec3 dark = vec3(0.0035, 0.0085, 0.035) + vec3(0.048, 0.079, 0.166) * horizon;
	return mix(dark, sky, day);
}

float starLayer(vec2 p, float radius)
{
	vec2 i = floor(p);
	float h = hash(i);
	vec2 d = fract(p) - 0.15 - 0.7 * vec2(hash(i + 9.1), hash(i + 15.9));
	return step(0.905, h) * exp(-dot(d, d) / sq(radius)) * pow(h, 27.0);
}

vec3 starlight(vec3 rd)
{
	vec2 p = rd.xz / (1.0 + rd.y);
	vec2 g = rot(0.87) * p;
	float dust = fbm(g * 9.0);
	float belt = exp(-10.0 * abs(g.x + 0.46 + dust * 0.13));
	vec3 galaxy = mix(vec3(0.029, 0.046, 0.144), vec3(0.17, 0.09, 0.11), dust) * belt * sq(dust * 1.7);
	float stars = starLayer(p * 298.0, 0.133) * 0.94 + starLayer(p * 117.0, 0.075);
	vec3 c = galaxy + vec3(0.82, 0.92, 1.0) * stars;
	float t = (time - 111.0) * 0.58;
	vec2 trail = rot(-0.41) * (p - vec2(0.35, 0.473)) - vec2(t, 0);
	c += vec3(3.7, 2.85, 1.9) * exp(-abs(trail.y) * 1050.0 + min(trail.x, 0.0) * 13.0) * step(trail.x, 0.0)
		* exp(-t * t * 5.0);

	// Layer the curtains along the viewing ray to give the ribbons depth.
	if (rd.y > 0.035) {
		vec3 aurora = vec3(0);
		for (int i = 0; i < 32; i++) {
			float h = float(i) / 32.0;
			vec2 a = rd.xz * (1.0 + h * 0.51) / (rd.y + 0.12);
			float edge
				= a.y - 1.5 - 0.26 * sin(a.x * 3.1 + wind().x * 6.0) - 0.38 * valueNoise2(a * 2.5 + wind());
			float folds = valueNoise2(vec2(a.x * 19.0 + wind().x * 5.0, 8.3));
			aurora += mix(vec3(0.025, 0.53, 0.29), vec3(0.26, 0.036, 0.67), h) * exp(-7.0 * abs(edge) - 3.5 * h)
				* (0.16 + folds * folds);
		}
		c += aurora * 0.31;
	}
	return c * smoothstep(0.035, 0.25, rd.y);
}

vec3 skyColor(vec3 rd)
{
	vec3 c = air(rd);
	vec4 cloud = textureLod(cloudMap, 0.5 + 0.5 * rd.xz / (1.0 + max(rd.y, 0.0)), 0.0);
	if (night > 0.0) c += night * starlight(rd);
	float r = length(rd - sun);
	// Thin cloud at the horizon transmits the direct solar disk.
	cloud = mix(cloud, vec4(0, 0, 0, 1), 0.62 * twilight * exp(-10.0 * r));
	c += mix(vec3(1, 0.91, 0.74), vec3(1, 0.37, 0.042), twilight)
		* (24.0 * (1.0 - smoothstep(0.019, 0.021, r)) + 4.5 * exp(-r * 44.0)) * day;
	return c * cloud.a + cloud.rgb;
}
