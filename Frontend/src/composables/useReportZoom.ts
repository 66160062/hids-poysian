import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue';

export const REPORT_PAGE_WIDTH_PX = 794; // 210mm ≈ 794px

export function useReportZoom(minScale = 0.3, maxScale = 2.0) {
  const pageScale = ref(1);
  const rootRef = ref<HTMLElement | null>(null);
  const reportRef = ref<HTMLElement | null>(null);
  const reportContentHeight = ref(0);

  let initialPinchDistance = 0;
  let initialPinchScale = 1;
  let isPinching = false;
  let resizeObserver: ResizeObserver | null = null;

  function updateReportHeight() {
    if (reportRef.value) {
      reportContentHeight.value = reportRef.value.scrollHeight || reportRef.value.offsetHeight;
    }
  }

  function isMobileDevice(): boolean {
    return (
      (typeof window !== 'undefined' && window.innerWidth < 768) ||
      (typeof navigator !== 'undefined' &&
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent))
    );
  }

  function zoomIn() {
    pageScale.value = Math.min(maxScale, Number((pageScale.value + 0.1).toFixed(2)));
  }

  function zoomOut() {
    pageScale.value = Math.max(minScale, Number((pageScale.value - 0.1).toFixed(2)));
  }

  function resetZoom() {
    pageScale.value = isMobileDevice() ? 0.4 : 1.0;
  }

  function fitWidth() {
    pageScale.value = isMobileDevice() ? 0.4 : 1.0;
  }

  const scalerContainerStyle = computed(() => {
    const scaledHeight =
      reportContentHeight.value > 0 ? reportContentHeight.value * pageScale.value : undefined;
    const scaledWidth = REPORT_PAGE_WIDTH_PX * pageScale.value;
    return {
      width: `${scaledWidth}px`,
      minWidth: `${scaledWidth}px`,
      height: scaledHeight ? `${scaledHeight}px` : 'auto',
      margin: '0 auto',
      overflow: 'visible' as const,
      position: 'relative' as const,
    };
  });

  const pdfWrapperStyle = computed(() => ({
    transform: `scale(${pageScale.value})`,
    transformOrigin: 'top left',
    width: `${REPORT_PAGE_WIDTH_PX}px`,
    position: 'absolute' as const,
    top: '0',
    left: '0',
  }));

  function getTouchDistance(e: TouchEvent): number {
    if (e.touches.length < 2) return 0;
    const t1 = e.touches[0];
    const t2 = e.touches[1];
    if (!t1 || !t2) return 0;
    return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
  }

  function handleTouchStart(e: TouchEvent) {
    if (e.touches.length === 2) {
      isPinching = true;
      initialPinchDistance = getTouchDistance(e);
      initialPinchScale = pageScale.value;
    }
  }

  function handleTouchMove(e: TouchEvent) {
    if (isPinching && e.touches.length === 2) {
      e.preventDefault();
      const currentDistance = getTouchDistance(e);
      if (initialPinchDistance > 0 && currentDistance > 0) {
        const factor = currentDistance / initialPinchDistance;
        const targetScale = initialPinchScale * factor;
        pageScale.value = Math.max(minScale, Math.min(maxScale, Number(targetScale.toFixed(2))));
      }
    }
  }

  function handleTouchEnd(e: TouchEvent) {
    if (e.touches.length < 2) {
      isPinching = false;
      initialPinchDistance = 0;
    }
  }

  function handleWheel(e: WheelEvent) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.05 : -0.05;
      pageScale.value = Math.max(
        minScale,
        Math.min(maxScale, Number((pageScale.value + delta).toFixed(2))),
      );
    }
  }

  onMounted(() => {
    fitWidth();
    void nextTick(() => {
      updateReportHeight();
    });

    if (rootRef.value) {
      rootRef.value.addEventListener('touchstart', handleTouchStart, { passive: false });
      rootRef.value.addEventListener('touchmove', handleTouchMove, { passive: false });
      rootRef.value.addEventListener('touchend', handleTouchEnd);
      rootRef.value.addEventListener('wheel', handleWheel, { passive: false });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', updateReportHeight);
      if ('ResizeObserver' in window && reportRef.value) {
        resizeObserver = new ResizeObserver(() => {
          updateReportHeight();
        });
        resizeObserver.observe(reportRef.value);
      }
    }
  });

  onUnmounted(() => {
    if (rootRef.value) {
      rootRef.value.removeEventListener('touchstart', handleTouchStart);
      rootRef.value.removeEventListener('touchmove', handleTouchMove);
      rootRef.value.removeEventListener('touchend', handleTouchEnd);
      rootRef.value.removeEventListener('wheel', handleWheel);
    }
    if (resizeObserver) resizeObserver.disconnect();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', updateReportHeight);
    }
  });

  return {
    minScale,
    maxScale,
    pageScale,
    rootRef,
    reportRef,
    reportContentHeight,
    updateReportHeight,
    zoomIn,
    zoomOut,
    resetZoom,
    fitWidth,
    scalerContainerStyle,
    pdfWrapperStyle,
  };
}
