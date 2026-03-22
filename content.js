const fs = require('fs');
const path = require('path');
const axios = require('axios');

const API_KEY = "AIzaSyAZfj89kST0CrwKSK_pyzC7SqHYukN69jc"; // ← thay bằng key thật của bạn nếu cần
const promptsDir = path.join(__dirname, 'prompts');
const outputDir = path.join(__dirname, 'output');

// Danh sách model thử theo thứ tự ưu tiên (từ mới → cũ, ổn định → dự phòng)
const MODEL_VARIANTS = [
  'gemini-2.5-flash',           // model mới, mạnh, khuyến nghị 2026
  'gemini-flash-latest',        // alias mới nhất của dòng flash
  'gemini-1.5-flash',           // vẫn còn hỗ trợ ở nhiều region
  'gemini-1.5-flash-002',       // phiên bản cụ thể ổn định
  'gemini-1.5-pro',             // dự phòng nếu flash hết quota
];

async function generateWithModel(url, promptContent) {
  try {
    const response = await axios.post(url, {
      contents: [{ parts: [{ text: promptContent }] }],
      // Có thể thêm generationConfig nếu cần
      // generationConfig: { temperature: 0.7, maxOutputTokens: 8192 }
    }, {
      timeout: 60000, // tránh treo quá lâu
    });

    const candidate = response?.data?.candidates?.[0];
    if (!candidate?.content?.parts?.[0]?.text) {
      throw new Error("Không tìm thấy nội dung trong response");
    }

    let text = candidate.content.parts[0].text
      .replace(/```html/gi, '')
      .replace(/```/g, '')
      .trim();

    return text;
  } catch (err) {
    throw err;
  }
}

async function runAutomation() {
  try {
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    const files = fs.readdirSync(promptsDir)
      .filter(f => f.endsWith('.txt'))
      .sort((a, b) => {
        const numA = parseInt(a.match(/\d+/)?.[0] || 0);
        const numB = parseInt(b.match(/\d+/)?.[0] || 0);
        return numA - numB;
      });

    console.log(`🚀 Bắt đầu xử lý ${files.length} bài viết...`);

    for (let i = 0; i < files.length; i++) {
      const fileName = files[i];
      const promptPath = path.join(promptsDir, fileName);
      const promptContent = fs.readFileSync(promptPath, 'utf8').trim();

      console.log(`\n[${i + 1}/${files.length}] Xử lý: ${fileName}`);

      let success = false;

      for (const model of MODEL_VARIANTS) {
        if (success) break;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;

        console.log(`  → Thử model: ${model}`);

        try {
          const text = await generateWithModel(url, promptContent);

          const outputFileName = `result_${fileName.replace('.txt', '.html')}`;
          fs.writeFileSync(path.join(outputDir, outputFileName), text, 'utf-8');

          console.log(`✅ Thành công với ${model}`);
          success = true;

        } catch (err) {
          if (err.response) {
            const status = err.response.status;
            const msg = err.response.data?.error?.message || err.message;

            console.warn(`  × Thất bại (${status}): ${msg.substring(0, 120)}...`);

            if (status === 404 || status === 400) {
              console.log(`     Model ${model} không tồn tại → thử model tiếp theo`);
            } else if (status === 429) {
              console.log(`     Quá rate limit → chờ 10 giây...`);
              await new Promise(r => setTimeout(r, 10000));
            } else if (status === 403) {
              console.error(`     API key không có quyền hoặc hết quota. Kiểm tra tại: https://aistudio.google.com/app/apikey`);
              return; // dừng luôn nếu key lỗi
            }
          } else {
            console.error(`  × Lỗi mạng/kết nối: ${err.message}`);
          }
        }
      }

      if (!success) {
        console.error(`❌ Không model nào hoạt động cho bài ${fileName}`);
      }

      // Delay giữa các request để tránh rate limit
      await new Promise(r => setTimeout(r, 6000));
    }

    console.log("\nHoàn tất toàn bộ!");
  } catch (err) {
    console.error("Lỗi hệ thống:", err);
  }
}

runAutomation();