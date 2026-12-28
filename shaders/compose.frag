#version 400
in vec2 uv;
out vec4 color;
uniform sampler2D layers[6];
uniform float time;

vec3 film(vec3 x)
{
	return clamp((x * (2.51*x + 0.03)) / (x * (2.43*x + 0.59) + 0.14), 0.0, 1.0);
}

vec3 soft(sampler2D img)
{
	vec2 d = 0.63 / vec2(textureSize(img, 0));
	vec2 e = vec2(d.x, -d.y);
	return 0.25*(texture(img,uv+d)+texture(img,uv-d)+texture(img,uv+e)+texture(img,uv-e)).rgb;
}

void main()
{
	vec2 p = uv - 0.5;
	vec2 shift = 0.002 * p * dot(p,p);
	vec3 hdr = texture(layers[0], uv).rgb;
	hdr.r = texture(layers[0], uv + shift).r;
	hdr.b = texture(layers[0], uv - shift).b;
	float rush = smoothstep(17.0,24.0,time)*(1.0-smoothstep(26.0,32.0,time))
	           + smoothstep(62.0,71.0,time);
	if (rush > 0.0) {
		vec3 streak = vec3(0.0);
		for (int i=1; i<=6; ++i)
			streak += texture(layers[0], uv-0.007*rush*float(i)*p).rgb;
		hdr = mix(hdr,streak/6.0,rush*0.52);
	}
	vec3 bloom = 0.07 * texture(layers[1], uv).rgb
	           + 0.09 * soft(layers[2])
	           + 0.11 * soft(layers[3])
	           + 0.15 * soft(layers[4])
	           + 0.22 * soft(layers[5]);
	hdr = 0.86 * hdr + 0.68 * bloom;
	hdr *= 1.0 - 1.45 * dot(p,p);
	vec3 rgb = pow(film(hdr), vec3(0.4545));
	float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.005837)) + floor(time*24.0)*0.017));
	rgb += (grain - 0.5) * 0.026;
	rgb = mix(rgb, vec3(0.96, 0.99, 1.0), 1.0 - smoothstep(0.02, 0.94, abs(time - 45.0)));
	rgb *= smoothstep(0.0, 1.6, time) * (1.0 - smoothstep(69.5, 72.0, time));
	color = vec4(rgb, 1.0);
}
