/**
 * Multi-Agent CLI for Nurse Scheduler Project
 * Supports: AI Agent, Gemma 3, Qwen 3
 * Standard: OpenAI-compatible API
 */

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log(`
🚀 AI Agent CLI - Nurse Scheduler

Usage:
  node --env-file=.env.local scripts/ai-agent.mjs [options] "Your message"

Options:
  --unified (default)  Use Qwen4-35B-A3B Primary (https://pnt.badt.vn/qwen4/v1)
  --gemma              Alias -> Qwen4-35B-A3B (https://pnt.badt.vn/qwen4/v1)
  --qwen               Use Qwen2.5-7B Fast Fallback (https://pnt.badt.vn/qwen/v1)
  --system "..."       Set system prompt
  --stream             Enable streaming response
  --help, -h           Show this help

Example:
  node --env-file=.env.local scripts/ai-agent.mjs --qwen "Tối ưu hàm tính lương nhân viên" --stream
  `);
  process.exit(0);
}

// Configuration (PNT cluster allows direct access without token; token optional)
const API_TOKEN = process.env.AI_API_TOKEN || "";

// Parse arguments
let mode = 'unified';
let systemPrompt = "Bạn là trợ lý AI y tế thông minh, hỗ trợ dự án NurseFlow.";
let isStream = false;
let userPrompt = "";

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--gemma') mode = 'gemma';
  else if (args[i] === '--qwen') mode = 'qwen';
  else if (args[i] === '--unified') mode = 'unified';
  else if (args[i] === '--stream') isStream = true;
  else if (args[i] === '--system' && args[i+1]) {
    systemPrompt = args[i+1];
    i++;
  } else if (!args[i].startsWith('--')) {
    userPrompt = args[i];
  }
}

if (!userPrompt) {
  console.error("❌ Error: Missing user message.");
  process.exit(1);
}

// Map settings (Chuẩn hóa cụm GPU nội viện pnt.badt.vn: Primary Qwen4-35B-A3B -> Fallback Qwen2.5-7B)
const CONFIGS = {
  unified: {
    baseUrl: process.env.PNT_QWEN4_BASE_URL || "https://pnt.badt.vn/qwen4/v1",
    model: process.env.PNT_QWEN4_MODEL || "qwen4-35b-a3b"
  },
  gemma: {
    baseUrl: process.env.PNT_QWEN4_BASE_URL || "https://pnt.badt.vn/qwen4/v1",
    model: process.env.PNT_QWEN4_MODEL || "qwen4-35b-a3b"
  },
  qwen: {
    baseUrl: process.env.PNT_QWEN_BASE_URL || "https://pnt.badt.vn/qwen/v1",
    model: process.env.PNT_QWEN_MODEL || "qwen2.5-7b"
  }
};

const currentConfig = CONFIGS[mode];

async function processStream(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  process.stdout.write("\n✅ Response (Streaming): ");
  
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    
    for (const line of lines) {
      handleStreamLine(line);
    }
  }
  console.log("\n");
}

async function processStreamFromText(text) {
  process.stdout.write("\n✅ Response (Auto-detected Stream): ");
  const lines = text.split('\n');
  for (const line of lines) {
    handleStreamLine(line);
  }
  console.log("\n");
}

function handleStreamLine(line) {
  const trimmedLine = line.trim();
  if (trimmedLine === '' || trimmedLine === 'data: [DONE]') return;
  if (trimmedLine.startsWith('data: ')) {
    const jsonStr = trimmedLine.substring(6);
    try {
      const json = JSON.parse(jsonStr);
      const content = json.choices[0]?.delta?.content || json.choices[0]?.message?.content || "";
      process.stdout.write(content);
    } catch {}
  }
}

async function runWithRetry(maxRetries = 3) {
  console.log(`\x1b[36m🤖 Calling ${mode.toUpperCase()} Agent (Base: ${currentConfig.baseUrl})...\x1b[0m`);
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(`${currentConfig.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${API_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: currentConfig.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
          stream: isStream,
          max_tokens: 2048,
          temperature: 0.7
        })
      });

      // Handle Rate Limiting
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After') || 5;
        console.warn(`\x1b[33m⚠️ Rate limited. Waiting ${retryAfter}s before retry ${attempt}/${maxRetries}...\x1b[0m`);
        await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
        continue;
      }

      if (!response.ok) {
        const errData = await response.text();
        throw new Error(`API Error ${response.status}: ${errData}`);
      }

      const contentType = response.headers.get('Content-Type') || '';
      
      if (isStream || contentType.includes('text/event-stream')) {
        await processStream(response);
      } else {
        const text = await response.text();
        try {
          const data = JSON.parse(text);
          console.log("\n✅ Response:");
          console.log("--------------------------------------------------");
          console.log(data.choices[0].message.content);
          console.log("--------------------------------------------------");
        } catch (e) {
          if (text.includes('data: ')) {
            // Server returned stream but no header
            await processStreamFromText(text);
          } else {
            throw new Error(`Failed to parse JSON: ${e.message}. Raw: ${text.substring(0, 100)}`);
          }
        }
      }
      return; 

    } catch (error) {
      console.error(`\x1b[31m❌ Attempt ${attempt} failed: ${error.message}\x1b[0m`);
      if (attempt === maxRetries) {
        console.error("💀 Max retries reached. Giving up.");
        process.exit(1);
      }
      const waitTime = Math.pow(2, attempt); // Exponential backoff
      console.log(`🔄 Retrying in ${waitTime}s...`);
      await new Promise(resolve => setTimeout(resolve, waitTime * 1000));
    }
  }
}

runWithRetry();
