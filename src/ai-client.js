/**
 * OpenAI 兼容格式的 AI 客户端
 *
 * 支持任意兼容 OpenAI chat/completions 接口的服务商：
 *   - OpenAI、Claude (兼容代理)、通义千问、豆包、第三方中转等
 *
 * 只需配置 baseURL + apiKey + model 即可切换
 */

const DEFAULT_TIMEOUT = 120_000; // 120s — 生成页面代码可能较慢
const RETRY_DELAY = 3_000;

/**
 * 调用 chat completions 接口
 * @param {{ baseURL: string, apiKey: string, model: string }} config
 * @param {{ role: string, content: string }[]} messages
 * @returns {Promise<string>} AI 回复的文本
 */
async function chatCompletion(config, messages) {
  const { baseURL, apiKey, model } = config;
  const url = `${baseURL.replace(/\/+$/, '')}/chat/completions`;

  const body = JSON.stringify({
    model,
    messages,
    temperature: 0.3,
    stream: true,
  });

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };

  let lastError;

  // 最多尝试 2 次（初次 + 1 次重试）
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      await sleep(RETRY_DELAY);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body,
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        console.log('res is not ok:', res.status, text);
        const shouldRetry = res.status === 429 || res.status >= 500;

        if (shouldRetry && attempt === 0) {
          lastError = new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
          continue;
        }

        throw new Error(
          `AI API 请求失败 (HTTP ${res.status}): ${text.slice(0, 300)}`
        );
      }

      // 流式读取
      const chunks = [];
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let charCount = 0;
      const spinners = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
      let spinnerIdx = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === 'data: [DONE]') continue;
          if (!trimmed.startsWith('data: ')) continue;

          try {
            const json = JSON.parse(trimmed.slice(6));
            const token = json.choices?.[0]?.delta?.content;
            if (token) {
              chunks.push(token);
              charCount += token.length;
              spinnerIdx = (spinnerIdx + 1) % spinners.length;
              process.stdout.write(`\r   ${spinners[spinnerIdx]} 生成中... ${charCount} 字符`);
            }
          } catch {
            // 忽略解析失败的行
          }
        }
      }

      process.stdout.write('\r' + ' '.repeat(40) + '\r'); // 清除进度行

      const content = chunks.join('');
      if (!content) {
        throw new Error('AI API 返回内容为空');
      }

      return content;
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new Error(`AI API 请求超时 (${DEFAULT_TIMEOUT / 1000}s)`);
      }
      lastError = err;
      if (attempt === 0 && err.message?.includes('HTTP')) continue;
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { chatCompletion };
