#version 400
#include "common.glsl"
#include "noise.glsl"

out vec2 heightAndForest;

float ridges(vec2 p)
{
	float weight = 0.52, sum = 0.0, erosion = 1.0;
	for (int i = 0; i < 9; i++) {
		float ridge = 1.0 - abs(2.0 * valueNoise2(p) - 1.0);
		sum += weight * ridge * erosion;
		erosion = mix(0.4, 1.0, ridge);
		p = octave * p + vec2(1.82, 9.12);
		weight *= 0.525;
	}
	return sum;
}

float peak(vec2 p, vec2 center, vec2 slope, float height)
{
	vec2 d = abs((p - center) * slope);
	return height - max(d.x, d.y) - 0.42 * min(d.x, d.y);
}

void main()
{
	vec2 p = (uv - 0.5) * mapSize;
	vec2 warp = vec2(fbm(p * 0.023 + 71.3), fbm(p * 0.021 + 17.6)) - 0.5;
	vec2 q = p + warp * 16.0;
	float ridge = ridges(q * 0.0115 + 35.3);
	// A glacial basin, a winding inlet, and an eroded ring of high summits.
	float shore = (length(q * vec2(1, 0.48)) - 64.0) + 7.0 * sin(0.062 * p.y + 0.5);
	float creek = abs(p.x - 12.0 * sin(p.y * 0.094) - 4.0 * sin(p.y * 0.27) + warp.x * 4.0) - 3.3;
	shore = min(shore, max(creek, abs(p.y - 138.0) - 51.0));
	float hills = min(62.0, max(0.0, shore)) * (0.105 + 0.28 * ridge);
	float basin = 0.235 * min(0.0, shore) + hills;
	basin += smoothstep(-7.0, 14.0, shore) * ((ridge - 0.5) * 4.5 + (valueNoise2(p * 0.65) - 0.5) * 0.46);
	float mass = peak(q, vec2(-38, 229), vec2(0.89, 0.73), 93.0);
	mass = max(mass, peak(q, vec2(-67, 217), vec2(1.12, 0.66), 83.0));
	mass = max(mass, peak(q, vec2(-21, 205), vec2(1.12, 0.76), 68.0));
	mass = max(mass, peak(q, vec2(13, 244), vec2(1.05, 0.72), 68.0));
	mass = max(mass, peak(q, vec2(164, 125), vec2(0.93, 0.53), 66.0));
	mass = max(mass, peak(q, vec2(-182, 73), vec2(0.72, 0.51), 80.0));
	mass = max(mass, peak(q, vec2(1, -245), vec2(1.04, 0.78), 73.0));
	mass = max(mass, peak(q, vec2(-113, -197), vec2(0.77, 0.54), 66.0));
	mass = max(mass, peak(q, vec2(108, 138), vec2(0.99, 1.07), 78.0));
	mass = max(mass, peak(q, vec2(122, 115), vec2(0.86, 0.87), 70.0));
	mass = max(mass, peak(q, vec2(89, 167), vec2(1.33, 0.93), 77.0));
	mass = max(mass, peak(q, vec2(68, 182), vec2(1.06, 1.14), 72.0));
	float farRange = 65.0 * ridge + fbm(p * 0.009) * 48.0 - 12.0;
	farRange += 19.0 * sin(0.029 * q.x + 0.036 * q.y);
	float relief = 43.0 * (ridge - 0.53) + 3.6 * (fbm(q * 0.17) - 0.5);
	// Break the planar slopes into directional gullies and shoulders.
	float gullies = ridges(q * vec2(0.058, 0.019) + 8.9);
	relief += 11.0 * (gullies - 0.50);
	float high = max(mass + relief, farRange * smoothstep(191.0, 340.0, length(p)));
	float h = mix(basin, max(basin, high), smoothstep(9.0, 56.0, shore));
	h += smoothstep(2.0, 29.0, shore) * 7.0 * (fbm(p * 0.045) - 0.42);
	h += (valueNoise2(p * 1.75) - 0.5) * 0.14;
	h = mix(h, min(h, 0.26 * creek),
		smoothstep(99.0, 121.0, p.y) * (1.0 - smoothstep(163.0, 188.0, p.y))
			* (1.0 - smoothstep(2.0, 16.0, creek)));
	float grove = fbm(p * 0.08 + 12.3) * 0.64 + valueNoise2(p * 0.58) * 0.36;
	float trees = smoothstep(0.23, 0.51, grove) * smoothstep(0.04, 0.7, h)
		* (1.0 - smoothstep(20.0, 36.0, h + grove * 5.0));
	heightAndForest = vec2(h, trees);
}
