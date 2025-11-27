// 翻译服务
import axios from 'axios';
import CryptoJS from 'crypto-js';

export class TranslationService {
  constructor() {
    this.currentAPI = null;
    this.apiKey = null;
    this.cache = new Map(); // 简单的内存缓存
  }

  /**
   * 设置翻译API配置
   * @param {string} apiType - 'baidu' | 'tencent' | 'youdao'
   * @param {string} apiKey - API密钥
   */
  setAPIConfig(apiType, apiKey) {
    this.currentAPI = apiType;
    this.apiKey = apiKey;
  }

  /**
   * 百度翻译API
   */
  async translateWithBaidu(text, from = 'auto', to = 'zh') {
    if (!this.apiKey) {
      throw new Error('未配置百度翻译API密钥');
    }

    // 检查API密钥格式
    if (!this.apiKey.includes(':')) {
      throw new Error('API密钥格式错误，应为：APP ID:密钥\n例如：20201234567890:abc123def456');
    }
    
    const [appId, secretKey] = this.apiKey.split(':');
    if (!appId || !appId.trim() || !secretKey || !secretKey.trim()) {
      throw new Error('API密钥格式错误，应为：APP ID:密钥\n请确保APP ID和密钥都已填写');
    }

    const salt = Date.now().toString();
    const query = text;
    const signStr = appId + query + salt + secretKey;
    const sign = CryptoJS.MD5(signStr).toString();

    try {
      const response = await axios.post('https://fanyi-api.baidu.com/api/trans/vip/translate', null, {
        params: {
          q: query,
          from: from,
          to: to,
          appid: appId,
          salt: salt,
          sign: sign
        },
        timeout: 10000, // 10秒超时
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });

      if (response.data.error_code) {
        throw new Error(`百度翻译错误: ${response.data.error_msg}`);
      }

      // 百度翻译API可能返回多个片段（对于长文本），需要合并所有结果
      const transResults = response.data.trans_result || [];
      if (transResults.length === 0) {
        throw new Error('百度翻译返回结果为空');
      }

      // 合并所有片段的原文和译文
      const originalParts = transResults.map(item => item.src);
      const translatedParts = transResults.map(item => item.dst);
      
      // 保持原文和译文的对应关系，用换行符连接
      const original = originalParts.join('\n');
      const translated = translatedParts.join('\n');

      return {
        original: original,
        translated: translated,
        from: response.data.from || from,
        to: to
      };
    } catch (error) {
      console.error('百度翻译失败:', error);
      
      // 处理不同类型的错误
      if (error.response) {
        // API返回了错误响应
        const errorData = error.response.data;
        if (errorData.error_code) {
          throw new Error(`百度翻译错误 (错误代码: ${errorData.error_code}): ${errorData.error_msg || '未知错误'}`);
        }
        throw new Error(`API请求失败: ${error.response.status} ${error.response.statusText}`);
      } else if (error.request) {
        // 请求已发出但没有收到响应
        throw new Error('网络错误：无法连接到百度翻译服务器。请检查网络连接或稍后重试。');
      } else {
        // 其他错误
        throw new Error(`请求失败: ${error.message}`);
      }
    }
  }

  /**
   * 腾讯翻译API
   */
  async translateWithTencent(text, from = 'auto', to = 'zh') {
    // TODO: 实现腾讯翻译API
    throw new Error('腾讯翻译API暂未实现');
  }

  /**
   * 有道翻译API
   */
  async translateWithYoudao(text, from = 'auto', to = 'zh') {
    // TODO: 实现有道翻译API
    throw new Error('有道翻译API暂未实现');
  }

  /**
   * 翻译文本
   * @param {string} text - 要翻译的文本
   * @param {string} from - 源语言（默认自动检测）
   * @param {string} to - 目标语言（默认中文）
   */
  async translate(text, from = 'auto', to = 'zh') {
    if (!text || !text.trim()) {
      throw new Error('翻译文本不能为空');
    }

    // 检查缓存
    const cacheKey = `${this.currentAPI}_${from}_${to}_${text}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    if (!this.currentAPI || !this.apiKey) {
      throw new Error('请先在设置中配置翻译API');
    }

    let result;
    switch (this.currentAPI) {
      case 'baidu':
        result = await this.translateWithBaidu(text, from, to);
        break;
      case 'tencent':
        result = await this.translateWithTencent(text, from, to);
        break;
      case 'youdao':
        result = await this.translateWithYoudao(text, from, to);
        break;
      default:
        throw new Error(`不支持的翻译API: ${this.currentAPI}`);
    }

    // 存入缓存
    this.cache.set(cacheKey, result);
    
    return result;
  }

  /**
   * 清除缓存
   */
  clearCache() {
    this.cache.clear();
  }
}

// 单例模式
export const translationService = new TranslationService();

