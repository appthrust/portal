// All portal wording, as a dashboard-i18n catalog: the English source is the
// `defaultMessage`, Japanese (the audience's default) is `translations.ja`.
// The app switcher carries its own wording (@appthrust/app-launcher); app
// titles and taglines come from the catalog's `locales`; this catalog covers
// everything else on the page.
import { defineDashboardMessages } from '@appthrust/platform-dashboard-i18n'

export const portalMessages = defineDashboardMessages({
  'portal.language': { defaultMessage: 'Display language', translations: { ja: '表示言語' } },
  'portal.language.ja': { defaultMessage: '日本語', translations: { ja: '日本語' } },
  'portal.language.en': { defaultMessage: 'English', translations: { ja: 'English' } },
  'portal.skipToMain': { defaultMessage: 'Skip to main content', translations: { ja: '本文へ移動' } },
  'portal.loading': { defaultMessage: 'Loading…', translations: { ja: '読み込んでいます…' } },
  'portal.configFailed': {
    defaultMessage: "Couldn't load settings. Try again in a moment.",
    translations: { ja: '設定を読み込めませんでした。少し待ってからもう一度お試しください。' },
  },
  'portal.retry': { defaultMessage: 'Try again', translations: { ja: 'もう一度読み込む' } },
  'portal.backHome': { defaultMessage: 'Back to apps', translations: { ja: 'アプリに戻る' } },
  'portal.notFound.title': { defaultMessage: "This page doesn't exist", translations: { ja: 'ページが見つかりません' } },
  'portal.notFound.body': {
    defaultMessage: 'The address may be mistyped, or the page may have moved.',
    translations: { ja: 'アドレスが間違っているか、ページが移動した可能性があります。' },
  },

  'portal.search.label': { defaultMessage: 'Search apps', translations: { ja: 'アプリを検索' } },
  'portal.search.placeholder': { defaultMessage: 'Find an app', translations: { ja: 'アプリを探す' } },

  'portal.news.title': { defaultMessage: 'Announcements', translations: { ja: 'お知らせ' } },
  'portal.news.unread': { defaultMessage: '{count} unread', translations: { ja: '未読 {count}件' } },
  'portal.news.unreadMark': { defaultMessage: 'Unread', translations: { ja: '未読' } },
  'portal.news.pinned': { defaultMessage: 'Pinned', translations: { ja: '固定' } },
  'portal.news.viewAll': { defaultMessage: 'View all announcements', translations: { ja: 'すべて見る' } },
  'portal.news.write': { defaultMessage: 'Write an announcement', translations: { ja: 'お知らせを書く' } },
  'portal.news.markAllRead': { defaultMessage: 'Mark all as read', translations: { ja: 'すべて既読にする' } },
  'portal.news.markAllReadFailed': {
    defaultMessage: "Couldn't mark the announcements as read. Try again.",
    translations: { ja: '既読にできませんでした。もう一度お試しください。' },
  },
  'portal.news.empty': { defaultMessage: 'No announcements yet.', translations: { ja: 'お知らせはまだありません。' } },
  'portal.news.emptyPoster': {
    defaultMessage: 'No announcements yet. Post the first one for everyone in the organisation.',
    translations: { ja: 'お知らせはまだありません。最初のお知らせを書いて、社内に知らせましょう。' },
  },
  'portal.news.loading': { defaultMessage: 'Loading announcements…', translations: { ja: 'お知らせを読み込んでいます…' } },
  'portal.news.denied': { defaultMessage: "This account can't view announcements.", translations: { ja: 'このアカウントではお知らせを表示できません。' } },
  'portal.news.unavailable': { defaultMessage: 'Announcements cannot be shown right now.', translations: { ja: 'お知らせを今は表示できません' } },
  'portal.news.category': { defaultMessage: 'Type', translations: { ja: '種類' } },
  'portal.news.category.info': { defaultMessage: 'General', translations: { ja: '一般' } },
  'portal.news.category.important': { defaultMessage: 'Important', translations: { ja: '重要' } },
  'portal.news.category.event': { defaultMessage: 'Event', translations: { ja: 'イベント' } },
  'portal.news.state': { defaultMessage: 'Status', translations: { ja: '状態' } },
  'portal.news.state.scheduled': { defaultMessage: 'Scheduled', translations: { ja: '予約' } },
  'portal.news.state.published': { defaultMessage: 'Published', translations: { ja: '公開中' } },
  'portal.news.state.expired': { defaultMessage: 'Ended', translations: { ja: '終了' } },
  'portal.news.posterScope': {
    defaultMessage: 'Scheduled and ended announcements are listed too. Only people who can post see them.',
    translations: { ja: '予約中と掲載が終わったお知らせも表示しています。これらは投稿できる人にだけ見えます。' },
  },
  'portal.news.loadMore': { defaultMessage: 'Show more', translations: { ja: 'さらに表示' } },
  'portal.news.loadMoreFailed': { defaultMessage: "Couldn't load more announcements.", translations: { ja: '続きを読み込めませんでした。' } },
  'portal.news.back': { defaultMessage: 'All announcements', translations: { ja: 'お知らせ一覧' } },
  'portal.news.by': { defaultMessage: 'Posted by {name}', translations: { ja: '投稿者：{name}' } },
  'portal.news.publishedOn': { defaultMessage: 'Published {date}', translations: { ja: '{date} 公開' } },
  'portal.news.publishesOn': { defaultMessage: 'Publishes {date}', translations: { ja: '{date} 公開予定' } },
  'portal.news.updatedOn': { defaultMessage: 'Updated {date}', translations: { ja: '{date} 更新' } },
  'portal.news.shownUntil': { defaultMessage: 'Shown until {date}', translations: { ja: '{date} まで掲載' } },
  'portal.news.endedOn': { defaultMessage: 'Ended {date}', translations: { ja: '{date} に掲載終了' } },
  'portal.news.edit': { defaultMessage: 'Edit', translations: { ja: '編集' } },
  'portal.news.delete': { defaultMessage: 'Delete', translations: { ja: '削除' } },
  'portal.news.deleteConfirm': {
    defaultMessage: 'Delete this announcement? This cannot be undone.',
    translations: { ja: 'このお知らせを削除しますか？削除すると元に戻せません。' },
  },
  'portal.news.deleteConfirmAction': { defaultMessage: 'Delete announcement', translations: { ja: '削除する' } },
  'portal.news.deleting': { defaultMessage: 'Deleting…', translations: { ja: '削除しています…' } },
  'portal.news.deleteFailed': { defaultMessage: "Couldn't delete the announcement. Try again.", translations: { ja: 'お知らせを削除できませんでした。もう一度お試しください。' } },
  'portal.news.cancel': { defaultMessage: 'Cancel', translations: { ja: 'キャンセル' } },
  'portal.news.notFound': {
    defaultMessage: "This announcement isn't available. It may have been deleted, or its display period may have ended.",
    translations: { ja: 'このお知らせは表示できません。削除されたか、掲載期間が終わった可能性があります。' },
  },

  'portal.editor.editTitle': { defaultMessage: 'Edit announcement', translations: { ja: 'お知らせを編集' } },
  'portal.editor.title': { defaultMessage: 'Title', translations: { ja: 'タイトル' } },
  'portal.editor.titleCount': { defaultMessage: '{count} / {max} characters', translations: { ja: '{count} / {max} 文字' } },
  'portal.editor.body': { defaultMessage: 'Body', translations: { ja: '本文' } },
  'portal.editor.bodyHint': {
    defaultMessage: 'You can write in Markdown: bold, lists, links, headings and more.',
    translations: { ja: 'Markdown で書けます。太字、箇条書き、リンク、見出しなどが使えます。' },
  },
  'portal.editor.tab.write': { defaultMessage: 'Write', translations: { ja: '入力' } },
  'portal.editor.tab.preview': { defaultMessage: 'Preview', translations: { ja: 'プレビュー' } },
  'portal.editor.previewEmpty': { defaultMessage: 'Nothing to preview yet.', translations: { ja: 'プレビューする内容はまだありません。' } },
  'portal.editor.pinned': { defaultMessage: 'Pin to the top', translations: { ja: '先頭に固定する' } },
  'portal.editor.pinnedHint': {
    defaultMessage: 'A pinned announcement stays above all other announcements.',
    translations: { ja: '固定したお知らせは、ほかのお知らせより上に表示されます。' },
  },
  'portal.editor.publish': { defaultMessage: 'When to publish', translations: { ja: '公開のタイミング' } },
  'portal.editor.publishNow': { defaultMessage: 'Now', translations: { ja: 'すぐに公開する' } },
  'portal.editor.publishAt': { defaultMessage: 'At a set time', translations: { ja: '日時を指定する' } },
  'portal.editor.publishAtLabel': { defaultMessage: 'Publish date and time', translations: { ja: '公開日時' } },
  'portal.editor.expires': { defaultMessage: 'Display until (optional)', translations: { ja: '掲載終了日時（任意）' } },
  'portal.editor.expiresHint': { defaultMessage: 'Leave blank to keep it shown.', translations: { ja: '空欄のままにすると、掲載を続けます。' } },
  'portal.editor.submitPublish': { defaultMessage: 'Publish', translations: { ja: '公開する' } },
  'portal.editor.submitSchedule': { defaultMessage: 'Schedule', translations: { ja: '予約する' } },
  'portal.editor.submitSave': { defaultMessage: 'Save', translations: { ja: '保存する' } },
  'portal.editor.saving': { defaultMessage: 'Saving…', translations: { ja: '保存しています…' } },
  'portal.editor.error.summary': { defaultMessage: 'Check the highlighted fields.', translations: { ja: '入力内容を確認してください。' } },
  'portal.editor.error.titleRequired': { defaultMessage: 'Enter a title.', translations: { ja: 'タイトルを入力してください。' } },
  'portal.editor.error.titleTooLong': { defaultMessage: 'Keep the title to {max} characters.', translations: { ja: 'タイトルは{max}文字以内にしてください。' } },
  'portal.editor.error.titleLength': { defaultMessage: 'Use 1 to {max} characters for the title.', translations: { ja: 'タイトルは1〜{max}文字で入力してください。' } },
  'portal.editor.error.categoryInvalid': { defaultMessage: 'Choose the type again.', translations: { ja: '種類を選び直してください。' } },
  'portal.editor.error.bodyTooLong': { defaultMessage: 'The body is too long. Keep it under 20 KB.', translations: { ja: '本文が長すぎます。20KB 以内にしてください。' } },
  'portal.editor.error.publishAtRequired': { defaultMessage: 'Choose when to publish.', translations: { ja: '公開日時を指定してください。' } },
  'portal.editor.error.expiresBeforePublish': {
    defaultMessage: 'Choose an end time after the publish time.',
    translations: { ja: '掲載終了日時は、公開日時より後にしてください。' },
  },
  'portal.editor.error.invalid': {
    defaultMessage: "The announcement wasn't saved. Check what you entered.",
    translations: { ja: 'お知らせを保存できませんでした。入力内容を確認してください。' },
  },
  'portal.editor.error.denied': { defaultMessage: "This account can't post announcements.", translations: { ja: 'このアカウントではお知らせを投稿できません。' } },
  'portal.editor.error.notFound': { defaultMessage: 'This announcement has already been deleted.', translations: { ja: 'このお知らせはすでに削除されています。' } },
  'portal.editor.error.unavailable': {
    defaultMessage: "Couldn't save. Check your connection and try again.",
    translations: { ja: '保存できませんでした。接続を確認して、もう一度お試しください。' },
  },
  'portal.editor.notPoster': {
    defaultMessage: 'You do not have permission to post announcements.',
    translations: { ja: 'お知らせを投稿する権限がありません。' },
  },

  'portal.recent.title': { defaultMessage: 'Frequently used', translations: { ja: 'よく使う' } },
  'portal.apps.title': { defaultMessage: 'Apps', translations: { ja: 'アプリ' } },
  'portal.apps.filter.all': { defaultMessage: 'All', translations: { ja: 'すべて' } },
  'portal.apps.filter.mine': { defaultMessage: 'Mine', translations: { ja: '自分の' } },
  'portal.apps.filter.group': { defaultMessage: '{name}', translations: { ja: '{name}の' } },
  'portal.apps.filter.groupUnnamed': { defaultMessage: 'Group', translations: { ja: '部署の' } },
  'portal.apps.filter.company': { defaultMessage: 'Company', translations: { ja: '社内の' } },
  'portal.apps.filter.ai': { defaultMessage: 'AI', translations: { ja: 'AI' } },
  'portal.apps.manageTitle': { defaultMessage: 'Build and manage', translations: { ja: 'つくる・管理する' } },
  'portal.apps.build': { defaultMessage: 'Build an app', translations: { ja: 'アプリを作る' } },
  'portal.apps.manage': { defaultMessage: 'Manage the platform', translations: { ja: '基盤を管理する' } },
  'portal.apps.preparing': { defaultMessage: 'Getting ready', translations: { ja: '準備中' } },
  'portal.apps.restricted': { defaultMessage: 'Request access', translations: { ja: '申請が必要' } },
  'portal.apps.empty': { defaultMessage: 'No apps for you yet', translations: { ja: 'まだ使えるアプリがありません' } },
  'portal.apps.noMatches': { defaultMessage: 'No apps match “{query}”', translations: { ja: '「{query}」に合うアプリはありません' } },
  'portal.apps.discover': { defaultMessage: 'Find other apps', translations: { ja: 'ほかのアプリを探す' } },
  'portal.apps.sourceUnavailable': {
    defaultMessage: 'Some apps could not be shown. Try again in a moment.',
    translations: { ja: '一部のアプリを表示できません。しばらくして開き直してください。' },
  },
  'portal.apps.loading': { defaultMessage: 'Loading apps…', translations: { ja: 'アプリを読み込んでいます…' } },
  'portal.apps.denied': {
    defaultMessage: 'You do not have permission to view apps. Contact your administrator.',
    translations: { ja: 'アプリを表示する権限がありません。管理者に連絡してください。' },
  },
  'portal.apps.unavailable': {
    defaultMessage: 'Apps cannot be shown right now.',
    translations: { ja: 'アプリを今は表示できません' },
  },
})

export const catalogs = [portalMessages] as const

export type MessageId = keyof typeof portalMessages
