in vec2 uv;
out vec4 color;
uniform float time;
uniform vec2 resolution;

const float PI = 3.14159265;
const float TAU = 2.0 * PI;

mat2 rot(float a)
{
	float s = sin(a), c = cos(a);
	return mat2(c, s, -s, c);
}

float hash(vec2 p)
{
	vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

float noise(vec2 p)
{
	vec2 i = floor(p), f = fract(p);
	f = f*f*(3.0 - 2.0*f);
	return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
	           mix(hash(i + vec2(0,1)), hash(i + 1.0), f.x), f.y);
}

float clouds(vec2 p)
{
	float f = 0.0, w = 0.5;
	for (int i = 0; i < 6; i++) {
		f += w * noise(p);
		p = mat2(1.6, 1.25, -1.25, 1.6) * p + 7.2;
		w *= 0.51;
	}
	return f;
}

vec3 camera(vec3 forward, float roll, float lens, vec2 jitter)
{
	vec3 f = normalize(forward);
	vec3 r = normalize(cross(vec3(0,1,0), f));
	vec2 film = rot(roll) * (((uv - 0.5) * resolution + jitter) / resolution.y);
	return normalize(lens*f + r*film.x + cross(f,r)*film.y);
}

float stars(vec2 p, float size, float density)
{
	vec2 id = floor(p);
	float h = hash(id);
	vec2 d = fract(p) - 0.13 - 0.74 * vec2(hash(id+4.6), hash(id+15.7));
	return step(1.0-density, h) * exp(-dot(d,d)/(size*size)) * (0.1 + 2.5*pow(h, 22.0));
}

// Tetrahedral samples keep edge highlights independent of the view direction.
float distanceField(vec3 p);
vec3 normalAt(vec3 p, float eps)
{
	vec2 e = vec2(1,-1) * eps;
	return normalize(e.xyy * distanceField(p + e.xyy)
	               + e.yyx * distanceField(p + e.yyx)
	               + e.yxy * distanceField(p + e.yxy)
	               + e.xxx * distanceField(p + e.xxx));
}
