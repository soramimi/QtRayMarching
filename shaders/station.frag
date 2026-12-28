#version 400
#include "common.glsl"

const vec3 ice = vec3(0.09, 0.63, 1.0);
const vec3 fire = vec3(1.0, 0.20, 0.023);
const vec3 sun = vec3(0.42, 0.33, 0.845);
const vec3 core = vec3(0,0,96);
bool throughGate;

float box(vec3 p, vec3 b)
{
	vec3 d = abs(p) - b;
	return min(max(d.x, max(d.y, d.z)), 0.0) + length(max(d, 0.0));
}

float band(vec2 p, vec2 b)
{
	vec2 d = abs(p) - b;
	return max(d.x, d.y);
}

vec2 sector(vec2 p, float copies)
{
	float a = TAU / copies;
	float angle = a * floor(atan(p.y,p.x)/a + 0.5);
	return rot(-angle) * p;
}

vec2 nearer(vec2 a, vec2 b)
{
	return a.x < b.x ? a : b;
}

// Each pair stores the distance and a material (steel, amber, cyan, bronze).
vec2 halo(vec3 p, float radius, float w, float phase)
{
	vec2 q = vec2(length(p.xy) - radius, p.z);
	float rail = band(q, vec2(w, w*0.48));
	float strip = band(q + vec2(w,0), vec2(0.032, w*0.52));
	vec2 s = sector(rot(phase)*p.xy, 32.0);
	float vane = box(vec3(s.x-radius,s.y,p.z), vec3(w*1.41, radius*0.067, w*0.79)) - 0.025;
	float lamp = box(vec3(s.x-radius,abs(s.y)-radius*0.052,p.z),vec3(w*1.1,0.027,w*0.85));
	return nearer(vec2(min(rail,vane), 0), nearer(vec2(strip,2),vec2(lamp,1)));
}

vec2 citadel(vec3 p)
{
	p.z += 2.5;
	vec3 h = p;
	h.yz = rot(0.42 + 0.19*sin(time*0.26))*h.yz;
	vec2 hit = halo(h, 13.3, 0.32, time*0.069);
	h = p;
	h.xz = rot(-0.39 + time*0.021)*h.xz;
	h.xy = rot(0.55)*h.xy;
	hit = nearer(hit, halo(h, 10.8, 0.53, -time*0.092));
	p.xy = rot(0.24 + 0.048*time)*p.xy;
	vec2 wing = sector(p.xy, 8.0);
	float blade = box(vec3(wing.x-12.0,wing.y,p.z),vec3(3.18,0.61,0.5))-0.048;
	float rod = box(vec3(wing.x-13.0,abs(wing.y)-0.83,p.z),vec3(3.32,0.061,0.14));
	float beacon = box(vec3(wing.x-15.12,wing.y,p.z),vec3(0.05,0.64,0.55));
	hit = nearer(hit,nearer(vec2(min(blade,rod),0),vec2(beacon,2)));
	vec3 q = abs(p);
	if (q.x < q.y) q.xy = q.yx;
	float slab = box(q-vec3(6.25,3.88,0), vec3(2.51,3.71,2.28)) - 0.12;
	float spire = box(q-vec3(7.0,1.1,0),vec3(2.65,0.74,2.78)) - 0.045;
	float fin = box(q-vec3(6.15,5.21,0),vec3(1.65,1.9,3.91)) - 0.06;
	float gap = abs(mod(q.y,1.22)-0.61);
	float ribs = box(vec3(q.x-6.1,gap,q.z-2.42),vec3(1.95,0.48,0.54));
	float hull = min(min(slab,spire),min(fin,ribs));
	hit = nearer(hit, vec2(hull,0));
	float seam = box(q-vec3(7.4,0,0), vec3(1.14,0.048,2.45));
	hit = nearer(hit,vec2(seam,1));
	// Entrance at z = -6.2.
	hit = nearer(hit, halo(vec3(p.xy, p.z+3.0), 3.85, 0.78, -0.27*time));
	hit = nearer(hit, vec2(band(vec2(length(p.xy)-3.62,p.z),vec2(0.45,2.95)),3));
	return hit;
}

vec2 conduit(vec3 p)
{
	float z = clamp(round(p.z/5.0), 0.0, 16.0);
	p.z -= 5.0*z;
	float r = length(p.xy);
	float a = z*0.34 + sin(time*0.4+z)*0.24;
	vec2 s = sector(rot(a)*p.xy, 12.0);
	float hull = band(vec2(r-5.23,p.z),vec2(0.3,2.5));
	float rim = band(vec2(r-3.94,p.z),vec2(0.42,0.32));
	float rib = box(vec3(s.x-4.1,s.y,p.z),vec3(0.89,0.35,0.63))-0.08;
	vec2 hit = vec2(min(hull,min(rim,rib)),0);
	float lamp = box(vec3(s.x-3.14,s.y,p.z),vec3(0.068,0.112,0.34));
	float tracer = band(vec2(r-3.55, abs(p.z)-0.25),vec2(0.052,0.044));
	hit = nearer(hit,vec2(lamp,1));
	hit = nearer(hit,vec2(tracer,2));
	s = sector(p.xy, 8.0);
	float tube = length(vec2(s.x-4.45,s.y))-0.28;
	float cable = length(vec2(s.x-4.4, abs(s.y)-0.53))-0.046;
	hit = nearer(hit,vec2(max(tube,abs(p.z)-2.5),3));
	return nearer(hit,vec2(max(cable,abs(p.z)-2.5),2));
}

vec2 machinery(vec3 p)
{
	vec2 d = vec2(1000,0);
	if (time < 20.0 && p.z < 10.0)
		d = citadel(p);
	if (p.z < 83.0 && (p.z < 2.5 || throughGate))
		d = nearer(d,conduit(p));
	if (p.z > 64.0 && throughGate) {
		vec3 h = p-core;
		h.yz = rot(0.6*sin(time*0.62))*h.yz;
		d = nearer(d,halo(h,7.9,0.31,time*0.11));
		h.xz = rot(1.04*sin(time*0.42))*h.xz;
		d = nearer(d,halo(h,5.85,0.32,-time*0.41));
		h.xy = rot(1.8)*h.xy;
		h.yz = rot(0.88)*h.yz;
		d = nearer(d,halo(h,4.84,0.15,time*0.17));
	}
	return d;
}

float distanceField(vec3 p)
{
	return machinery(p).x;
}

vec3 sky(vec3 rd)
{
	vec2 st = rd.xy / max(0.25,rd.z);
	vec2 u = rot(0.38)*st;
	float nebula = clouds(u*3.1+1.7);
	float dust = clouds(u*8.0 + 2.5*nebula);
	float belt = exp(-abs(u.y-0.35+0.55*(nebula-0.5))*4.0);
	vec3 c = vec3(0.001,0.003,0.009);
	c += mix(vec3(0.011,0.09,0.21),vec3(0.51,0.17,0.039),smoothstep(0.35,1.0,u.x))
	     * belt * (0.12+4.0*dust*dust) * smoothstep(0.24,0.79,nebula);
	c += vec3(0.61,0.83,1.0)*(stars(st*128.0,0.115,0.105)+stars(st*48.0,0.06,0.052));
	vec3 delta = rd - normalize(sun);
	float r = length(delta);
	c += vec3(1,0.65,0.29)*(0.002/(0.0008+r*r)+24.0*exp(-r*125.0));
	c += vec3(1,0.44,0.19)*exp(-abs(delta.y)*390.0-abs(delta.x)*6.0);
	return c;
}

// Hull plating, recessed seams and banks of lit windows in world units.
vec3 alloy(vec3 p, vec3 n, vec3 rd, float mat, float footprint)
{
	vec3 an = abs(n);
	vec2 st = an.z > max(an.x,an.y) ? p.xy : (an.y > an.x ? p.xz : p.zy);
	float patina = 0.0, lights = 0.0;
	float panel = 1.0;
	for (int i=0; i<2; i++) {
		vec2 grid = st * vec2(0.86,1.64);
		grid.x += floor(grid.y)*0.37;
		float id = hash(floor(grid));
		float fade = 1.0 - smoothstep(0.04,0.19,footprint);
		footprint *= 2.84;
		vec2 gap = abs(fract(grid)-0.5);
		panel *= 1.0 - fade*(0.64 - 0.16*float(i))*smoothstep(0.425,0.498,max(gap.x,gap.y));
		patina += (id - 0.5)*0.46;
		lights += fade*step(0.943,id) * (1.0-smoothstep(0.05,0.14,gap.y)) * step(gap.x,0.31);
		st *= mat2(0,-2.84,2.84,0);
	}
	vec3 v = reflect(rd,n);
	float fresnel = pow(1.0-clamp(dot(-rd,n),0.0,1.0),4.0);
	float ao = clamp(distanceField(p+n*0.28) / 0.28,0.08,1.0)
	         * clamp(0.4 + distanceField(p+n*1.1)*0.6,0.25,1.0);
	vec3 l = normalize(vec3(-0.54,0.75,-0.44));
	vec3 base = mat > 2.5 ? vec3(0.19,0.057,0.023) : vec3(0.135,0.208,0.31);
	vec3 diff = base*(0.08 + 0.59*max(0.0,dot(n,l)) + 0.31*max(0.0,-n.y));
	vec3 spec = vec3(0.36,0.68,1.0)*(pow(max(0.0,dot(v,l)),24.0)+0.35*fresnel);
	spec += vec3(1.0,0.51,0.23)*(1.9*pow(max(0.0,dot(v,sun)),16.0)+0.6*max(dot(n,sun),0.0));
	float tunnel = smoothstep(-4.0,1.0,p.z)*(1.0-smoothstep(80.0,85.0,p.z));
	float pulse = pow(0.5+0.5*cos(p.z*1.2566-5.0*time),4.0);
	spec *= 0.55;
	spec += tunnel*(0.009+0.35*pulse)*ice*(0.2+pow(1.0-abs(v.y),6.0));
	spec += fire*max(0.0, dot(n,normalize(core-p)))*smoothstep(83.0,92.0,p.z)*0.6;
	vec3 c = (diff*0.54 + spec) * (0.87 + patina) * panel * ao;
	c += mix(fire,ice,step(0.55,hash(floor(st*0.24)))) * lights * 0.77;
	if (mat == 1.0) c += fire * (3.0+2.0*pulse);
	if (mat == 2.0) c += ice * (1.3+2.0*pulse);
	return c;
}

// Tilted plasma disk with two lensed images around the photon ring.
vec3 singularity(vec3 ro, vec3 rd, vec3 bg)
{
	vec3 axis = normalize(core-ro);
	vec3 right = normalize(cross(vec3(0,1,0),axis));
	vec2 p = vec2(dot(rd,right),dot(rd,cross(axis,right))) * length(core-ro);
	p = rot(-0.29+0.16*sin(0.63*time))*p;
	float r = length(p);
	float collapse = smoothstep(42.4,44.9,time);
	float aperture = 1.34 * (1.0 - 0.98*collapse);
	float x = r-aperture;
	float arc = (aperture+0.17)*exp(-0.66*p.x*p.x);
	float y = abs(p.y) - arc;
	vec2 disk = vec2(p.x, y*4.8);
	float d = length(disk);
	float spiral = atan(disk.y,disk.x) + d*0.84 - 2.4*time;
	float gas = clouds(vec2(3.8*d,2.1*sin(spiral))*2.1 + 0.34*time);
	float bandLight = exp(-abs(y)*4.6 - abs(p.x)*0.44);
	float ring = exp(-abs(x)*13.0);
	float plasma = (0.1 + 3.5*gas*gas)*bandLight*4.8 + 1.45*ring;
	vec3 c = bg + vec3(0.44,0.081,0.022)*exp(-abs(x)*0.72);
	c += mix(fire,vec3(1.0,0.66,0.23),gas*gas) * plasma;
	c += vec3(1.0,0.73,0.4)*6.0*exp(-abs(x)*86.0);
	c += fire * exp(-abs(p.y)*38.0-abs(p.x)*0.38)*2.2;
	c += ice*collapse*0.48/(0.016+r*r);
	return mix(vec3(0.0004,0.0,0.002),c,smoothstep(-0.04,0.006,x));
}

void flight(out vec3 ro, out vec3 rd, vec2 jitter)
{
	float t = time;
	float u = clamp(t/16.0,0.0,1.0);
	float cruise = clamp((t-16.0)/16.0,0.0,1.0);
	float arrival = max(0.0,t-32.0);
	float z = -36.0 + 22.0*u + 14.0*u*u;
	z += 50.0*cruise + 90.0*cruise*cruise - 60.0*cruise*cruise*cruise;
	z += 7.0*(1.0-exp(-0.45*arrival)) + 8.3*pow(arrival/13.0,5.0);
	float orbit = 1.0-smoothstep(0.0,15.4,t);
	float bank = smoothstep(12.0,19.0,t)*(1.0-smoothstep(29.0,34.0,t));
	vec2 sway = vec2(1.06*sin(t*0.72),0.84*cos(t*0.87));
	vec2 arc = 3.3*vec2(sin(arrival*0.56),0.63*cos(arrival*0.56));
	arc *= smoothstep(0.0,3.0,arrival)*(1.0-smoothstep(8.0,12.5,arrival));
	ro = vec3(vec2(-21.0,12.5)*orbit + sway*bank + arc,z);
	vec3 f = mix(normalize(vec3(-ro.xy, -3.0-z)),vec3(-0.12*sway*bank,1.0),smoothstep(9.5,13.8,t));
	f = mix(f,normalize(core-ro),smoothstep(30.5,33.0,t));
	float roll = 0.22*cos(t*0.29) + bank*0.45*sin(t*0.54)+TAU*smoothstep(0.0,1.0,cruise);
	rd = camera(f,roll,0.94-0.29*bank+0.2*sin(0.26*t),jitter);
}

// Sparse motes on staggered depth planes. Test against the ray hit so
// particles behind solid objects are always hidden.
vec3 dustField(vec3 ro, vec3 rd, float limit)
{
	vec3 light = vec3(0);
	for (int i=1; i<=7; ++i) {
		float z = floor(ro.z) + float(i);
		float d = (z-ro.z)/max(0.001, rd.z);
		if (d > limit) break;
		vec2 q = (ro.xy + rd.xy*d)*0.73;
		q += vec2(0.064*time,0.023*time);
		vec2 id = floor(q) + z*15.32;
		vec2 offset = fract(q)-0.12-0.76*vec2(hash(id),hash(id+7.1));
		float h = hash(id+2.9);
		float r = length(offset)/(0.002+0.0012*d+0.004*h*h);
		float intensity = exp(-r*r) + 0.018/(0.04+r*r);
		float fade = smoothstep(0.26,1.4,d)*(1.0-smoothstep(4.0,7.0,d));
		light += mix(ice,fire,h)*intensity*fade*h*2.5;
	}
	return light;
}

vec3 render(vec2 jitter)
{
	vec3 ro,rd;
	flight(ro,rd,jitter);
	// The aperture is a portal. Only rays crossing its mouth see the long interior.
	throughGate = ro.z >= 2.5 || length(ro.xy + rd.xy*((2.5-ro.z)/max(rd.z,0.001))) < 5.2;
	float travel = 0.03;

	vec3 glow = vec3(0);
	vec2 hit;
	float eps;
	bool surface = false;
	for (int i=0; i<120; ++i) {
		vec3 p = ro+rd*travel;
		hit = machinery(p);
		eps = max(0.00075, travel*0.42/resolution.y);
		if (hit.x < eps) {
			surface = true;
			break;
		}
		if (hit.y == 1.0 || hit.y == 2.0)
			glow += (hit.y == 1.0 ? fire : ice)*0.018*exp(-hit.x*6.0);
		if ((!throughGate && p.z > 10.0) || p.z > 105.0 || travel > 140.0 || (p.z < 0.0 && length(p.xy)>45.0)) break;
		travel += hit.x;
	}
	vec3 p = ro + travel*rd;
	vec3 c;
	if (surface) {
		vec3 n = normalAt(p,eps*1.6);
		c = alloy(p,n,rd,hit.y,eps);
		float fog = 1.0-exp(-travel*mix(0.0028,0.03,smoothstep(-8.0,0.0,ro.z)));
		c = mix(c,vec3(0.004,0.032,0.069),fog);
	} else {
		c = sky(rd);
	}
	if (throughGate && dot(rd,core-ro)>0.0 && (!surface || travel > length(core-ro)))
		c = singularity(ro,rd,c + glow);
	else
		c += glow;
	return c + dustField(ro,rd,travel);
}

void main()
{
	vec2 jitter = vec2(0.25,0.25);
	color = vec4(0.5*(render(jitter)+render(-jitter)),1);
}
