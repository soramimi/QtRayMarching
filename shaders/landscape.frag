#version 400
#include "common.glsl"
#include "noise.glsl"
#include "camera.glsl"
uniform sampler2D groundMap;
uniform sampler2D cloudMap;
uniform int quality;
out vec4 color;

vec2 terrain(vec2 p) { return textureLod(groundMap, 0.5 + p / mapSize, 0.0).rg; }

#include "atmosphere.glsl"
#include "vegetation.glsl"
#include "lighting.glsl"
#include "water.glsl"

vec4 render(vec3 ro, vec3 rd)
{
	float waterT = rd.y < 0.0 ? -ro.y / rd.y : 800.0;
	Hit hit = trace(ro, rd, min(800.0, waterT), false);
	vec3 c;
	// When a step straddles the shore the ground wins over the water plane.
	if (hit.type == 0.0 && waterT < 510.0 && terrain(ro.xz + waterT * rd.xz).x >= 0.0) hit.type = 1.0;
	if (hit.type != 0.0) {
		c = surface(ro + rd * hit.t, rd, hit);
		c = haze(c, ro, rd, hit.t);
	} else if (waterT < 510.0) {
		c = lake(ro + waterT * rd, rd, waterT);
		c = haze(c, ro, rd, waterT);
	} else {
		c = skyColor(rd);
		return vec4(c, day);
	}
	return vec4(valleyClouds(c, ro, rd, hit.t), 0.0);
}

void main()
{
	atmosphere();
	vec3 ro = eyePath().xyz;

	vec2 film = (uv - 0.5) * resolution / resolution.y;
	mat3 basis = cameraBasis();
	// Subpixel sampling stabilizes fine branches and moving reflections.
	int samples = quality == 1 ? 4 : 2;
	const vec2 grid[4]
		= vec2[](vec2(0.125, 0.375), vec2(-0.125, -0.375), vec2(0.375, -0.125), vec2(-0.375, 0.125));
	color = vec4(0);
	for (int i = 0; i < samples; i++) {
		vec2 delta = samples == 2 ? vec2(0.25, -0.25) * (2.0 * float(i) - 1.0) : grid[i];
		color += render(ro, basis * normalize(vec3(film + delta / resolution.y, lens())));
	}
	color /= float(samples);
}
