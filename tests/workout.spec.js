import { test, expect } from '@playwright/test';

test('all 25 workout slots support swapping, real image decoding, guides and weight entry', async ({page}) => {
  const errors=[]; page.on('pageerror', e=>errors.push(e.message));
  page.on('dialog', d=>d.accept());
  await page.goto('/');
  await expect(page.locator('article.card').first()).toBeVisible();
  let count=0;
  for(let day=0;day<4;day++){
    await page.locator('[data-day="'+day+'"]').click();
    const cards=page.locator('article.card');
    for(let i=0;i<await cards.count();i++){
      const card=cards.nth(i),name=await card.locator('h3').first().innerText();
      for(let pass=0;pass<2;pass++){
        const img=card.locator('.exercise-thumb');
        await img.scrollIntoViewIfNeeded();
        await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
        await card.locator('[data-demo]').click();
        const demo=card.locator('.media-stage img');
        await expect.poll(()=>demo.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
        await card.locator('[data-use-weight]').click();
        await expect(card.locator('input[data-k="w"]').first()).not.toHaveValue('');
        await card.locator('[data-swap]').click();
      }
      await expect(card.locator('h3').first()).toHaveText(name);
      count++;
    }
  }
  expect(count).toBe(25); expect(errors).toEqual([]);
});

test('save workout, restore history after reload, and record body measurements',async({page})=>{
  await page.goto('/');
  await page.locator('[data-day="0"]').click();
  const card=page.locator('article.card').first();
  await card.locator('[data-use-weight]').click();
  await card.locator('input[data-k="r"]').first().fill('10');
  await card.locator('[data-check]').first().click();
  await page.locator('#save').click();
  await page.reload();
  await page.locator('#hist').click();
  await expect(page.locator('#content')).toContainText('1 saved sessions');
  await page.locator('#stats').click();
  await page.locator('#bodyWeight').fill('190');
  await page.locator('#waist').fill('38');
  await page.locator('#saveBody').click();
  await expect(page.locator('#content')).toContainText('190');
  await page.reload();
  await page.locator('#stats').click();
  await expect(page.locator('#content')).toContainText('190');
});

test('offline reload retains exercise media',async({page,context})=>{
  await page.goto('/');
  await expect(page.locator('#offlineStatus')).toContainText('Offline workout access prepared',{timeout:30000});
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('article.card').first()).toBeVisible();
  const img=page.locator('.exercise-thumb').first();
  await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
  await page.locator('[data-swap]').first().click();
  await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
});
