#version 400
#include "common.glsl"
#include "camera.glsl"
out vec4 color;
uniform sampler2D layers[6];

vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main()
{
	vec3 c = texture(layers[0], uv).rgb;
	vec3 bloom = 0.04 * texture(layers[1], uv).rgb + 0.05 * texture(layers[2], uv).rgb
		+ 0.06 * texture(layers[3], uv).rgb + 0.07 * texture(layers[4], uv).rgb
		+ 0.11 * texture(layers[5], uv).rgb;
	vec3 sun = transpose(cameraBasis()) * solarDirection();
	if (sun.z > 0.5) {
		vec2 delta = 0.5 + lens() * sun.xy / sun.z * resolution.y / resolution - uv;
		float rays = 0.0;
		for (int i = 0; i < 40; i++)
			rays += texture(layers[0], uv + delta * (float(i) * 0.0235)).a;
		c += vec3(1.0, 0.55, 0.19) * exp(-length(delta) * 5.0) * rays * 0.0042;
	}
	vec2 p = uv - 0.5;
	c = (c * 0.84 + bloom * 0.56) * (1.0 - 0.85 * dot(p, p));
	c = pow(film(c), vec3(0.4545));
	c = mix(c, c * c * (3.0 - 2.0 * c), 0.22 * smoothstep(-0.15, 0.19, solarDirection().y));
	float dither = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.005837))));
	color = vec4(c + (dither - 0.5) / 255.0, 1.0);
}
