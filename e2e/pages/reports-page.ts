import { type Page } from '@playwright/test';

export class ReportsPage {
  constructor(readonly page: Page) {}

  async gotoHome() {
    await this.page.goto('home');
  }
}
