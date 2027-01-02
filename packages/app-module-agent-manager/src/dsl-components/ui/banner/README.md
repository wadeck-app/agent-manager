# banner

Messages of a page: one banner for all of them, and the notices panel.

- `BannerStack.tsx`, `BannerStackSlot.tsx`, `BannerStackBody.tsx` - the provider, where the banner is drawn, its content.
- `StackedBanner.tsx` - one message for the stack.
- `BannerDetails.tsx` - extra lines under a message.
- `bannerStackKit.ts` - the shape of a message.
- `FoldedBanner.tsx` - long text folded behind "Show more".
- `Notices.tsx`, `noticeTestKit.ts` - problems behind the toolbar button, and the test helper that opens it.
- `StaleModuleNotice.tsx` - the module restarted under the open page.
