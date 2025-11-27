// 屏幕捕获辅助函数 - 简化并复用屏幕捕获逻辑
const { desktopCapturer, screen } = require('electron');
const fs = require('fs');
const path = require('path');

/**
 * 捕获并裁剪屏幕区域
 * @param {Object} region - 区域坐标 {x, y, width, height}
 * @returns {Promise<string>} - base64图片数据
 */
async function captureScreenRegion(region) {
  console.log('[CAPTURE] Starting screen region capture (Helper)');
  console.log('[CAPTURE] Requested region (screen absolute coords):', JSON.stringify(region));
  
  const displays = screen.getAllDisplays();
  const primaryDisplay = screen.getPrimaryDisplay();
  
  console.log('[CAPTURE] Primary display:', {
    id: primaryDisplay.id,
    bounds: primaryDisplay.bounds,
    size: primaryDisplay.size,
    scaleFactor: primaryDisplay.scaleFactor
  });
  
  // 找到包含该区域的显示器
  let targetDisplay = primaryDisplay;
  for (const display of displays) {
    const bounds = display.bounds;
    if (region.x >= bounds.x && region.y >= bounds.y && 
        region.x < bounds.x + bounds.width && region.y < bounds.y + bounds.height) {
      targetDisplay = display;
      console.log('[CAPTURE] Found target display:', {
        id: display.id,
        bounds: display.bounds,
        size: display.size,
        scaleFactor: display.scaleFactor
      });
      break;
    }
  }
  
  // 使用目标显示器的大小来获取截图
  const displayBounds = targetDisplay.bounds;
  const displaySize = targetDisplay.size;
  
  console.log('[CAPTURE] Target display info:', {
    bounds: displayBounds,
    size: displaySize,
    scaleFactor: targetDisplay.scaleFactor
  });
  
  // 计算区域在显示器内的相对坐标
  const relativeX = region.x - displayBounds.x;
  const relativeY = region.y - displayBounds.y;
  
  console.log('[CAPTURE] Region relative coords:', {
    relativeX,
    relativeY,
    width: region.width,
    height: region.height
  });
  
  // 获取屏幕源 - 使用显示器实际大小
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: displaySize
  });
  
  if (sources.length === 0) {
    throw new Error('Failed to get screen source');
  }
  
  // 找到对应显示器的源，或使用最大的源
  let fullSource = null;
  
  // 首先尝试找到匹配的显示器源
  for (const source of sources) {
    const size = source.thumbnail ? source.thumbnail.getSize() : { width: 0, height: 0 };
    // 检查尺寸是否匹配（允许一些误差）
    if (Math.abs(size.width - displaySize.width) < 50 && 
        Math.abs(size.height - displaySize.height) < 50) {
      fullSource = source;
      console.log('[CAPTURE] Found matching display source:', {
        id: source.id,
        name: source.name,
        size: size
      });
      break;
    }
  }
  
  // 如果没找到匹配的，使用最大的源
  if (!fullSource) {
    fullSource = sources.reduce((max, source) => {
      const size = source.thumbnail ? source.thumbnail.getSize() : { width: 0, height: 0 };
      const maxSize = max.thumbnail ? max.thumbnail.getSize() : { width: 0, height: 0 };
      return (size.width * size.height) > (maxSize.width * maxSize.height) ? source : max;
    }, sources[0]);
    console.log('[CAPTURE] Using largest source:', {
      id: fullSource.id,
      name: fullSource.name,
      size: fullSource.thumbnail ? fullSource.thumbnail.getSize() : null
    });
  }
  
  const fullImage = fullSource.thumbnail;
  const thumbnailSize = fullImage.getSize();
  
  console.log('[CAPTURE] Screenshot size:', thumbnailSize);
  console.log('[CAPTURE] Display size:', displaySize);
  
  // 计算缩放比例
  const scaleX = thumbnailSize.width / displaySize.width;
  const scaleY = thumbnailSize.height / displaySize.height;
  
  console.log('[CAPTURE] Scale ratio:', { scaleX, scaleY });
  
  // 计算裁剪区域（基于相对坐标）
  const cropX = Math.max(0, Math.floor(relativeX * scaleX));
  const cropY = Math.max(0, Math.floor(relativeY * scaleY));
  const cropWidth = Math.min(thumbnailSize.width - cropX, Math.floor(region.width * scaleX));
  const cropHeight = Math.min(thumbnailSize.height - cropY, Math.floor(region.height * scaleY));
  
  console.log('[CAPTURE] Crop region:', {
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    percentage: {
      x: (cropX / thumbnailSize.width * 100).toFixed(1) + '%',
      y: (cropY / thumbnailSize.height * 100).toFixed(1) + '%',
      width: (cropWidth / thumbnailSize.width * 100).toFixed(1) + '%',
      height: (cropHeight / thumbnailSize.height * 100).toFixed(1) + '%'
    }
  });
  
  // Validate crop region
  if (cropWidth <= 0 || cropHeight <= 0) {
    throw new Error(`Invalid crop region: ${cropWidth}x${cropHeight}`);
  }
  
  if (cropX < 0 || cropY < 0 || 
      cropX + cropWidth > thumbnailSize.width || 
      cropY + cropHeight > thumbnailSize.height) {
    throw new Error(`Crop region out of bounds: ${cropX},${cropY} ${cropWidth}x${cropHeight} (screenshot: ${thumbnailSize.width}x${thumbnailSize.height})`);
  }
  
  // 裁剪并返回base64
  const croppedImage = fullImage.crop({ x: cropX, y: cropY, width: cropWidth, height: cropHeight });
  const croppedSize = croppedImage.getSize();
  
  console.log('[CAPTURE] Crop completed, image size:', croppedSize);
  console.log('[CAPTURE] Crop region:', { cropX, cropY, cropWidth, cropHeight });
  console.log('[CAPTURE] Cropped size:', croppedSize);
  
  // 验证裁剪结果
  if (croppedSize.width !== cropWidth || croppedSize.height !== cropHeight) {
    console.warn(`[WARN] Cropped size mismatch! Expected: ${cropWidth}x${cropHeight}, Actual: ${croppedSize.width}x${croppedSize.height}`);
  }
  
  // 保存裁剪的图片到文件（调试用）
  try {
    const debugDir = path.join(__dirname, '../../debug-images');
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    
    const timestamp = Date.now();
    const imagePath = path.join(debugDir, `captured_${timestamp}.png`);
    const imageBuffer = croppedImage.toPNG();
    fs.writeFileSync(imagePath, imageBuffer);
    console.log(`[DEBUG] Saved cropped image to: ${imagePath}`);
    console.log(`[DEBUG] Saved image size: ${croppedSize.width}x${croppedSize.height}`);
    
    // 验证保存的图片文件大小
    const stats = fs.statSync(imagePath);
    console.log(`[DEBUG] Saved image file size: ${stats.size} bytes`);
  } catch (error) {
    console.warn('[WARN] Failed to save debug image:', error.message);
  }
  
  // 获取base64数据
  const dataUrl = croppedImage.toDataURL();
  console.log('[CAPTURE] Base64 data length:', dataUrl.length);
  console.log('[CAPTURE] Base64 data prefix:', dataUrl.substring(0, 50));
  
  console.log('[CAPTURE] Screen region capture completed (Helper)');
  
  return dataUrl;
}

module.exports = { captureScreenRegion };




