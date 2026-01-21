import { InfographicOptions, Infographic as Renderer } from '@antv/infographic';
import { useTheme } from 'hooks/useTheme';
import {
  CSSProperties,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';

export type InfographicHandle = {
  copyToClipboard: () => Promise<boolean>;
  exportPNG: () => Promise<void>;
  exportSVG: () => Promise<void>;
};

export const Infographic = forwardRef<
  InfographicHandle,
  {
    options: Partial<InfographicOptions> | string;
    init?: Partial<InfographicOptions>;
    onError?: (error: Error | null) => void;
    enableEditor?: boolean;
    className?: string;
    style?: CSSProperties;
  }
>(({ init, onError, options, enableEditor = false, className, style }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<Renderer | null>(null);
  const theme = useTheme();
  const isDark = useMemo(() => theme === 'dark', [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!instanceRef.current) {
      instanceRef.current = new Renderer({
        container,
        svg: {
          style: {
            width: '100%',
            height: '100%',
          },
        },
        editable: enableEditor,
        ...init,
      });
    }

    try {
      onError?.(null);
      if (typeof options === 'string') {
        instanceRef.current!.render(options as string);
      } else if (options) {
        const finalOptions = { ...options };
        delete (finalOptions as Partial<InfographicOptions>).container;

        if (isDark) {
          finalOptions.themeConfig = { ...finalOptions.themeConfig };
          finalOptions.theme ||= 'dark';
          finalOptions.themeConfig!.colorBg = '#000';
        }

        instanceRef.current!.render(finalOptions as InfographicOptions);
      }
    } catch (e) {
      console.error('Infographic render error', e);
      const error = e instanceof Error ? e : new Error(String(e));
      onError?.(error);
    }
  }, [init, onError, options, isDark, enableEditor]);

  useEffect(() => {
    return () => {
      instanceRef.current?.destroy?.();
      instanceRef.current = null;
    };
  }, []);

  const handleCopy = useCallback(async () => {
    const instance = instanceRef.current;
    if (!instance) {
      console.warn('Infographic instance not available');
      return false;
    }

    try {
      // Check if infographic is rendered by verifying getOptions returns valid data
      const options = instance.getOptions?.();
      if (!options || !options.data) {
        console.warn('Infographic is not rendered yet');
        return false;
      }

      const dataUrl = await instance.toDataURL();
      if (!dataUrl) {
        console.warn('Failed to generate data URL');
        return false;
      }

      const clipboard = navigator?.clipboard;
      if (!clipboard) {
        console.warn('Clipboard API not available');
        return false;
      }

      if ('write' in clipboard && typeof ClipboardItem !== 'undefined') {
        // Optimized: Direct Base64 decoding instead of fetch()
        // This eliminates unnecessary network stack overhead and decode/encode cycles
        const arr = dataUrl.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bstr = atob(arr[1]);
        const n = bstr.length;
        const u8arr = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          u8arr[i] = bstr.charCodeAt(i);
        }
        const blob = new Blob([u8arr], { type: mime });
        await clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      } else if ('writeText' in clipboard) {
        await clipboard.writeText(dataUrl);
      } else {
        console.warn('Clipboard write method not available');
        return false;
      }

      return true;
    } catch (e) {
      console.error('Infographic copy error', e);
      return false;
    }
  }, []);

  const getFilename = useCallback((extension: string) => {
    const instance = instanceRef.current;
    if (!instance) return `infographic-${Date.now()}.${extension}`;

    try {
      const options = instance.getOptions();
      const title = options?.data?.title;
      if (title && typeof title === 'string') {
        // Sanitize title for filename (remove invalid characters)
        const sanitized = title.replace(/[<>:"/\\|?*]/g, '-').trim();
        return `${sanitized}.${extension}`;
      }
    } catch (e) {
      console.error('Error getting filename from title:', e);
    }

    return `infographic-${Date.now()}.${extension}`;
  }, []);

  const handleExportPNG = useCallback(async () => {
    const instance = instanceRef.current;
    if (!instance) return;

    try {
      const dataUrl = await instance.toDataURL();
      if (!dataUrl) return;

      // Create download link
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = getFilename('png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error('PNG export error', e);
    }
  }, [getFilename]);

  const handleExportSVG = useCallback(async () => {
    const instance = instanceRef.current;
    if (!instance) return;

    try {
      const svgDataUrl = await instance.toDataURL({ type: 'svg' });
      if (!svgDataUrl) return;

      // Convert data URL to blob
      const response = await fetch(svgDataUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = getFilename('svg');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('SVG export error', e);
    }
  }, [getFilename]);

  useImperativeHandle(
    ref,
    () => ({
      copyToClipboard: handleCopy,
      exportPNG: handleExportPNG,
      exportSVG: handleExportSVG,
    }),
    [handleCopy, handleExportPNG, handleExportSVG]
  );

  return (
    <div
      className={['w-full h-full', className].filter(Boolean).join(' ')}
      ref={containerRef}
      onDoubleClick={handleCopy}
      style={style}
    />
  );
});

Infographic.displayName = 'Infographic';
