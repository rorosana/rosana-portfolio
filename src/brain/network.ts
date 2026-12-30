export const networkVertex = `
  attribute float fold;
  attribute float shade;
  uniform vec4 hover;
  uniform float viewportHeight;
  varying vec4 tint;
  #ifdef NODE
    attribute vec4 twinkle;
    uniform float seconds;
    const vec3 palette[4] = vec3[4](
      vec3(255.0, 45.0, 122.0),
      vec3(255.0, 90.0, 38.0),
      vec3(40.0, 173.0, 80.0),
      vec3(121.0, 32.0, 218.0)
    );
  #endif

  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    float facing = dot(normalMatrix * normal, normalize(-view.xyz));
    float exposure = smoothstep(0.13, 0.82, facing) * (1.0 - smoothstep(0.0, 0.85, fold));
    float depth = 1.0 - 0.48 * smoothstep(6.4, 9.6, -view.z);
    float proximity = 1.0 - smoothstep(0.0, 0.58, distance(position, hover.xyz));
    float glow = hover.w * proximity * exposure;
    float light = (0.54 + 0.46 * shade) * depth;

    #ifdef NODE
      float wave = 0.5 + 0.5 * sin(twinkle.x + seconds * twinkle.y);
      float pulse = twinkle.z * smoothstep(0.67, 0.99, wave) * exposure;
      float baseSize = viewportHeight * (0.014 + 0.003 * exposure + 0.002 * glow) / -view.z;
      gl_PointSize = mix(baseSize, max(7.5, 2.8 * baseSize), pulse);
      float alpha = mix(0.71 + 0.23 * glow, 1.0, pulse);
    #else
      float alpha = 0.23 + 0.065 * shade + 0.32 * glow;
    #endif

    // Apply the same visibility mask after lighting, even at peak hover.
    vec3 warm = vec3(1.0, 0.965, 0.915) * light;
    vec3 color = mix(warm, vec3(1.0), glow) * (0.58 + 0.42 * exposure);
    #ifdef NODE
      // Blend after hover lighting so peak colors keep their saturation.
      color = mix(color, palette[int(twinkle.w)] / 255.0, smoothstep(0.05, 0.78, pulse));
    #endif
    tint = vec4(color, alpha * exposure);
  }
`

export const networkFragment = `
  varying vec4 tint;

  void main() {
    gl_FragColor = tint;
    #ifdef NODE
      gl_FragColor.a *= 1.0 - smoothstep(0.19, 0.5, length(gl_PointCoord - 0.5));
    #endif
  }
`
