#version 400
#include "common.glsl"

float phase;
mat2 fold, spin;
float twist;

// A dihedral fold creates ten mirrored facets. Subdivide each with a
// rotating kaleidoscopic IFS; keep the closest edge as an orbit trap.
vec2 crystal(vec3 p)
{
	float radius = length(p.xy);
	float wedge = PI/5.0;
	float a = atan(p.y,p.x) + twist*sin(p.z*0.48+phase*0.24);
	a = abs(mod(a+wedge, 2.0*wedge)-wedge);
	vec3 q = vec3(radius*vec2(cos(a),sin(a)),abs(mod(p.z,4.0)-2.0));
	q.x -= 2.78;
	q.y -= 0.23;
	q.z -= 1.12;
	float trap = 2.0;
	float scale = 1.0;
	for (int i=0; i<4; ++i) {
		q.xy = spin * q.xy;
		q = abs(q);
		if (q.x < q.y) q.xy = q.yx;
		if (q.x < q.z) q.xz = q.zx;
		if (q.y < q.z) q.zy = q.yz;
		q = q*2.08 - vec3(1.25,0.74,0.29);
		q.yz = fold*q.yz;
		scale *= 2.08;
		trap = min(trap,abs(q.z));
	}
	vec3 delta = abs(q)-vec3(1.24,0.93,0.62);
	float d = length(max(delta,0.0))+min(max(delta.x,max(delta.y,delta.z)),0.0)-0.11;
	return vec2(d/scale,trap);
}

float distanceField(vec3 p)
{
	return crystal(p).x;
}

vec3 render(vec2 jitter)
{
	phase = time-45.0;
	fold = rot(0.62+0.58*sin(phase*0.38));
	spin = rot(0.98*sin(phase*0.23));
	twist = 0.34 + 0.24*cos(phase*0.35);
	float run = smoothstep(14.0,25.0,phase);
	float z = 0.84*phase + 0.018*phase*phase + 0.06*pow(max(0.0,phase-18.0),2.0);
	vec2 offset = vec2(sin(phase*0.51),cos(phase*0.53))*0.53*(1.0-run);
	vec3 ro = vec3(offset,z);
	vec3 rd = camera(vec3(-offset*0.52,1),0.19*phase + 0.35*sin(phase*0.53),0.74-0.2*run,jitter);
	float travel = 0.04;
	float energy = 0.0;
	vec2 data;
	float eps;
	bool surface = false;
	for (int i=0; i<120; ++i) {
		data = crystal(ro + rd*travel);
		eps = max(0.00062,travel*0.57/resolution.y);
		if (data.x < eps) {
			surface = true;
			break;
		}
		energy += 0.012*exp(-data.x*24.0);
		travel += 0.73*data.x;
		if (travel > 24.0) break;
	}
	vec3 p = ro + rd*travel;
	vec3 gold = vec3(1,0.32,0.035);
	vec3 aqua = vec3(0.004,0.76,1.0);
	vec3 violet = vec3(0.39,0.009,0.94);
	float cycle = 0.5+0.5*cos(phase*0.41 + 0.63*p.z);
	vec3 tint = mix(violet,aqua,cycle);
	vec3 c = vec3(0.0);
	if (surface) {
		vec3 n = normalAt(p,eps);
		vec3 r = reflect(rd,n);
		float rim = pow(1.0-clamp(dot(n,-rd),0.0,1.0),3.0);
		float ao = clamp(0.04+distanceField(p+0.13*n)*7.3,0.1,1.0);
		vec3 l = normalize(vec3(-p.xy,0.71));
		float spec = max(dot(l,r),0.0);
		float filament = exp(-data.y*42.0);
		vec3 stone = mix(tint, vec3(0.19,0.13,0.36),smoothstep(0.12,0.28,data.y));
		float vein = exp(-abs(data.y-0.33)*52.0);
		c += gold*vein*(0.22 + 1.4*rim);
		c += stone*(0.009+0.09*max(dot(l,n),0.0)+0.26*rim)*ao;
		c += vec3(1.0,0.85,0.74)*pow(spec,32.0)*0.64*ao;
		c += mix(gold,tint,cycle)*filament*(0.75+2.0*cycle)*ao;
	}
	c += tint * (0.002+energy*energy*0.046);
	vec3 fog = mix(aqua, gold, 0.5+0.5*sin(phase*0.43));
	c = mix(c,fog*0.036,1.0-exp(-0.004*travel*travel));
	c += fog*0.0024/(0.0007+dot(rd.xy,rd.xy));
	if (!surface) c += stars(rd.xy*81.0,0.079,0.10)*tint;
	return c;
}

void main()
{
	// Rotated grid supersampling for the fine, moving filaments.
	vec2 a = vec2(0.125,0.375);
	vec2 b = vec2(-0.375,0.125);
	color = vec4(0.25*(render(a)+render(-a)+render(b)+render(-b)),1);
}
