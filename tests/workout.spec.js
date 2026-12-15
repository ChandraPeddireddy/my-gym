import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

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
      await card.locator('[data-collapse]').click();
      for(let pass=0;pass<2;pass++){
        const img=card.locator('.exercise-thumb');
        await img.scrollIntoViewIfNeeded();
        await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
        await card.locator('[data-demo]').click();
        const demo=card.locator('.media-stage img');
        await expect(demo).toHaveCount(2);
        await expect.poll(()=>demo.nth(1).evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
        await expect.poll(()=>demo.first().evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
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
 await card.locator('[data-collapse]').click();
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

test('offline reload retains exercise media',async({page})=>{
  const types={'.html':'text/html','.js':'application/javascript','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
  const server=createServer(async(req,res)=>{
    try{
      const pathname=new URL(req.url,'http://localhost').pathname;
      const file=resolve(process.cwd(),'.'+(pathname==='/'?'/index.html':pathname));
      if(!file.startsWith(process.cwd()+'/')){res.writeHead(403);res.end();return;}
      const bytes=await readFile(file);
      res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const stop=()=>new Promise(r=>{server.close(r);server.closeAllConnections();});
  try{
    await page.goto(origin+'/');
    await expect(page.locator('#offlineStatus')).toContainText('Offline workout access prepared',{timeout:30000});
    await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
    await stop();
    await expect(fetch(origin+'/')).rejects.toThrow();
    await page.reload();
    await expect(page.locator('article.card').first()).toBeVisible();
    const img=page.locator('.exercise-thumb').first();
    await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
    await page.locator('[data-collapse]').first().click();
    await page.locator('[data-swap]').first().click();
    await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
    await page.locator('[data-use-weight]').first().click();
    await page.locator('article.card').first().locator('input[data-k="r"]').first().fill('10');
    await page.locator('[data-check]').first().click();
    await page.locator('#save').click();
    await page.reload();
    await page.locator('#hist').click();
    await expect(page.locator('#content')).toContainText('1 saved sessions');
  }finally{if(server.listening)await stop();}
});

test('workout duration persists, pauses and strength record is saved',async({page})=>{
 await page.goto('/');
 await page.locator('[data-day="0"]').click();
 await page.locator('#durationToggle').click();
 await expect(page.locator('#durationClock')).not.toHaveText('00:00:00');
 await page.reload();
 await page.locator('[data-day="0"]').click();
 await expect(page.locator('#durationToggle')).toHaveText('Pause timer');
 await page.locator('#durationToggle').click();
 const elapsed=await page.locator('#durationClock').innerText();
 await expect(page.locator('#durationToggle')).toHaveText('Resume timer');
 await page.locator('#durationToggle').click();
 const card=page.locator('article.card').first();
 await card.locator('[data-collapse]').click();
 await card.locator('input[data-k="w"]').first().fill('25');
 await card.locator('input[data-k="r"]').first().fill('10');
 await card.locator('[data-check]').first().click();
 await page.locator('#save').click();
 await expect(page.locator('#durationToggle')).toHaveText('Resume timer');
 await page.locator('#hist').click();
 await expect(page.locator('details.history summary').first()).toContainText(/\d{2}:\d{2}:\d{2}/);
 await page.locator('#stats').click();
 await expect(page.locator('#content')).toContainText('Strength records');
 await expect(page.locator('#content')).toContainText('25 lb × 10');
});

test('customize exercises, sets, order, and preserve completed session after reset',async({page})=>{
 await page.goto('/');
 await page.locator('[data-day="0"]').click();
 await page.locator('#editWorkout').click();
 await page.locator('[data-edit="0,1"]').fill('2');
 await page.locator('[data-edit="0,2"]').fill('10');
 await page.locator('[data-edit="0,3"]').fill('12');
 await page.locator('[data-replace="0"]').click();
 await page.locator('[data-move="0,1"]').click();
 await page.locator('[data-remove="5"]').click();
 await page.locator('#addChoice').selectOption('Cable curl');
 await page.locator('#addExercise').click();
 await page.locator('#savePlan').click();
 const cards=page.locator('article.card');
 await expect(cards).toHaveCount(6);
 await expect(cards.nth(1).locator('h3').first()).toHaveText('Dumbbell chest press');
 await expect(cards.nth(1).locator('[data-check]')).toHaveCount(2);
 await expect(cards.last().locator('h3').first()).toHaveText('Cable curl');
 await page.reload();
 await page.locator('[data-day="0"]').click();
 await expect(cards.nth(1).locator('h3').first()).toHaveText('Dumbbell chest press');
 await cards.nth(1).locator('[data-collapse]').click();
 await cards.nth(1).locator('[data-use-weight]').click();
 await cards.nth(1).locator('input[data-k="r"]').first().fill('10');
 await cards.nth(1).locator('[data-check]').first().click();
 await page.locator('#save').click();
 await page.locator('#editWorkout').click();
 await page.locator('#resetPlan').click();
 await page.locator('#savePlan').click();
 await expect(cards.nth(1).locator('h3').first()).toHaveText('Dumbbell chest press');
 await page.locator('#hist').click();
 await expect(page.locator('#content')).toContainText('Dumbbell chest press');
 await page.locator('#date').fill('2099-12-01');
 await page.locator('[data-day="0"]').click();
 await expect(cards.first().locator('h3').first()).toHaveText('Machine chest press');
});

test('single expanded exercise, next exercise, target prefill and completion summary',async({page})=>{
 await page.goto('/');
 await page.locator('[data-day="0"]').click();
 const cards=page.locator('article.card'),first=cards.first(),second=cards.nth(1);
 await expect(page.locator('.exercise-body:visible')).toHaveCount(0);
 await first.locator('[data-collapse]').click();
 await expect(first.locator('.exercise-body')).toBeVisible();
 await expect(second.locator('.exercise-body')).toBeHidden();
 await first.locator('input[data-k="w"]').first().fill('33');
 await first.locator('[data-fill-target]').click();
 await expect(first.locator('input[data-k="w"]').first()).toHaveValue('33');
 await expect(first.locator('input[data-k="r"]').first()).toHaveValue('8');
 await expect(first.locator('button.done')).toHaveCount(0);
 for(const b of await first.locator('[data-check]').all())await b.click();
 await expect(first).toHaveClass(/complete-card/);
 await expect(second).toHaveClass(/next-card/);
 await page.locator('#nextExercise').click();
 await expect(second.locator('.exercise-body')).toBeVisible();
 await expect(first.locator('.exercise-body')).toBeHidden();
 await page.locator('#save').click();
 await expect(page.locator('#notice')).toContainText('Partial session saved');
 await expect(page.locator('#notice')).toContainText('3/');
 await page.reload();
 await page.locator('[data-day="0"]').click();
 await expect(page.locator('.exercise-body:visible')).toHaveCount(0);
 await first.locator('[data-collapse]').click();
 await expect(first.locator('.exercise-body')).toBeVisible();
 await second.locator('[data-collapse]').click();
 await expect(first.locator('.exercise-body')).toBeHidden();
 await expect(second.locator('.exercise-body')).toBeVisible();
 await second.locator('[data-collapse]').click();
 await expect(page.locator('.exercise-body:visible')).toHaveCount(0);
 await first.locator('[data-collapse]').click();
 await page.locator('#closeExercises').click();
 await expect(page.locator('.exercise-body:visible')).toHaveCount(0);
 await first.locator('[data-collapse]').click();
 await page.locator('[data-day="1"]').click();
 await expect(page.locator('.exercise-body:visible')).toHaveCount(0);
});

test('monthly calendar tracks saved sessions and navigates months',async({page})=>{
 await page.goto('/');
 await page.locator('#date').fill('2026-12-15');
 await page.locator('[data-day="0"]').click();
 const card=page.locator('article.card').first();
 await card.locator('[data-collapse]').click();
 await card.locator('[data-fill-target]').click();
 await card.locator('[data-check]').first().click();
 await page.locator('#save').click();
 await page.locator('#stats').click();
 const calendar=page.locator('#calendarContent');
 await expect(calendar).toContainText('December 2026');
 const day=calendar.locator('[data-calendar-date="2026-12-15"]');
 await expect(day).toHaveClass(/logged-day/);
 await day.click();
 await expect(calendar.locator('.calendar-detail')).toContainText('Upper A');
 await expect(calendar.locator('.calendar-detail')).toContainText('1 sets');
 await calendar.locator('#nextMonth').click();
 await expect(calendar).toContainText('January 2027');
 await expect(calendar.locator('.logged-day')).toHaveCount(0);
 await calendar.locator('#prevMonth').click();
 await expect(calendar.locator('.logged-day')).toHaveCount(1);
 await page.reload();
 await page.locator('#date').fill('2026-12-15');
 await page.locator('#stats').click();
 await expect(calendar.locator('.logged-day')).toHaveCount(1);
});

test('collapsed cards retain visible thumbnails and working swap controls',async({page})=>{
 await page.goto('/');
 await page.locator('[data-day="0"]').click();
 const card=page.locator('article.card').first();
 await expect(page.locator('.exercise-body:visible')).toHaveCount(0);
 await expect(card.locator('.exercise-thumb')).toBeVisible();
 await expect(card.locator('[data-swap]')).toBeVisible();
 const original=await card.locator('h3').first().innerText();
 await card.locator('[data-swap]').click();
 await expect(card.locator('h3').first()).not.toHaveText(original);
 await expect.poll(()=>card.locator('.exercise-thumb').evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
 await expect(page.locator('.exercise-body:visible')).toHaveCount(0);
 await card.locator('[data-swap]').click();
 await expect(card.locator('h3').first()).toHaveText(original);
 await card.locator('[data-collapse]').click();
 await expect(card.locator('.exercise-body')).toBeVisible();
 await expect(card.locator('[data-swap]')).toBeVisible();
});
