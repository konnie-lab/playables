// Run against the portfolio preview with Playwright's browser_run_code_unsafe.
async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:4178/playables/recruiter/');
  const cards = page.locator('.game');
  if (await cards.count() !== 3 || await page.locator('iframe').count() !== 0) throw new Error('Initial shelf');

  async function play(index) {
    const card = cards.nth(index);
    await card.locator('.launch').click();
    await card.locator('.state').getByText('Playing', { exact: true }).waitFor();
    if (await page.locator('iframe').count() !== 1) throw new Error('Duplicate game');
    return (await card.locator('iframe').elementHandle()).contentFrame();
  }

  const castle = await play(0);
  await castle.waitForFunction(() => app.loop.time > 1.8);
  const units = await castle.evaluate(() => {
    const scene = app.main.gameScene;
    return ['mage_orange', 'mage_blue'].map(material => {
      const unit = scene.worldRoot.children.find(object => {
        const entity = object.userData.entity;
        return entity && [...entity.components.values()].some(component => component.materialName === material);
      });
      const p = app.stage.toGlobal(app.position3DTo2D(unit));
      return { x: p.x, y: p.y - 10 };
    });
  });
  const bounds = await cards.nth(0).locator('iframe').boundingBox();
  await page.mouse.move(bounds.x + units[0].x, bounds.y + units[0].y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + units[1].x, bounds.y + units[1].y, { steps: 12 });
  await page.mouse.up();
  await castle.waitForFunction(() => app.main.gameController.unitPlacementController.mergeCount === 1);

  const court = await play(1);
  await court.waitForFunction(() => app.main.gameController.phase === 'choosing' && !app.main.gameScene.gallery.moving);
  const captain = await court.evaluate(() => {
    const point = app.main.gameScene.gallery.cards[0].toGlobal({ x: 0, y: 0 });
    return { x: point.x, y: point.y };
  });
  const field = await cards.nth(1).locator('iframe').boundingBox();
  await page.mouse.click(field.x + captain.x, field.y + captain.y);
  await court.waitForFunction(() => app.main.gameController.balance === 60);

  await page.setViewportSize({ width: 390, height: 844 });
  const fish = await play(2);
  await cards.nth(2).locator('iframe').scrollIntoViewIfNeeded();
  const water = await cards.nth(2).locator('iframe').boundingBox();
  const start = await fish.evaluate(() => app.main.gameController.player.position.toArray());
  await page.mouse.move(water.x + water.width * .4, water.y + water.height * .55);
  await page.mouse.down();
  await page.mouse.move(water.x + water.width * .65, water.y + water.height * .55, { steps: 6 });
  await fish.waitForFunction(([x, y, z]) => app.main.gameController.player.position.distanceTo({x, y, z}) > .12, start);
  await page.mouse.up();
  await page.keyboard.press('Escape');
  if (await page.locator('iframe').count() !== 0) throw new Error('Escape did not close the focused game');
  return { passed: true };
}
