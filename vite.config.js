import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
// Trang nặng vài MB trong một file: đẩy script xuống cuối body để dòng chờ hiện ra ngay
const tail = { name: 'script-cuoi-trang', enforce: 'post', generateBundle(_, b) { for (const f of Object.values(b)) if (f.fileName.endsWith('.html')) { let m; f.source = String(f.source).replace(/<script type="module"[\s\S]*?<\/script>/, s => (m = s, '')); if (m) f.source = f.source.replace(/<\/body>(?![\s\S]*<\/body>)/, () => m + '\n</body>') } } }
export default defineConfig({ base: './', plugins: [viteSingleFile(), tail], build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1e5 } })
