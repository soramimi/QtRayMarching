in vec2 uv;
uniform float time;
uniform vec2 resolution;
const float PI = 3.14159265;
const float TAU = 2.0 * PI;
const float mapSize = 1024.0;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
mat2 rot(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

// One solar arc per loop. The wind also returns to its starting position.
vec2 wind()
{
	float a = time * TAU / 120.0;
	return vec2(sin(a), 1.0 - cos(a));
}

vec3 solarDirection()
{
	float angle = (mix(time - 54.0, 174.0 - time, smoothstep(107.0, 119.0, time))) * PI / 94.0;
	float elevation = 0.92 * cos(angle);
	float bearing = 0.365 - 3.84 * smoothstep(13.0, 95.0, time) * (1.0 - smoothstep(102.0, 118.0, time));
	return vec3(sin(bearing) * cos(elevation), sin(elevation), cos(bearing) * cos(elevation));
}
