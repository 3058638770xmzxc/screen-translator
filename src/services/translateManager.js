// 翻译管理器 - 整合屏幕捕获、OCR和翻译
import { ocrService } from './ocrService';
import { translationService } from './translationService';

export class TranslateManager {
  constructor() {
    this.isTranslating = false;
  }

  /**
   * 执行完整的翻译流程
   * @param {Object} options - 选项
   */
  async translateFromScreen(options = {}) {
    // 如果正在翻译，静默忽略重复请求（不抛出错误，避免显示错误窗口）
    if (this.isTranslating) {
      console.warn('[TRANSLATE] Translation in progress, ignoring duplicate request');
      // 返回一个特殊标记，而不是抛出错误
      return null;
    }

    this.isTranslating = true;

    try {
      // 步骤1: 使用已捕获的图片数据（必须提供）
      if (!options.imageDataUrl) {
        throw new Error('缺少图片数据！请确保选择了正确的区域。');
      }
      
      const screenImage = await this.captureScreen(null, options.imageDataUrl);
      
      if (!screenImage) {
        throw new Error('图片处理失败');
      }
      
      // 步骤2: OCR识别（确保已初始化）
      console.log('[OCR] Step 2: Starting OCR recognition...');
      if (!ocrService.isInitialized) {
        console.log('[OCR] OCR not initialized, initializing...');
        await ocrService.initialize();
        console.log('[OCR] OCR initialization completed');
      }
      
      console.log('[OCR] Calling ocrService.recognize...');
      const ocrResult = await ocrService.recognize(screenImage);
      console.log('[OCR] OCR recognition completed, result:', {
        hasText: !!(ocrResult && ocrResult.text),
        textLength: ocrResult ? ocrResult.text.length : 0,
        textPreview: ocrResult ? ocrResult.text.substring(0, 50) : 'N/A',
        confidence: ocrResult ? ocrResult.confidence : 0
      });
      
      if (!ocrResult || !ocrResult.text || !ocrResult.text.trim()) {
        throw new Error('No text detected');
      }

      // 步骤3: 检测语言并翻译（方案B：使用分段信息优化翻译）
      console.log('[TRANSLATE] Step 3: Starting language detection and translation...');
      
      // 方案B：如果有分段信息，对每段分别翻译
      let translatedText = '';
      let detectedLang = 'auto';
      
      if (ocrResult.segments && ocrResult.segments.length > 1) {
        console.log('[TRANSLATE] Using segmented translation (方案B), segments count:', ocrResult.segments.length);
        
        // 对每段分别翻译
        const translatedSegments = [];
        for (const segment of ocrResult.segments) {
          // 如果段是中文，直接使用原文
          if (segment.language === 'zh') {
            translatedSegments.push(segment.text);
            detectedLang = 'zh';
          } else {
            // 其他语言需要翻译
            const segmentLang = segment.language === 'jpn' ? 'jp' : 
                               segment.language === 'eng' ? 'en' : 'auto';
            
            try {
              const segmentTranslation = await translationService.translate(
                segment.text,
                segmentLang,
                'zh'
              );
              translatedSegments.push(segmentTranslation.translated);
              
              // 更新检测到的语言
              if (detectedLang === 'auto' || detectedLang === 'zh') {
                detectedLang = segment.language;
              }
            } catch (error) {
              console.warn(`[TRANSLATE] Failed to translate segment:`, error.message);
              // 翻译失败时使用原文
              translatedSegments.push(segment.text);
            }
          }
        }
        
        // 合并翻译结果
        translatedText = translatedSegments.join(' ');
        console.log('[TRANSLATE] Segmented translation completed');
      } else {
        // 没有分段信息，使用整体翻译
        detectedLang = await ocrService.detectLanguage(ocrResult.text);
        console.log('[TRANSLATE] Detected language:', detectedLang);
        
        // 目标语言固定为中文
        const targetLanguage = 'zh';
        
        // 映射语言代码（ISO 639-3 → 百度翻译API格式）
        const langMap = {
          'jpn': 'jp',  // 日语 → 百度翻译API的'jp'
          'eng': 'en',  // 英语 → 百度翻译API的'en'
          'zh': 'zh'    // 中文 → 百度翻译API的'zh'（如果检测到中文，不需要翻译）
        };
        
        // 如果检测到中文，直接返回原文（不需要翻译）
        if (detectedLang === 'zh') {
          console.log('[TRANSLATE] Detected Chinese, returning original text without translation');
          return {
            originalText: ocrResult.text,
            translatedText: ocrResult.text, // 中文不需要翻译
            detectedLanguage: detectedLang,
            confidence: ocrResult.confidence,
            words: ocrResult.words,
            timestamp: Date.now()
          };
        }
        
        const sourceLang = langMap[detectedLang] || 'auto';
        
        console.log('[TRANSLATE] Calling translationService.translate...');
        console.log('[TRANSLATE] Source language:', sourceLang, 'Target language: zh (fixed)');
        const translationResult = await translationService.translate(
          ocrResult.text,
          sourceLang,
          targetLanguage
        );
        translatedText = translationResult.translated;
      }
      
      console.log('[TRANSLATE] Translation completed, result:', {
        hasTranslated: !!(translatedText && translatedText.length > 0),
        translatedLength: translatedText ? translatedText.length : 0,
        translatedPreview: translatedText ? translatedText.substring(0, 50) : 'N/A'
      });

      // 步骤4: 返回结果
      const finalResult = {
        originalText: ocrResult.text,
        translatedText: translatedText,
        detectedLanguage: detectedLang,
        confidence: ocrResult.confidence,
        words: ocrResult.words,
        segments: ocrResult.segments || [], // 方案B：包含分段信息
        timestamp: Date.now()
      };
      
      console.log('[TRANSLATE] Step 4: Preparing to return result');
      console.log('[TRANSLATE] Final result:', {
        originalTextLength: finalResult.originalText.length,
        translatedTextLength: finalResult.translatedText.length,
        detectedLanguage: finalResult.detectedLanguage,
        confidence: finalResult.confidence
      });
      
      return finalResult;

    } catch (error) {
      console.error('[ERROR] Translation process failed:', error.message);
      throw error;
    } finally {
      this.isTranslating = false;
    }
  }

  /**
   * 使用已捕获的图片数据（只支持这种方式，确保使用正确的裁剪图片）
   */
  async captureScreen(region = null, imageDataUrl = null) {
    // 只使用已捕获的图片数据（主进程在选择时立即捕获，避免窗口切换影响）
    if (!imageDataUrl) {
      throw new Error('缺少图片数据！请确保选择了正确的区域。');
    }
    
    // 验证图片数据格式
    if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image')) {
      throw new Error('图片数据格式错误！请重新选择区域。');
    }
    
    console.log('[IMAGE] Using captured image data (avoiding window switch impact)');
    console.log('[IMAGE] Base64 data length:', imageDataUrl.length);
    console.log('[IMAGE] Base64 data prefix:', imageDataUrl.substring(0, 50));
    
    const canvas = await this._imageDataUrlToCanvas(imageDataUrl);
    console.log('[IMAGE] Converted Canvas size:', canvas.width, 'x', canvas.height);
    
    // 验证Canvas尺寸（不应该太大，如果超过2000可能是整个屏幕）
    if (canvas.width > 2000 || canvas.height > 1500) {
      console.error('[ERROR] Canvas size is abnormally large, may be entire screen!');
      console.error('[ERROR] Expected size should be cropped region (e.g., 534x133)');
      console.error('[ERROR] Actual Canvas size:', canvas.width, 'x', canvas.height);
      throw new Error(`Image size abnormal (${canvas.width}x${canvas.height}), may have captured entire screen. Please reselect region.`);
    }
    
    return canvas;
  }
  
  /**
   * 将base64图片数据转换为Canvas对象（优化版）
   * 在转换为Canvas时进行初步尺寸优化，减少后续处理的数据量
   */
  _imageDataUrlToCanvas(imageDataUrl) {
    return new Promise((resolve, reject) => {
      // 验证输入数据
      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        reject(new Error('图片数据无效：不是字符串'));
        return;
      }
      
      if (!imageDataUrl.startsWith('data:image')) {
        reject(new Error('图片数据格式错误：不是有效的data URL'));
        return;
      }
      
      console.log('[IMAGE] Starting to load image, Base64 data length:', imageDataUrl.length);
      console.log('[IMAGE] Base64 data prefix:', imageDataUrl.substring(0, 50));
      
      const img = new Image();
      
      img.onload = () => {
        try {
          console.log('[IMAGE] Image loaded successfully, original size:', img.width, 'x', img.height);
          
          // 验证尺寸是否合理（不应该超过屏幕尺寸太多）
          if (img.width > 3000 || img.height > 3000) {
            console.error('[WARN] Image size is abnormally large, may be entire screen:', img.width, 'x', img.height);
            console.error('[WARN] Base64 data length:', imageDataUrl.length);
            console.error('[WARN] Base64 data prefix:', imageDataUrl.substring(0, 100));
          }
          
          const canvas = document.createElement('canvas');
          // 保持原始尺寸，不缩放
          const width = img.width;
          const height = img.height;
          
          // 验证尺寸
          if (width <= 0 || height <= 0) {
            reject(new Error(`图片尺寸无效: ${width}x${height}`));
            return;
          }
          
          canvas.width = width;
          canvas.height = height;
          
          // 使用高质量绘制
          const ctx = canvas.getContext('2d', {
            willReadFrequently: true,
            imageSmoothingEnabled: true,
            imageSmoothingQuality: 'high'
          });
          
          // 先填充白色背景（避免透明区域影响OCR）
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          
          // 绘制图片
          ctx.drawImage(img, 0, 0, width, height);
          
          console.log('[IMAGE] Canvas created successfully, size:', canvas.width, 'x', canvas.height);
          
          // 如果尺寸异常，输出警告
          if (canvas.width > 2000 || canvas.height > 1500) {
            console.error('[WARN] Canvas size is abnormally large, may be entire screen!');
            console.error('[WARN] Expected size should be cropped region (e.g., 580x103)');
            console.error('[WARN] Actual Canvas size:', canvas.width, 'x', canvas.height);
          }
          
          // 验证Canvas内容
          const imageData = ctx.getImageData(0, 0, Math.min(10, width), Math.min(10, height));
          const hasContent = imageData.data.some((val, idx) => idx % 4 !== 3 && val !== 255);
          
          if (!hasContent) {
            console.warn('[WARN] Canvas content may be empty or all white');
          }
          
          resolve(canvas);
        } catch (error) {
          console.error('[ERROR] Image processing failed:', error.message);
          reject(new Error('Image processing failed: ' + error.message));
        }
      };
      
      img.onerror = (error) => {
        console.error('[ERROR] Image loading failed:', error);
        console.error('[ERROR] Base64 data length:', imageDataUrl.length);
        console.error('[ERROR] Base64 data prefix:', imageDataUrl.substring(0, 100));
        reject(new Error('Image loading failed, please check image data format'));
      };
      
      // 设置图片源
      img.src = imageDataUrl;
    });
  }
}

// 单例模式
export const translateManager = new TranslateManager();

