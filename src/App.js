import React, { useEffect } from 'react';
import { translateManager } from './services/translateManager';
import { translationService } from './services/translationService';
import { ocrService } from './services/ocrService';

// 后台翻译处理函数
async function handleBackgroundTranslate(region = null) {
  console.log('[TRANSLATE] Starting background translation', { region });
  
  try {
    // 检查是否配置了API
    console.log('[TRANSLATE] Checking API configuration...');
    const settings = window.electronAPI ? await window.electronAPI.getStore('settings') : null;
    if (!settings || !settings.api || !settings.api.translationAPI || !settings.api.translationKey) {
      console.error('[ERROR] API not configured');
      // 发送错误消息到悬浮窗
      if (window.electronAPI) {
        window.electronAPI.send('translation-result', {
          success: false,
          error: '请先在设置中配置翻译API密钥'
        });
      }
      // 显示错误通知
      if (window.Notification && Notification.permission === 'granted') {
        new Notification('翻译失败', {
          body: '请先在设置中配置翻译API密钥',
          icon: null
        });
      }
      return;
    }

    console.log('[TRANSLATE] API configured, setting up translation service...');
    // 配置翻译服务
    translationService.setAPIConfig(
      settings.api.translationAPI,
      settings.api.translationKey
    );

    // 生成一个唯一的token用于标识这次翻译
    const translationToken = `translation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    console.log('[TRANSLATE] Generated translation token:', translationToken);
    
    // 先发送"翻译开始"消息，让主进程知道翻译正在进行
    if (window.electronAPI) {
      window.electronAPI.send('translation-started', { token: translationToken });
    }
    
    // 执行翻译（只使用已捕获的图片数据）
    console.log('[TRANSLATE] Starting translation process');
    
    // 验证必须提供图片数据
    if (!region || !region.imageDataUrl) {
      const errorMsg = 'Error: Missing image data! Please reselect region.';
      console.error('[ERROR]', errorMsg);
      
      // 显示错误通知
      if (window.Notification && Notification.permission === 'granted') {
        new Notification('翻译失败', {
          body: errorMsg,
          icon: null
        });
      }
      
      throw new Error(errorMsg);
    }
    
    // 验证图片数据格式
    if (typeof region.imageDataUrl !== 'string' || !region.imageDataUrl.startsWith('data:image')) {
      const errorMsg = 'Error: Invalid image data format! Please reselect region.';
      console.error('[ERROR]', errorMsg);
      
      // 显示错误通知
      if (window.Notification && Notification.permission === 'granted') {
        new Notification('翻译失败', {
          body: errorMsg,
          icon: null
        });
      }
      
      throw new Error(errorMsg);
    }
    
    console.log('[TRANSLATE] Using captured image data (captured immediately in main process)');
    console.log('[TRANSLATE] imageDataUrl length:', region.imageDataUrl.length);
    console.log('[TRANSLATE] imageDataUrl prefix:', region.imageDataUrl.substring(0, 50));
    
    // 只使用图片数据，不再支持其他方式
    console.log('[TRANSLATE] Calling translateManager.translateFromScreen...');
    let result;
    try {
      result = await translateManager.translateFromScreen({ 
        imageDataUrl: region.imageDataUrl
      });
      console.log('[TRANSLATE] translateManager.translateFromScreen returned:', result ? 'has result' : 'null');
    } catch (error) {
      console.error('[ERROR] translateManager.translateFromScreen threw error:', error.message);
      throw error;
    }
    
    // 如果返回 null，说明翻译正在进行中，忽略这个请求
    if (result === null) {
      console.log('[INFO] Translation in progress, ignoring duplicate request');
      return;
    }
    
    console.log('[TRANSLATE] Translation completed, result:', result);
    console.log('[TRANSLATE] Result type:', typeof result);
    console.log('[TRANSLATE] Result has translatedText:', !!(result && result.translatedText));
    
    if (!result) {
      throw new Error('Translation result is empty (result is null or undefined)');
    }
    
    if (!result.translatedText) {
      console.error('[ERROR] Translation result missing translatedText field');
      console.error('[DEBUG] Result object:', JSON.stringify(result, null, 2));
      throw new Error('Translation result is empty (missing translatedText field)');
    }
    
    // 添加token到结果中
    result.translationToken = translationToken;
    
    // 保存到历史记录（限制数据大小，避免存储过大）
    if (window.electronAPI) {
      try {
        const history = await window.electronAPI.getStore('translationHistory') || [];
        // 限制文本长度，避免存储过大
        const limitedResult = {
          id: Date.now(),
          originalText: result.originalText ? result.originalText.substring(0, 500) : '',
          translatedText: result.translatedText ? result.translatedText.substring(0, 500) : '',
          detectedLanguage: result.detectedLanguage || 'unknown',
          timestamp: result.timestamp || Date.now()
        };
        history.unshift(limitedResult);
        // 只保留最近50条（轻量化优化）
        if (history.length > 50) {
          history.splice(50);
        }
        await window.electronAPI.setStore('translationHistory', history);
        console.log('[HISTORY] History saved');
      } catch (e) {
        console.error('[ERROR] Failed to save history:', e.message);
        // 如果保存失败，不影响翻译结果展示
      }
    }
    
    // 翻译完成，发送完成token，主进程收到后再显示结果
    console.log('[TRANSLATE] Translation completed, sending completion token...');
    
    // 保存成功日志到文件
    try {
      if (window.electronAPI && window.electronAPI.saveDebugLog) {
        await window.electronAPI.saveDebugLog({
          timestamp: new Date().toISOString(),
          event: 'translation-complete',
          token: translationToken,
          hasResult: !!result,
          hasTranslatedText: !!(result && result.translatedText),
          originalTextLength: result ? result.originalText.length : 0,
          translatedTextLength: result ? result.translatedText.length : 0,
          originalTextPreview: result ? result.originalText.substring(0, 100) : 'N/A',
          translatedTextPreview: result ? result.translatedText.substring(0, 100) : 'N/A'
        });
      }
    } catch (e) {
      // 忽略日志保存错误
    }
    
    if (window.electronAPI) {
      // 发送完成token和结果
      window.electronAPI.send('translation-complete-token', {
        token: translationToken,
        result: result
      });
      
      // 发送到主窗口，触发首页显示结果（不发送translation-result，只通过token显示）
      window.dispatchEvent(new CustomEvent('translation-complete', { detail: result }));
      console.log('[TRANSLATE] Translation completion token sent');
    }
    
    // 显示成功通知
    if (window.Notification && Notification.permission === 'granted') {
      new Notification('Translation Complete', {
        body: 'Translation result displayed',
        icon: null
      });
    }
    
    console.log('[TRANSLATE] Background translation completed');
  } catch (error) {
    console.error('[ERROR] Background translation failed:', error.message);
    console.error('[ERROR] Stack:', error.stack);
    
    // 保存错误日志到文件（避免乱码问题）
    try {
      if (window.electronAPI && window.electronAPI.saveDebugLog) {
        await window.electronAPI.saveDebugLog({
          timestamp: new Date().toISOString(),
          error: error.message,
          stack: error.stack,
          type: 'translation-error'
        });
      }
    } catch (e) {
      // 忽略日志保存错误
    }
    
    let errorMessage = error.message || '翻译失败，请重试';
    
    // 更友好的错误提示
    if (errorMessage.includes('SetImageFile') || errorMessage.includes('OCR')) {
      errorMessage = 'OCR识别失败，请重试或选择包含清晰文字的区域';
    } else if (errorMessage.includes('未检测到文字')) {
      errorMessage = '未检测到文字，请确保选择区域包含文字内容';
    } else if (errorMessage.includes('网络') || errorMessage.includes('Network') || errorMessage.includes('timeout')) {
      errorMessage = '网络连接失败，请检查网络后重试';
    } else if (errorMessage.includes('API') || errorMessage.includes('密钥')) {
      errorMessage = 'API配置错误，请检查设置中的API密钥';
    }
    
    // 对于"翻译正在进行中"的错误，不显示错误窗口，不发送任何消息
    if (errorMessage.includes('Translation in progress') || errorMessage.includes('翻译正在进行中')) {
      console.log('[INFO] Translation in progress, ignoring request, not showing window');
      return;
    }
    
    // 发送错误结果到主进程，显示错误窗口
    if (window.electronAPI) {
      // 发送错误结果，让主进程显示错误窗口
      window.electronAPI.send('translation-complete-token', {
        token: region && region.token ? region.token : `error_${Date.now()}`,
        result: {
          originalText: '错误',
          translatedText: errorMessage,
          detectedLanguage: 'error',
          confidence: 0,
          error: errorMessage
        }
      });
    }
    
    // 显示错误通知
    if (window.Notification && Notification.permission === 'granted') {
      try {
        new Notification('翻译失败', {
          body: errorMessage,
          icon: null
        });
      } catch (e) {
        // 忽略通知错误
      }
    }
  }
}

// 显示翻译结果 - 在原页面显示悬浮窗
function showTranslationResult(result) {
  // 在主进程创建悬浮结果显示窗口（直接在屏幕上显示，不依赖主窗口）
  if (window.electronAPI) {
    window.electronAPI.send('show-translation-result', result);
  }
  
  // 同时显示系统通知（可选）
  if (window.Notification) {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
    if (Notification.permission === 'granted') {
      try {
        new Notification('翻译完成', {
          body: `原文: ${result.originalText ? result.originalText.substring(0, 30) : ''}...`,
          icon: '/assets/icon.png',
          tag: 'translation-result'
        });
      } catch (e) {
        // 忽略通知错误
      }
    }
  }
}

function App() {
  useEffect(() => {
    // 预初始化OCR Worker（延迟初始化，不阻塞UI）
    ocrService.preInitialize().catch(err => {
      console.warn('OCR预初始化失败:', err);
    });

    // 监听主进程消息
    if (window.electronAPI) {
      // 后台触发翻译（不显示窗口）
      // 注意：preload.js 只传递 data，不传递 event
      window.electronAPI.on('trigger-translate-background', async (region) => {
        console.log('[TRANSLATE] Trigger translation (background) received');
        console.log('[TRANSLATE] Region data:', {
          hasRegion: !!region,
          regionType: typeof region,
          hasImageDataUrl: !!(region && region.imageDataUrl),
          imageDataUrlLength: region && region.imageDataUrl ? region.imageDataUrl.length : 0,
          hasToken: !!(region && region.token),
          keys: region ? Object.keys(region) : []
        });
        
        // 保存日志到文件（避免乱码）
        try {
          await window.electronAPI.saveDebugLog({
            timestamp: new Date().toISOString(),
            event: 'trigger-translate-background',
            hasRegion: !!region,
            regionType: typeof region,
            hasImageDataUrl: !!(region && region.imageDataUrl),
            imageDataUrlLength: region && region.imageDataUrl ? region.imageDataUrl.length : 0,
            hasToken: !!(region && region.token),
            keys: region ? Object.keys(region) : []
          });
        } catch (e) {
          // 忽略日志保存错误
        }
        
        // 直接执行翻译，不显示主窗口，传入区域信息
        await handleBackgroundTranslate(region);
      });
    }
  }, []);

  // 后台窗口不需要显示任何UI，只处理翻译逻辑
  return (
    <div style={{ display: 'none' }}>
      {/* 隐藏的后台窗口，仅用于处理翻译逻辑 */}
    </div>
  );
}

export default App;



