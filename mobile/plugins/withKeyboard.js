const {withMainActivity}=require('expo/config-plugins');
module.exports=config=>withMainActivity(config,c=>{
  const marker='// HELIX visible window';
  const src=c.modResults.contents;
  if(src.includes(marker)){
    if(!src.includes('setRecentsScreenshotEnabled(false)'))
      c.modResults.contents=src.replace(marker,marker+'\n    if (android.os.Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false)');
    return c;
  }
  const start=/super\.onCreate\((?:null|savedInstanceState)\)/;
  if(!start.test(src))throw Error('Missing Android activity initialization');
  // Some edge-to-edge windows do not resize for the IME. Compensate only
  // for actual overlap, measuring the container, never its padded child.
  c.modResults.contents=src.replace(start,match=>match+`
    // HELIX visible window
    if (android.os.Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false)
    val host = findViewById<android.view.View>(android.R.id.content)
    val bounds = android.graphics.Rect()
    val origin = IntArray(2)
    val baseline = host.paddingBottom
    host.viewTreeObserver.addOnGlobalLayoutListener {
      host.getWindowVisibleDisplayFrame(bounds)
      host.getLocationOnScreen(origin)
      if (!bounds.isEmpty && host.height > 0) {
        val overlap = (origin[1] + host.height - bounds.bottom).coerceIn(0, host.height)
        val bottom = maxOf(baseline, overlap)
        if (host.paddingBottom != bottom)
          host.setPadding(host.paddingLeft, host.paddingTop, host.paddingRight, bottom)
      }
    }`);
  return c;
});
