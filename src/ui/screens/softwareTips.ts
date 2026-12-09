// What to suggest when the page got a software WebGL renderer. On Linux the usual cause is not a switched-off
// setting but a browser that cannot reach the graphics driver: a Flatpak or Snap browser on an NVIDIA card falls
// back to Mesa's llvmpipe unless the NVIDIA GL extension matching the host driver version is installed.

/** Tips for the software rendering notice, most likely fix first. */
export function softwareTips(renderer: string, userAgent: string): string[] {
  const linux = /Linux/.test(userAgent) && !/Android/.test(userAgent);
  const gecko = /Firefox\//.test(userAgent);
  const tips: string[] = [];
  if (linux && /llvmpipe/i.test(renderer)) {
    tips.push(
      'Linux: the browser could not reach your graphics driver.',
      'Flatpak or Snap browser with an NVIDIA card: install the NVIDIA GL extension matching your driver version '
        + '(Flatpak: flatpak install flathub org.freedesktop.Platform.GL.nvidia-<version>, the version from nvidia-smi '
        + 'with dots as dashes), then restart the browser.',
    );
  }
  tips.push(gecko
    ? 'Check about:support (Graphics) and turn hardware acceleration on in the browser settings.'
    : 'Check chrome://gpu and turn hardware acceleration on in the browser settings.');
  tips.push('Lower the 3D render scale in Settings.');
  return tips;
}
