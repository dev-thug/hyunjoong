"use client";

import { useEffect, useRef, useState } from "react";
import { LIQUID_BACKGROUND } from "@/constants";
import {
  getLiquidBackgroundCanvasSize,
  shouldRenderLiquidBackgroundFrame,
  shouldRenderStaticLiquidBackgroundFrame,
} from "@/lib/liquid-background-policy";

/**
 * WebGL 기반 유체 배경 애니메이션 컴포넌트
 */
const LiquidBackground = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [contextVersion, setContextVersion] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl");
    if (!gl) return;

    let animationFrameId = 0;
    let resizeFrameId = 0;
    let lastFrameTimestamp: number | null = null;
    let contextLost = false;

    const mouse = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5 };

    const vertexShaderSource = `
      attribute vec2 position;
      void main() {
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `;

    const fragmentShaderSource = `
      precision mediump float;
      uniform float u_time;
      uniform vec2 u_resolution;
      uniform vec2 u_mouse;

      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

      float snoise(vec2 v) {
        const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
        vec2 i  = floor(v + dot(v, C.yy) );
        vec2 x0 = v - i + dot(i, C.xx);
        vec2 i1;
        i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        vec4 x12 = x0.xyxy + C.xxzz;
        x12.xy -= i1;
        i = mod289(i);
        vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
        vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
        m = m*m ;
        m = m*m ;
        vec3 x = 2.0 * fract(p * C.www) - 1.0;
        vec3 h = abs(x) - 0.5;
        vec3 ox = floor(x + 0.5);
        vec3 a0 = x - ox;
        m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
        vec3 g;
        g.x  = a0.x  * x0.x  + h.x  * x0.y;
        g.yz = a0.yz * x12.xz + h.yz * x12.yw;
        return 130.0 * dot(m, g);
      }

      void main() {
        vec2 st = gl_FragCoord.xy / u_resolution.xy;
        st.x *= u_resolution.x / u_resolution.y;

        vec2 mouseEffect = (u_mouse - 0.5) * ${LIQUID_BACKGROUND.MOUSE_EFFECT_STRENGTH};

        float n1 = snoise(vec2(st.x * 1.5 + u_time * 0.05 + mouseEffect.x, st.y * 1.5 - u_time * 0.02));
        float n2 = snoise(vec2(st.x * 3.0 - u_time * 0.02, st.y * 3.0 + u_time * 0.05 + mouseEffect.y));
        float n3 = snoise(vec2(st.x * 6.0 + mouseEffect.x, st.y * 6.0 + mouseEffect.y));

        float fluid = n1 * 0.5 + n2 * 0.3 + n3 * 0.1;

        vec3 deepBlack = vec3(0.02, 0.02, 0.02);
        vec3 midnightBlue = vec3(0.05, 0.05, 0.1);
        vec3 mercury = vec3(0.4, 0.45, 0.5);

        vec3 color = mix(deepBlack, midnightBlue, smoothstep(-0.5, 0.2, fluid));
        color = mix(color, mercury, smoothstep(0.4, 1.0, fluid));

        float grain = fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453);
        color += grain * 0.03;

        float vignette = distance(st, vec2(0.5 * (u_resolution.x/u_resolution.y), 0.5));
        color *= 1.0 - vignette * 0.6;

        gl_FragColor = vec4(color, 1.0);
      }
    `;

    const createShader = (
      renderingContext: WebGLRenderingContext,
      type: number,
      source: string
    ) => {
      const shader = renderingContext.createShader(type);
      if (!shader) return null;
      renderingContext.shaderSource(shader, source);
      renderingContext.compileShader(shader);
      if (!renderingContext.getShaderParameter(shader, renderingContext.COMPILE_STATUS)) {
        console.error(renderingContext.getShaderInfoLog(shader));
        renderingContext.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);

    if (!vertexShader || !fragmentShader) {
      if (vertexShader) gl.deleteShader(vertexShader);
      if (fragmentShader) gl.deleteShader(fragmentShader);
      return;
    }

    const deleteShaders = () => {
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };

    const program = gl.createProgram();
    if (!program) {
      deleteShaders();
      return;
    }
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      deleteShaders();
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      deleteShaders();
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const positionLocation = gl.getAttribLocation(program, "position");
    if (positionLocation < 0) {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      deleteShaders();
      return;
    }
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    const timeLocation = gl.getUniformLocation(program, "u_time");
    const resolutionLocation = gl.getUniformLocation(program, "u_resolution");
    const mouseLocation = gl.getUniformLocation(program, "u_mouse");

    const resizeCanvas = () => {
      if (contextLost || document.hidden) return;

      const { width, height } = getLiquidBackgroundCanvasSize(
        window.innerWidth,
        window.innerHeight
      );
      // Assigning either dimension reallocates and clears the drawing buffer.
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolutionLocation, width, height);
      lastFrameTimestamp = null;

      if (
        shouldRenderStaticLiquidBackgroundFrame(
          mediaQuery.matches,
          !document.hidden
        )
      ) {
        renderStaticFrame();
      }
    };

    const handleResize = () => {
      if (resizeFrameId || contextLost || document.hidden) return;

      resizeFrameId = requestAnimationFrame(() => {
        resizeFrameId = 0;
        resizeCanvas();
      });
      // Requeue the running loop behind the resize so the cleared buffer is
      // redrawn within the same frame instead of flashing the fallback.
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = requestAnimationFrame(render);
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      mouse.targetX = event.clientX / window.innerWidth;
      mouse.targetY = 1.0 - event.clientY / window.innerHeight;
    };

    const renderStaticFrame = () => {
      if (contextLost) return;
      gl.uniform1f(timeLocation, 0);
      gl.uniform2f(mouseLocation, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const render = (timestamp: number) => {
      if (contextLost || document.hidden) {
        animationFrameId = 0;
        return;
      }

      if (shouldRenderLiquidBackgroundFrame(timestamp, lastFrameTimestamp)) {
        lastFrameTimestamp = timestamp;
        const time = timestamp * LIQUID_BACKGROUND.TIME_MULTIPLIER;

        mouse.x += (mouse.targetX - mouse.x) * LIQUID_BACKGROUND.MOUSE_LERP;
        mouse.y += (mouse.targetY - mouse.y) * LIQUID_BACKGROUND.MOUSE_LERP;

        gl.uniform1f(timeLocation, time);
        gl.uniform2f(mouseLocation, mouse.x, mouse.y);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const startAnimation = () => {
      if (animationFrameId || contextLost || document.hidden) return;
      lastFrameTimestamp = null;
      animationFrameId = requestAnimationFrame(render);
    };

    const stopAnimation = () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = 0;
      }
      lastFrameTimestamp = null;
      if (!document.hidden) {
        renderStaticFrame();
      }
    };

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        stopAnimation();
      } else {
        startAnimation();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopAnimation();
      } else {
        resizeCanvas();
        if (!mediaQuery.matches) {
          startAnimation();
        }
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      stopAnimation();
    };

    const handleContextRestored = () => {
      setContextVersion((version) => version + 1);
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    mediaQuery.addEventListener("change", handleReducedMotionChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);
    resizeCanvas();

    if (!mediaQuery.matches) {
      startAnimation();
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      mediaQuery.removeEventListener("change", handleReducedMotionChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      cancelAnimationFrame(animationFrameId);
      cancelAnimationFrame(resizeFrameId);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      // This effect re-runs on the same canvas after a context restore (and in
      // Strict Mode), so release the context only once the canvas has unmounted.
      if (!canvas.isConnected) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
  }, [contextVersion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed top-0 left-0 h-full w-full -z-10 pointer-events-none"
    />
  );
};

export default LiquidBackground;
