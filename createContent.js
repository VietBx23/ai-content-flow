const fs = require('fs');
const path = require('path');

const repoBase = path.join(__dirname, 'seo-geo-claude-skills');

// Hàm đọc SKILL.md
function getSkill(category, skillName) {
    const filePath = path.join(repoBase, category, skillName, 'SKILL.md');
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : "";
}

// Gom "não bộ" - Đọc 1 lần dùng chung
const seoWriter = getSkill('build', 'seo-content-writer');
const geoOptimizer = getSkill('build', 'geo-content-optimizer');
const eeat = fs.readFileSync(path.join(repoBase, 'references', 'core-eeat-benchmark.md'), 'utf8');

// Đọc data JSON
const rawData = JSON.parse(fs.readFileSync('website_rich_data.json', 'utf8'));

// CẤU HÌNH: 1 bài 1 file cho chắc (Vì Groq đang bóp TPM rất gắt)
const CHUNK_SIZE = 1; 

if (!fs.existsSync('./prompts')) fs.mkdirSync('./prompts');

rawData.forEach((article, index) => {
    // TẠO NỘI DUNG RIÊNG CHO TỪNG FILE
    let currentArticleData = `
[[ARTICLE_SOURCE_START]]
ID: ${index + 1}
ORIGINAL_TITLE: ${article.title}
ORIGINAL_HTML: 
${article.htmlContent}
[[ARTICLE_SOURCE_END]]
`;

    const FINAL_PROMPT = `
### ROLE: SENIOR SEO & GEO CONTENT ARCHITECT
### FRAMEWORKS: 
${seoWriter.substring(0, 3000)} 
${geoOptimizer.substring(0, 2000)}
${eeat.substring(0, 2000)}

### MISSION:
REWRITE Article #${index + 1} for 'GLOBAL SUCCESS' agency (Ho Chi Minh City).
Professional English, B2B Tone, HTML Format.

### SOURCE DATA:
${currentArticleData}

### OUTPUT INSTRUCTION:
Output ONLY the rewritten HTML for Article #${index + 1}. Do not repeat the prompt.
`;

    // Lưu file với tên riêng biệt theo ID bài viết
    const fileName = `./prompts/PROMPT_ARTICLE_${index + 1}.txt`;
    fs.writeFileSync(fileName, FINAL_PROMPT, 'utf-8');
    console.log(`✅ Đã tạo file: ${fileName}`);
});

console.log(`--------------------------------------------------`);
console.log(`🎯 Xong! Đã tạo ${rawData.length} file prompt riêng biệt.`);
console.log(`Mỗi file giờ chắc chắn khác nhau vì chứa nội dung bài viết riêng.`);