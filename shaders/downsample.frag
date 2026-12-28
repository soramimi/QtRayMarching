#version 400
in vec2 uv;
out vec4 color;
uniform sampler2D src;

void main()
{
	vec2 d = 1.0 / vec2(textureSize(src, 0));
	vec2 e = vec2(d.x, -d.y);
	vec3 sum = texture(src, uv).rgb * 4.0;
	sum += texture(src, uv + d).rgb + texture(src, uv - d).rgb;
	sum += texture(src, uv + e).rgb + texture(src, uv - e).rgb;
	color = vec4(sum / 8.0, 1.0);
}
