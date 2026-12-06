let imageViewerLoaded = false;

export function preloadImageViewer() {
  if (imageViewerLoaded) return;
  imageViewerLoaded = true;
  void import('../components/ImageViewer');
}

export function preloadVideoPlayer() {
  // Native AVPlayerViewController is used on iOS; no JS video bundle to preload.
}
