#version 400
#include "common.glsl"
#include "noise.glsl"
out vec4 clouds;

// Integrate the cloud slab once for each direction of a stereographic
// sky dome. RGB stores in-scattering, alpha is the remaining transmission.
float density(vec3 p)
{
	float h = (p.y - 150.0) / 52.0;
	vec3 q = p * vec3(0.0095, 0.016, 0.0095);
	float body = 0.62 * valueNoise3(q) + 0.26 * valueNoise3(2.13 * q) + 0.12 * valueNoise3(4.6 * q);
	float profile = smoothstep(0.0, 0.17, h) * (1.0 - smoothstep(0.38, 1.0, h));
	return max(0.0, body - 0.815 + 0.33 * profile);
}

void main()
{
	vec2 u = 2.0 * uv - 1.0;
	float r = dot(u, u);
	vec3 rd = vec3(2.0 * u.x, 1.0 - r, 2.0 * u.y) / (1.0 + r);
	clouds = vec4(0, 0, 0, 1);
	if (rd.y < 0.018) return;
	vec3 sun = solarDirection();
	float dusk = 1.0 - smoothstep(0.115, 0.64, sun.y);
	float day = smoothstep(-0.16, 0.12, sun.y);
	vec3 ambient
		= mix(vec3(0.009, 0.013, 0.031), mix(vec3(0.27, 0.39, 0.56), vec3(0.138, 0.077, 0.153), dusk), day);
	vec3 light = mix(vec3(1.5, 1.43, 1.35), vec3(2.0, 0.49, 0.14), dusk) * day;
	vec3 origin = vec3(0.0, 0.0, 0.0);
	origin.xz = 195.0 * wind();
	float stepSize = 52.0 / (22.0 * rd.y);
	vec3 p = origin + rd * (150.0 / rd.y + 0.5 * stepSize);
	float transmission = 1.0;
	vec3 radiance = vec3(0);
	for (int i = 0; i < 22; i++) {
		float mass = density(p);
		if (mass > 0.0) {
			mass = max(
				0.0, mass + 0.21 * (valueNoise3(p * 0.19) - 0.58) + 0.055 * (valueNoise3(p * 0.41) - 0.6));
			float shadow = exp(-14.0 * density(p + sun * 9.0) - 5.0 * density(p + sun * 19.0));
			float scatter = 1.0 - exp(-mass * stepSize * 0.79);
			radiance += transmission * scatter * (ambient * (0.64 + (p.y - 150.0) * 0.016) + light * shadow);
			transmission *= 1.0 - scatter;
			if (transmission < 0.015) break;
		}
		p += rd * stepSize;
	}
	clouds = mix(clouds, vec4(radiance, transmission), smoothstep(0.025, 0.24, rd.y));
}
