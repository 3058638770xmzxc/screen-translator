// OCR文字识别服务
import { createWorker } from 'tesseract.js';

export class OCRService {
  constructor() {
    this.worker = null;
    this.isInitialized = false;
    this.initializationPromise = null; // 防止重复初始化
  }
  
  /**
   * 预初始化OCR Worker（应用启动时调用，提升首次识别速度）
   */
  async preInitialize() {
    if (this.isInitialized && this.worker) {
      return;
    }
    
    // 如果正在初始化，返回同一个Promise
    if (this.initializationPromise) {
      return this.initializationPromise;
    }
    
    // 延迟初始化，避免阻塞应用启动
    this.initializationPromise = new Promise((resolve) => {
      setTimeout(async () => {
        try {
          await this.initialize();
          console.log('OCR Worker 预初始化完成');
        } catch (error) {
          console.warn('OCR Worker 预初始化失败，将在首次使用时初始化:', error);
        }
        resolve();
      }, 1000); // 延迟1秒初始化
    });
    
    return this.initializationPromise;
  }

  /**
   * 初始化OCR工作器（优化版 - 更快）
   */
  async initialize() {
    if (this.isInitialized && this.worker) {
      return;
    }

    try {
      // 创建worker，使用优化的配置以提升速度
      this.worker = await createWorker({
        logger: () => {}, // 禁用详细日志以提升性能
        cachePath: './tesseract-cache', // 缓存路径，加速后续加载
      });
      
      // 加载多语言支持（英文+日语+中文，避免中文被误识别）
      // Tesseract.js v4 API: 先加载所有需要的语言，然后初始化
      console.log('[OCR] 开始加载语言包...');
      
      // 先加载英文（基础语言）
      try {
      await this.worker.loadLanguage('eng');
        console.log('[OCR] 英文语言包加载成功');
      } catch (e) {
        console.error('[OCR] 英文语言包加载失败:', e.message);
        throw new Error(`英文语言包加载失败: ${e.message}`);
      }
      
      // 加载语言包列表
      const languageList = ['eng'];
      
      // 尝试加载日语
      try {
        await this.worker.loadLanguage('jpn');
        languageList.push('jpn');
        console.log('[OCR] 日语语言包加载成功');
      } catch (e) {
        console.warn('[OCR] 日语语言包加载失败:', e.message);
      }
      
      // 尝试加载中文（简体）
      try {
        await this.worker.loadLanguage('chi_sim');
        languageList.push('chi_sim');
        console.log('[OCR] 中文语言包加载成功');
      } catch (e) {
        console.warn('[OCR] 中文语言包加载失败:', e.message);
      }
      
      const languages = languageList.join('+');
      console.log('[OCR] 已加载语言:', languages);
      
      // 初始化OCR引擎（Tesseract.js v4 API）
      // initialize方法接受语言字符串
      console.log('[OCR] 开始初始化OCR引擎，语言:', languages);
      await this.worker.initialize(languages);
      console.log('[OCR] Worker初始化完成，语言:', languages);
      
      // 方案2：优化OCR参数
      try {
        if (this.worker.setParameters) {
          await this.worker.setParameters({
            // 页面分割模式：7=单行文本，8=单词，6=单一文本块
            // 对于屏幕截图，优先使用7（单行）或8（单词）
            tessedit_pageseg_mode: '7', // 单行文本（从6改为7，更适合屏幕文字）
            preserve_interword_spaces: '1', // 保留单词间距
            tessedit_ocr_engine_mode: '1', // LSTM引擎（对多语言识别更好）
            // 针对多语言优化的参数
            tessedit_char_whitelist: '', // 不限制字符集（允许所有字符）
            classify_enable_learning: '0', // 禁用学习模式（提升速度）
            // 针对日语和中文的优化
            language_model_ngram_on: '0', // 禁用n-gram（提升速度）
            load_system_dawg: '0', // 不加载系统字典（提升速度）
            load_freq_dawg: '0', // 不加载频率字典（提升速度）
            load_unambig_dawg: '0', // 不加载无歧义字典（提升速度）
            load_punc_dawg: '0', // 不加载标点字典（提升速度）
            load_number_dawg: '0', // 不加载数字字典（提升速度）
            load_bigram_dawg: '0', // 不加载双字字典（提升速度）
          });
          console.log('[OCR] 参数设置成功（方案2：优化参数）');
        } else {
          console.log('[OCR] setParameters方法不可用，使用默认参数');
        }
      } catch (paramError) {
        console.warn('[OCR] 设置参数失败，使用默认参数:', paramError.message);
        // 如果setParameters失败，继续使用默认参数
      }
      
      this.isInitialized = true;
      console.log('OCR Worker 初始化完成（优化模式）');
    } catch (error) {
      console.error('OCR初始化失败:', error);
      if (this.worker) {
        try {
          await this.worker.terminate();
        } catch (e) {
          // 忽略清理错误
        }
        this.worker = null;
      }
      this.isInitialized = false;
      throw new Error(`OCR初始化失败: ${error.message}`);
    }
  }

  /**
   * 识别图片中的文字
   * @param {ImageData|HTMLImageElement|HTMLCanvasElement} image - 图片数据
   * @param {Object} options - 识别选项
   */
  async recognize(image, options = {}) {
    const logData = {
      timestamp: new Date().toISOString(),
      steps: []
    };
    
    if (!this.isInitialized || !this.worker) {
      await this.initialize();
    }

    try {
      // 步骤1: 验证输入图片
      logData.steps.push({
        step: 1,
        name: '验证输入图片',
        input: {
          type: image ? image.constructor.name : 'null',
          width: image ? image.width : 0,
          height: image ? image.height : 0
        }
      });
      
      // 确保图片数据有效
      if (!image) {
        throw new Error('图片数据为空');
      }

      // Tesseract.js可以直接接受Canvas，但需要确保数据有效
      if (!(image instanceof HTMLCanvasElement)) {
        throw new Error('图片必须是Canvas格式');
      }

      // 验证Canvas
      if (image.width === 0 || image.height === 0) {
        throw new Error('图片尺寸无效');
      }

      if (!this.worker) {
        throw new Error('OCR worker未初始化');
      }

      // 步骤2: 保存原始图片
      const originalImageData = image.toDataURL('image/png');
      logData.steps.push({
        step: 2,
        name: '保存原始图片',
        output: {
          width: image.width,
          height: image.height,
          dataUrlLength: originalImageData.length
        }
      });
      this._saveDebugImage(image, '01_original');

      // 步骤3: 图片预处理
      const processedCanvas = this._preprocessImage(image);
      logData.steps.push({
        step: 3,
        name: '图片预处理',
        input: {
          width: image.width,
          height: image.height
        },
        output: {
          width: processedCanvas.width,
          height: processedCanvas.height,
          scale: (processedCanvas.width / image.width).toFixed(2)
        }
      });
      this._saveDebugImage(processedCanvas, '02_processed');
      
      // 步骤4: 检查空白（改进版：在预处理前后都检测）
      // 先检测原始图片
      const originalStats = this._getNonBlankRatio(image);
      const isOriginalBlank = originalStats.ratio < 0.02;
      
      // 再检测预处理后的图片
      const processedStats = this._getNonBlankRatio(processedCanvas);
      const isProcessedBlank = processedStats.ratio < 0.02;
      
      logData.steps.push({
        step: 4,
        name: '空白检测',
        output: {
          originalIsBlank: isOriginalBlank,
          processedIsBlank: isProcessedBlank,
          originalStats: originalStats,
          processedStats: processedStats
        }
      });
      
      // 改进的空白检测逻辑：
      // 1. 如果原始图片对比度足够（>50），即使非空白像素少，也继续识别
      // 2. 如果预处理后图片对比度足够，也继续识别
      // 3. 只有原始和预处理后都判定为空白，且对比度低，才抛出错误
      const shouldSkip = isOriginalBlank && isProcessedBlank && 
                        originalStats.contrast < 50 && processedStats.contrast < 50;
      
      if (shouldSkip) {
        console.warn('[OCR] Both original and processed images detected as blank with low contrast');
        this._saveLog(logData);
        throw new Error('未检测到文字（选择的区域主要是空白）');
      } else if (isProcessedBlank && !isOriginalBlank) {
        // 如果只是预处理后判定为空白，可能是预处理过度，记录警告但继续识别
        console.warn('[OCR] Processed image detected as blank, but original is not. Continuing recognition...');
      } else if (originalStats.contrast > 50 || processedStats.contrast > 50) {
        // 如果对比度足够，即使非空白像素少，也继续识别
        console.log('[OCR] High contrast detected, continuing recognition despite low non-blank ratio');
      }
      
      // 步骤5: OCR识别（方案3：多策略识别）
      logData.steps.push({
        step: 5,
        name: 'OCR识别（多策略）',
        input: {
          width: processedCanvas.width,
          height: processedCanvas.height
        }
      });
      
      let result;
      try {
        // 方案3：多策略识别
        let results = [];
        const strategies = [
          { name: '默认模式', psm: '7' }, // 单行文本
          { name: '单词模式', psm: '8' }, // 单词
          { name: '文本块模式', psm: '6' } // 单一文本块
        ];
        
        const startTime = Date.now();
        
        // 检查worker是否有效
        if (!this.worker) {
          throw new Error('OCR worker未初始化');
        }
        
        console.log('[OCR] Starting multi-strategy recognition, canvas size:', processedCanvas.width, 'x', processedCanvas.height);
        console.log('[OCR] Worker initialized:', this.isInitialized);
        console.log('[OCR] Worker object:', !!this.worker);
        
        // 使用多种策略进行识别
        for (const strategy of strategies) {
          try {
            console.log(`[OCR] Trying strategy: ${strategy.name} (PSM=${strategy.psm})`);
            
            // 设置页面分割模式
            if (this.worker.setParameters) {
              await this.worker.setParameters({
                tessedit_pageseg_mode: strategy.psm
              });
            }
            
            // 执行识别
            const strategyResult = await this.worker.recognize(processedCanvas);
            
            if (strategyResult && strategyResult.data && strategyResult.data.text) {
              const text = strategyResult.data.text.trim();
              const confidence = strategyResult.data.confidence || 0;
              
              if (text.length > 0) {
                results.push({
                  strategy: strategy.name,
                  text: text,
                  confidence: confidence,
                  result: strategyResult
                });
                console.log(`[OCR] Strategy ${strategy.name} result:`, {
                  textLength: text.length,
                  confidence: confidence,
                  preview: text.substring(0, 50)
                });
              }
            }
          } catch (strategyError) {
            console.warn(`[OCR] Strategy ${strategy.name} failed:`, strategyError.message);
            // 继续尝试下一个策略
          }
        }
        
        const duration = Date.now() - startTime;
        console.log('[OCR] Multi-strategy recognition completed in', duration, 'ms');
        console.log('[OCR] Results count:', results.length);
        
        // 选择最佳结果
        if (results.length > 0) {
          // 按置信度排序，选择置信度最高的
          results.sort((a, b) => b.confidence - a.confidence);
          result = results[0].result;
          
          console.log('[OCR] Selected best result:', {
            strategy: results[0].strategy,
            confidence: results[0].confidence,
            textPreview: results[0].text.substring(0, 50)
          });
          
          logData.steps.push({
            step: 5,
            name: '多策略识别完成',
            output: {
              duration: `${duration}ms`,
              strategiesTried: strategies.length,
              resultsCount: results.length,
              selectedStrategy: results[0].strategy,
              confidence: results[0].confidence,
              allResults: results.map(r => ({
                strategy: r.strategy,
                confidence: r.confidence,
                textLength: r.text.length
              }))
            }
          });
        } else {
          // 如果没有结果，使用默认策略再试一次
          console.warn('[OCR] No results from multi-strategy, trying default recognition');
          if (this.worker.setParameters) {
            await this.worker.setParameters({
              tessedit_pageseg_mode: '7'
            });
          }
        result = await this.worker.recognize(processedCanvas);
          
          logData.steps.push({
            step: 5,
            name: 'OCR识别完成（默认模式）',
            output: {
              duration: `${duration}ms`,
              hasResult: !!result,
              hasData: !!(result && result.data)
            }
          });
        }
      } catch (recognizeError) {
        // 获取完整的错误信息
        let errorMessage = '未知错误';
        let errorStack = '';
        let errorName = '';
        
        try {
          errorMessage = recognizeError.message || recognizeError.toString() || '未知错误';
          errorStack = recognizeError.stack || '';
          errorName = recognizeError.name || 'Error';
        } catch (e) {
          // 如果无法读取错误信息，尝试转换为字符串
          try {
            errorMessage = String(recognizeError);
          } catch (e2) {
            errorMessage = '无法获取错误信息';
          }
        }
        
        const errorDetails = {
          message: errorMessage,
          stack: errorStack,
          name: errorName,
          toString: String(recognizeError),
          rawError: recognizeError ? JSON.stringify(recognizeError, Object.getOwnPropertyNames(recognizeError)) : 'null'
        };
        
        logData.steps.push({
          step: 5,
          name: 'OCR识别失败',
          error: errorDetails
        });
        this._saveLog(logData);
        console.error('[OCR] Tesseract recognize调用失败:', recognizeError);
        console.error('[OCR] 错误详情:', errorDetails);
        console.error('[OCR] 错误类型:', typeof recognizeError);
        console.error('[OCR] 错误对象:', recognizeError);
        throw new Error(`OCR识别过程失败: ${errorMessage}`);
      }

      // 步骤6: 提取识别结果
      if (!result || !result.data) {
        logData.steps.push({
          step: 6,
          name: '提取结果',
          error: 'OCR识别未返回有效数据'
        });
        this._saveLog(logData);
        throw new Error('OCR识别未返回有效数据');
      }

      const data = result.data;
      let recognizedText = data.text ? data.text.trim() : '';
      
      // 清理识别结果：移除多余的空白字符，但保留换行
      // 将多个连续空格替换为单个空格
      recognizedText = recognizedText.replace(/[ \t]+/g, ' ');
      // 移除行首行尾的空白
      recognizedText = recognizedText.split('\n').map(line => line.trim()).filter(line => line.length > 0).join('\n');
      
      const confidence = (data.confidence && typeof data.confidence === 'number') ? data.confidence : 0;

      // 方案B：文本分段和优化识别
      console.log('[OCR] Starting text segmentation (方案B)...');
      const segments = this._segmentTextByLanguage(recognizedText);
      console.log('[OCR] Text segmented into', segments.length, 'segments:', segments.map(s => ({
        language: s.language,
        text: s.text.substring(0, 20)
      })));
      
      logData.steps.push({
        step: 6.5,
        name: '文本分段（方案B）',
        output: {
          segmentsCount: segments.length,
          segments: segments.map(s => ({
            language: s.language,
            textLength: s.text.length,
            textPreview: s.text.substring(0, 30)
          }))
        }
      });
      
      // 如果分段成功，尝试对每段进行后处理优化
      if (segments.length > 1) {
        // 合并分段结果，保持原始顺序
        const optimizedText = segments.map(seg => seg.text).join(' ');
        console.log('[OCR] Optimized text after segmentation:', optimizedText.substring(0, 100));
        
        // 使用分段后的文本（如果分段有效）
        // 注意：这里我们暂时使用原始识别结果，因为动态切换语言包需要重新初始化worker
        // 分段主要用于后续的翻译优化
      }

      logData.steps.push({
        step: 6,
        name: '提取识别结果',
        output: {
          textLength: recognizedText.length,
          textPreview: recognizedText.substring(0, 100),
          confidence: confidence,
          fullText: recognizedText
        }
      });

      if (!recognizedText) {
        logData.steps.push({
          step: 6,
          name: '验证结果',
          error: 'OCR识别未返回有效文本'
        });
        this._saveLog(logData);
        throw new Error('OCR识别未返回有效文本');
      }

      // 保存完整日志
      logData.finalResult = {
        text: recognizedText,
        confidence: confidence
      };
      this._saveLog(logData);

      // 只提取文本和置信度，避免访问可能包含null的复杂结构
      return {
        text: recognizedText,
        words: [], // 暂时不返回words，避免null错误
        lines: [], // 暂时不返回lines，避免null错误
        confidence: confidence,
        paragraphs: [], // 暂时不返回paragraphs，避免null错误
        segments: segments || [] // 方案B：返回分段信息，用于优化翻译
      };
    } catch (error) {
      console.error('OCR识别失败:', error);
      
      // 检查是否是null访问错误
      if (error.message && (error.message.includes("Cannot read properties of null") || 
                            error.message.includes("reading 'left'") ||
                            error.message.includes("null"))) {
        console.error('检测到null访问错误，可能是Tesseract数据结构问题');
        throw new Error('OCR识别过程中发生数据错误，请重试');
      }
      
      // 如果识别失败，尝试重新初始化worker
      if (error.message && error.message.includes('SetImageFile')) {
        console.log('尝试重新初始化OCR工作器...');
        this.isInitialized = false;
        if (this.worker) {
          try {
            await this.worker.terminate();
          } catch (e) {
            // 忽略
          }
          this.worker = null;
        }
        // 不重试，直接抛出错误
      }
      throw error;
    }
  }

  /**
   * 检测语言
   */
  async detectLanguage(text) {
    // 语言检测逻辑（检测英语、日语、中文）
    
    // 检测日语（平假名、片假名）
    // 日语字符范围：
    // \u3040-\u309F: 平假名 (Hiragana)
    // \u30A0-\u30FF: 片假名 (Katakana)
    const japaneseKanaPattern = /[\u3040-\u309F\u30A0-\u30FF]/;
    const hasJapaneseKana = japaneseKanaPattern.test(text);
    
    // 检测中文（简体中文常用字符）
    // \u4E00-\u9FFF: CJK统一汉字
    // 但需要区分中文和日文汉字，通常通过上下文判断
    // 如果包含平假名或片假名，更可能是日语
    const chinesePattern = /[\u4E00-\u9FFF]/;
    const hasChinese = chinesePattern.test(text);
    
    // 检测英语（字母、数字、常见标点）
    const englishPattern = /^[a-zA-Z0-9\s.,!?;:'"()\-\[\]{}]+$/;
    const isPureEnglish = englishPattern.test(text.trim());
    
    // 优先级：日语假名 > 中文汉字 > 英语
    if (hasJapaneseKana) {
      return 'jpn'; // ISO 639-3 代码，映射到百度翻译API的'jp'
    }
    
    if (hasChinese && !hasJapaneseKana) {
      // 如果只有汉字没有假名，判断为中文
      // 但如果有明显的日语特征（如.exe等），可能是日语
      if (text.includes('.exe') || text.includes('プログラム') || text.includes('アプリ')) {
        return 'jpn'; // 可能是日语文件名
      }
      return 'zh'; // 中文
    }
    
    if (isPureEnglish) {
      return 'eng'; // ISO 639-3 代码，映射到百度翻译API的'en'
    }
    
    // 默认使用自动检测
    return 'auto';
  }

  /**
   * 方案B：按字符类型分段文本
   * @param {string} text - 要分段的文本
   * @returns {Array} 分段列表，每个段包含：text, language, startIndex, endIndex
   */
  _segmentTextByLanguage(text) {
    const segments = [];
    let currentSegment = '';
    let currentLanguage = null;
    let startIndex = 0;
    
    // 字符类型检测函数
    const getCharType = (char) => {
      const code = char.charCodeAt(0);
      
      // 日语假名
      if ((code >= 0x3040 && code <= 0x309F) || (code >= 0x30A0 && code <= 0x30FF)) {
        return 'jpn_kana';
      }
      
      // CJK统一汉字（可能是中文或日语汉字）
      if (code >= 0x4E00 && code <= 0x9FFF) {
        return 'cjk';
      }
      
      // 英文字母、数字
      if ((code >= 0x0041 && code <= 0x005A) || (code >= 0x0061 && code <= 0x007A) || 
          (code >= 0x0030 && code <= 0x0039)) {
        return 'eng';
      }
      
      // 常见标点和空格
      if (/[\s.,!?;:'"()\-\[\]{}]/.test(char)) {
        return 'punctuation';
      }
      
      return 'other';
    };
    
    // 确定段的语言类型
    const determineSegmentLanguage = (segmentText) => {
      // 如果包含日语假名，判定为日语
      if (/[\u3040-\u309F\u30A0-\u30FF]/.test(segmentText)) {
        return 'jpn';
      }
      
      // 如果只包含CJK汉字，需要进一步判断
      if (/^[\u4E00-\u9FFF]+$/.test(segmentText)) {
        // 检查上下文特征
        if (segmentText.includes('应用程序') || segmentText.includes('程序') || 
            segmentText.includes('应用') || segmentText.includes('软件')) {
          return 'zh'; // 常见中文词汇
        }
        // 默认判定为中文（因为翻译目标语言是中文）
        return 'zh';
      }
      
      // 如果只包含英文和数字
      if (/^[a-zA-Z0-9\s.,!?;:'"()\-\[\]{}]+$/.test(segmentText)) {
        return 'eng';
      }
      
      // 混合内容
      return 'mixed';
    };
    
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const charType = getCharType(char);
      
      // 确定当前字符应该属于哪个语言段
      let targetLanguage = null;
      
      if (charType === 'jpn_kana') {
        targetLanguage = 'jpn';
      } else if (charType === 'cjk') {
        // CJK字符：如果当前段已经有假名，归入日语；否则归入中文
        targetLanguage = currentLanguage === 'jpn' ? 'jpn' : 'zh';
      } else if (charType === 'eng') {
        targetLanguage = 'eng';
      } else if (charType === 'punctuation') {
        // 标点：跟随前一个段的语言，或归入当前段
        targetLanguage = currentLanguage || 'eng';
      } else {
        // 其他字符：跟随前一个段的语言
        targetLanguage = currentLanguage || 'eng';
      }
      
      // 如果语言类型改变，保存当前段并开始新段
      if (currentLanguage !== null && currentLanguage !== targetLanguage && currentSegment.length > 0) {
        // 标点和空格可以跟随前一个段
        if (charType === 'punctuation' && currentSegment.length > 0) {
          currentSegment += char;
          continue;
        }
        
        // 保存当前段
        segments.push({
          text: currentSegment.trim(),
          language: currentLanguage,
          startIndex: startIndex,
          endIndex: i
        });
        
        // 开始新段
        currentSegment = char;
        currentLanguage = targetLanguage;
        startIndex = i;
      } else {
        // 继续当前段
        currentSegment += char;
        if (currentLanguage === null) {
          currentLanguage = targetLanguage;
        }
      }
    }
    
    // 保存最后一个段
    if (currentSegment.length > 0) {
      const finalLanguage = determineSegmentLanguage(currentSegment);
      segments.push({
        text: currentSegment.trim(),
        language: finalLanguage,
        startIndex: startIndex,
        endIndex: text.length
      });
    }
    
    // 合并相邻的相同语言段
    const mergedSegments = [];
    for (let i = 0; i < segments.length; i++) {
      if (mergedSegments.length === 0) {
        mergedSegments.push(segments[i]);
      } else {
        const lastSegment = mergedSegments[mergedSegments.length - 1];
        if (lastSegment.language === segments[i].language && 
            lastSegment.endIndex === segments[i].startIndex) {
          // 合并相邻的相同语言段
          lastSegment.text += ' ' + segments[i].text;
          lastSegment.endIndex = segments[i].endIndex;
        } else {
          mergedSegments.push(segments[i]);
        }
      }
    }
    
    return mergedSegments.filter(seg => seg.text.length > 0);
  }

  /**
   * 方案B：对文本段使用对应语言包重新识别
   * @param {HTMLCanvasElement} canvas - 预处理后的图片
   * @param {Array} segments - 文本段列表
   * @returns {Promise<Array>} 识别结果列表
   */
  async _recognizeSegments(canvas, segments) {
    const results = [];
    
    // 为每个段创建识别任务
    for (const segment of segments) {
      try {
        // 根据语言类型选择语言包
        let languagePack = 'eng'; // 默认
        
        if (segment.language === 'jpn') {
          languagePack = 'jpn';
        } else if (segment.language === 'zh') {
          languagePack = 'chi_sim';
        } else if (segment.language === 'eng') {
          languagePack = 'eng';
        } else if (segment.language === 'mixed') {
          // 混合内容：使用多语言包
          languagePack = 'eng+jpn+chi_sim';
        }
        
        console.log(`[OCR] Recognizing segment with language pack: ${languagePack}`, {
          text: segment.text.substring(0, 30),
          language: segment.language
        });
        
        // 注意：Tesseract.js不支持动态切换语言包，所以这里我们使用整体识别
        // 但可以通过设置字符白名单来优化识别
        
        // 暂时跳过单独识别，因为需要重新初始化worker
        // 这里我们返回原始文本，后续可以在整体识别时优化
        results.push({
          segment: segment,
          recognizedText: segment.text, // 暂时使用原始文本
          confidence: 0,
          languagePack: languagePack
        });
      } catch (error) {
        console.warn(`[OCR] Failed to recognize segment:`, error.message);
        // 如果识别失败，使用原始文本
        results.push({
          segment: segment,
          recognizedText: segment.text,
          confidence: 0,
          languagePack: 'unknown'
        });
      }
    }
    
    return results;
  }

  /**
   * 预处理图片以提升OCR准确率（增强版 - 方案1+4）
   * 包括：高分辨率放大、二值化、降噪、锐化、自适应阈值
   */
  _preprocessImage(canvas) {
    // 方案4：提高图片分辨率 - 增大放大倍数
    const minWidth = 400;  // 最小宽度（从300提升到400）
    const minHeight = 150;  // 最小高度（从100提升到150）
    const maxWidth = 3200; // 最大宽度（从2400提升到3200）
    const maxHeight = 2400; // 最大高度（从1800提升到2400）
    const maxScale = 6; // 最大放大倍数（从4提升到6）
    
    // 创建处理后的canvas
    let processedCanvas = document.createElement('canvas');
    let ctx = processedCanvas.getContext('2d', {
      willReadFrequently: true,
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'high'
    });
    
    // 步骤1: 智能尺寸调整（方案4：提高分辨率）
    let width = canvas.width;
    let height = canvas.height;
    let scale = 1;
    
    // 如果图片太小，放大以提升识别准确率
    if (width < minWidth || height < minHeight) {
      const scaleX = minWidth / width;
      const scaleY = minHeight / height;
      scale = Math.max(scaleX, scaleY);
      // 限制最大放大倍数（方案4：提升到6倍）
      scale = Math.min(scale, maxScale);
      width = Math.floor(width * scale);
      height = Math.floor(height * scale);
    } 
    // 如果图片太大，适度缩小
    else if (width > maxWidth || height > maxHeight) {
      scale = Math.min(maxWidth / width, maxHeight / height);
      width = Math.floor(width * scale);
      height = Math.floor(height * scale);
    }
    
    processedCanvas.width = width;
    processedCanvas.height = height;
    
    // 使用高质量缩放绘制原图
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, width, height);
    
    // 方案1：增强图片预处理
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const pixelCount = width * height;
    
    // 步骤2: 转换为灰度图并计算统计信息
    const grayData = new Uint8Array(pixelCount);
    let sumGray = 0;
    let minGray = 255;
    let maxGray = 0;
    
    for (let i = 0; i < data.length; i += 4) {
      const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      grayData[i / 4] = gray;
      sumGray += gray;
      minGray = Math.min(minGray, gray);
      maxGray = Math.max(maxGray, gray);
    }
    const avgGray = sumGray / pixelCount;
    const contrast = maxGray - minGray;
    
    // 计算标准差（对比度指标）
    let variance = 0;
    for (let i = 0; i < pixelCount; i++) {
      variance += Math.pow(grayData[i] - avgGray, 2);
    }
    const stdDev = Math.sqrt(variance / pixelCount);
    
    // 步骤2.5: 暗色图片亮度增强（针对太暗的图片）
    // 如果平均灰度值 < 100 或对比度 < 100，进行亮度增强
    const isDarkImage = avgGray < 100 || contrast < 100;
    if (isDarkImage) {
      console.log('[OCR] Detected dark image, applying brightness enhancement', {
        avgGray: avgGray.toFixed(2),
        contrast: contrast,
        minGray: minGray,
        maxGray: maxGray
      });
      
      // 计算亮度增强系数（将平均灰度提升到至少120）
      const targetAvgGray = 120;
      const brightnessFactor = targetAvgGray / Math.max(avgGray, 30); // 避免除以0
      const brightnessBoost = Math.min(brightnessFactor, 2.5); // 限制最大增强倍数
      
      // 应用亮度增强（线性拉伸）
      for (let i = 0; i < data.length; i += 4) {
        const r = Math.min(255, Math.max(0, data[i] * brightnessBoost));
        const g = Math.min(255, Math.max(0, data[i + 1] * brightnessBoost));
        const b = Math.min(255, Math.max(0, data[i + 2] * brightnessBoost));
        
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        
        // 更新灰度数据
        const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        grayData[i / 4] = gray;
      }
      
      // 重新计算统计信息
      sumGray = 0;
      minGray = 255;
      maxGray = 0;
      for (let i = 0; i < pixelCount; i++) {
        sumGray += grayData[i];
        minGray = Math.min(minGray, grayData[i]);
        maxGray = Math.max(maxGray, grayData[i]);
      }
      const newAvgGray = sumGray / pixelCount;
      console.log('[OCR] Brightness enhancement applied', {
        oldAvgGray: avgGray.toFixed(2),
        newAvgGray: newAvgGray.toFixed(2),
        brightnessBoost: brightnessBoost.toFixed(2)
      });
    }
    
    // 步骤3: Otsu自适应阈值二值化（方案1）
    const threshold = this._otsuThreshold(grayData, pixelCount);
    
    // 步骤4: 二值化处理
    for (let i = 0; i < data.length; i += 4) {
      const gray = grayData[i / 4];
      const binary = gray > threshold ? 255 : 0;
      data[i] = binary;     // R
      data[i + 1] = binary; // G
      data[i + 2] = binary; // B
      // data[i + 3] 保持alpha通道不变
    }
    
    // 步骤5: 降噪处理（方案1：中值滤波）
    this._medianFilter(data, width, height);
    
    // 步骤6: 形态学操作去除小噪点（方案1）
    this._morphologicalOpening(data, width, height);
    
    // 步骤7: 锐化处理（方案1：Unsharp Mask）
    this._unsharpMask(data, width, height, grayData);
    
    // 写回处理后的图像数据
    ctx.putImageData(imageData, 0, 0);
    
    return processedCanvas;
  }
  
  /**
   * Otsu自适应阈值算法（方案1）
   */
  _otsuThreshold(grayData, pixelCount) {
    // 计算直方图
    const histogram = new Array(256).fill(0);
    for (let i = 0; i < pixelCount; i++) {
      histogram[grayData[i]]++;
    }
    
    // Otsu算法计算最佳阈值
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += i * histogram[i];
    }
    
    let sumB = 0;
    let wB = 0;
    let wF = 0;
    let maxVariance = 0;
    let threshold = 128;
    
    for (let i = 0; i < 256; i++) {
      wB += histogram[i];
      if (wB === 0) continue;
      
      wF = pixelCount - wB;
      if (wF === 0) break;
      
      sumB += i * histogram[i];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      
      const variance = wB * wF * Math.pow(mB - mF, 2);
      if (variance > maxVariance) {
        maxVariance = variance;
        threshold = i;
      }
    }
    
    return threshold;
  }
  
  /**
   * 中值滤波降噪（方案1）
   */
  _medianFilter(data, width, height) {
    const tempData = new Uint8ClampedArray(data);
    const kernelSize = 3;
    const radius = Math.floor(kernelSize / 2);
    
    for (let y = radius; y < height - radius; y++) {
      for (let x = radius; x < width - radius; x++) {
        const values = [];
        for (let ky = -radius; ky <= radius; ky++) {
          for (let kx = -radius; kx <= radius; kx++) {
            const idx = ((y + ky) * width + (x + kx)) * 4;
            values.push(tempData[idx]); // 使用R通道（已经是灰度值）
          }
        }
        // 排序并取中值
        values.sort((a, b) => a - b);
        const median = values[Math.floor(values.length / 2)];
        
        const idx = (y * width + x) * 4;
        data[idx] = median;
        data[idx + 1] = median;
        data[idx + 2] = median;
      }
    }
  }
  
  /**
   * 形态学开运算（去除小噪点）（方案1）
   */
  _morphologicalOpening(data, width, height) {
    // 先腐蚀后膨胀
    this._erode(data, width, height);
    this._dilate(data, width, height);
  }
  
  /**
   * 腐蚀操作
   */
  _erode(data, width, height) {
    const tempData = new Uint8ClampedArray(data);
    const kernelSize = 2;
    const radius = Math.floor(kernelSize / 2);
    
    for (let y = radius; y < height - radius; y++) {
      for (let x = radius; x < width - radius; x++) {
        let minVal = 255;
        for (let ky = -radius; ky <= radius; ky++) {
          for (let kx = -radius; kx <= radius; kx++) {
            const idx = ((y + ky) * width + (x + kx)) * 4;
            minVal = Math.min(minVal, tempData[idx]);
          }
        }
        const idx = (y * width + x) * 4;
        data[idx] = minVal;
        data[idx + 1] = minVal;
        data[idx + 2] = minVal;
      }
    }
  }
  
  /**
   * 膨胀操作
   */
  _dilate(data, width, height) {
    const tempData = new Uint8ClampedArray(data);
    const kernelSize = 2;
    const radius = Math.floor(kernelSize / 2);
    
    for (let y = radius; y < height - radius; y++) {
      for (let x = radius; x < width - radius; x++) {
        let maxVal = 0;
        for (let ky = -radius; ky <= radius; ky++) {
          for (let kx = -radius; kx <= radius; kx++) {
            const idx = ((y + ky) * width + (x + kx)) * 4;
            maxVal = Math.max(maxVal, tempData[idx]);
          }
        }
        const idx = (y * width + x) * 4;
        data[idx] = maxVal;
        data[idx + 1] = maxVal;
        data[idx + 2] = maxVal;
      }
    }
  }
  
  /**
   * Unsharp Mask锐化（方案1）
   */
  _unsharpMask(data, width, height, grayData) {
    const amount = 0.5; // 锐化强度
    const radius = 1;
    const threshold = 0; // 锐化阈值
    
    // 创建高斯模糊版本
    const blurred = this._gaussianBlur(grayData, width, height, radius);
    
    // 应用锐化
    for (let i = 0; i < data.length; i += 4) {
      const idx = i / 4;
      const original = grayData[idx];
      const blurredVal = blurred[idx];
      const diff = original - blurredVal;
      
      if (Math.abs(diff) > threshold) {
        const sharpened = Math.min(255, Math.max(0, original + diff * amount));
        data[i] = sharpened;
        data[i + 1] = sharpened;
        data[i + 2] = sharpened;
      }
    }
  }
  
  /**
   * 高斯模糊
   */
  _gaussianBlur(grayData, width, height, radius) {
    const result = new Uint8Array(grayData.length);
    const sigma = radius / 3;
    const kernelSize = radius * 2 + 1;
    const kernel = [];
    let sum = 0;
    
    // 生成高斯核
    for (let i = -radius; i <= radius; i++) {
      const value = Math.exp(-(i * i) / (2 * sigma * sigma));
      kernel.push(value);
      sum += value;
    }
    
    // 归一化
    for (let i = 0; i < kernel.length; i++) {
      kernel[i] /= sum;
    }
    
    // 水平方向模糊
    const temp = new Uint8Array(grayData.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let value = 0;
        for (let k = -radius; k <= radius; k++) {
          const px = Math.max(0, Math.min(width - 1, x + k));
          value += grayData[y * width + px] * kernel[k + radius];
        }
        temp[y * width + x] = value;
      }
    }
    
    // 垂直方向模糊
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let value = 0;
        for (let k = -radius; k <= radius; k++) {
          const py = Math.max(0, Math.min(height - 1, y + k));
          value += temp[py * width + x] * kernel[k + radius];
        }
        result[y * width + x] = value;
      }
    }
    
    return result;
  }

  /**
   * 保存调试图片
   */
  _saveDebugImage(canvas, prefix) {
    try {
      const timestamp = Date.now();
      const dataUrl = canvas.toDataURL('image/png');
      
      // 通过IPC发送到主进程保存
      if (window.electronAPI && window.electronAPI.saveDebugImage) {
        window.electronAPI.saveDebugImage(dataUrl, `${prefix}_${timestamp}.png`).catch(err => {
          console.warn('保存调试图片失败:', err);
        });
      } else {
        console.warn('electronAPI.saveDebugImage 不可用，无法保存调试图片');
      }
    } catch (error) {
      console.warn('保存调试图片失败:', error.message);
    }
  }

  /**
   * 保存识别流程日志
   */
  _saveLog(logData) {
    try {
      if (window.electronAPI && window.electronAPI.saveDebugLog) {
        window.electronAPI.saveDebugLog(logData);
      } else {
        // 备用方案：输出到控制台
        console.log('=== OCR识别流程日志 ===');
        console.log(JSON.stringify(logData, null, 2));
      }
    } catch (error) {
      console.warn('保存日志失败:', error.message);
    }
  }

  /**
   * 检查图片是否主要是空白（改进版）
   * 注意：此方法已被改进，现在使用_getNonBlankRatio获取更详细的信息
   */
  _isMostlyBlank(canvas) {
    const stats = this._getNonBlankRatio(canvas);
    // 降低阈值：从5%降低到2%，因为预处理后可能改变像素分布
    // 同时考虑对比度：如果对比度足够，即使非空白像素少也可能是有效文字
    return stats.ratio < 0.02 && stats.contrast < 50;
  }
  
  /**
   * 获取非空白像素比例（用于调试和更精确的判断）
   */
  _getNonBlankRatio(canvas) {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    // 计算非空白像素比例
    let nonBlankPixels = 0;
    let totalPixels = 0;
    let minGray = 255;
    let maxGray = 0;
    
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      
      totalPixels++;
      minGray = Math.min(minGray, gray);
      maxGray = Math.max(maxGray, gray);
      
      // 改进的空白检测：
      // 1. 对于原始图片：灰度值 < 240 认为是非空白
      // 2. 对于二值化后的图片：灰度值 < 250 认为是非空白（因为二值化后文字是0或接近0）
      // 这里使用更宽松的条件：灰度值 < 250
      if (gray < 250) {
        nonBlankPixels++;
      }
    }
    
    const nonBlankRatio = nonBlankPixels / totalPixels;
    const contrast = maxGray - minGray;
    
    // 如果对比度足够高（>50），即使非空白像素少，也可能包含文字
    // 返回非空白比例和对比度信息
    return {
      ratio: nonBlankRatio,
      contrast: contrast,
      minGray: minGray,
      maxGray: maxGray
    };
  }

  /**
   * 释放资源
   */
  async terminate() {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
      this.isInitialized = false;
    }
  }
}

// 单例模式
export const ocrService = new OCRService();

