precision mediump float;
varying vec2 vUV;
// varying vec2 vUV2;

uniform vec4 uColor0;
uniform vec4 uColor1;
uniform sampler2D uRectMask;
uniform sampler2D uWaveIntensity;

void main() {
	float threshold = (abs(vUV.y - 0.5) * 2.0);
	float amount = texture2D(uWaveIntensity, vUV).r;
	// float blanks = mod(vWorldPos.x, 4.0) > 2.0 ? 1.0 : 0.0;
	gl_FragColor = amount >= threshold ? uColor1 : uColor0;
	// gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);

	// float alpha = texture2D(uRectMask, vUV).r;
	// gl_FragColor.a = alpha;
}
