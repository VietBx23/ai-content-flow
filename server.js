const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const fs = require('fs');

puppeteer.use(StealthPlugin());

const BASE_URL = 'https://www.mainstreethost.com/';

async function startScraping() {
    const browser = await puppeteer.launch({
        headless: "new",
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    try {
        console.log(`Đang quét danh sách Menu tại: ${BASE_URL}`);
        await page.goto(BASE_URL, { waitUntil: 'networkidle2' });

        const linksToScrape = await page.evaluate((baseUrl) => {
            const foundLinks = new Set();
            // Lấy link từ menu chính và các section quan trọng
            const elements = document.querySelectorAll('header a, nav a, .footer-menu a, .services-grid a');
            elements.forEach(a => {
                let href = a.href.split('#')[0].split('?')[0];
                if (href.startsWith(baseUrl) && !href.includes('/contact') && href !== baseUrl) {
                    foundLinks.add(href);
                }
            });
            return Array.from(foundLinks);
        }, BASE_URL);

        console.log(`Tìm thấy ${linksToScrape.length} trang. Bắt đầu lấy nội dung chi tiết...`);

        const finalResults = [];

        for (let i = 0; i < linksToScrape.length; i++) {
            const url = linksToScrape[i];
            const detailPage = await browser.newPage();
            try {
                await detailPage.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

                const pageData = await detailPage.evaluate(() => {
                    // Chọn vùng chứa nội dung chính
                    const main = document.querySelector('main') || document.querySelector('article') || document.body;
                    
                    // Xóa bỏ các thành phần rác để dữ liệu "sạch"
                    const junk = main.querySelectorAll('nav, footer, header, script, style, .sidebar, .related-posts, .social-share');
                    junk.forEach(el => el.remove());

                    // Lấy tiêu đề
                    const title = document.querySelector('h1')?.innerText.trim() || document.title;

                    // LẤY NỘI DUNG DẠNG HTML (Giữ lại format: b, i, ul, li, h2, h3...)
                    // Chúng ta lấy innerHTML của các thẻ chứa nội dung chính
                    const contentElements = Array.from(main.querySelectorAll('h2, h3, p, ul, ol, blockquote'));
                    const fullHtmlContent = contentElements.map(el => el.outerHTML).join('\n');

                    return {
                        title,
                        htmlContent: fullHtmlContent,
                        textOnly: main.innerText.substring(0, 200) + "..." // Bản tóm tắt ngắn
                    };
                });

                finalResults.push({ url, ...pageData });
                console.log(`[OK] ${i + 1}/${linksToScrape.length}: ${url}`);

            } catch (err) {
                console.error(`[LỖI] ${url}: ${err.message}`);
            } finally {
                await detailPage.close();
            }
        }

        fs.writeFileSync('website_rich_data.json', JSON.stringify(finalResults, null, 2), 'utf-8');
        console.log('--- HOÀN TẤT: Dữ liệu đã lưu vào website_rich_data.json ---');

    } catch (error) {
        console.error('Lỗi hệ thống:', error);
    } finally {
        await browser.close();
    }
}

startScraping();