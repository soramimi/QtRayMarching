// Keys every five seconds: x, altitude, z, yaw. The duplicated
// neighbourhood at the wrap gives the flight a continuous velocity.
// clang-format off
const vec4 path[24] = vec4[](
	vec4(  0,  1.2, -92, 0.04),
	vec4( -3,  1.1, -83, 0.06),
	vec4( -8,  1.5, -69, 0.09),
	vec4(-17,  2.2, -48, 0.13),
	vec4(-33,  3.0, -26, 0.04),
	vec4(-54,  6.2,  -8,-0.12),
	vec4(-67, 11.5,  18, 0.22),
	vec4(-64, 16.0,  49, 0.74),
	vec4(-42, 25.0,  87, 0.57),
	vec4(-11, 37.0, 120, 0.02),
	vec4( 32, 42.0, 150,-0.42),
	vec4( 89, 83.0, 143,-0.95),
	vec4(138,128.0, 110,-1.52),
	vec4(152,151.0,  63,-1.98),
	vec4(131,111.0,  30,-2.21),
	vec4( 93, 76.0,  22,-2.42),
	vec4( 54, 41.0,  37,-2.71),
	vec4( 25, 17.0,  48,-2.96),
	vec4(  9,  5.2,  40,-3.08),
	vec4(  2,  1.8,  16,-3.32),
	vec4( -7,  1.5, -21,-3.81),
	vec4( -8,  2.0, -56,-4.62),
	vec4(  0,  2.4, -85,-5.52),
	vec4(  3,  1.8,-95,-6.10)
);
// clang-format on

vec4 key(int index)
{
	vec4 k = path[(index + 24) % 24];
	if (index < 0) k.w += TAU;
	if (index >= 24) k.w -= TAU;
	return k;
}

vec4 eyePath()
{
	float t = time / 5.0;
	int i = int(t);
	float u = fract(t);
	vec4 a = key(i - 1), b = key(i), c = key(i + 1), d = key(i + 2);
	return b + 0.5 * u * (c - a + u * (2.0 * a - 5.0 * b + 4.0 * c - d + u * (3.0 * (b - c) + d - a)));
}

mat3 cameraBasis()
{
	float yaw = eyePath().w;
	float pitch = 0.074 - 0.163 * smoothstep(20.0, 35.0, time) + 0.19 * smoothstep(38.0, 49.0, time)
		- 0.46 * smoothstep(49.0, 63.0, time) + 0.447 * smoothstep(64.0, 89.0, time)
		+ 0.24 * smoothstep(98.0, 110.0, time) - 0.254 * smoothstep(110.0, 120.0, time);
	float bank = 0.078 * sin((time - 34.0) * 0.21) * smoothstep(20.0, 35.0, time)
		* (1.0 - smoothstep(70.0, 85.0, time));
	vec3 right = vec3(cos(yaw), 0, -sin(yaw));
	vec3 f = vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
	vec3 up = cross(f, right);
	return mat3(right * cos(bank) + up * sin(bank), up * cos(bank) - right * sin(bank), f);
}

float lens() { return 1.045 - 0.31 * smoothstep(20.0, 53.0, time) + 0.31 * smoothstep(70.0, 91.0, time); }
