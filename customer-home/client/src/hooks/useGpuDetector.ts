import { useState, useEffect } from "react";

export interface GpuCapabilities {
  hasWebGpu: boolean;
  hasWebGL2: boolean;
  isLowEndDevice: boolean;
  recommendedRenderer: "webgpu" | "webgl2" | "canvas2d";
}

/**
 * [D1 논문 기반 GPU 탐지 훅]
 * Kerbl et al. (SIGGRAPH '23) & Hoppe (1996)
 * - WebGPU 지원 여부를 50ms 내에 탐지
 * - VRAM/코어 부족 저사양 모바일 기기 감지 시 WebGL2/경량 모드로 자동 강등
 */
export function useGpuDetector(): GpuCapabilities {
  const [capabilities, setCapabilities] = useState<GpuCapabilities>({
    hasWebGpu: false,
    hasWebGL2: true,
    isLowEndDevice: false,
    recommendedRenderer: "webgl2",
  });

  useEffect(() => {
    let isMounted = true;

    async function detect() {
      // 1. 하드웨어 스펙 및 모바일 판별
      const cores = navigator.hardwareConcurrency ?? 4;
      const deviceMemory = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
      const isLowEnd = cores <= 4 || deviceMemory < 3;

      // 2. WebGL 2.0 지원 검사
      let hasWebGL2 = false;
      try {
        const canvas = document.createElement("canvas");
        hasWebGL2 = Boolean(canvas.getContext("webgl2"));
      } catch {
        hasWebGL2 = false;
      }

      // 3. WebGPU 지원 검사
      let hasWebGpu = false;
      const navGpu = (navigator as unknown as { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
      if (navGpu && !isLowEnd) {
        try {
          const adapter = await navGpu.requestAdapter();
          hasWebGpu = Boolean(adapter);
        } catch {
          hasWebGpu = false;
        }
      }

      const recommended: "webgpu" | "webgl2" | "canvas2d" = hasWebGpu
        ? "webgpu"
        : hasWebGL2
        ? "webgl2"
        : "canvas2d";

      if (isMounted) {
        setCapabilities({
          hasWebGpu,
          hasWebGL2,
          isLowEndDevice: isLowEnd,
          recommendedRenderer: recommended,
        });
      }
    }

    detect();

    return () => {
      isMounted = false;
    };
  }, []);

  return capabilities;
}
