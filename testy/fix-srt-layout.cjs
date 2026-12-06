const fs=require('fs');const p='test-ui.cjs';let s=fs.readFileSync(p,'utf8').replace("await page.locator('#downloadsTitle').scrollIntoViewIfNeeded();", "await page.locator('#downloadSrt').scrollIntoViewIfNeeded();");
s=s.replace("'Hotovo. Otevři rozšíření a stáhni MP4 nebo MP3.'", "'Hotovo. Video, zvuk a titulky jsou připravené.'");
s=s.replace("assert.deepEqual(exceptions,[]);", "assert.equal(await page.locator('.app-header').evaluate(el=>Math.round(el.getBoundingClientRect().top)),0,'header remains fixed');assert.deepEqual(exceptions,[]);");fs.writeFileSync(p,s);
